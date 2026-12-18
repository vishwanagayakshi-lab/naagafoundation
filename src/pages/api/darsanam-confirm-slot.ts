export const prerender = false;

import { supabaseAdmin } from '@/lib/supabase';

// Public — devotee picks their preferred day/time after an admin has
// approved their Athmeeya Darsanam application and requested payment.
// `token` is prasna_applications.participants_token, not its bigint id
// (trivially enumerable, so never exposed in a public link).
//
// Once set, preferred_date/preferred_slot are a real lock — this endpoint
// will never overwrite them again once populated; only an admin override
// can change them after that. First-time locking is checked for a clash
// against every other non-terminal application for the same event, with
// the DB's own partial unique index (see migration 002) as the final
// race-condition guard underneath.
export async function POST({ request }: { request: Request }) {
  let token: string, preferred_date: string | null | undefined, preferred_slot: string | null | undefined;
  try {
    ({ token, preferred_date, preferred_slot } = await request.json());
  } catch {
    return Response.json({ ok: false, error: 'Invalid request body' }, { status: 400 });
  }

  if (!token || !preferred_date || !preferred_slot) {
    return Response.json({ ok: false, error: 'token, preferred_date and preferred_slot are required' }, { status: 400 });
  }

  const { data: app, error: appError } = await supabaseAdmin
    .from('prasna_applications')
    .select('id, event_id, preferred_date, preferred_slot')
    .eq('participants_token', token)
    .maybeSingle();

  if (appError) console.error('Darsanam confirm-slot — application lookup error:', appError.message);
  if (appError || !app) {
    return Response.json({ ok: false, error: 'Application not found' }, { status: 404 });
  }

  if (app.preferred_slot) {
    return Response.json({ ok: false, error: 'A time has already been locked in for this application. Please contact us directly to change it.' }, { status: 409 });
  }

  const { data: clash } = await supabaseAdmin
    .from('prasna_applications')
    .select('id')
    .eq('event_id', app.event_id)
    .eq('preferred_date', preferred_date)
    .eq('preferred_slot', preferred_slot)
    .not('status', 'in', '(rejected,cancelled,archived)')
    .neq('id', app.id)
    .maybeSingle();

  if (clash) {
    return Response.json({ ok: false, error: 'That time has just been taken by someone else — please choose another option.' }, { status: 409 });
  }

  const { error: updateError } = await supabaseAdmin
    .from('prasna_applications')
    .update({ preferred_date, preferred_slot })
    .eq('id', app.id);

  if (updateError) {
    // 23505 = the unique index caught a race the clash-check above missed.
    const message = updateError.code === '23505'
      ? 'That time has just been taken by someone else — please choose another option.'
      : 'Failed to save your time preference.';
    return Response.json({ ok: false, error: message }, { status: updateError.code === '23505' ? 409 : 500 });
  }

  return Response.json({ ok: true });
}
