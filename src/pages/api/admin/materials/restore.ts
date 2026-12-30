export const prerender = false;

import { supabaseAdmin, getSessionUser } from '@/lib/supabase';
import { builtInMaterial } from '@/lib/materials';

// Drops the admin's edits to a built-in item, bringing back the original.
// Items added by the admin are hidden rather than deleted, so they are refused here.
export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  if (!(await getSessionUser(cookies))) return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401 });

  const body = await request.json().catch(() => null);
  const item = builtInMaterial(body?.id);
  if (!item) return Response.json({ ok: false, error: 'This item has no original to restore.' }, { status: 400 });

  const { error } = await supabaseAdmin.from('pooja_materials').delete().eq('id', item.id);
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  return Response.json({ ok: true, item });
}
