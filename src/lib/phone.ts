// Canonical phone format for every phone number stored anywhere in the DB
// (contacts.phone, event_registrations.phone, tripti_appointments.whatsapp):
// digits only, with an optional leading "+" for the country code — no
// spaces, dashes, or parentheses. Length 8–14 characters total, matching
// Razorpay's own Payment Link API constraint on its `contact` field
// (confirmed Oct 2026: a number like "+91 97171 74790" — 17 characters —
// was rejected with "contact: the length must be between 8 and 14").
//
// Enforced at every point a phone number is collected or edited (public
// forms, admin CRM), not just where it's later sent to Razorpay, so a
// number that would break payment-link creation can never reach the DB in
// the first place — "all works or none works."
export function sanitizePhone(phone: string | null | undefined): string {
  return (phone || "").replace(/[^\d+]/g, "");
}

export function isValidPhone(phone: string | null | undefined): boolean {
  const cleaned = sanitizePhone(phone);
  return /^\+?\d+$/.test(cleaned) && cleaned.length >= 8 && cleaned.length <= 14;
}
