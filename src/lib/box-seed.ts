// ─── Box Builder seeding ──────────────────────────────────────────────────────
// Fresh databases get the starter catalog (packages, date varieties, ribbons,
// config). Runs once per process; owner edits afterwards are never touched.

import { db } from "@/lib/db";
import { BOX_DEFAULT_DATES, BOX_DEFAULT_DELIVERY_TIERS, BOX_DEFAULT_PACKAGES, BOX_DEFAULT_RIBBONS } from "./box-defaults";

let seeded = false;

export async function ensureBoxSeed(): Promise<void> {
  if (seeded) return;
  try {
    const existingConfig = await db.boxConfig.findUnique({ where: { id: "main" } });
    if (!existingConfig) {
      await db.boxConfig.create({
        data: {
          id: "main",
          deliveryTiers: JSON.stringify(BOX_DEFAULT_DELIVERY_TIERS),
        },
      });
    }

    const pkgCount = await db.boxPackage.count();
    if (pkgCount === 0) {
      for (const p of BOX_DEFAULT_PACKAGES) {
        await db.boxPackage.create({
          data: {
            nameBn: p.nameBn,
            descBn: p.descBn,
            icon: p.icon,
            chambers: p.chambers,
            sizes: JSON.stringify(p.sizes),
            sortOrder: p.sortOrder,
          },
        });
      }
    }

    const dateCount = await db.boxDate.count();
    if (dateCount === 0) {
      for (const d of BOX_DEFAULT_DATES) {
        await db.boxDate.create({ data: { ...d } });
      }
    }

    const ribbonCount = await db.boxRibbon.count();
    if (ribbonCount === 0) {
      for (const r of BOX_DEFAULT_RIBBONS) {
        await db.boxRibbon.create({ data: { ...r } });
      }
    }

    seeded = true;
  } catch (err) {
    console.error("ensureBoxSeed failed", err);
  }
}
