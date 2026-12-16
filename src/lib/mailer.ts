// ─── Order e-mail (Gmail SMTP) ────────────────────────────────────────────────
// Every placed box-builder order is mailed to the owner's e-mail (SiteMeta.email
// — set it in the admin panel → settings). Configure the sending Gmail account
// once via environment variables on the server:
//   GMAIL_USER=yourgmail@gmail.com
//   GMAIL_APP_PASSWORD=xxxxxxxxxxxxxxxx  (16-char Google "App password" —
//   Google Account → Security → 2-Step Verification → App passwords; a normal
//   login password does NOT work)
// Missing/unconfigured credentials never break an order — the mailer just
// reports back and the order proceeds as usual.

import nodemailer from "nodemailer";
import { toBn } from "@/lib/bn";
import { weightLabelBn, type BoxCartLine } from "@/lib/box-types";

const money = (n: number) => `৳${Math.round(n).toLocaleString("en-IN")}`;

export function gmailConfigured(): boolean {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}

export type BoxOrderEmailData = {
  orderId: string;
  name: string;
  phone: string;
  address: string;
  lines: BoxCartLine[];
  boxTotal: number;
  deliveryKg: number;
  delivery: number;
  grandTotal: number;
};

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function orderEmailHtml(d: BoxOrderEmailData): string {
  const boxes = d.lines
    .map((b, i) => {
      const rows = b.items
        .map(
          (it) =>
            `<tr><td style="padding:4px 0;color:#5d4c3a;">• ${esc(it.name)} — ${weightLabelBn(it.kg, toBn)}</td>` +
            `<td style="padding:4px 0;text-align:right;white-space:nowrap;">${money(it.total)}</td></tr>`
        )
        .join("");
      return `
      <div style="border:1px solid #e6d9bd;border-radius:12px;padding:14px 16px;margin:10px 0;background:#fbf7ee;">
        <p style="margin:0 0 6px;font-weight:700;">বক্স ${toBn(i + 1)} — ${esc(b.packageName)} · ${weightLabelBn(b.sizeKg, toBn)}</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">${rows}
          <tr><td style="padding-top:6px;color:#6b6358;">খেজুর ${money(b.datesCost)}${b.containerPrice ? ` + প্যাকেজিং ${money(b.containerPrice)}` : ""}${b.wrapTotal ? ` + সাজসজ্জা ${money(b.wrapTotal)}` : ""}</td>
              <td style="padding-top:6px;text-align:right;font-weight:700;white-space:nowrap;">${money(b.total)}</td></tr>
        </table>
        ${b.ribbonName ? `<p style="margin:6px 0 0;font-size:13px;color:#6b6358;">🎀 রিবন: ${esc(b.ribbonName)}</p>` : ""}
        ${b.cardText ? `<p style="margin:4px 0 0;font-size:13px;color:#6b6358;">💌 কার্ডে লেখা: &ldquo;${esc(b.cardText)}&rdquo;</p>` : ""}
      </div>`;
    })
    .join("");

  return `
  <div style="font-family:'Noto Sans Bengali','Hind Siliguri','SolaimanLipi',Arial,sans-serif;max-width:560px;margin:0 auto;color:#1a1a1a;">
    <div style="background:#0b4d3c;border-radius:14px 14px 0 0;padding:18px 22px;color:#ffffff;">
      <h2 style="margin:0;font-size:18px;">নতুন বক্স অর্ডার — ${esc(d.orderId)}</h2>
      <p style="margin:4px 0 0;font-size:13px;color:#e0c892;">AL-KAWSAR বক্স বিল্ডার · ${new Date().toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</p>
    </div>
    <div style="border:1px solid #e6d9bd;border-top:0;border-radius:0 0 14px 14px;padding:18px 22px;background:#ffffff;">
      <p style="margin:0 0 4px;font-size:14px;">👤 নাম: <b>${esc(d.name) || "— দেওয়া হয়নি —"}</b></p>
      <p style="margin:0 0 4px;font-size:14px;">📞 ফোন: <b>${esc(d.phone)}</b></p>
      <p style="margin:0 0 14px;font-size:14px;">🏠 ঠিকানা: ${esc(d.address) || "— দেওয়া হয়নি —"}</p>
      ${boxes}
      <table style="width:100%;border-collapse:collapse;font-size:15px;margin-top:8px;">
        <tr><td style="padding:4px 0;">বক্সসহ মোট</td><td style="padding:4px 0;text-align:right;font-weight:700;white-space:nowrap;">${money(d.boxTotal)}</td></tr>
        <tr><td style="padding:4px 0;">🚚 ডেলিভারি (মোট ${weightLabelBn(d.deliveryKg, toBn)})</td><td style="padding:4px 0;text-align:right;font-weight:700;white-space:nowrap;">${money(d.delivery)}</td></tr>
        <tr><td style="padding:10px 0 0;font-size:17px;font-weight:800;">সর্বমোট পরিশোধ</td><td style="padding:10px 0 0;text-align:right;font-size:17px;font-weight:800;white-space:nowrap;">${money(d.grandTotal)}</td></tr>
      </table>
      <p style="margin:14px 0 0;font-size:12px;color:#6b6358;">পেমেন্ট: বিকাশ / ক্যাশ অন ডেলিভারি — গ্রাহককে ফোনে নিশ্চিত করুন।</p>
    </div>
  </div>`;
}

/** Send one box-order e-mail. Returns false (instead of throwing) when SMTP is
 * not configured, so callers can treat it as "skipped" rather than failed. */
export async function sendBoxOrderEmail(to: string, d: BoxOrderEmailData): Promise<boolean> {
  if (!to || !gmailConfigured()) {
    console.warn(
      "[mailer] Gmail SMTP not configured — set GMAIL_USER and GMAIL_APP_PASSWORD on the server to receive order e-mails."
    );
    return false;
  }
  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: String(process.env.GMAIL_USER), pass: String(process.env.GMAIL_APP_PASSWORD) },
  });
  await transporter.sendMail({
    from: `"AL-KAWSAR বক্স অর্ডার" <${String(process.env.GMAIL_USER)}>`,
    to,
    subject: `নতুন বক্স অর্ডার ${d.orderId} — ${money(d.grandTotal)}`,
    html: orderEmailHtml(d),
  });
  return true;
}
