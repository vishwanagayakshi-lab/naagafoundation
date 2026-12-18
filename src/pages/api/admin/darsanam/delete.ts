export const prerender = false;

import { supabaseAdmin, getSessionUser } from "@/lib/supabase";

const CONFIRM_CODE = "0000";

// Permanent delete — unlike archive.ts (soft, status='archived', recoverable),
// this actually removes the row and everything hanging off it. Gated behind
// a confirmation code (checked here too, not just in the UI) since there's
// no undo. Cleans up in FK-dependency order: prasna_participants → payments
// → the application itself, so nothing is left orphaned or blocks the
// delete on a constraint.
export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  const user = await getSessionUser(cookies);
  if (!user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  let body: any;
  try { body = await request.json(); }
  catch { return Response.json({ ok: false, error: "Invalid request body" }, { status: 400 }); }

  const { id, confirm_code } = body;
  if (!id) return Response.json({ ok: false, error: "Missing id" }, { status: 400 });
  if (confirm_code !== CONFIRM_CODE) {
    return Response.json({ ok: false, error: "Incorrect confirmation code." }, { status: 400 });
  }

  // No payment-status block here, unlike cancel/revert/update's amount-lock
  // — the confirmation code above *is* the override: entering it deletes
  // the application and its payment record regardless of payment status,
  // permanently and with no receipt trail left behind. This is intentional
  // per explicit instruction — Archive remains the non-destructive option
  // for a paid record if that's ever wanted instead.
  await supabaseAdmin.from("prasna_participants").delete().eq("prasna_application_id", id);
  await supabaseAdmin.from("payments").delete().eq("source_type", "prasna").eq("source_id", String(id));

  const { error } = await supabaseAdmin.from("prasna_applications").delete().eq("id", id);
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });

  return Response.json({ ok: true });
}
