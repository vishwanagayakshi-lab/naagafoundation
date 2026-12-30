export const prerender = false;

import { supabaseAdmin, getSessionUser } from '@/lib/supabase';
import { builtInPooja, poojaFromRow, slugOf, toPoojaRow } from '@/lib/poojas';

// Saves a pooja. With an id it replaces that pooja; without one it adds a new pooja.
export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  if (!(await getSessionUser(cookies))) return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401 });

  let body: any;
  try { body = await request.json(); }
  catch { return Response.json({ ok: false, error: 'Invalid request body' }, { status: 400 }); }

  const { row, error: invalid } = toPoojaRow(body);
  if (!row) return Response.json({ ok: false, error: invalid }, { status: 400 });

  if (body.id != null) {
    if (!/^[\w-]{1,40}$/.test(String(body.id))) return Response.json({ ok: false, error: 'Invalid pooja' }, { status: 400 });
    const { data, error } = await supabaseAdmin.from('poojas').upsert({ id: body.id, ...row }).select().single();
    if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
    // Its saved materials list, if any, carries the same name.
    const { error: listError } = await supabaseAdmin.from('pooja_lists')
      .update({ name_en: row.name_en, name_ml: row.name_ml }).eq('id', body.id);
    if (listError) console.error('poojas/save: could not rename the materials list —', listError.message);
    return Response.json({ ok: true, pooja: poojaFromRow(data) });
  }

  const slug = slugOf(row.name_en as string);
  for (let n = 1; n <= 20; n++) {
    const id = n === 1 ? slug : `${slug}-${n}`;
    if (builtInPooja(id)) continue;
    const { data, error } = await supabaseAdmin.from('poojas').insert({ id, ...row }).select().single();
    if (!error) return Response.json({ ok: true, pooja: poojaFromRow(data) });
    if (error.code !== '23505') return Response.json({ ok: false, error: error.message }, { status: 500 });
  }
  return Response.json({ ok: false, error: 'Several poojas already have this name. Choose a different English name.' }, { status: 409 });
}
