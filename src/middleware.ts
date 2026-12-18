import { defineMiddleware } from 'astro:middleware';
import { getSessionUser } from './lib/supabase';

// Gates every /admin/* route behind a valid Supabase session — only
// /admin/login itself stays public. Unlike bhavanisakthipeetam's version of
// this file, there's no locale-prefix rewriting to do here: naagafoundation
// serves admin pages directly from src/pages/admin/ with no i18n involved.
export const onRequest = defineMiddleware(async ({ url, cookies, redirect }, next) => {
  const path = url.pathname;
  const isAdminPath = path === '/admin' || path.startsWith('/admin/');
  if (!isAdminPath || path === '/admin/login') {
    return next();
  }

  const user = await getSessionUser(cookies);
  if (!user) return redirect('/admin/login');

  return next();
});
