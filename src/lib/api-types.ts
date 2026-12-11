// ─── Shared API response types ───────────────────────────────────────────────
// Price data is intentionally absent — the site is a catalog + quotation
// experience: visitors browse products, build a quote and ask for rates.

export type PublicCategory = {
  id: string;
  labelBn: string;
  hasImage: boolean;
  imageVersion: number;
  imagePath: string | null;
};

export type PublicProduct = {
  slug: string;
  nameBn: string;
  nameEn: string;
  gradeBn: string;
  descBn: string;
  category: string;
  typeBn: string;
  typeEn: string;
  kgPerBox: number;
  stock: string;
  packSizeBn: string;
  hasImage: boolean;
  imageVersion: number;
  updatedAt: string;
};

export type PublicData = {
  products: PublicProduct[];
  categories: PublicCategory[];
  meta: { whatsapp: string; email: string; updatedAt: string };
};
