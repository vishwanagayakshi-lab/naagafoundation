export const prerender = false;

import { supabaseAdmin, getSessionUser } from "@/lib/supabase";

// Used to lazily populate the per-day slot config when the Events edit
// modal opens, rather than bloating the initial events list fetch.
export async function GET({ url, cookies }: { url: URL; cookies: any }) {
  const user = await getSessionUser(cookies);
  if (!user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  const eventId = url.searchParams.get("event_id");
  if (!eventId) return Response.json({ ok: false, error: "event_id is required" }, { status: 400 });

  const { data: days, error } = await supabaseAdmin
    .from("prasna_event_days")
    .select("session_date, start_time, end_time")
    .eq("event_id", eventId)
    .order("session_date", { ascending: true });

  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  return Response.json({ ok: true, days: days ?? [] });
}
