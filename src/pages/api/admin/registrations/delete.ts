export const prerender = false;

import { supabaseAdmin, getSessionUser } from "@/lib/supabase";

export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  const user = await getSessionUser(cookies);
  if (!user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  let ids: string[];
  try {
    ({ ids } = await request.json());
  } catch {
    return Response.json({ ok: false, error: "Invalid request body" }, { status: 400 });
  }
  if (!Array.isArray(ids) || ids.length === 0) {
    return Response.json({ ok: false, error: "ids must be a non-empty array" }, { status: 400 });
  }

  const { error } = await supabaseAdmin
    .from("event_registrations")
    .update({ deleted_at: new Date().toISOString() })
    .in("id", ids);

  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
