export const prerender = false;

import type { APIContext } from "astro";

export async function POST({ request, cookies }: APIContext) {
  let access_token: string, refresh_token: string, name: string, email: string;
  try {
    ({ access_token, refresh_token, name = "", email = "" } = await request.json());
  } catch {
    return Response.json({ ok: false, error: "Invalid body" }, { status: 400 });
  }

  if (!access_token || !refresh_token) {
    return Response.json({ ok: false, error: "Missing tokens" }, { status: 400 });
  }

  const secure = { httpOnly: true,  secure: true, sameSite: "lax" as const, path: "/" };
  const open   = { httpOnly: false, secure: true, sameSite: "lax" as const, path: "/" };

  cookies.set("sb-access-token",  access_token,  { ...secure, maxAge: 60 * 60 });
  cookies.set("sb-refresh-token", refresh_token, { ...secure, maxAge: 60 * 60 * 24 * 30 });

  // Readable display cookie — lets prerendered pages show user info client-side
  const display = name || email.split("@")[0] || "";
  if (display) {
    cookies.set("sb-user-display", display, { ...open, maxAge: 60 * 60 * 24 * 30 });
  }

  return Response.json({ ok: true });
}
