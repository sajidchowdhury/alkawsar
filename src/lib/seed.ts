// ─── Keeps the catalog in sync with PRODUCTS_DEF ────────────────────────────
// Versioned seeding: when SEED_VERSION increases, new/renamed seed products are
// added to (or corrected in) existing databases — including the one already
// running on the VPS. Prices the owner edited are never overwritten, and
// products the owner deleted are not resurrected once the version is applied.

import { db } from "@/lib/db";
import {
  PRODUCTS_DEF,
  DEFAULT_PRICES,
  TIERS,
  SEED_VERSION,
  DEFAULT_CATEGORIES,
  DEFAULT_QUOTE_WHATSAPP,
  DEFAULT_QUOTE_EMAIL,
} from "@/lib/tiers";

let seeded = false;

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
      for (const p of PRODUCTS_DEF) {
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
            kgPerBox: p.kgPerBox,
            packSizeBn: p.packSizeBn,
            sortOrder: p.sortOrder,
            prices: {
              create: TIERS.map((t) => ({
                tierId: t.id,
                price: DEFAULT_PRICES[p.slug]?.[t.id] ?? 0,
              })),
            },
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
          noteBn: "",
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
