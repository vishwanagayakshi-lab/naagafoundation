export const prerender = false;

import Razorpay from "razorpay";
import { Resend } from "resend";
import { supabaseAdmin, getSessionUser } from "@/lib/supabase";
import { escapeHtml, renderEmailTemplate, paymentSectionHtml } from "@/lib/emailTemplates";
import { formatMoney } from "@/lib/currency";
import { sanitizePhone } from "@/lib/phone";

const resend = new Resend(import.meta.env.RESEND_API_KEY);
const FROM = "Naaga Foundation <connect@naagafoundation.org>";

// Comm #2 of 3 (ack → payment request → confirmation). Only sendable once an
// application has been explicitly approved — not for pending (not yet agreed
// to) or cancelled/rejected/archived — before a specific time slot is
// assigned. For "online", creates a real Razorpay Payment Link up front and
// stores it on the payments row, but does NOT put it in this email directly
// — the email's one CTA goes to the public confirm page instead, which
// captures the preferred slot FIRST, then shows the actual "Pay Now" button
// pointing at this same link once saved (see
// /athmeeya-darsanam/confirm/[token].astro). For "venue", just confirms by
// email that Dakshina will be collected in person. Doesn't touch `status`;
// that only moves to "confirmed" via the Confirm flow, and for "online"
// only once the webhook has marked the payment paid.
export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  const user = await getSessionUser(cookies);
  if (!user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  let id: string, dakshina_amount: number, payment_method: "online" | "venue";
  try {
    ({ id, dakshina_amount, payment_method = "online" } = await request.json());
  } catch {
    return Response.json({ ok: false, error: "Invalid request body" }, { status: 400 });
  }

  if (!id || !dakshina_amount) {
    return Response.json({ ok: false, error: "id and dakshina_amount are required" }, { status: 400 });
  }

  const { data: app, error: fetchError } = await supabaseAdmin
    .from("prasna_applications")
    .select("*, contacts(*)")
    .eq("id", id)
    .single();

  if (fetchError || !app) {
    return Response.json({ ok: false, error: "Application not found" }, { status: 404 });
  }
  if (app.status !== "approved") {
    return Response.json({ ok: false, error: "Only approved applications can be sent a payment request." }, { status: 400 });
  }

  const contact = app.contacts as Record<string, string>;

  // Currency comes from the matching event (defaults to INR).
  const { data: event } = await supabaseAdmin
    .from("events")
    .select("currency")
    .eq("id", app.event_id)
    .maybeSingle();
  const currency = event?.currency || "INR";

  let paymentLink: { id: string; short_url: string } | null = null;

  if (payment_method === "online") {
    if (!import.meta.env.RAZORPAY_KEY_ID || !import.meta.env.RAZORPAY_KEY_SECRET) {
      return Response.json({ ok: false, error: "Razorpay credentials not configured" }, { status: 500 });
    }

    const razorpay = new Razorpay({
      key_id: import.meta.env.RAZORPAY_KEY_ID,
      key_secret: import.meta.env.RAZORPAY_KEY_SECRET,
    });

    try {
      paymentLink = await (razorpay as any).paymentLink.create({
        amount: dakshina_amount * 100,
        currency: "INR",
        description: `Athmeeya Darsanam Dakshina — ${contact.full_name}`,
        customer: {
          name: contact.full_name,
          email: contact.email,
          // Phone numbers are sanitized at collection/edit time now (see
          // @/lib/phone), but re-sanitize defensively here too in case this
          // contact predates that — belt and suspenders against Razorpay's
          // 8–14 char limit on this field.
          contact: sanitizePhone(contact.phone),
        },
        notify: { email: false, sms: false },
        callback_url: "https://naagafoundation.org/athmeeya-darsanam",
        callback_method: "get",
      });
    } catch (err: any) {
      // Razorpay SDK errors carry the real reason at err.error.description
      // (e.g. "contact must be a valid contact number") — surface that to
      // the admin instead of a generic message, since it's otherwise only
      // visible in server logs.
      const detail = err?.error?.description || err?.message;
      console.error("Razorpay payment link error:", err);
      return Response.json({ ok: false, error: detail ? `Failed to create payment link: ${detail}` : "Failed to create payment link" }, { status: 500 });
    }
  }

  // Upsert the payments row now — this is the first point a real amount and
  // (for online) a real payment link exist, well before Confirm.
  const { data: existingPayment } = await supabaseAdmin
    .from("payments")
    .select("id")
    .eq("source_type", "prasna")
    .eq("source_id", String(id))
    .maybeSingle();

  const paymentFields = {
    amount_paise: dakshina_amount * 100,
    currency,
    payment_status: "unpaid",
    payment_method,
    payment_link: paymentLink?.short_url ?? null,
    payment_link_id: paymentLink?.id ?? null,
  };
  if (existingPayment) {
    await supabaseAdmin.from("payments").update(paymentFields).eq("id", existingPayment.id);
  } else {
    await supabaseAdmin.from("payments").insert({
      contact_id: app.contact_id,
      source_type: "prasna",
      source_id: String(id),
      ...paymentFields,
    });
  }

  try {
    const { subject, html } = await renderEmailTemplate("darsanam_payment_request", {
      name: escapeHtml(contact.full_name),
      session: escapeHtml(app.preferred_dates),
      amount_display: formatMoney(dakshina_amount, currency),
      participants_url: `https://naagafoundation.org/athmeeya-darsanam/confirm/${app.participants_token}`,
      payment_link: paymentLink?.short_url ?? "",
      // Online payment happens on the public confirm page itself (after the
      // preferred slot is picked), not via a separate link/button in this
      // email — so no CTA needed here, only the pay-at-venue note.
      payment_section: payment_method === "venue"
        ? paymentSectionHtml("venue", "", formatMoney(dakshina_amount, currency))
        : "",
    });
    await resend.emails.send({ from: FROM, to: contact.email, subject, html });
  } catch (err) {
    console.error("Payment request email error:", err);
    return Response.json({ ok: false, error: "Failed to send payment request email" }, { status: 500 });
  }

  // Just a timestamp for admin visibility.
  await supabaseAdmin
    .from("prasna_applications")
    .update({ payment_requested_at: new Date().toISOString() })
    .eq("id", id);

  return Response.json({ ok: true, payment_link: paymentLink?.short_url ?? null });
}
