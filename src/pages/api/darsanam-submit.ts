export const prerender = false;

import { supabaseAdmin } from '@/lib/supabase';
import { Resend } from 'resend';
import { isValidPhone, sanitizePhone } from '@/lib/phone';
import { uploadToR2 } from '@/lib/r2';

const resend = new Resend(import.meta.env.RESEND_API_KEY);
const FROM = 'Naaga Foundation <connect@naagafoundation.org>';

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
function he(s: string | undefined): string {
  if (!s) return '';
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
}

async function sendAckEmail(data: Record<string, string>) {
  const html = `
    <div style="font-family:Georgia,serif;max-width:600px;margin:0 auto;color:#2d2d2d;line-height:1.7;">
      <div style="border-top:3px solid #1f6f54;padding-top:24px;margin-bottom:24px;">
        <p style="font-size:12px;letter-spacing:0.15em;color:#1f6f54;text-transform:uppercase;margin:0 0 6px;">Naaga Foundation</p>
        <h2 style="font-size:22px;margin:0;font-weight:600;">Your Athmeeya Darsanam Request Has Been Received</h2>
      </div>
      <p>Namaskaram ${he(data.full_name)},</p>
      <p>Your request for an Athmeeya Darsanam with Ambotti Thampuran has been received. We will review it and contact you shortly to confirm your appointment.</p>
      <p style="margin-top:32px;color:#1f6f54;font-style:italic;">
        Naaga Foundation<br/><a href="https://naagafoundation.org" style="color:#1f6f54;">naagafoundation.org</a>
      </p>
    </div>`;

  try {
    await resend.emails.send({
      from: FROM,
      to: data.email_address,
      subject: 'Your Athmeeya Darsanam Request — Naaga Foundation',
      html,
    });
  } catch (e) {
    console.error('Darsanam ack email failed:', e);
  }
}

// Public — a devotee's initial Athmeeya Darsanam application. Framed around
// ONE devotee + ONE question (unlike Private Consultation, which lets one
// registrant ask about themselves and up to 3 immediate family members) —
// no participants sub-flow here.
// Two-step flow: this creates the application (status 'pending'); once an
// admin approves it and requests payment, the devotee follows up at
// /athmeeya-darsanam/confirm/[token] to pick a slot and pay.
export async function POST({ request }: { request: Request }) {
  const formData = await request.formData();
  const data: Record<string, string> = Object.fromEntries(
    [...formData.entries()].map(([k, v]) => [k, String(v).trim()])
  );

  if (!data.preferred_language) data.preferred_language = 'English';

  // Honeypot
  if (data.website) {
    return Response.json({ ok: true });
  }

  const errors: string[] = [];
  if (!data.full_name || data.full_name.length < 2) errors.push('full_name');
  if (!data.email_address || !isValidEmail(data.email_address)) errors.push('email_address');
  if (!data.contact_number || !isValidPhone(data.contact_number)) errors.push('contact_number');
  if (!data.city_of_residence) errors.push('city_of_residence');
  if (!data.question_summary || data.question_summary.length < 5) errors.push('question_summary');
  if (
    data.agreed_terms !== 'on' ||
    data.agreed_nature_of_reading !== 'on' ||
    data.agreed_arrival_time !== 'on'
  ) errors.push('agreements');

  if (errors.length > 0) {
    return Response.json({ ok: false, errors }, { status: 400 });
  }

  data.contact_number = sanitizePhone(data.contact_number);

  // event_id is optional here — if the foundation has an active "darsanam"
  // category event (e.g. a scheduled batch of sessions), validate it against
  // the DB rather than trusting the client; otherwise the application is
  // simply unscheduled until an admin assigns one.
  let eventId: string | null = null;
  if (data.event_id) {
    const { data: eventRow } = await supabaseAdmin
      .from('events')
      .select('id')
      .eq('id', data.event_id)
      .eq('category', 'darsanam')
      .eq('is_active', true)
      .maybeSingle();
    if (!eventRow) {
      return Response.json({ ok: false, errors: ['event_id'] }, { status: 400 });
    }
    eventId = eventRow.id as string;
  }

  // Photo — optional (bhavanisakthipeetam requires one; Athmeeya Darsanam
  // does not mandate it, since it's framed around a single written question
  // rather than an in-person identity/sincerity check at the door).
  const photoFile = formData.get('photo') as File | null;
  if (photoFile && photoFile.size > 5 * 1024 * 1024) {
    return Response.json({ ok: false, errors: ['photo'] }, { status: 400 });
  }

  try {
    const { data: contact, error: contactError } = await supabaseAdmin
      .from('contacts')
      .upsert({
        full_name: data.full_name,
        email: data.email_address.toLowerCase(),
        phone: data.contact_number,
        city: data.city_of_residence,
        preferred_language: data.preferred_language,
        nakshatra: data.nakshatra || null,
      }, { onConflict: 'email' })
      .select('id')
      .single();

    if (contactError || !contact) throw new Error(contactError?.message ?? 'Contact upsert failed');

    // Block a duplicate open application from the same contact — one
    // active Athmeeya Darsanam request at a time, matching the "individual,
    // one question" framing. A prior rejected/cancelled/archived attempt
    // doesn't block a genuine new request.
    const { data: existing, error: dupError } = await supabaseAdmin
      .from('prasna_applications')
      .select('id')
      .eq('contact_id', contact.id)
      .not('status', 'in', '(rejected,cancelled,archived)')
      .maybeSingle();

    if (dupError) throw new Error(dupError.message);
    if (existing) {
      return Response.json({ ok: false, errors: ['duplicate'] }, { status: 409 });
    }

    let photoUrl: string | null = null;
    if (photoFile && photoFile.size > 0) {
      const ext = (photoFile.name.split('.').pop() ?? 'jpg').toLowerCase();
      const path = `darsanam/${contact.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const buf = Buffer.from(await photoFile.arrayBuffer());
      try {
        photoUrl = await uploadToR2(path, buf, photoFile.type || 'image/jpeg');
      } catch (err: any) {
        console.error('Darsanam photo upload failed:', err.message);
      }
    }

    const { error: appError } = await supabaseAdmin
      .from('prasna_applications')
      .insert({
        contact_id: contact.id,
        event_id: eventId,
        question_summary: data.question_summary,
        agreed_terms: true,
        agreed_nature_of_reading: true,
        agreed_arrival_time: true,
        photo_url: photoUrl,
      });

    if (appError) throw new Error(appError.message);

    await sendAckEmail(data).catch((e) => console.error('Darsanam ack email error:', e));

    return Response.json({ ok: true });
  } catch (e) {
    console.error('Darsanam submit error:', e);
    return Response.json({ ok: false, errors: ['submit'] }, { status: 500 });
  }
}
