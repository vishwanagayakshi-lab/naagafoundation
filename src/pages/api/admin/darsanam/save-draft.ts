export const prerender = false;

import { supabaseAdmin, getSessionUser } from "@/lib/supabase";

// Saves slot/notes on a pending application without changing status or sending email.
export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  const user = await getSessionUser(cookies);
  if (!user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  let body: any;
  try { body = await request.json(); }
  catch { return Response.json({ ok: false, error: "Invalid request body" }, { status: 400 }); }

  const { id } = body;
  if (!id) return Response.json({ ok: false, error: "Missing id" }, { status: 400 });

  // The admin UI always sends confirmed_slot/confirmed_date as explicit
  // keys (null included, to clear one) — checking "!= null" here would
  // silently skip the field whenever it's being cleared, so presence in
  // the body (not nullness) is what decides whether to write it.
  const updates: Record<string, unknown> = {};
  if ("confirmed_slot" in body) updates.confirmed_slot = body.confirmed_slot;
  if ("confirmed_date" in body) updates.confirmed_date = body.confirmed_date;
  if (body.practitioner_notes != null) updates.practitioner_notes = body.practitioner_notes;

  const { error } = await supabaseAdmin
    .from("prasna_applications")
    .update(updates)
    .eq("id", id);

  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
