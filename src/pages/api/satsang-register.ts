export const prerender = false;

import { supabaseAdmin } from '@/lib/supabase';
import { resend, FROM } from '@/lib/resend';
import { isValidPhone, sanitizePhone } from '@/lib/phone';
import { addToParticipantsSheet } from '@/lib/participantsSheet';


function fmt12h(hhmm: string | null): string {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}
function fmtDateLabel(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso + 'T00:00:00');
  const month = d.toLocaleDateString('en-US', { month: 'long' });
  const day = d.getDate();
  const suffix = day % 10 === 1 && day !== 11 ? 'st' : day % 10 === 2 && day !== 12 ? 'nd' : day % 10 === 3 && day !== 13 ? 'rd' : 'th';
  return `${month} ${day}${suffix}`;
}

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
function he(s: string | undefined): string {
  if (!s) return '';
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
}

function attendanceLabel(mode: string): string {
  return mode === 'online' ? 'Online' : 'In Person';
}

async function sendEmails(data: Record<string, string>, eventLabel: { name: string; when: string; programme: string }) {
  const userHtml = `
    <div style="font-family:Georgia,serif;max-width:600px;margin:0 auto;color:#2d2d2d;line-height:1.7;">
      <div style="border-top:3px solid #1f6f54;padding-top:24px;margin-bottom:24px;">
        <p style="font-size:12px;letter-spacing:0.15em;color:#1f6f54;text-transform:uppercase;margin:0 0 6px;">Naaga Foundation</p>
        <h2 style="font-size:22px;margin:0;font-weight:600;">You're Registered for Satsang &amp; Athmeeya Darsanam</h2>
      </div>
      <p>Namaskaram ${he(data.full_name)},</p>
      <p>Your registration for <strong>${he(eventLabel.name)}</strong> is confirmed.</p>
      <table style="width:100%;border-collapse:collapse;margin:24px 0;font-size:14px;">
        <tr style="border-bottom:1px solid #eee;">
          <td style="padding:10px 0;color:#777;width:140px;">When</td>
          <td style="padding:10px 0;font-weight:600;">${he(eventLabel.when)}</td>
        </tr>
        ${eventLabel.programme ? `<tr style="border-bottom:1px solid #eee;">
          <td style="padding:10px 0;color:#777;vertical-align:top;">Programme</td>
          <td style="padding:10px 0;font-weight:600;">${he(eventLabel.programme)}</td>
        </tr>` : ''}
        <tr>
          <td style="padding:10px 0;color:#777;">Attending</td>
          <td style="padding:10px 0;font-weight:600;">${he(attendanceLabel(data.attendance_mode))}</td>
        </tr>
      </table>
      <p style="font-size:14px;color:#555;">For the Athmeeya Darsanam, there is no need to send your question in advance: bring it with you and present it in person.</p>
      <p style="font-size:14px;color:#555;">We look forward to having you with us. Further details, if any, will be shared closer to the date.</p>
      <p style="margin-top:32px;color:#1f6f54;font-style:italic;">
        Naaga Foundation<br/>
        <a href="https://naagafoundation.org" style="color:#1f6f54;">naagafoundation.org</a>
      </p>
    </div>`;

  try {
    await resend.emails.send({ from: FROM, to: data.email, subject: `Registered — ${eventLabel.name}`, html: userHtml });
  } catch (e) {
    console.error('Satsang registration email failed:', e);
  }
}

export async function POST({ request }: { request: Request }) {
  const formData = await request.formData();
  const data: Record<string, string> = Object.fromEntries(
    [...formData.entries()].map(([k, v]) => [k, String(v).trim()])
  );

  if (data.website) {
    return Response.json({ ok: true });
  }

  const errors: string[] = [];
  if (!data.full_name || data.full_name.length < 2) errors.push('full_name');
  if (!data.email || !isValidEmail(data.email)) errors.push('email');
  if (!data.phone || !isValidPhone(data.phone)) errors.push('phone');
  if (!data.city) errors.push('city');
  if (!data.event_id) errors.push('event_id');
  // One registration covers the Satsang and the Athmeeya Darsanam after it,
  // so the Darsanam terms are agreed to here.
  if (data.agreed_terms !== 'on' || data.agreed_nature_of_reading !== 'on') errors.push('agreements');

  if (errors.length > 0) {
    return Response.json({ ok: false, errors }, { status: 400 });
  }

  data.phone = sanitizePhone(data.phone);

  // Satsangs are admin-managed from the Events page (category = "satsang");
  // validate against the DB rather than trusting whatever id the client sent.
  const { data: eventRow } = await supabaseAdmin
    .from('events')
    .select('name, description, event_date, event_time, event_end_time, online')
    .eq('id', data.event_id)
    .eq('category', 'satsang')
    .eq('is_active', true)
    .maybeSingle();

  if (!eventRow) {
    return Response.json({ ok: false, errors: ['event_id'] }, { status: 400 });
  }

  const attendanceMode = eventRow.online && data.attendance_mode === 'online' ? 'online' : 'in_person';
  data.attendance_mode = attendanceMode;

  const timeLabel = eventRow.event_time
    ? (eventRow.event_end_time ? `${fmt12h(eventRow.event_time)} – ${fmt12h(eventRow.event_end_time)}` : fmt12h(eventRow.event_time))
    : '';
  const eventLabel = {
    name: eventRow.name as string,
    when: [fmtDateLabel(eventRow.event_date as string | null), timeLabel].filter(Boolean).join(', '),
    programme: (eventRow.description as string | null) ?? '',
  };

  try {
    const { data: contact, error: contactError } = await supabaseAdmin
      .from('contacts')
      .upsert({
        full_name: data.full_name,
        email: data.email.toLowerCase(),
        phone: data.phone,
        city: data.city,
      }, { onConflict: 'email' })
      .select('id')
      .single();

    if (contactError || !contact) throw new Error(contactError?.message ?? 'Contact upsert failed');

    // Every Satsang now includes the Athmeeya Darsanam, so a registration is
    // stored as an application: it shows in Admin → Satsang & Darsanam with the
    // full approve / confirm / notes workflow. One per devotee per event.
    const { data: existingApp } = await supabaseAdmin
      .from('prasna_applications')
      .select('id')
      .eq('contact_id', contact.id)
      .eq('event_id', data.event_id)
      .not('status', 'in', '(rejected,cancelled,archived)')
      .limit(1)
      .maybeSingle();

    if (!existingApp) {
      const { error: appError } = await supabaseAdmin
        .from('prasna_applications')
        .insert({
          contact_id: contact.id,
          event_id: data.event_id,
          preferred_dates: eventLabel.name,
          status: 'pending',
          agreed_terms: true,
          agreed_nature_of_reading: true,
          practitioner_notes: attendanceMode === 'online' ? 'Attending online.' : null,
        });

      if (appError) throw new Error(appError.message);

      await addToParticipantsSheet(data.event_id, {
        name: data.full_name, phone: data.phone, email: data.email.toLowerCase(), city: data.city,
      });
      await sendEmails(data, eventLabel).catch((e) => console.error('Satsang registration email error:', e));
    }

    return Response.json({ ok: true });
  } catch (e) {
    console.error('Satsang registration error:', e);
    return Response.json({ ok: false, errors: ['submit'] }, { status: 500 });
  }
}
