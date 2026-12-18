export const prerender = false;

import { supabaseAdmin, getSessionUser } from "@/lib/supabase";

export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  const user = await getSessionUser(cookies);
  if (!user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  let body: any;
  try { body = await request.json(); }
  catch { return Response.json({ ok: false, error: "Invalid request body" }, { status: 400 }); }

  const { eventId, isActive } = body;
  if (!eventId) return Response.json({ ok: false, error: "eventId is required." }, { status: 400 });

  const { error } = await supabaseAdmin
    .from("events")
    .update({ is_active: isActive })
    .eq("id", eventId);

  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
