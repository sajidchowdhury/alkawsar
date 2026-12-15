// ─── Box Builder shared types & helpers ──────────────────────────────────────
// Used by the public API, the wizard UI and the admin panel so every side
// agrees on the wire format. All money values are whole taka (Int).

export type BoxSize = { kg: number; price: number };

/** A packaging option card (সাধারণ ব্যাগ / কার্টন / প্লাস্টিক বক্স …). */
export type PublicBoxPackage = {
  id: string;
  nameBn: string;
  descBn: string;
  icon: string; // paper | carton | plastic
  chambers: number; // >0 → chamber mode
  sizes: BoxSize[];
};

/** A date variety the customer can scoop into the box. */
export type PublicBoxDate = {
  id: string;
  nameBn: string;
  originBn: string;
  pricePerKg: number;
  color: string;
  descBn: string;
  hasImage: boolean;
  imageVersion: number;
};

export type PublicBoxRibbon = {
  id: string;
  nameBn: string;
  color: string;
  price: number;
};

export type BoxConfigPublic = {
  enabled: boolean;
  titleBn: string;
  subtitleBn: string;
  stepKg: number;
  ribbonCardFee: number;
  deliveryTiers: [number, number][]; // [[maxKg, charge], …] — last row = fallback
  paymentNoteBn: string;
  whatsapp: string;
};

/** GET /api/box-builder response. */
export type BoxBuilderPublicData = {
  config: BoxConfigPublic;
  packages: PublicBoxPackage[];
  dates: PublicBoxDate[];
  ribbons: PublicBoxRibbon[];
};

/** One configured box inside a cart line / stored order. */
export type BoxLineItem = { dateId: string; name: string; kg: number; total: number };

export type BoxCartLine = {
  packageId: string;
  packageName: string;
  icon: string;
  chambers: number;
  sizeKg: number;
  containerPrice: number;
  items: BoxLineItem[];
  datesCost: number;
  ribbonId: string; // "" = none
  ribbonName: string;
  ribbonPrice: number;
  cardText: string;
  wrapTotal: number;
  total: number;
};

export type BoxOrderPayload = {
  name: string;
  phone: string;
  address: string;
  boxes: {
    packageId: string;
    sizeIdx: number;
    items: { dateId: string; kg: number }[];
    ribbonId: string;
    cardText: string;
  }[];
};

export type BoxOrderPublic = {
  id: string;
  name: string;
  phone: string;
  address: string;
  boxes: BoxCartLine[];
  boxTotal: number;
  deliveryKg: number;
  delivery: number;
  grandTotal: number;
  status: string;
  createdAt: string;
};

/** Delivery charge for a total weight, using [[maxKg, charge], …] tiers. */
export function deliveryCostFor(weightKg: number, tiers: [number, number][]): number {
  const hit = tiers.find((t) => weightKg <= t[0]);
  return hit ? hit[1] : (tiers[tiers.length - 1]?.[1] ?? 0);
}

/** "১.৫ কেজি" / "৫০০ গ্রাম" — Bengali weight label from a kg number. */
export function weightLabelBn(kg: number, toBn: (v: string | number) => string): string {
  const clean = kg >= 1 ? String(kg).replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "") : String(Math.round(kg * 1000));
  return kg >= 1 ? `${toBn(clean)} কেজি` : `${toBn(Math.round(kg * 1000))} গ্রাম`;
}

/** Fallback swatch → tiny SVG data URL when a variety has no uploaded photo. */
export function fruitSwatch(color: string): string {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44"><rect width="44" height="44" fill="#f2e2c4"/>' +
    `<ellipse cx="17" cy="24" rx="8" ry="14" fill="${color}" transform="rotate(-14 17 24)"/>` +
    `<ellipse cx="29" cy="21" rx="7" ry="12" fill="${color}" opacity=".82" transform="rotate(12 29 21)"/>` +
    '<ellipse cx="14.5" cy="19" rx="2.2" ry="5" fill="#fff" opacity=".22" transform="rotate(-14 14.5 19)"/></svg>';
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
