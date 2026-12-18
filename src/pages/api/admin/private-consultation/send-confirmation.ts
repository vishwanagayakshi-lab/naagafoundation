export const prerender = false;

import { Resend } from "resend";
import { supabaseAdmin, getSessionUser } from "@/lib/supabase";
import { escapeHtml, renderEmailTemplate } from "@/lib/emailTemplates";
import { formatOrdinalDate, locationBlockHtml } from "@/lib/prasnaSlots";

const resend = new Resend(import.meta.env.RESEND_API_KEY);
const FROM = "Naaga Foundation <connect@naagafoundation.org>";

// Private Consultation's equivalent of darsanam/confirm.ts — but with no
// fixed 9-slot list or double-booking clash check (there's no shared slot
// grid for this offering); confirmed_slot here is just a free-text time
// (e.g. "10:30 AM") the admin fills in once a date/time is agreed in person
// or by phone.
export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  const user = await getSessionUser(cookies);
  if (!user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  let id: string, confirmed_slot: string, confirmed_date: string;
  try {
    ({ id, confirmed_slot, confirmed_date } = await request.json());
  } catch {
    return Response.json({ ok: false, error: "Invalid request body" }, { status: 400 });
  }

  if (!id || !confirmed_slot?.trim() || !confirmed_date) {
    return Response.json({ ok: false, error: "id, confirmed_slot and confirmed_date are required" }, { status: 400 });
  }

  const { data: app, error: fetchError } = await supabaseAdmin
    .from("prasna_applications")
    .select("*, contacts(*)")
    .eq("id", id)
    .single();

  if (fetchError || !app) {
    return Response.json({ ok: false, error: "Application not found" }, { status: 404 });
  }

  const contact = app.contacts as Record<string, string>;

  const { data: existingPayment } = await supabaseAdmin
    .from("payments")
    .select("payment_status, payment_method")
    .eq("source_type", "prasna")
    .eq("source_id", String(id))
    .maybeSingle();

  if (existingPayment?.payment_method === "online" && existingPayment.payment_status !== "paid") {
    return Response.json({ ok: false, error: "Payment not yet received — the devotee must pay via the link sent in the payment request email first." }, { status: 400 });
  }

  const { data: event } = await supabaseAdmin
    .from("events")
    .select("location_address, location_map_url")
    .eq("id", app.event_id)
    .maybeSingle();

  const { error: updateError } = await supabaseAdmin
    .from("prasna_applications")
    .update({ status: "confirmed", confirmed_slot: confirmed_slot.trim(), confirmed_date })
    .eq("id", id);

  if (updateError) {
    return Response.json({ ok: false, error: updateError.message }, { status: 500 });
  }

  try {
    const { subject, html } = await renderEmailTemplate("consultation_confirmation", {
      name: escapeHtml(contact.full_name),
      date: escapeHtml(formatOrdinalDate(confirmed_date)),
      slot: escapeHtml(confirmed_slot.trim()),
      location: locationBlockHtml(event?.location_address, event?.location_map_url),
    });
    await resend.emails.send({ from: FROM, to: contact.email, subject, html });
  } catch (err) {
    console.error("Private consultation confirmation email error:", err);
  }

  return Response.json({ ok: true });
}
