export const prerender = false;

import type { APIContext } from "astro";
import { getSessionUser, supabaseAdmin } from "@/lib/supabase";
import { isValidPhone, sanitizePhone } from "@/lib/phone";

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function PUT({ request, cookies }: APIContext) {
  const user = await getSessionUser(cookies);
  if (!user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  let body: any;
  try { body = await request.json(); }
  catch { return Response.json({ ok: false, error: "Invalid body" }, { status: 400 }); }

  const { id, full_name, email, phone, city, nakshatra, preferred_language } = body;
  if (!id) return Response.json({ ok: false, error: "Missing id" }, { status: 400 });

  let normalizedEmail: string | undefined;
  if (email != null) {
    normalizedEmail = String(email).trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      return Response.json({ ok: false, error: "Please enter a valid email address." }, { status: 400 });
    }
    // contacts.email is unique (every public form upserts by it) — check for
    // a collision with a DIFFERENT contact before writing, so this fails
    // with a clear message instead of a raw DB constraint error.
    const { data: clash } = await supabaseAdmin
      .from("contacts")
      .select("id, full_name")
      .eq("email", normalizedEmail)
      .neq("id", id)
      .maybeSingle();
    if (clash) {
      return Response.json({ ok: false, error: `That email is already used by another contact (${clash.full_name}).` }, { status: 409 });
    }
  }

  // Same canonical format enforced everywhere a phone number is collected
  // or edited (see @/lib/phone) — catches a bad number here instead of at
  // Razorpay payment-link creation time.
  let normalizedPhone: string | undefined;
  if (phone != null) {
    normalizedPhone = sanitizePhone(phone);
    if (!isValidPhone(normalizedPhone)) {
      return Response.json({ ok: false, error: "Please enter a valid phone number with country code." }, { status: 400 });
    }
  }

  const { error } = await supabaseAdmin
    .from("contacts")
    .update({
      ...(full_name          != null && { full_name }),
      ...(normalizedEmail    != null && { email: normalizedEmail }),
      ...(normalizedPhone    != null && { phone: normalizedPhone }),
      ...(city               != null && { city }),
      ...(nakshatra          != null && { nakshatra }),
      ...(preferred_language != null && { preferred_language }),
    })
    .eq("id", id);

  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
