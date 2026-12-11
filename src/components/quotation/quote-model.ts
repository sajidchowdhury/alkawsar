// ─── Quote builder domain logic (used by the /quotation page) ─────────────────

import type { PublicCategory, PublicProduct } from "@/lib/api-types";
import { categoryLabelBn, ladderTierForBoxes, type TierDef } from "@/lib/tiers";
import { formatTaka, toBn } from "@/lib/bn";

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

export type LineEstimate = { tier: TierDef; unitPrice: number; total: number };

/**
 * Tier-aware estimated price for one quote line. Box lines price per box;
 * kg lines take the matching tier's box price divided by the box weight.
 * Returns null when the owner has not set a price yet.
 */
export function lineEstimate(
  p: PublicProduct,
  qty: number,
  unit: QuoteUnit
): LineEstimate | null {
  if (qty <= 0) return null;
  const kgPerBox = kgPerBoxOf(p);
  const boxEquiv = unit === "box" ? qty : Math.max(1, Math.round(qty / kgPerBox));
  const tier = ladderTierForBoxes(boxEquiv);
  const boxPrice = p.prices[tier.id]?.price ?? 0;
  if (boxPrice <= 0) return null;
  if (unit === "box") return { tier, unitPrice: boxPrice, total: boxPrice * qty };
  const perKg = Math.round(boxPrice / kgPerBox);
  return { tier, unitPrice: perKg, total: perKg * qty };
}

export function unitLabelBn(unit: QuoteUnit): string {
  return unit === "box" ? "বাক্স" : "কেজি";
}

export function unitLabelEn(unit: QuoteUnit): string {
  return unit === "box" ? "Box" : "Kg";
}

/** Estimated grand total across all lines (null when any line is unpriced). */
export function quoteTotal(lines: QuoteLine[]): { total: number; hasUnpriced: boolean } {
  let total = 0;
  let hasUnpriced = false;
  for (const l of lines) {
    const est = lineEstimate(l.product, l.qty, l.unit);
    if (est) total += est.total;
    else hasUnpriced = true;
  }
  return { total, hasUnpriced };
}

/** The message body sent to WhatsApp / e-mail for a quote. */
export function buildQuoteMessage(lines: QuoteLine[], total: number, hasUnpriced: boolean): string {
  const divider = "──────────────";
  const rows = lines.map((l, i) => {
    const est = lineEstimate(l.product, l.qty, l.unit);
    const head = `${toBn(i + 1)}) ${l.product.nameBn} — ${toBn(l.qty)} ${unitLabelBn(l.unit)}`;
    const priceLine = est
      ? `দাম: ${formatTaka(est.unitPrice)}/${unitLabelBn(l.unit)} · মোট ${formatTaka(est.total)}`
      : "দাম: আপডেট হয়নি — দয়া করে জানাবেন";
    return `${head}\n${priceLine}`;
  });
  const parts = [
    "AL-KAWSAR — কোটেশন অনুরোধ",
    divider,
    ...rows,
    divider,
    `আনুমানিক মোট: ${formatTaka(total)}`,
  ];
  if (hasUnpriced) parts.push("(কিছু পণ্যের দাম আপডেট হয়নি)");
  parts.push("(চূড়ান্ত দাম টিয়ার ও স্টক অনুযায়ী নির্ধারিত হবে)");
  return parts.join("\n");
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
