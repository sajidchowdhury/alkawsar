// ─── Keeps the catalog in sync with PRODUCTS_DEF ────────────────────────────
// Versioned seeding: when SEED_VERSION increases, new/renamed seed products are
// added to (or corrected in) existing databases — including the one already
// running on the VPS. Owner edits are never overwritten, and products the
// owner deleted are not resurrected once the version has been applied.

import { db } from "@/lib/db";
import {
  PRODUCTS_DEF,
  SEED_VERSION,
  DEFAULT_CATEGORIES,
  DEFAULT_QUOTE_WHATSAPP,
  DEFAULT_QUOTE_EMAIL,
} from "@/lib/tiers";

let seeded = false;

/** One-time carry-over of the old BoxDate table into Product rows. The box
 * builder now fills boxes from the product catalog, so any date varieties the
 * owner had configured there become products instead of being lost. */
async function migrateBoxDatesIntoProducts(): Promise<void> {
  try {
    const rows = await db.$queryRaw<
      {
        nameBn: string;
        originBn: string;
        pricePerKg: number;
        color: string;
        descBn: string;
        imageData: string | null;
        imageVersion: number;
        sortOrder: number;
      }[]
    >`SELECT "nameBn", "originBn", "pricePerKg", "color", "descBn", "imageData", "imageVersion", "sortOrder" FROM "BoxDate" WHERE "active" = 1 ORDER BY "sortOrder"`;
    for (let i = 0; i < rows.length; i += 1) {
      const r = rows[i];
      if (!r?.nameBn) continue;
      const existing = await db.product.findFirst({ where: { nameBn: r.nameBn } });
      if (existing) {
        // Product already covers this variety — copy the box-builder extras
        // only into fields the owner has not touched yet.
        await db.product.update({
          where: { id: existing.id },
          data: {
            ...(existing.originBn === "" ? { originBn: r.originBn } : {}),
            ...(existing.pricePerKg === 0 && r.pricePerKg > 0 ? { pricePerKg: r.pricePerKg } : {}),
            ...(existing.color === "#6b4423" && r.color ? { color: r.color } : {}),
            ...(existing.imageData === null && r.imageData
              ? { imageData: r.imageData, imageVersion: r.imageVersion }
              : {}),
          },
        });
      } else {
        await db.product.create({
          data: {
            slug: `box-date-${i + 1}-${Date.now().toString(36)}`,
            nameBn: r.nameBn,
            nameEn: r.nameBn,
            gradeBn: "প্রিমিয়াম",
            descBn: r.descBn,
            category: "dates",
            originBn: r.originBn,
            pricePerKg: r.pricePerKg,
            color: r.color || "#6b4423",
            imageData: r.imageData,
            imageVersion: r.imageVersion,
            sortOrder: r.sortOrder,
          },
        });
      }
    }
  } catch {
    // BoxDate table already dropped (or never existed) — nothing to carry over.
  }
}

export async function ensureSeed(): Promise<void> {
  if (seeded) return;
  try {
    // Fresh database only: seed the two default categories. Owner-created
    // categories and intentional deletions are never resurrected afterwards.
    const catCount = await db.category.count();
    if (catCount === 0) {
      for (let i = 0; i < DEFAULT_CATEGORIES.length; i += 1) {
        const c = DEFAULT_CATEGORIES[i];
        await db.category.upsert({
          where: { id: c.id },
          update: { labelBn: c.labelBn, imagePath: c.image },
          create: {
            id: c.id,
            labelBn: c.labelBn,
            imagePath: c.image,
            sortOrder: i + 1,
          },
        });
      }
    }

    const meta = await db.siteMeta.findUnique({ where: { id: "main" } });
    const currentVersion = meta?.seedVersion ?? 0;

    if (currentVersion < SEED_VERSION) {
      // v5: box-builder dates moved into the product catalog.
      await migrateBoxDatesIntoProducts();

      for (const p of PRODUCTS_DEF) {
        const existing = await db.product.findUnique({ where: { slug: p.slug } });
        // Never overwrite owner-edited box fields: fill price only when unset,
        // origin/color only when still at their untouched defaults.
        const price = existing && existing.pricePerKg > 0 ? existing.pricePerKg : p.pricePerKg;
        const origin = existing && existing.originBn !== "" ? existing.originBn : p.originBn;
        const color =
          existing && existing.color !== "" && existing.color !== "#6b4423" ? existing.color : p.color;
        await db.product.upsert({
          where: { slug: p.slug },
          update: {
            nameBn: p.nameBn,
            nameEn: p.nameEn,
            gradeBn: p.gradeBn,
            descBn: p.descBn,
            category: p.category,
            typeBn: p.typeBn,
            typeEn: p.typeEn,
            originBn: origin,
            pricePerKg: price,
            color,
            kgPerBox: p.kgPerBox,
            packSizeBn: p.packSizeBn,
            sortOrder: p.sortOrder,
          },
          create: {
            slug: p.slug,
            nameBn: p.nameBn,
            nameEn: p.nameEn,
            gradeBn: p.gradeBn,
            descBn: p.descBn,
            category: p.category,
            typeBn: p.typeBn,
            typeEn: p.typeEn,
            originBn: p.originBn,
            pricePerKg: p.pricePerKg,
            color: p.color,
            kgPerBox: p.kgPerBox,
            packSizeBn: p.packSizeBn,
            sortOrder: p.sortOrder,
          },
        });
      }
      // Contact defaults for the quote builder. These are NEW columns (empty
      // everywhere), so filling them here never overwrites an owner edit; the
      // seedVersion guard also means this runs exactly once per database.
      const existingMeta = await db.siteMeta.findUnique({ where: { id: "main" } });
      await db.siteMeta.upsert({
        where: { id: "main" },
        update: {
          seedVersion: SEED_VERSION,
          whatsapp:
            existingMeta?.whatsapp && existingMeta.whatsapp.trim() !== ""
              ? existingMeta.whatsapp
              : DEFAULT_QUOTE_WHATSAPP,
          email:
            existingMeta?.email && existingMeta.email.trim() !== ""
              ? existingMeta.email
              : DEFAULT_QUOTE_EMAIL,
        },
        create: {
          id: "main",
          whatsapp: DEFAULT_QUOTE_WHATSAPP,
          email: DEFAULT_QUOTE_EMAIL,
          seedVersion: SEED_VERSION,
        },
      });
    }

    seeded = true;
  } catch (err) {
    console.error("ensureSeed failed", err);
  }
}
