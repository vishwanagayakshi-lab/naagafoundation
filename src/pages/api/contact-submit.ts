export const prerender = false;

import { supabaseAdmin } from '@/lib/supabase';
import { Resend } from 'resend';
import { sanitizePhone } from '@/lib/phone';

const resend = new Resend(import.meta.env.RESEND_API_KEY);
const FROM = 'Naaga Foundation <connect@naagafoundation.org>';

function isValidEmail(e: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
}
function he(s: string | undefined): string {
  if (!s) return '';
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
}

export async function POST({ request }: { request: Request }) {
  const formData = await request.formData();
  const data: Record<string, string> = Object.fromEntries(
    [...formData.entries()].map(([k, v]) => [k, String(v).trim()])
  );

  if (data.website) return Response.json({ ok: true });

  const errors: string[] = [];
  if (!data.name || data.name.length < 2) errors.push('name');
  if (!data.email || !isValidEmail(data.email)) errors.push('email');
  if (!data.message || data.message.length < 10) errors.push('message');

  if (errors.length > 0) return Response.json({ ok: false, errors }, { status: 400 });

  try {
    const { error } = await supabaseAdmin
      .from('contact_messages')
      .insert({
        name: data.name,
        email: data.email.toLowerCase(),
        phone: data.phone ? sanitizePhone(data.phone) : null,
        topic: data.topic || 'General',
        message: data.message,
      });

    if (error) throw new Error(error.message);

    await resend.emails.send({
      from: FROM,
      to: data.email,
      subject: 'We received your message — Naaga Foundation',
      html: `
        <div style="font-family:Georgia,serif;max-width:600px;margin:0 auto;color:#2d2d2d;line-height:1.7;">
          <div style="border-top:3px solid #1f6f54;padding-top:24px;margin-bottom:24px;">
            <p style="font-size:12px;letter-spacing:0.15em;color:#1f6f54;text-transform:uppercase;margin:0 0 6px;">Naaga Foundation</p>
            <h2 style="font-size:22px;margin:0;font-weight:600;">Message Received</h2>
          </div>
          <p>Namaskaram ${he(data.name)},</p>
          <p>Thank you for reaching out. We have received your message and will respond when the time is right.</p>
          <p style="margin-top:32px;color:#1f6f54;font-style:italic;">
            Naaga Foundation<br/><a href="https://naagafoundation.org" style="color:#1f6f54;">naagafoundation.org</a>
          </p>
        </div>`,
    }).catch((e) => console.error('Contact confirmation email failed:', e));

    return Response.json({ ok: true });
  } catch (e) {
    console.error('Contact submit error:', e);
    return Response.json({ ok: false, errors: ['submit'] }, { status: 500 });
  }
}
