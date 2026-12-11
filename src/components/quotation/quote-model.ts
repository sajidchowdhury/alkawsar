// ─── Quote builder domain logic (used by the /quotation page) ─────────────────
// The list carries products and quantities only — rates are never shown on
// the site; the owner replies personally once the quote arrives.

import type { PublicCategory, PublicProduct } from "@/lib/api-types";
import { categoryLabelBn } from "@/lib/tiers";
import { toBn } from "@/lib/bn";

export type QuoteUnit = "box" | "kg";

export type QuoteLineState = { qty: number; unit: QuoteUnit };

export type QuoteLine = { product: PublicProduct; qty: number; unit: QuoteUnit };

export type TypeGroup = {
  key: string;
  labelBn: string;
  labelEn: string;
  count: number;
};

/** Stable group key for a product: variety name first, category as fallback. */
export function productTypeKey(p: PublicProduct): string {
  const en = (p.typeEn || "").trim();
  const bn = (p.typeBn || "").trim();
  return (en || bn || p.category).toLowerCase();
}

/** Product families shown in the left rail (falls back to the category label). */
export function typeGroups(
  products: PublicProduct[],
  categories?: PublicCategory[] | null
): TypeGroup[] {
  const groups = new Map<string, TypeGroup>();
  for (const p of products) {
    const bn = (p.typeBn || "").trim();
    const en = (p.typeEn || "").trim();
    const key = productTypeKey(p);
    const labelBn = bn || categoryLabelBn(p.category, categories);
    const labelEn = en || labelBn;
    const existing = groups.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      groups.set(key, { key, labelBn, labelEn, count: 1 });
    }
  }
  return Array.from(groups.values());
}

export function kgPerBoxOf(p: PublicProduct): number {
  return p.kgPerBox > 0 ? p.kgPerBox : 3;
}

export function unitLabelBn(unit: QuoteUnit): string {
  return unit === "box" ? "বাক্স" : "কেজি";
}

export function unitLabelEn(unit: QuoteUnit): string {
  return unit === "box" ? "Box" : "Kg";
}

/** The message body sent to WhatsApp / e-mail for a quote. */
export function buildQuoteMessage(lines: QuoteLine[]): string {
  const divider = "──────────────";
  const rows = lines.map(
    (l, i) => `${toBn(i + 1)}) ${l.product.nameBn} — ${toBn(l.qty)} ${unitLabelBn(l.unit)}`
  );
  return [
    "AL-KAWSAR — কোটেশন অনুরোধ",
    divider,
    ...rows,
    divider,
    "এই তালিকার জন্য সেরা দামটা জানাবেন প্লিজ।",
  ].join("\n");
}

/** wa.me deep link for a quote (number = digits with country code, no "+"). */
export function whatsappQuoteLink(number: string, message: string): string {
  return `https://wa.me/${number.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(message)}`;
}

/** mailto: link for a quote (CRLF so the body breaks properly in mail apps). */
export function mailtoQuoteLink(email: string, message: string): string {
  const body = encodeURIComponent(message).replace(/%0A/g, "%0D%0A");
  return `mailto:${email}?subject=${encodeURIComponent("AL-KAWSAR কোটেশন অনুরোধ")}&body=${body}`;
}
