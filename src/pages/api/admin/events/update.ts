export const prerender = false;

import { supabaseAdmin, getSessionUser } from "@/lib/supabase";

type DaySlot = { session_date: string; start_time: string | null; end_time: string | null };

export async function PUT({ request, cookies }: { request: Request; cookies: any }) {
  const user = await getSessionUser(cookies);
  if (!user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  let body: any;
  try { body = await request.json(); }
  catch { return Response.json({ ok: false, error: "Invalid request body" }, { status: 400 }); }

  const { id, name, description, event_date, event_end_date, event_time, event_end_time, capacity, dakshina_paise, currency, location, location_address, location_map_url, category, day_slots, in_person, online } = body;
  if (!id)         return Response.json({ ok: false, error: "Missing id" }, { status: 400 });
  if (!name?.trim()) return Response.json({ ok: false, error: "Event name is required." }, { status: 400 });

  const { data: event, error } = await supabaseAdmin
    .from("events")
    .update({
      name:           name.trim(),
      description:    description    ?? null,
      event_date:     event_date     ?? null,
      event_end_date: event_end_date || null,
      event_time:     event_time     ?? null,
      event_end_time: event_end_time ?? null,
      capacity:       capacity       ?? null,
      dakshina_paise: dakshina_paise ?? 0,
      currency:       currency       || "INR",
      location:       location       ?? null,
      location_address: location_address ?? null,
      location_map_url: location_map_url ?? null,
      category:       ["darsanam", "satsang"].includes(category) ? category : "general",
      in_person:      in_person ?? true,
      online:         online ?? false,
    })
    .eq("id", id)
    .select()
    .single();

  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });

  // Replace the day-slot set wholesale — simplest correct approach for a
  // handful of rows per event. Doesn't affect applications that already
  // locked in a preferred_date/preferred_slot (no FK between them), only
  // what's offered to devotees going forward.
  const { error: deleteError } = await supabaseAdmin.from("prasna_event_days").delete().eq("event_id", id);
  if (deleteError) {
    console.error("Event day-slots delete error:", deleteError.message);
    return Response.json({ ok: true, event, daySlotsError: deleteError.message });
  }
  const rows: DaySlot[] = Array.isArray(day_slots) ? day_slots : [];
  const toInsert = rows.filter(d => d.start_time && d.end_time);
  if (toInsert.length > 0) {
    const { error: daySlotsError } = await supabaseAdmin
      .from("prasna_event_days")
      .insert(toInsert.map(d => ({ event_id: id, ...d })));
    if (daySlotsError) {
      console.error("Event day-slots update error:", daySlotsError.message);
      return Response.json({ ok: true, event, daySlotsError: daySlotsError.message });
    }
  }

  return Response.json({ ok: true, event });
}
