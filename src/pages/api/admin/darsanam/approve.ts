export const prerender = false;

import { supabaseAdmin, getSessionUser } from "@/lib/supabase";

// Marks an application as verbally/internally approved without sending the
// confirmation email or creating a payment link — used when Ambotti
// Thampuran has agreed a slot with the devotee but it's too early to notify
// them (the email/payment link should go out closer to the session date,
// via Confirm).
export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  const user = await getSessionUser(cookies);
  if (!user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  let body: any;
  try { body = await request.json(); }
  catch { return Response.json({ ok: false, error: "Invalid request body" }, { status: 400 }); }

  const { id } = body;
  if (!id) return Response.json({ ok: false, error: "Missing id" }, { status: 400 });

  // Same "!= null" trap as save-draft.ts: the admin UI always sends these
  // as explicit keys (null included, to clear one), so presence in the
  // body — not nullness — decides whether to write it.
  const updates: Record<string, unknown> = { status: "approved" };
  if ("confirmed_slot" in body) updates.confirmed_slot = body.confirmed_slot;
  if ("confirmed_date" in body) updates.confirmed_date = body.confirmed_date;

  const { error } = await supabaseAdmin
    .from("prasna_applications")
    .update(updates)
    .eq("id", id);

  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
