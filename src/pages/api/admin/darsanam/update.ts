export const prerender = false;

import { resend, FROM } from '@/lib/resend';
import { supabaseAdmin, getSessionUser } from "@/lib/supabase";
import { escapeHtml, renderEmailTemplate } from "@/lib/emailTemplates";
import { formatOrdinalDate, locationBlockHtml } from "@/lib/prasnaSlots";


export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  const user = await getSessionUser(cookies);
  if (!user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  let id: string, confirmed_slot: string, confirmed_date: string | undefined, dakshina_amount: number | undefined,
      resend_email: boolean, payment_method: "online" | "venue" | undefined, currency: string | undefined;
  try {
    ({ id, confirmed_slot, confirmed_date, dakshina_amount, resend_email, payment_method, currency } = await request.json());
  } catch {
    return Response.json({ ok: false, error: "Invalid request body" }, { status: 400 });
  }

  if (!id || !confirmed_slot) {
    return Response.json({ ok: false, error: "id and confirmed_slot are required" }, { status: 400 });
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

  // Block double-booking — same event, same date, same slot, held by someone
  // else whose application isn't in a terminal (freed-up) status.
  const effectiveDate = confirmed_date ?? (app.confirmed_date as string);
  const { data: eventInfo } = await supabaseAdmin
    .from("events").select("category").eq("id", app.event_id).maybeSingle();
  if (effectiveDate && eventInfo?.category !== "satsang") {
    const { data: clash } = await supabaseAdmin
      .from("prasna_applications")
      .select("id, contacts(full_name)")
      .eq("event_id", app.event_id)
      .eq("confirmed_date", effectiveDate)
      .eq("confirmed_slot", confirmed_slot)
      .not("status", "in", "(rejected,cancelled,archived)")
      .neq("id", id)
      .maybeSingle();

    if (clash) {
      const clashName = (clash.contacts as any)?.full_name ?? "another applicant";
      return Response.json({ ok: false, error: `That slot is already taken by ${clashName} for this session.` }, { status: 409 });
    }
  }

  // Fetch existing payment record
  const { data: payment } = await supabaseAdmin
    .from("payments")
    .select("id, amount_paise, payment_status")
    .eq("source_type", "prasna")
    .eq("source_id", String(id))
    .maybeSingle();

  const currentAmountRupees = payment ? payment.amount_paise / 100 : 0;
  const isPaid = payment?.payment_status === "paid";

  if (isPaid && dakshina_amount && dakshina_amount !== currentAmountRupees) {
    return Response.json({ ok: false, error: "Cannot change amount after payment has been received" }, { status: 400 });
  }

  // Update application slot/date
  const { error: updateError } = await supabaseAdmin
    .from("prasna_applications")
    .update({ confirmed_slot, ...(confirmed_date && { confirmed_date }) })
    .eq("id", id);

  if (updateError) {
    return Response.json({ ok: false, error: updateError.message }, { status: 500 });
  }

  // A confirmed "online" application is always already paid (Confirm
  // requires it), so the only edits reachable here involve an unpaid
  // "venue" payment — no payment link to manage either way.
  if (!isPaid && payment && (dakshina_amount || currency || payment_method)) {
    await supabaseAdmin
      .from("payments")
      .update({
        ...(dakshina_amount && { amount_paise: dakshina_amount * 100 }),
        ...(currency && { currency }),
        ...(payment_method && { payment_method }),
      })
      .eq("id", payment.id);
  }

  // Send/resend confirmation email if requested
  if (resend_email) {
    const { data: event } = await supabaseAdmin
      .from("events")
      .select("location_address, location_map_url")
      .eq("id", app.event_id)
      .maybeSingle();
    try {
      const { subject, html } = await renderEmailTemplate("darsanam_confirmation", {
        name: escapeHtml(contact.full_name),
        date: escapeHtml(formatOrdinalDate(confirmed_date ?? (app.confirmed_date as string) ?? "")),
        slot: escapeHtml(confirmed_slot),
        location: locationBlockHtml(event?.location_address, event?.location_map_url),
      });
      await resend.emails.send({ from: FROM, to: contact.email, subject, html });
    } catch (err) {
      console.error("Resend email error:", err);
    }
  }

  return Response.json({ ok: true });
}
