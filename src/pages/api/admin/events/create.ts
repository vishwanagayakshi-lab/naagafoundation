export const prerender = false;

import { supabaseAdmin, getSessionUser } from "@/lib/supabase";

type DaySlot = { session_date: string; start_time: string | null; end_time: string | null };

export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  const user = await getSessionUser(cookies);
  if (!user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  let body: any;
  try { body = await request.json(); }
  catch { return Response.json({ ok: false, error: "Invalid request body" }, { status: 400 }); }

  const { name, description, event_date, event_end_date, event_time, event_end_time, capacity, dakshina_paise, currency, location, location_address, location_map_url, category, day_slots, in_person, online } = body;
  if (!name?.trim()) return Response.json({ ok: false, error: "Event name is required." }, { status: 400 });

  const { data: event, error } = await supabaseAdmin
    .from("events")
    .insert({
      name: name.trim(),
      description: description ?? null,
      event_date:     event_date     ?? null,
      event_end_date: event_end_date || null,
      event_time:  event_time  ?? null,
      event_end_time: event_end_time ?? null,
      capacity:    capacity    ?? null,
      dakshina_paise: dakshina_paise ?? 0,
      currency:    currency    || "INR",
      location:    location    ?? null,
      location_address: location_address ?? null,
      location_map_url: location_map_url ?? null,
      category:    ["darsanam", "satsang"].includes(category) ? category : "general",
      in_person:   in_person ?? true,
      online:      online ?? false,
    })
    .select()
    .single();

  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });

  // Per-day slot choices — only rows where at least one slot is actually
  // set are worth keeping (an empty row per day would just be clutter).
  const rows: DaySlot[] = Array.isArray(day_slots) ? day_slots : [];
  const toInsert = rows.filter(d => d.start_time && d.end_time);
  if (toInsert.length > 0) {
    const { error: daySlotsError } = await supabaseAdmin
      .from("prasna_event_days")
      .insert(toInsert.map(d => ({ event_id: event.id, ...d })));
    if (daySlotsError) {
      console.error("Event day-slots insert error:", daySlotsError.message);
      // The event itself was created — don't roll that back over this —
      // but surface it rather than silently dropping the day-slot config.
      return Response.json({ ok: true, event, daySlotsError: daySlotsError.message });
    }
  }

  return Response.json({ ok: true, event });
}
