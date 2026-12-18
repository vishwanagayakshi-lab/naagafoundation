export const prerender = false;

import { supabaseAdmin, getSessionUser } from "@/lib/supabase";

export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  const user = await getSessionUser(cookies);
  if (!user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  let body: any;
  try { body = await request.json(); }
  catch { return Response.json({ ok: false, error: "Invalid request body" }, { status: 400 }); }

  // Accepts either a single `id` (existing per-row Archive button) or a bulk `ids` array
  // (multi-select Archive Selected bar).
  const ids: string[] = Array.isArray(body.ids) ? body.ids : (body.id ? [body.id] : []);
  if (ids.length === 0) return Response.json({ ok: false, error: "Missing id(s)" }, { status: 400 });

  const { error } = await supabaseAdmin
    .from("prasna_applications")
    .update({ status: "archived" })
    .in("id", ids);

  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
