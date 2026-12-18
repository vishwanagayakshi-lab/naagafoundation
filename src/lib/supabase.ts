import { createClient } from '@supabase/supabase-js';
import type { AstroCookies } from 'astro';
import ws from 'ws';

const supabaseUrl = import.meta.env.SUPABASE_URL;
const supabaseAnonKey = import.meta.env.SUPABASE_ANON_KEY;
const supabaseServiceKey = import.meta.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl) throw new Error('Missing env var: SUPABASE_URL');
if (!supabaseAnonKey) throw new Error('Missing env var: SUPABASE_ANON_KEY');
if (!supabaseServiceKey) throw new Error('Missing env var: SUPABASE_SERVICE_ROLE_KEY');

const realtimeOpts = { transport: ws as unknown as typeof WebSocket };

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  realtime: realtimeOpts,
});

// Service-role client — bypasses RLS. Never expose to the browser.
export const supabaseAdmin = createClient(
  supabaseUrl,
  supabaseServiceKey,
  { auth: { autoRefreshToken: false, persistSession: false }, realtime: realtimeOpts }
);

export const getSupabase = (cookies: AstroCookies) => {
  const accessToken = cookies.get('sb-access-token');
  const refreshToken = cookies.get('sb-refresh-token');

  const client = createClient(supabaseUrl, supabaseAnonKey, { realtime: realtimeOpts });

  if (accessToken && refreshToken) {
    client.auth.setSession({
      refresh_token: refreshToken.value,
      access_token: accessToken.value,
    });
  }

  return client;
};

// Validates session cookies and returns the authenticated user, or null.
// Also silently refreshes the access-token cookie when it has expired but the
// refresh token is still valid (common after the 1-hour access-token maxAge).
export async function getSessionUser(cookies: AstroCookies) {
  const accessToken  = cookies.get('sb-access-token')?.value;
  const refreshToken = cookies.get('sb-refresh-token')?.value;
  if (!refreshToken) return null;

  const client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    realtime: realtimeOpts,
  });

  let session;
  if (accessToken) {
    const { data, error } = await client.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (error || !data.session) return null;
    session = data.session;
  } else {
    // Access token cookie expired — use refresh token to mint a new session.
    const { data, error } = await client.auth.refreshSession({ refresh_token: refreshToken });
    if (error || !data.session) return null;
    session = data.session;
  }

  // Persist the (possibly refreshed) access token so the next request doesn't
  // need to hit Supabase again within the same 1-hour window. getSessionUser
  // is often called from nested components (e.g. navbar.astro) rather than a
  // page's own frontmatter, so by this point Astro may have already started
  // streaming the response — cookies.set() then throws ResponseSentError.
  // That's fine to swallow: the session itself is still valid for this
  // request, and the cookie will simply refresh again on a future request.
  if (session.access_token !== accessToken) {
    try {
      cookies.set('sb-access-token', session.access_token, {
        httpOnly: true, secure: true, sameSite: 'lax', path: '/',
        maxAge: 60 * 60,
      });
    } catch (e) {
      console.warn('getSessionUser: could not refresh access-token cookie (response already streaming):', e);
    }
  }

  return session.user;
}
