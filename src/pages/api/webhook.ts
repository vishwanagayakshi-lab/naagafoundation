export const prerender = false;

import crypto from 'node:crypto';
import { Resend } from 'resend';
import { supabaseAdmin } from '@/lib/supabase';
import { generateReceiptPDF, generateReceiptEmailHtml } from '@/lib/generateReceipt';

const resend = new Resend(import.meta.env.RESEND_API_KEY);
const FROM = 'Naaga Foundation <connect@naagafoundation.org>';

// Razorpay webhook — handles Payment Link events for Athmeeya Darsanam
// Dakshina payments (the admin side creates the link via Razorpay's Payment
// Links API when approving an application, see the admin fork's
// send-payment-request equivalent). Naaga Foundation uses a single
// Razorpay account, so unlike bhavanisakthipeetam (which split prasna vs.
// events across two merchant accounts/webhooks) this is the only webhook.
export async function POST({ request }: { request: Request }) {
  const body = await request.text();
  const sig = request.headers.get('x-razorpay-signature') ?? '';

  const expected = crypto
    .createHmac('sha256', import.meta.env.RAZORPAY_WEBHOOK_SECRET)
    .update(body)
    .digest('hex');

  if (sig !== expected) {
    return new Response('Unauthorized', { status: 401 });
  }

  const event = JSON.parse(body);

  if (event.event === 'payment_link.paid') {
    const linkId = event.payload?.payment_link?.entity?.id;
    const paymentId = event.payload?.payment?.entity?.id ?? null;
    if (linkId) {
      try {
        await supabaseAdmin
          .from('payments')
          .update({ payment_status: 'paid', payment_id: paymentId })
          .eq('payment_link_id', linkId);

        const { data: payment } = await supabaseAdmin
          .from('payments')
          .select('*, contacts(*)')
          .eq('payment_link_id', linkId)
          .single();

        if (payment && !payment.receipt_no) {
          const { data: prasnaApp } = await supabaseAdmin
            .from('prasna_applications')
            .select('confirmed_slot, preferred_dates, event_id')
            .eq('id', parseInt(payment.source_id))
            .maybeSingle();

          // Private Consultation has no slot/date confirmation step (unlike
          // Athmeeya Darsanam) — its applications book directly against a
          // chosen session, so the receipt falls back to the session's name.
          let isConsultation = false;
          if (prasnaApp?.event_id) {
            const { data: ev } = await supabaseAdmin
              .from('events')
              .select('category')
              .eq('id', prasnaApp.event_id)
              .maybeSingle();
            isConsultation = ev?.category === 'consultation';
          }

          const contact = payment.contacts as Record<string, string>;

          const { data: seqData } = await supabaseAdmin.rpc('increment_receipt_counter');
          const seq = String(seqData).padStart(3, '0');
          const dateStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).replace(/-/g, '');
          const receiptNo = `NF-${dateStr}-${seq}`;

          const receiptData = {
            receiptNo,
            dateOfIssue: new Date(),
            fullName: contact.full_name,
            phone: contact.phone ?? '',
            email: contact.email,
            city: contact.city ?? '',
            paymentRef: paymentId ?? linkId ?? '—',
            amount: payment.amount_paise / 100,
            sessionSlot: (isConsultation ? prasnaApp?.preferred_dates : prasnaApp?.confirmed_slot) ?? '—',
            sessionLabel: isConsultation ? 'Private Consultation' : 'Athmeeya Darsanam',
          };

          const [pdfBuffer, emailHtml] = await Promise.all([
            generateReceiptPDF(receiptData),
            Promise.resolve(generateReceiptEmailHtml(receiptData)),
          ]);

          const filename = `Receipt_${receiptNo}_${contact.full_name.replace(/\s+/g, '_')}.pdf`;

          await resend.emails.send({
            from: FROM,
            to: contact.email,
            subject: `Dakshina Receipt ${receiptNo} — Naaga Foundation`,
            html: emailHtml,
            attachments: [{ filename, content: pdfBuffer }],
          });

          await supabaseAdmin
            .from('payments')
            .update({ receipt_no: receiptNo, receipt_sent_at: new Date().toISOString() })
            .eq('id', payment.id);
        }
      } catch (err) {
        console.error('Athmeeya Darsanam payment_link.paid handler error:', err);
      }
    }
    return new Response('OK', { status: 200 });
  }

  if (event.event === 'payment_link.expired') {
    const linkId = event.payload?.payment_link?.entity?.id;
    if (linkId) {
      try {
        await supabaseAdmin
          .from('payments')
          .update({ payment_status: 'expired' })
          .eq('payment_link_id', linkId)
          .eq('payment_status', 'unpaid');
      } catch (err) {
        console.error('Athmeeya Darsanam payment_link.expired update error:', err);
      }
    }
    return new Response('OK', { status: 200 });
  }

  return new Response('OK', { status: 200 });
}
