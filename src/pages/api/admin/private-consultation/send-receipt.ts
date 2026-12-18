export const prerender = false;

import { Resend } from "resend";
import { supabaseAdmin, getSessionUser } from "@/lib/supabase";
import { generateReceiptPDF, generateReceiptEmailHtml } from "@/lib/generateReceipt";

const resend = new Resend(import.meta.env.RESEND_API_KEY);
const FROM   = "Naaga Foundation <connect@naagafoundation.org>";

async function nextReceiptNo(): Promise<string> {
  const { data, error } = await supabaseAdmin.rpc("increment_receipt_counter");
  if (error) throw new Error(`Receipt counter error: ${error.message}`);
  const seq     = String(data).padStart(3, "0");
  const dateStr = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).replace(/-/g, "");
  return `NF-${dateStr}-${seq}`;
}

export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  const user = await getSessionUser(cookies);
  if (!user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  let id: string;
  try {
    ({ id } = await request.json());
  } catch {
    return Response.json({ ok: false, error: "Invalid request body" }, { status: 400 });
  }
  if (!id) return Response.json({ ok: false, error: "id is required" }, { status: 400 });

  const { data: app, error: appErr } = await supabaseAdmin
    .from("prasna_applications")
    .select("*, contacts(*)")
    .eq("id", id)
    .single();

  if (appErr || !app) return Response.json({ ok: false, error: "Application not found" }, { status: 404 });

  const contact = app.contacts as Record<string, string>;

  const { data: payment } = await supabaseAdmin
    .from("payments")
    .select("*")
    .eq("source_type", "prasna")
    .eq("source_id", String(id))
    .maybeSingle();

  if (!payment || payment.payment_status !== "paid") {
    return Response.json({ ok: false, error: "Payment not yet received" }, { status: 400 });
  }

  let receiptNo: string = payment.receipt_no;
  if (!receiptNo) {
    receiptNo = await nextReceiptNo();
  }

  const receiptData = {
    receiptNo,
    dateOfIssue:  new Date(),
    fullName:     contact.full_name,
    phone:        contact.phone ?? "",
    email:        contact.email,
    city:         contact.city ?? "",
    paymentRef:   payment.payment_id ?? payment.payment_link_id ?? "—",
    amount:       payment.amount_paise / 100,
    // No slot/date system for Private Consultation — fall back to the
    // session name chosen at application time if no confirmed date is set.
    sessionSlot:  app.confirmed_slot ?? app.preferred_dates ?? "—",
    sessionLabel: "Private Consultation",
  };

  let pdfBuffer: Buffer;
  try {
    pdfBuffer = await generateReceiptPDF(receiptData);
  } catch (err) {
    console.error("PDF generation error:", err);
    return Response.json({ ok: false, error: "Failed to generate PDF" }, { status: 500 });
  }

  const html = generateReceiptEmailHtml(receiptData);
  const filename = `Receipt_${receiptNo}_${contact.full_name.replace(/\s+/g, "_")}.pdf`;

  try {
    await resend.emails.send({
      from: FROM,
      to:   contact.email,
      subject: `Dakshina Receipt ${receiptNo} — Naaga Foundation`,
      html,
      attachments: [{ filename, content: pdfBuffer }],
    });
  } catch (err) {
    console.error("Resend error:", err);
    return Response.json({ ok: false, error: "Failed to send email" }, { status: 500 });
  }

  await supabaseAdmin
    .from("payments")
    .update({ receipt_no: receiptNo, receipt_sent_at: new Date().toISOString() })
    .eq("id", payment.id);

  return Response.json({ ok: true, receiptNo });
}
