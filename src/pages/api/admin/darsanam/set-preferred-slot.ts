export const prerender = false;

import { supabaseAdmin, getSessionUser } from "@/lib/supabase";

// The devotee's preferred_date/preferred_slot is a real lock once set via
// the public confirm page — that endpoint refuses to change it again. This
// is the only way to change it after that: admin only. Still enforces the
// same no-double-booking rule (a different application can't hold the same
// event/day/slot), and can also clear it (pass slot: null) to free it up.
export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  const user = await getSessionUser(cookies);
  if (!user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  let body: any;
  try { body = await request.json(); }
  catch { return Response.json({ ok: false, error: "Invalid request body" }, { status: 400 }); }

  const { id, preferred_date, preferred_slot } = body;
  if (!id) return Response.json({ ok: false, error: "id is required" }, { status: 400 });

  const { data: app, error: fetchError } = await supabaseAdmin
    .from("prasna_applications")
    .select("event_id")
    .eq("id", id)
    .single();
  if (fetchError || !app) return Response.json({ ok: false, error: "Application not found" }, { status: 404 });

  if (preferred_date && preferred_slot) {
    const { data: clash } = await supabaseAdmin
      .from("prasna_applications")
      .select("id, contacts(full_name)")
      .eq("event_id", app.event_id)
      .eq("preferred_date", preferred_date)
      .eq("preferred_slot", preferred_slot)
      .not("status", "in", "(rejected,cancelled,archived)")
      .neq("id", id)
      .maybeSingle();

    if (clash) {
      const clashName = (clash.contacts as any)?.full_name ?? "another applicant";
      return Response.json({ ok: false, error: `That time is already held by ${clashName}.` }, { status: 409 });
    }
  }

  const { error } = await supabaseAdmin
    .from("prasna_applications")
    .update({ preferred_date: preferred_date || null, preferred_slot: preferred_slot || null })
    .eq("id", id);

  if (error) {
    return Response.json({
      ok: false,
      error: error.code === "23505" ? "That time is already held by someone else." : error.message,
    }, { status: error.code === "23505" ? 409 : 500 });
  }

  return Response.json({ ok: true });
}
