export const prerender = false;

import { resend, FROM } from '@/lib/resend';
import { supabaseAdmin, getSessionUser } from "@/lib/supabase";
import { escapeHtml, renderEmailTemplate } from "@/lib/emailTemplates";
import { formatOrdinalDate, locationBlockHtml } from "@/lib/prasnaSlots";


export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  const user = await getSessionUser(cookies);
  if (!user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  let id: string, confirmed_slot: string, confirmed_date: string, dakshina_amount: number,
      payment_method: "online" | "venue", currency: string;
  try {
    ({ id, confirmed_slot, confirmed_date, dakshina_amount, payment_method = "online", currency = "INR" } = await request.json());
  } catch {
    return Response.json({ ok: false, error: "Invalid request body" }, { status: 400 });
  }

  if (!id || !confirmed_slot || !confirmed_date || dakshina_amount == null || isNaN(Number(dakshina_amount)) || Number(dakshina_amount) < 0) {
    return Response.json({ ok: false, error: "id, confirmed_slot, confirmed_date and dakshina_amount are required" }, { status: 400 });
  }

  // Fetch application with contact info
  const { data: app, error: fetchError } = await supabaseAdmin
    .from("prasna_applications")
    .select("*, contacts(*)")
    .eq("id", id)
    .single();

  if (fetchError || !app) {
    return Response.json({ ok: false, error: "Application not found" }, { status: 404 });
  }

  const contact = app.contacts as Record<string, string>;

  // Satsang & Athmeeya Darsanam: everyone shares the event's one time window,
  // so there is no per-person slot to double-book; a free one needs no payment.
  const { data: eventInfo } = await supabaseAdmin
    .from("events").select("category").eq("id", app.event_id).maybeSingle();
  const isSatsang = eventInfo?.category === "satsang";
  const isFree = Number(dakshina_amount) === 0;
  if (isFree && !isSatsang) {
    return Response.json({ ok: false, error: "Please enter a valid dakshina amount." }, { status: 400 });
  }

  // Block double-booking — same event, same date, same slot, held by someone
  // else whose application isn't in a terminal (freed-up) status.
  const { data: clash } = isSatsang ? { data: null } : await supabaseAdmin
    .from("prasna_applications")
    .select("id, contacts(full_name)")
    .eq("event_id", app.event_id)
    .eq("confirmed_date", confirmed_date)
    .eq("confirmed_slot", confirmed_slot)
    .not("status", "in", "(rejected,cancelled,archived)")
    .neq("id", id)
    .maybeSingle();

  if (clash) {
    const clashName = (clash.contacts as any)?.full_name ?? "another applicant";
    return Response.json({ ok: false, error: `That slot is already taken by ${clashName} for this session.` }, { status: 409 });
  }

  // Look up the matching event for its venue address/map link (email only —
  // there can be multiple venues, so this isn't hardcoded per city).
  const { data: event } = await supabaseAdmin
    .from("events")
    .select("location_address, location_map_url")
    .eq("id", app.event_id)
    .maybeSingle();

  // Check for existing payment — "online" always has one by this point (it's
  // created when the payment request is sent) and must already be paid:
  // Confirm is the slot-assignment step, which only happens once the devotee
  // has actually paid.
  const { data: existingPayment } = await supabaseAdmin
    .from("payments")
    .select("id, payment_status")
    .eq("source_type", "prasna")
    .eq("source_id", String(id))
    .maybeSingle();

  if (isFree) {
    // Free event — nothing to collect.
  } else if (existingPayment?.payment_status === "paid" && payment_method === "online") {
    // Already paid — fine, proceed to confirm.
  } else if (payment_method === "online") {
    return Response.json({ ok: false, error: "Payment not yet received — the devotee must pay via the link sent in the payment request email first." }, { status: 400 });
  }

  // Update application status
  const { error: updateError } = await supabaseAdmin
    .from("prasna_applications")
    .update({ status: "confirmed", confirmed_slot, confirmed_date })
    .eq("id", id);

  if (updateError) {
    return Response.json({ ok: false, error: updateError.message }, { status: 500 });
  }

  // Upsert payment record — "online" is already paid (checked above) and its
  // payment_link/payment_link_id stay as set when the payment request was
  // sent; "venue" stays unpaid until collected in person. Only create a new
  // row here if admin skipped "Send Payment Request" entirely (venue only —
  // online always has a row by now).
  const paymentFields: Record<string, unknown> = {
    amount_paise: dakshina_amount * 100,
    currency,
    payment_method,
  };
  if (isFree) {
    // No payment row for a free event.
  } else if (existingPayment) {
    await supabaseAdmin.from("payments").update(paymentFields).eq("id", existingPayment.id);
  } else {
    await supabaseAdmin.from("payments").insert({
      contact_id: app.contact_id,
      source_type: "prasna",
      source_id: String(id),
      payment_status: "unpaid",
      ...paymentFields,
    });
  }

  // Send confirmation email
  try {
    const { subject, html } = await renderEmailTemplate("darsanam_confirmation", {
      name: escapeHtml(contact.full_name),
      date: escapeHtml(formatOrdinalDate(confirmed_date)),
      slot: escapeHtml(confirmed_slot),
      location: locationBlockHtml(event?.location_address, event?.location_map_url),
    });
    await resend.emails.send({ from: FROM, to: contact.email, subject, html });
  } catch (err) {
    console.error("Confirmation email error:", err);
  }

  return Response.json({ ok: true });
}
