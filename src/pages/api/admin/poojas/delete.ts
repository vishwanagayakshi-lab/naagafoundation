export const prerender = false;

import { supabaseAdmin, getSessionUser } from '@/lib/supabase';
import { builtInPooja } from '@/lib/poojas';

// Deletes an added pooja. A built-in pooja goes back to its original text instead.
export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  if (!(await getSessionUser(cookies))) return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401 });

  const body = await request.json().catch(() => null);
  if (typeof body?.id !== 'string' || !body.id) return Response.json({ ok: false, error: 'Missing pooja' }, { status: 400 });

  const { error } = await supabaseAdmin.from('poojas').delete().eq('id', body.id);
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  return Response.json({ ok: true, pooja: builtInPooja(body.id) });
}
