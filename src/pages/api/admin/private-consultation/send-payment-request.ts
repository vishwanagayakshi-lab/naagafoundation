export const prerender = false;

import Razorpay from "razorpay";
import { Resend } from "resend";
import { supabaseAdmin, getSessionUser } from "@/lib/supabase";
import { escapeHtml, renderEmailTemplate, paymentSectionHtml } from "@/lib/emailTemplates";
import { formatMoney } from "@/lib/currency";
import { sanitizePhone } from "@/lib/phone";

const resend = new Resend(import.meta.env.RESEND_API_KEY);
const FROM = "Naaga Foundation <connect@naagafoundation.org>";

// Private Consultation has no confirm/slot-picker page (unlike Athmeeya
// Darsanam) — the session is already chosen at application time — so,
// unlike darsanam's send-payment-request.ts, the email's CTA is the
// Razorpay payment link itself, built directly into {{payment_section}}.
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
        description: `Private Consultation Dakshina — ${contact.full_name}`,
        customer: {
          name: contact.full_name,
          email: contact.email,
          contact: sanitizePhone(contact.phone),
        },
        notify: { email: false, sms: false },
        callback_url: "https://naagafoundation.org/private-consultation",
        callback_method: "get",
      });
    } catch (err: any) {
      const detail = err?.error?.description || err?.message;
      console.error("Razorpay payment link error:", err);
      return Response.json({ ok: false, error: detail ? `Failed to create payment link: ${detail}` : "Failed to create payment link" }, { status: 500 });
    }
  }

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
    const { subject, html } = await renderEmailTemplate("consultation_payment_request", {
      name: escapeHtml(contact.full_name),
      session: escapeHtml(app.preferred_dates),
      amount_display: formatMoney(dakshina_amount, currency),
      payment_section: paymentSectionHtml(payment_method, paymentLink?.short_url ?? "", formatMoney(dakshina_amount, currency)),
    });
    await resend.emails.send({ from: FROM, to: contact.email, subject, html });
  } catch (err) {
    console.error("Payment request email error:", err);
    return Response.json({ ok: false, error: "Failed to send payment request email" }, { status: 500 });
  }

  await supabaseAdmin
    .from("prasna_applications")
    .update({ payment_requested_at: new Date().toISOString() })
    .eq("id", id);

  return Response.json({ ok: true, payment_link: paymentLink?.short_url ?? null });
}
