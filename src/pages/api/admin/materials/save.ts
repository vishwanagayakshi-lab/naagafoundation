export const prerender = false;

import { supabaseAdmin, getSessionUser } from '@/lib/supabase';
import { toRow, fromRow, LAST_BUILT_IN_ID } from '@/lib/materials';

// Saves one material. With an id it replaces that item; without one it adds a new item.
export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  if (!(await getSessionUser(cookies))) return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401 });

  let body: any;
  try { body = await request.json(); }
  catch { return Response.json({ ok: false, error: 'Invalid request body' }, { status: 400 }); }

  const { row, error: invalid } = toRow(body);
  if (!row) return Response.json({ ok: false, error: invalid }, { status: 400 });

  if (body.id != null) {
    if (!Number.isInteger(body.id) || body.id < 1) return Response.json({ ok: false, error: 'Invalid item' }, { status: 400 });
    const { data, error } = await supabaseAdmin.from('pooja_materials').upsert({ id: body.id, ...row }).select().single();
    if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
    return Response.json({ ok: true, item: fromRow(data) });
  }

  // New item: take the next number. Retry if someone else took it in the same moment.
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: last, error: readError } = await supabaseAdmin
      .from('pooja_materials').select('id').order('id', { ascending: false }).limit(1).maybeSingle();
    if (readError) return Response.json({ ok: false, error: readError.message }, { status: 500 });
    const id = Math.max(LAST_BUILT_IN_ID, last?.id ?? 0) + 1;
    const { data, error } = await supabaseAdmin.from('pooja_materials').insert({ id, ...row }).select().single();
    if (!error) return Response.json({ ok: true, item: fromRow(data) });
    if (error.code !== '23505') return Response.json({ ok: false, error: error.message }, { status: 500 });
  }
  return Response.json({ ok: false, error: 'Could not add the item. Please try again.' }, { status: 409 });
}
