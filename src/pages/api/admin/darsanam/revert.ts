export const prerender = false;

import { supabaseAdmin, getSessionUser } from "@/lib/supabase";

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

  // Block revert if payment already received
  const { data: payment } = await supabaseAdmin
    .from("payments")
    .select("payment_status")
    .eq("source_type", "prasna")
    .eq("source_id", String(id))
    .maybeSingle();

  if (payment?.payment_status === "paid") {
    return Response.json({ ok: false, error: "Cannot revert after payment has been received" }, { status: 400 });
  }

  const { error: appError } = await supabaseAdmin
    .from("prasna_applications")
    .update({ status: "pending", confirmed_slot: null, confirmed_date: null })
    .eq("id", id);

  if (appError) return Response.json({ ok: false, error: appError.message }, { status: 500 });

  // Clear payment link info if a payment record exists
  if (payment) {
    await supabaseAdmin
      .from("payments")
      .update({ payment_status: "unpaid", payment_link: null, payment_link_id: null })
      .eq("source_type", "prasna")
      .eq("source_id", String(id));
  }

  return Response.json({ ok: true });
}
