import PDFDocument from "pdfkit";
import { escapeHtml } from "./emailTemplates";

export interface ReceiptData {
  receiptNo: string;
  dateOfIssue: Date;
  fullName: string;
  phone: string;
  email: string;
  city: string;
  paymentRef: string;
  amount: number; // rupees
  sessionSlot: string;
  // Defaults to the Darsanam label for existing callers that don't pass it.
  sessionLabel?: string;
}

// TODO(naagafoundation): fill in with Naaga Foundation's real registered
// details before going live. Deliberately left as placeholders rather than
// reusing bhavanisakthipeetam's PAN/trust/80G/12A/DARPAN numbers — those
// identify a different legal entity, and printing them on Naaga Foundation's
// receipts would misrepresent whose registration backs the donation.
// If Naaga Foundation is not (yet) an 80G-registered trust, leave `urn80g`/
// `urn12a` empty — the 80G notice block below only renders when both are set.
const ORG = {
  name:    "Naaga Foundation",
  sub:     "",
  address: "Covai Tech Park, Desk 10, Cabin 105, Floor 1, Tower 4, S.F. No. 758/2 & 759/2A, Site No. 86 & 87, Kovai Thirunagar, Kalapatty Village, Coimbatore, Tamil Nadu – 641014",
  phone:   "[Phone — to be provided]",
  email:   "connect@naagafoundation.org",
  website: "naagafoundation.org",
  pan:     "",
  trust:   "",
  darpan:  "",
  urn80g:  "",
  urn12a:  "",
  taxDate: "",
  taxValid:"",
};

// ── Amount in words (Indian system) ─────────────────────────────────────────
function amountInWords(n: number): string {
  const ones = ["","One","Two","Three","Four","Five","Six","Seven","Eight","Nine",
    "Ten","Eleven","Twelve","Thirteen","Fourteen","Fifteen","Sixteen","Seventeen","Eighteen","Nineteen"];
  const tens = ["","","Twenty","Thirty","Forty","Fifty","Sixty","Seventy","Eighty","Ninety"];

  function h(num: number): string {
    if (num === 0) return "";
    if (num < 20)  return ones[num];
    if (num < 100) return tens[Math.floor(num / 10)] + (num % 10 ? " " + ones[num % 10] : "");
    return ones[Math.floor(num / 100)] + " Hundred" + (num % 100 ? " " + h(num % 100) : "");
  }

  if (n === 0) return "Zero Rupees only";
  let result = "";
  if (n >= 10000000) { result += h(Math.floor(n / 10000000)) + " Crore "; n %= 10000000; }
  if (n >= 100000)   { result += h(Math.floor(n / 100000)) + " Lakh ";   n %= 100000;   }
  if (n >= 1000)     { result += h(Math.floor(n / 1000)) + " Thousand "; n %= 1000;     }
  result += h(n);
  return result.trim() + " Rupees only";
}

function financialYear(date: Date): string {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  return m >= 4 ? `${y}–${y + 1}` : `${y - 1}–${y}`;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}

// ── PDF Generator ────────────────────────────────────────────────────────────
export function generateReceiptPDF(data: ReceiptData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margins: { top: 55, bottom: 55, left: 55, right: 55 } });
    const chunks: Buffer[] = [];
    doc.on("data", c => chunks.push(c));
    doc.on("end",  () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const W   = doc.page.width;   // 595
    const H   = doc.page.height;  // 842
    const L   = 55;
    const R   = W - 55;
    const TW  = R - L;            // text width: 485

    const JADE = "#1f6f54";
    const BRONZE = "#b4823e";
    const DARK = "#14201b";
    const GRAY = "#666666";

    // Outer border
    doc.rect(22, 22, W - 44, H - 44).lineWidth(2).strokeColor(JADE).stroke();
    // Inner border
    doc.rect(27, 27, W - 54, H - 54).lineWidth(0.5).strokeColor(BRONZE).stroke();

    let y = 58;

    // ── Org name ─────────────────────────────────────────────────────────────
    doc.font("Helvetica-Bold").fontSize(20).fillColor(JADE)
       .text(ORG.name, L, y, { align: "center", width: TW });
    y += 26;

    doc.moveTo(L + 60, y).lineTo(R - 60, y).strokeColor(BRONZE).lineWidth(0.5).stroke();
    y += 6;

    doc.font("Helvetica").fontSize(8).fillColor(GRAY)
       .text(ORG.address, L, y, { align: "center", width: TW });
    y += 12;
    doc.text(`${ORG.phone}  ·  ${ORG.email}  ·  ${ORG.website}`, L, y, { align: "center", width: TW });
    y += 18;

    // Separator
    doc.moveTo(L, y).lineTo(R, y).strokeColor(BRONZE).lineWidth(0.5).stroke();
    y += 6;

    // ── Receipt band ─────────────────────────────────────────────────────────
    doc.rect(L, y, TW, 18).fillColor(JADE).fill();
    doc.font("Helvetica").fontSize(9).fillColor("#eef5f0")
       .text("*  D A K S H I N A   R E C E I P T  *", L, y + 4, { align: "center", width: TW, characterSpacing: 0.5 });
    y += 25;

    // ── Meta row ─────────────────────────────────────────────────────────────
    doc.rect(L, y, TW, 30).fillColor("#f6faf8").fill();
    doc.rect(L, y, TW, 30).lineWidth(0.5).strokeColor(BRONZE).stroke();

    const cols = [
      { label: "R E C E I P T  N O .",     value: data.receiptNo,                   x: L + 10 },
      { label: "F I N A N C I A L  Y E A R", value: financialYear(data.dateOfIssue), x: L + TW / 2 - 40 },
      { label: "D A T E  O F  I S S U E",   value: formatDate(data.dateOfIssue),     x: R - 140 },
    ];
    doc.fillColor(GRAY).fontSize(7);
    for (const c of cols) doc.text(c.label, c.x, y + 5, { characterSpacing: 0.3 });
    doc.font("Helvetica-Bold").fontSize(10).fillColor(DARK);
    for (const c of cols) doc.text(c.value, c.x, y + 16);
    doc.font("Helvetica");
    y += 37;

    // ── Separator ────────────────────────────────────────────────────────────
    doc.moveTo(L, y).lineTo(R, y).strokeColor("#dddddd").lineWidth(0.4).stroke();
    y += 8;

    // ── Donor section ────────────────────────────────────────────────────────
    doc.font("Helvetica-Bold").fontSize(8).fillColor(DARK)
       .text("D E V O T E E  D E T A I L S", L, y, { characterSpacing: 1 });
    y += 12;
    doc.moveTo(L, y).lineTo(R, y).strokeColor("#dddddd").lineWidth(0.4).stroke();
    y += 5;

    const donorRows: [string, string][] = [
      ["Full Name",          data.fullName],
      ["Phone",              data.phone],
      ["City / Town",        data.city],
      ["Payment Reference",  data.paymentRef],
      ["Payment Mode",       data.paymentRef.startsWith("pay_") ? "Online (UPI / Net Banking)" : "Online"],
    ];

    for (const [lbl, val] of donorRows) {
      doc.font("Helvetica").fontSize(9).fillColor(GRAY).text(lbl, L + 2, y + 2, { width: 130 });
      doc.font("Helvetica-Bold").fontSize(9).fillColor(DARK).text(val, L + 135, y + 2, { width: TW - 137 });
      y += 18;
      doc.moveTo(L, y).lineTo(R, y).strokeColor("#eeeeee").lineWidth(0.3).stroke();
    }
    y += 8;

    // ── Amount box ───────────────────────────────────────────────────────────
    doc.rect(L, y, TW, 50).lineWidth(1).strokeColor(JADE).stroke();
    doc.rect(L, y, TW, 16).fillColor(JADE).fill();
    doc.font("Helvetica").fontSize(8).fillColor("#eef5f0")
       .text("*  D A K S H I N A  A M O U N T", L + 8, y + 4, { characterSpacing: 0.8 });

    doc.font("Helvetica-Bold").fontSize(26).fillColor(JADE)
       .text(`Rs. ${data.amount.toLocaleString("en-IN")}`, L + 10, y + 20);

    doc.font("Helvetica-Oblique").fontSize(9).fillColor(GRAY)
       .text(amountInWords(data.amount), L + 10, y + 28, { width: TW - 20, align: "right" });
    y += 58;

    // ── Session box ──────────────────────────────────────────────────────────
    doc.rect(L, y, TW, 40).fillColor("#f6faf8").fill();
    doc.rect(L, y, 3, 40).fillColor(BRONZE).fill();
    doc.rect(L, y, TW, 40).lineWidth(0.5).strokeColor("#d8c79a").stroke();

    doc.font("Helvetica-Bold").fontSize(11).fillColor(JADE)
       .text(data.sessionLabel ?? "Athmeeya Darsanam", L + 12, y + 7);
    doc.font("Helvetica").fontSize(9).fillColor(GRAY)
       .text(`Session: ${data.sessionSlot}`, L + 12, y + 22);
    doc.text("Naaga Foundation", L + 12, y + 32);
    y += 48;

    // ── 80G notice (only if the foundation's tax-exemption numbers are set) ──
    if (ORG.urn80g && ORG.urn12a) {
      doc.rect(L, y, TW, 42).fillColor("#fffff0").fill();
      doc.rect(L, y, TW, 42).lineWidth(0.4).strokeColor("#d4c060").stroke();

      doc.font("Helvetica-Bold").fontSize(9).fillColor("#3a3000")
         .text("This donation is eligible for deduction under Section 80G of the Income Tax Act, 1961", L + 8, y + 6, { width: TW - 16, align: "center" });

      doc.font("Helvetica").fontSize(7.5).fillColor("#666600");
      doc.text(`80G URN: ${ORG.urn80g}  |  12A URN: ${ORG.urn12a}  |  PAN: ${ORG.pan}`, L + 8, y + 20, { width: TW - 16, align: "center" });
      doc.text(`Dated: ${ORG.taxDate}  |  Valid: ${ORG.taxValid}  |  DARPAN: ${ORG.darpan}`, L + 8, y + 30, { width: TW - 16, align: "center" });
      y += 50;
    }

    doc.font("Helvetica").fontSize(11).fillColor(BRONZE)
       .text("*  *  *", L, y, { align: "center", width: TW });
    y += 18;

    // ── Footer ───────────────────────────────────────────────────────────────
    doc.moveTo(L, y).lineTo(R, y).strokeColor("#dddddd").lineWidth(0.4).stroke();
    y += 8;

    doc.font("Helvetica").fontSize(7.5).fillColor(GRAY)
       .text("AUTHORISED SIGNATORY", L, y)
       .text("Computer-generated receipt. No physical signature required.", L + TW / 2 - 100, y, { width: 200, align: "center" })
       .text(`Generated on ${formatDate(data.dateOfIssue)}`, R - 130, y, { width: 130, align: "right" });

    doc.font("Helvetica-Bold").fontSize(8).fillColor(DARK)
       .text(ORG.name, L, y + 10);

    y += 28;
    doc.font("Helvetica-Oblique").fontSize(8).fillColor(GRAY)
       .text("Thank you for your offering. May the grace of Naaga bless you and your family with peace and protection.", L, y, { align: "center", width: TW });
    y += 12;
    doc.text(`Queries: ${ORG.email}  ·  ${ORG.phone}`, L, y, { align: "center", width: TW });

    doc.end();
  });
}

// ── HTML email body (thank-you + acknowledgment) ─────────────────────────────
export function generateReceiptEmailHtml(data: ReceiptData): string {
  const amtFormatted = data.amount.toLocaleString("en-IN");
  const issueDate    = formatDate(data.dateOfIssue);
  const fy           = financialYear(data.dateOfIssue);
  // fullName originates from the public Athmeeya Darsanam application form —
  // escape before interpolating into HTML, unlike the PDF path (PDFKit
  // renders plain text, no markup risk there).
  const safeFullName = escapeHtml(data.fullName);

  const taxNotice = (ORG.urn80g && ORG.urn12a) ? `
  <div style="padding:0 40px 24px;">
    <div style="background:#fffff0;border:1px solid #d4c060;border-radius:4px;padding:12px 16px;font-size:11px;color:#5a4a00;line-height:1.8;text-align:center;">
      <strong>Section 80G Tax Deduction</strong><br>
      80G URN: <strong>${ORG.urn80g}</strong> &nbsp;&middot;&nbsp; 12A URN: <strong>${ORG.urn12a}</strong><br>
      Dated: ${ORG.taxDate} &nbsp;&middot;&nbsp; Valid: ${ORG.taxValid} &nbsp;&middot;&nbsp; PAN: ${ORG.pan}
    </div>
  </div>` : '';

  return `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Dakshina Receipt ${data.receiptNo}</title></head>
<body style="margin:0;padding:0;background:#f0f5f2;font-family:Georgia,serif;">
<div style="max-width:580px;margin:32px auto;background:#fffdf8;border:1px solid #d8c79a;border-radius:4px;overflow:hidden;">

  <!-- Jade header band -->
  <div style="background:#1f6f54;padding:28px 40px 20px;text-align:center;">
    <div style="font-size:22px;font-weight:700;color:#eef5f0;letter-spacing:1px;margin-bottom:4px;">Naaga Foundation</div>
    <div style="margin-top:12px;font-size:11px;color:rgba(238,245,240,0.8);line-height:1.7;">
      ${ORG.address}<br>
      ${ORG.phone} &nbsp;&middot;&nbsp; ${ORG.email}
    </div>
  </div>

  <!-- Thank you message -->
  <div style="padding:32px 40px 0;border-bottom:1px solid #d8c79a;">
    <p style="font-size:20px;color:#1f6f54;margin:0 0 12px;">Namaskaram, ${safeFullName}</p>
    <p style="font-size:14px;color:#14201b;line-height:1.8;margin:0 0 16px;">
      Your Dakshina of <strong>Rs. ${amtFormatted}</strong> has been received with gratitude.
    </p>
    <p style="font-size:14px;color:#14201b;line-height:1.8;margin:0 0 24px;">
      Please find your official Dakshina Receipt <strong>(${data.receiptNo})</strong> attached to this email.
    </p>
  </div>

  <!-- Receipt summary box -->
  <div style="padding:24px 40px;">
    <div style="background:#f6faf8;border:1px solid #d8c79a;border-radius:4px;overflow:hidden;">
      <div style="background:#1f6f54;padding:8px 16px;">
        <span style="font-size:9px;color:#eef5f0;letter-spacing:2px;text-transform:uppercase;font-weight:600;">Receipt Summary</span>
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:13px;">
        <tr style="border-bottom:1px solid #eef0e8;">
          <td style="padding:10px 16px;color:#888;width:45%;">Receipt No.</td>
          <td style="padding:10px 16px;font-weight:700;color:#14201b;">${data.receiptNo}</td>
        </tr>
        <tr style="border-bottom:1px solid #eef0e8;">
          <td style="padding:10px 16px;color:#888;">Financial Year</td>
          <td style="padding:10px 16px;color:#14201b;">${fy}</td>
        </tr>
        <tr style="border-bottom:1px solid #eef0e8;">
          <td style="padding:10px 16px;color:#888;">Date of Issue</td>
          <td style="padding:10px 16px;color:#14201b;">${issueDate}</td>
        </tr>
        <tr style="border-bottom:1px solid #eef0e8;">
          <td style="padding:10px 16px;color:#888;">Devotee Name</td>
          <td style="padding:10px 16px;font-weight:600;color:#14201b;">${safeFullName}</td>
        </tr>
        <tr style="border-bottom:1px solid #eef0e8;">
          <td style="padding:10px 16px;color:#888;">Payment Reference</td>
          <td style="padding:10px 16px;font-family:monospace;font-size:12px;color:#555;">${data.paymentRef}</td>
        </tr>
        <tr style="border-bottom:1px solid #eef0e8;">
          <td style="padding:10px 16px;color:#888;">Session</td>
          <td style="padding:10px 16px;color:#14201b;">${data.sessionSlot}</td>
        </tr>
        <tr>
          <td style="padding:10px 16px;color:#888;">Dakshina Amount</td>
          <td style="padding:10px 16px;font-size:16px;font-weight:700;color:#1f6f54;">Rs. ${amtFormatted}</td>
        </tr>
      </table>
    </div>
  </div>
${taxNotice}
  <!-- Footer -->
  <div style="background:#f6faf8;border-top:1px solid #d8c79a;padding:20px 40px;text-align:center;">
    <p style="font-size:13px;color:#1f6f54;font-style:italic;margin:0 0 8px;">
      May the grace of Naaga bless you and your family with peace and protection.
    </p>
    <p style="font-size:11px;color:#aaa;margin:0;">
      ${ORG.name} &nbsp;&middot;&nbsp; ${ORG.email} &nbsp;&middot;&nbsp; ${ORG.phone}
    </p>
  </div>

</div>
</body></html>`;
}
