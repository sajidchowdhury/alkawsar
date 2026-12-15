// ─── Box Builder server-side pricing ──────────────────────────────────────────
// The client sends only intent (package id + size index + date ids/kg + ribbon
// id + card text). Every taka is recomputed here from the database, so a
// tampered request can never store a forged total.

import { db } from "@/lib/db";
import { deliveryCostFor, type BoxCartLine, type BoxConfigPublic, type BoxLineItem } from "./box-types";

export function parseDeliveryTiers(raw: string | undefined | null): [number, number][] {
  try {
    const arr = JSON.parse(String(raw ?? "[]"));
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((t) => Array.isArray(t) && t.length >= 2 && Number.isFinite(Number(t[0])) && Number.isFinite(Number(t[1])))
      .map((t) => [Number(t[0]), Math.round(Number(t[1]))] as [number, number])
      .sort((a, b) => a[0] - b[0]);
  } catch {
    return [];
  }
}

export function parseSizes(raw: string | undefined | null): { kg: number; price: number }[] {
  try {
    const arr = JSON.parse(String(raw ?? "[]"));
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((s) => s && typeof s === "object" && Number.isFinite(Number((s as { kg?: unknown }).kg)))
      .map((s) => ({ kg: Number((s as { kg?: unknown }).kg), price: Math.max(0, Math.round(Number((s as { price?: unknown }).price) || 0)) }));
  } catch {
    return [];
  }
}

/** Prices one box from DB rows — returns null when any reference is invalid. */
export async function priceBox(
  cfg: { stepKg: number; ribbonCardFee: number },
  input: { packageId: string; sizeIdx: number; items: { dateId: string; kg: number }[]; ribbonId: string; cardText: string }
): Promise<Omit<BoxCartLine, never> | null> {
  const pkg = await db.boxPackage.findUnique({ where: { id: input.packageId } });
  if (!pkg || !pkg.active) return null;
  const sizes = parseSizes(pkg.sizes);
  const size = sizes[input.sizeIdx];
  if (!size) return null;

  const stepKg = cfg.stepKg > 0 ? cfg.stepKg : 0.25;
  const capKg = size.kg;
  const chamberMode = pkg.chambers > 0;

  // Validate requested quantities against capacity.
  let filled = 0;
  for (const it of input.items) {
    const kg = Number(it.kg);
    if (!Number.isFinite(kg) || kg <= 0) return null;
    // Only step-multiples are accepted (epsilon-safe for float stepKg like 0.2).
    const steps = Math.round(kg / stepKg);
    if (Math.abs(steps * stepKg - kg) > 1e-6) return null;
    filled += kg;
  }
  if (filled <= 0 || filled > capKg + 1e-9) return null;
  if (chamberMode && input.items.length > 0) {
    const totalSteps = input.items.reduce((a, it) => a + Math.round(Number(it.kg) / stepKg), 0);
    if (totalSteps > pkg.chambers) return null;
  }

  const items: BoxLineItem[] = [];
  let datesCost = 0;
  for (const it of input.items) {
    // dateId is the product slug — only catalog products that are in stock and
    // enabled for the box builder can be priced into an order.
    const d = await db.product.findUnique({ where: { slug: it.dateId } });
    if (!d || !d.inBoxBuilder || d.stock !== "available") return null;
    const total = Math.round(d.pricePerKg * Number(it.kg));
    datesCost += total;
    items.push({ dateId: d.slug, name: d.nameBn, kg: Number(it.kg), total });
  }

  let ribbonName = "";
  let ribbonPrice = 0;
  if (input.ribbonId) {
    const r = await db.boxRibbon.findUnique({ where: { id: input.ribbonId } });
    if (!r || !r.active) return null;
    ribbonName = r.nameBn;
    ribbonPrice = r.price;
  }

  const wrapTotal = input.ribbonId || input.cardText.trim() ? cfg.ribbonCardFee + ribbonPrice : ribbonPrice;
  const total = datesCost + size.price + wrapTotal;

  return {
    packageId: pkg.id,
    packageName: pkg.nameBn,
    icon: pkg.icon,
    chambers: pkg.chambers,
    sizeKg: size.kg,
    containerPrice: size.price,
    items,
    datesCost,
    ribbonId: input.ribbonId,
    ribbonName,
    ribbonPrice,
    cardText: input.cardText.trim().slice(0, 200),
    wrapTotal,
    total,
  };
}

/** Price a full order; throws when anything is invalid. */
export async function priceOrder(
  input: {
    name?: unknown;
    phone?: unknown;
    address?: unknown;
    boxes?: unknown;
  },
  cfg: BoxConfigPublic
): Promise<{ lines: BoxCartLine[]; boxTotal: number; deliveryKg: number; delivery: number; grandTotal: number } | null> {
  if (!Array.isArray(input.boxes) || input.boxes.length === 0 || input.boxes.length > 20) return null;

  const lines: BoxCartLine[] = [];
  for (const raw of input.boxes) {
    if (!raw || typeof raw !== "object") return null;
    const b = raw as Record<string, unknown>;
    const packageId = typeof b.packageId === "string" ? b.packageId : "";
    const sizeIdx = Number(b.sizeIdx);
    const cardText = typeof b.cardText === "string" ? b.cardText : "";
    const ribbonId = typeof b.ribbonId === "string" ? b.ribbonId : "";
    if (!packageId || !Number.isInteger(sizeIdx) || sizeIdx < 0) return null;
    const itemsRaw = Array.isArray(b.items) ? b.items : [];
    if (itemsRaw.length === 0 || itemsRaw.length > 40) return null;
    const items: { dateId: string; kg: number }[] = [];
    for (const itRaw of itemsRaw) {
      if (!itRaw || typeof itRaw !== "object") return null;
      const it = itRaw as Record<string, unknown>;
      const dateId = typeof it.dateId === "string" ? it.dateId : "";
      const kg = Number(it.kg);
      if (!dateId || !Number.isFinite(kg) || kg <= 0) return null;
      items.push({ dateId, kg });
    }
    const line = await priceBox({ stepKg: cfg.stepKg, ribbonCardFee: cfg.ribbonCardFee }, { packageId, sizeIdx, items, ribbonId, cardText });
    if (!line) return null;
    lines.push(line);
  }

  const boxTotal = lines.reduce((a, l) => a + l.total, 0);
  const deliveryKg = lines.reduce((a, l) => a + l.sizeKg, 0);
  const delivery = deliveryCostFor(deliveryKg, cfg.deliveryTiers);
  return { lines, boxTotal, deliveryKg, delivery, grandTotal: boxTotal + delivery };
}
