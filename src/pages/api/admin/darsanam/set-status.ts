export const prerender = false;

import { supabaseAdmin, getSessionUser } from "@/lib/supabase";

// Manual status override for the admin dropdown — deliberately restricted to
// statuses with no side effects. "confirmed" is excluded: it requires a slot,
// amount and payment method and triggers the confirmation email, so it stays
// behind the dedicated Confirm flow rather than this blind switch.
const ALLOWED = ["pending", "approved", "rejected", "cancelled"];

export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  const user = await getSessionUser(cookies);
  if (!user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  let id: string, status: string;
  try {
    ({ id, status } = await request.json());
  } catch {
    return Response.json({ ok: false, error: "Invalid request body" }, { status: 400 });
  }

  if (!id || !status) return Response.json({ ok: false, error: "id and status are required" }, { status: 400 });
  if (!ALLOWED.includes(status)) {
    return Response.json({ ok: false, error: `status must be one of: ${ALLOWED.join(", ")}` }, { status: 400 });
  }

  const { data: payment } = await supabaseAdmin
    .from("payments")
    .select("payment_status")
    .eq("source_type", "prasna")
    .eq("source_id", String(id))
    .maybeSingle();

  if (payment?.payment_status === "paid") {
    return Response.json({ ok: false, error: "Cannot change status after payment has been received" }, { status: 400 });
  }

  const { error } = await supabaseAdmin
    .from("prasna_applications")
    .update({ status })
    .eq("id", id);

  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
