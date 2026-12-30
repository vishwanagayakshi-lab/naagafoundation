export const prerender = false;

import { supabaseAdmin, getSessionUser } from '@/lib/supabase';
import { loadPoojaLists } from '@/lib/poojaLists';

// Deletes a saved list. A built-in list goes back to its original version instead.
export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  if (!(await getSessionUser(cookies))) return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401 });

  const body = await request.json().catch(() => null);
  if (typeof body?.id !== 'string' || !body.id) return Response.json({ ok: false, error: 'Missing list' }, { status: 400 });

  const { error } = await supabaseAdmin.from('pooja_lists').delete().eq('id', body.id);
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  const { lists } = await loadPoojaLists();
  return Response.json({ ok: true, list: lists.find((l) => l.id === body.id) ?? null });
}
