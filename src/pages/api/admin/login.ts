export const prerender = false;

import { supabase } from '@/lib/supabase';

export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  let email: string, password: string;
  try {
    ({ email, password } = await request.json());
  } catch {
    return Response.json({ ok: false, error: 'Invalid request body' }, { status: 400 });
  }

  if (!email || !password) {
    return Response.json({ ok: false, error: 'Email and password are required' }, { status: 400 });
  }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data.session) {
    console.error('[admin/login] Supabase error:', error?.message, error?.status, error?.code);
    return Response.json({ ok: false, error: error?.message ?? 'No session returned' }, { status: 401 });
  }

  const cookieOpts = { httpOnly: true, secure: true, sameSite: 'lax' as const, path: '/' };
  cookies.set('sb-access-token', data.session.access_token, { ...cookieOpts, maxAge: 60 * 60 });
  cookies.set('sb-refresh-token', data.session.refresh_token, { ...cookieOpts, maxAge: 60 * 60 * 24 * 30 });

  return Response.json({ ok: true });
}
