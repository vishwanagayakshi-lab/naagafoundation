export const prerender = false;

import { supabaseAdmin, getSessionUser } from "@/lib/supabase";

// Cancels an approved/confirmed application (the devotee backed out, or plans
// changed) — distinct from Reject, which is for declining a still-pending
// application. No email is sent. Blocked once payment has been received —
// same rule as revert, since that needs a manual refund first.
export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  const user = await getSessionUser(cookies);
  if (!user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  let id: string;
  try {
    ({ id } = await request.json());
  } catch {
    return Response.json({ ok: false, error: "Invalid request body" }, { status: 400 });
  }

  if (!id) return Response.json({ ok: false, error: "id is required" }, { status: 400 });

  const { data: payment } = await supabaseAdmin
    .from("payments")
    .select("payment_status")
    .eq("source_type", "prasna")
    .eq("source_id", String(id))
    .maybeSingle();

  if (payment?.payment_status === "paid") {
    return Response.json({ ok: false, error: "Cannot cancel after payment has been received" }, { status: 400 });
  }

  const { error } = await supabaseAdmin
    .from("prasna_applications")
    .update({ status: "cancelled" })
    .eq("id", id);

  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
