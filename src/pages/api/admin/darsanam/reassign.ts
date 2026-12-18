export const prerender = false;

import { supabaseAdmin, getSessionUser } from "@/lib/supabase";

export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  const user = await getSessionUser(cookies);
  if (!user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  let body: any;
  try { body = await request.json(); }
  catch { return Response.json({ ok: false, error: "Invalid request body" }, { status: 400 }); }

  // event_id is the normal path (admin picked a real event from the
  // dropdown) — preferred_dates is resolved from that event's current name.
  // A bare preferred_dates with no event_id is only reachable from the
  // free-text fallback shown when there are literally zero Darsanam events
  // to pick from — no real event to link, so it stays an unlinked label.
  const { id, event_id, preferred_dates: rawPreferredDates } = body;
  if (!id || (!event_id && !rawPreferredDates?.trim())) {
    return Response.json({ ok: false, error: "id and event_id (or preferred_dates) are required" }, { status: 400 });
  }

  const { data: app, error: fetchError } = await supabaseAdmin
    .from("prasna_applications")
    .select("status, event_id")
    .eq("id", id)
    .single();
  if (fetchError || !app) return Response.json({ ok: false, error: "Application not found" }, { status: 404 });

  let preferred_dates = rawPreferredDates?.trim();
  if (event_id) {
    const { data: event, error: eventError } = await supabaseAdmin
      .from("events")
      .select("name")
      .eq("id", event_id)
      .single();
    if (eventError || !event) return Response.json({ ok: false, error: "Event not found" }, { status: 404 });
    preferred_dates = event.name;
  }

  const isActuallyMoving = event_id ? event_id !== app.event_id : true;

  // Moving to a different session invalidates any slot already agreed for
  // the old one — a confirmed_slot/confirmed_date left in place would carry
  // over into the new session unchecked for a clash there. Same rule as
  // cancel/revert/delete: once paid, block rather than risk touching a
  // financial record — admin should cancel/refund and start over instead.
  if (isActuallyMoving) {
    const { data: payment } = await supabaseAdmin
      .from("payments")
      .select("payment_status")
      .eq("source_type", "prasna")
      .eq("source_id", String(id))
      .maybeSingle();

    if (payment?.payment_status === "paid") {
      return Response.json({ ok: false, error: "Cannot move a session after payment has been received." }, { status: 400 });
    }
  }

  const wasConfirmed = app.status === "confirmed";

  const { error } = await supabaseAdmin
    .from("prasna_applications")
    .update({
      event_id: event_id ?? null,
      preferred_dates,
      confirmed_slot: null,
      confirmed_date: null,
      ...(wasConfirmed && { status: "approved" }),
    })
    .eq("id", id);

  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  return Response.json({ ok: true, statusChanged: wasConfirmed });
}
