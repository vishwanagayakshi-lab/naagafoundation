export const prerender = false;

import type { APIContext } from "astro";
import { supabaseAdmin, getSessionUser } from "@/lib/supabase";
import { generateReceiptPDF } from "@/lib/generateReceipt";

export async function GET({ url, cookies }: APIContext) {
  const user = await getSessionUser(cookies);
  if (!user) return new Response("Unauthorized", { status: 401 });

  const id = url.searchParams.get("id");
  if (!id) return new Response("Missing id", { status: 400 });

  const { data: app, error: appErr } = await supabaseAdmin
    .from("prasna_applications")
    .select("*, contacts(*)")
    .eq("id", id)
    .single();

  if (appErr || !app) return new Response("Application not found", { status: 404 });

  const contact = app.contacts as Record<string, string>;

  const { data: payment } = await supabaseAdmin
    .from("payments")
    .select("*")
    .eq("source_type", "prasna")
    .eq("source_id", String(id))
    .maybeSingle();

  if (!payment || payment.payment_status !== "paid") {
    return new Response("Payment not yet received", { status: 400 });
  }

  const receiptNo = payment.receipt_no ?? `NF-DRAFT-${id.substring(0, 8).toUpperCase()}`;

  const receiptData = {
    receiptNo,
    dateOfIssue:  new Date(),
    fullName:     contact.full_name,
    phone:        contact.phone ?? "",
    email:        contact.email,
    city:         contact.city ?? "",
    paymentRef:   payment.payment_id ?? payment.payment_link_id ?? "—",
    amount:       payment.amount_paise / 100,
    sessionSlot:  app.confirmed_slot ?? app.preferred_dates ?? "—",
    sessionLabel: "Private Consultation",
  };

  const pdfBuffer = await generateReceiptPDF(receiptData);
  const filename  = `Receipt_${receiptNo}_${contact.full_name.replace(/\s+/g, "_")}.pdf`;

  return new Response(pdfBuffer as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
