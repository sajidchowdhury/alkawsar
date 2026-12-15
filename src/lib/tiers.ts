// ─── AL-KAWSAR shared business definitions ───────────────────────────────────
// The site shows a catalog and collects quotation requests — no prices are
// published anywhere. Rates are shared personally after a quote arrives.

import type { PublicCategory } from "@/lib/api-types";

export type ProductDef = {
  slug: string;
  nameBn: string;
  nameEn: string;
  gradeBn: string;
  descBn: string;
  category: string;
  typeBn: string;
  typeEn: string;
  originBn: string;
  pricePerKg: number;
  color: string;
  kgPerBox: number;
  packSizeBn: string;
  sortOrder: number;
};

/** Product categories shown on the site (catalog filter chips). */
export const CATEGORIES: { id: string; labelBn: string; image: string }[] = [
  { id: "dates", labelBn: "খেজুর", image: "/images/categories/dates.png" },
  { id: "other", labelBn: "অন্যান্য পণ্য", image: "/images/categories/other.png" },
];

export const CATEGORY_IDS = CATEGORIES.map((c) => c.id);

/**
 * Categories seeded into a fresh database (only when the Category table is
 * empty — owner-created categories and deletions are never overwritten).
 */
export const DEFAULT_CATEGORIES = CATEGORIES;

/** Fallback shown before /api/catalog responds or if the feed lacks categories. */
export const FALLBACK_CATEGORIES: PublicCategory[] = CATEGORIES.map((c) => ({
  id: c.id,
  labelBn: c.labelBn,
  hasImage: false,
  imageVersion: 0,
  imagePath: c.image,
}));

/** Pick the effective category list from API data, falling back when empty. */
export function effectiveCategories(list: PublicCategory[] | undefined | null): PublicCategory[] {
  return list && list.length > 0 ? list : FALLBACK_CATEGORIES;
}

/** Bengali label for a category id, preferring the live list over the fallback. */
export function categoryLabelBn(id: string, list?: PublicCategory[] | null): string {
  const hit = list?.find((c) => c.id === id) ?? FALLBACK_CATEGORIES.find((c) => c.id === id);
  return hit?.labelBn ?? id;
}

/** Seed catalog — bump SEED_VERSION to push new/renamed items to existing databases. */
export const SEED_VERSION = 5;

export const PRODUCTS_DEF: ProductDef[] = [
  {
    slug: "juicy",
    nameBn: "সুক্কারি জুসি",
    nameEn: "Sukkari Juicy",
    gradeBn: "A গ্রেড",
    descBn: "নরম, রসালো ও মিষ্টি — তাজা ফসলের সেরা দানা।",
    category: "dates",
    typeBn: "সুক্কারি",
    typeEn: "Sukkari",
    originBn: "সৌদি আরব",
    pricePerKg: 900,
    color: "#8a5a28",
    kgPerBox: 3,
    packSizeBn: "৩ কেজি",
    sortOrder: 1,
  },
  {
    slug: "hard",
    nameBn: "সুক্কারি হার্ড",
    nameEn: "Sukkari Hard",
    gradeBn: "B গ্রেড",
    descBn: "শক্ত ও মসৃণ দানা — দীর্ঘ সংরক্ষণেও ভালো থাকে।",
    category: "dates",
    typeBn: "সুক্কারি",
    typeEn: "Sukkari",
    originBn: "সৌদি আরব",
    pricePerKg: 750,
    color: "#6e3f1f",
    kgPerBox: 3,
    packSizeBn: "৩ কেজি",
    sortOrder: 2,
  },
  {
    slug: "shamia",
    nameBn: "শামিয়া",
    nameEn: "Shamia",
    gradeBn: "প্রিমিয়াম",
    descBn: "মাঝারি নরম ও সুন্দর মিষ্টি — সুক্কারির পরই ক্রেতাদের পছন্দ।",
    category: "dates",
    typeBn: "শামিয়া",
    typeEn: "Shamia",
    originBn: "সৌদি আরব",
    pricePerKg: 850,
    color: "#5d3319",
    kgPerBox: 3,
    packSizeBn: "৩ কেজি",
    sortOrder: 3,
  },
];

export const WHATSAPP_NUMBER = "8801731779724";
export const PHONE_DISPLAY = "01731 779724";
export const PHONE_TEL = "+8801731779724";

/** Defaults seeded into SiteMeta for quote requests (owner can change them in the admin panel). */
export const DEFAULT_QUOTE_WHATSAPP = "8801731779724";
export const DEFAULT_QUOTE_EMAIL = "sajidchowdhury35@gmail.com";

export function whatsappLink(message: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export const DEFAULT_ORDER_MESSAGE =
  "আসসালামু আলাইকুম। আমি AL-KAWSAR ওয়েবসাইটের ক্যাটালগ দেখে যোগাযোগ করছি। পণ্য সম্পর্কে বিস্তারিত জানাবেন প্লিজ।";
