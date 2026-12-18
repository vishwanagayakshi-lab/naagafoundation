import darsanamConfirmationHtml from "../emails/darsanam-confirmation.html?raw";
import darsanamPaymentRequestHtml from "../emails/darsanam-payment-request.html?raw";
import consultationConfirmationHtml from "../emails/consultation-confirmation.html?raw";
import consultationPaymentRequestHtml from "../emails/consultation-payment-request.html?raw";

// Naaga Foundation keeps these templates in code only (no admin "configuration"
// screen to edit them from, unlike the bhavanisakthipeetam backend this was
// ported from) — edit the .html files in src/emails/ directly.
// Tokens: {{name}}, {{date}}, {{slot}}, {{location}}.
export const DEFAULT_DARSANAM_CONFIRMATION = {
  subject: "Your Athmeeya Darsanam with Ambotti Thampuran — Naaga Foundation",
  html: darsanamConfirmationHtml,
};

// Sent right after an application is approved, before a specific time slot is
// assigned — its one CTA goes to the participants page, which captures the
// preferred slot FIRST, then shows the actual "Pay Now" button once saved —
// payment is deliberately the last step, not a separate link in this email.
// Tokens: {{name}}, {{session}}, {{amount_display}} (pre-formatted with the
// event's own currency), {{participants_url}}, {{payment_section}} (built
// server-side in send-payment-request.ts).
export const DEFAULT_DARSANAM_PAYMENT_REQUEST = {
  subject: "Your Athmeeya Darsanam Request — Naaga Foundation",
  html: darsanamPaymentRequestHtml,
};

// Private Consultation — distinct from Athmeeya Darsanam: one registrant per
// session asking about themselves plus up to 3 immediate family members,
// no "one question" framing, and no participants/slot-picker sub-flow (the
// session is already chosen at the time of application).
// Tokens: {{name}}, {{date}}, {{slot}}, {{location}}.
export const DEFAULT_CONSULTATION_CONFIRMATION = {
  subject: "Your Private Consultation with Ambotti Thampuran — Naaga Foundation",
  html: consultationConfirmationHtml,
};

// Tokens: {{name}}, {{session}}, {{amount_display}}, {{payment_section}}
// (built server-side — carries the real Razorpay payment link directly,
// since there's no confirm/slot-picker page to send the devotee to first).
export const DEFAULT_CONSULTATION_PAYMENT_REQUEST = {
  subject: "Your Private Consultation Request — Naaga Foundation",
  html: consultationPaymentRequestHtml,
};

export function escapeHtml(s: string | undefined | null): string {
  if (!s) return "";
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
}

// Builds the {{payment_section}} block: a "pay now" CTA for online payments,
// or a plain note when dakshina will be collected at the venue instead.
// `amountDisplay` is already formatted with its currency symbol (formatMoney).
export function paymentSectionHtml(paymentMethod: "online" | "venue", paymentLink: string, amountDisplay: string): string {
  if (paymentMethod === "venue") {
    return `<p style="font-size:14px;color:#555;">Your Dakshina of <strong>${amountDisplay}</strong> may be paid at the venue on the day of your session.</p>`;
  }
  return `<p>Please complete your Dakshina payment before the session:</p>
  <div style="text-align:center;margin:28px 0;">
    <a href="${paymentLink}" style="display:inline-block;padding:13px 32px;background:#1f6f54;color:#fff;text-decoration:none;border-radius:8px;font-size:15px;font-weight:600;letter-spacing:0.01em;">
      Pay Dakshina — ${amountDisplay}
    </a>
  </div>`;
}

const DEFAULT_TEMPLATES: Record<string, { subject: string; html: string }> = {
  darsanam_confirmation: DEFAULT_DARSANAM_CONFIRMATION,
  darsanam_payment_request: DEFAULT_DARSANAM_PAYMENT_REQUEST,
  consultation_confirmation: DEFAULT_CONSULTATION_CONFIRMATION,
  consultation_payment_request: DEFAULT_CONSULTATION_PAYMENT_REQUEST,
};

export async function renderEmailTemplate(key: string, vars: Record<string, string>): Promise<{ subject: string; html: string }> {
  const template = DEFAULT_TEMPLATES[key] ?? null;
  if (!template) throw new Error(`No email template found for key "${key}"`);

  let subject = template.subject;
  let html = template.html;
  for (const [token, value] of Object.entries(vars)) {
    const pattern = new RegExp(`{{\\s*${token}\\s*}}`, "g");
    subject = subject.replace(pattern, value);
    html = html.replace(pattern, value);
  }
  return { subject, html };
}
