export const prerender = false;

import type { APIContext } from "astro";

export async function POST({ cookies, redirect }: APIContext) {
  cookies.delete("sb-access-token", { path: "/" });
  cookies.delete("sb-refresh-token", { path: "/" });
  cookies.delete("sb-user-display", { path: "/" });
  return redirect("/admin/login");
}
