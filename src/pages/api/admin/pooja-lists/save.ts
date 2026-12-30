export const prerender = false;

import { supabaseAdmin, getSessionUser } from '@/lib/supabase';
import { toListRow, listFromRow } from '@/lib/poojaLists';

// Saves a pooja list. With an id it replaces that list; without one it creates a new list.
export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  if (!(await getSessionUser(cookies))) return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401 });

  let body: any;
  try { body = await request.json(); }
  catch { return Response.json({ ok: false, error: 'Invalid request body' }, { status: 400 }); }

  const { row, error: invalid } = toListRow(body);
  if (!row) return Response.json({ ok: false, error: invalid }, { status: 400 });
  if (body.id != null && !/^[\w-]{1,40}$/.test(String(body.id))) return Response.json({ ok: false, error: 'Invalid list' }, { status: 400 });

  // Short id: it appears in shared links.
  const id = body.id ?? crypto.randomUUID().slice(0, 8);
  const table = supabaseAdmin.from('pooja_lists');
  const { data, error } = await (body.id != null ? table.upsert({ id, ...row }) : table.insert({ id, ...row })).select().single();
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  return Response.json({ ok: true, list: listFromRow(data) });
}
