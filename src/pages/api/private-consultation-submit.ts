export const prerender = false;

import { supabaseAdmin } from '@/lib/supabase';
import { resend, FROM } from '@/lib/resend';
import { isValidPhone, sanitizePhone } from '@/lib/phone';
import { addToParticipantsSheet } from '@/lib/participantsSheet';
import { uploadToR2 } from '@/lib/r2';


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
        <h2 style="font-size:22px;margin:0;font-weight:600;">Application Received</h2>
      </div>
      <p>Namaskaram ${he(data.full_name)},</p>
      <p>Your application for a private consultation with Ambotti Thampuran has been received. We will review it and contact you shortly to confirm your appointment.</p>
      <p style="margin-top:32px;color:#1f6f54;font-style:italic;">
        Naaga Foundation<br/><a href="https://naagafoundation.org" style="color:#1f6f54;">naagafoundation.org</a>
      </p>
    </div>`;

  try {
    await resend.emails.send({
      from: FROM,
      to: data.email_address,
      subject: 'Your Private Consultation Application — Naaga Foundation',
      html,
    });
  } catch (e) {
    console.error('Private consultation ack email failed:', e);
  }
}

// Public — a devotee's application for a Private Consultation session with
// Ambotti Thampuran. Distinct from Athmeeya Darsanam: one registrant per
// 45-minute in-person session, asking about themselves plus up to 3
// immediate family members, booked directly against a chosen session (no
// participants/slot-picker sub-flow — see darsanam-submit.ts for that
// pattern, which doesn't apply here).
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

  const FAMILY_RELATIONS = ['father', 'mother', 'son', 'daughter', 'brother', 'sister'];

  const errors: string[] = [];
  if (!data.full_name || data.full_name.length < 2) errors.push('full_name');
  if (!data.email_address || !isValidEmail(data.email_address)) errors.push('email_address');
  if (!data.contact_number || !isValidPhone(data.contact_number)) errors.push('contact_number');
  if (!data.city_of_residence) errors.push('city_of_residence');
  if (!data.event_id) errors.push('preferred_dates');
  // The registration form no longer asks for a question: devotees bring
  // it to the session. Still stored if a client sends one.
  if (
    data.agreed_terms !== 'on' ||
    data.agreed_nature_of_reading !== 'on' ||
    data.agreed_arrival_time !== 'on'
  ) errors.push('agreements');

  // Up to 3 optional immediate-family blocks — one person registers and
  // attends, but may bring a question for up to 3 immediate family members
  // (father/mother/son/daughter/brother/sister only). A block is either
  // fully filled in (name + relation + question) or left entirely blank.
  type FamilyMember = { full_name: string; relation: string; question: string };
  const familyMembers: FamilyMember[] = [];
  for (const n of [1, 2, 3]) {
    const name = data[`family_${n}_name`] ?? '';
    const relation = data[`family_${n}_relation`] ?? '';
    const question = data[`family_${n}_question`] ?? '';
    const allBlank = !name && !relation && !question;
    if (allBlank) continue;
    if (!name || !FAMILY_RELATIONS.includes(relation) || question.length < 5) {
      errors.push('family');
      continue;
    }
    familyMembers.push({ full_name: name, relation, question });
  }

  if (errors.length > 0) {
    return Response.json({ ok: false, errors: [...new Set(errors)] }, { status: 400 });
  }

  data.contact_number = sanitizePhone(data.contact_number);

  // Validate event_id against the database rather than trusting the client.
  const { data: eventRow } = await supabaseAdmin
    .from('events')
    .select('name')
    .eq('id', data.event_id)
    .eq('category', 'consultation')
    .eq('is_active', true)
    .maybeSingle();

  if (!eventRow) {
    return Response.json({ ok: false, errors: ['preferred_dates'] }, { status: 400 });
  }
  data.preferred_dates = eventRow.name;

  // Photo — required, same as bhavanisakthipeetam's real Prasna form (helps
  // Ambotti Thampuran recognise the applicant at an in-person session).
  const photoFile = formData.get('photo') as File | null;
  if (!photoFile || photoFile.size === 0) {
    return Response.json({ ok: false, errors: ['photo'] }, { status: 400 });
  }
  if (photoFile.size > 5 * 1024 * 1024) {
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

    // Block a duplicate application for the same session (same contact,
    // same event) — a prior rejected/cancelled/archived attempt doesn't
    // block a genuine retry.
    const { data: existing, error: dupError } = await supabaseAdmin
      .from('prasna_applications')
      .select('id')
      .eq('contact_id', contact.id)
      .eq('event_id', data.event_id)
      .not('status', 'in', '(rejected,cancelled,archived)')
      .maybeSingle();

    if (dupError) throw new Error(dupError.message);
    if (existing) {
      return Response.json({ ok: false, errors: ['duplicate'] }, { status: 409 });
    }

    let photoUrl: string | null = null;
    if (photoFile && photoFile.size > 0) {
      const ext = (photoFile.name.split('.').pop() ?? 'jpg').toLowerCase();
      const path = `consultation/${contact.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const buf = Buffer.from(await photoFile.arrayBuffer());
      try {
        photoUrl = await uploadToR2(path, buf, photoFile.type || 'image/jpeg');
      } catch (err: any) {
        console.error('Private consultation photo upload failed:', err.message);
      }
    }

    const { data: application, error: appError } = await supabaseAdmin
      .from('prasna_applications')
      .insert({
        contact_id: contact.id,
        event_id: data.event_id,
        preferred_dates: data.preferred_dates,
        agreed_terms: true,
        agreed_nature_of_reading: true,
        agreed_arrival_time: true,
        photo_url: photoUrl,
      })
      .select('id')
      .single();

    if (appError) {
      if (appError.code === '23505') {
        return Response.json({ ok: false, errors: ['duplicate'] }, { status: 409 });
      }
      throw new Error(appError.message);
    }

    // Record the registrant (self) plus any immediate family members as
    // prasna_participants rows, each with their own question — the
    // application itself has already been created above, so a failure here
    // is logged but doesn't block the devotee's success response.
    try {
      const participantRows = [
        { prasna_application_id: application.id, full_name: data.full_name, relation: 'self', question: data.question || null, is_primary: true },
        ...familyMembers.map((m) => ({
          prasna_application_id: application.id,
          full_name: m.full_name,
          relation: m.relation,
          question: m.question,
          is_primary: false,
        })),
      ];
      const { error: participantsError } = await supabaseAdmin.from('prasna_participants').insert(participantRows);
      if (participantsError) throw new Error(participantsError.message);
    } catch (e) {
      console.error('Private consultation participants insert error:', e);
    }

    await addToParticipantsSheet(data.event_id, {
      name: data.full_name, phone: data.contact_number, email: data.email_address.toLowerCase(), city: data.city_of_residence,
    });
    await sendAckEmail(data).catch((e) => console.error('Private consultation ack email error:', e));

    return Response.json({ ok: true });
  } catch (e) {
    console.error('Private consultation submit error:', e);
    return Response.json({ ok: false, errors: ['submit'] }, { status: 500 });
  }
}
