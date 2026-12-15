import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ensureBoxSeed } from "@/lib/box-seed";
import { parseDeliveryTiers, parseSizes } from "@/lib/box-pricing";
import type { BoxBuilderPublicData } from "@/lib/box-types";

export const dynamic = "force-dynamic";

/**
 * Public Box Builder feed — everything the "নিজের বক্স সাজান" wizard renders,
 * all of it managed by the owner from the admin panel. When the feature is
 * disabled the config says so and the UI shows a friendly notice.
 */
export async function GET() {
  try {
    await ensureBoxSeed();

    const [cfg, meta, packages, dates, ribbons] = await Promise.all([
      db.boxConfig.findUnique({ where: { id: "main" } }),
      db.siteMeta.findUnique({ where: { id: "main" }, select: { whatsapp: true } }),
      db.boxPackage.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
      db.boxDate.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
      db.boxRibbon.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    ]);

    const data: BoxBuilderPublicData = {
      config: {
        enabled: cfg?.enabled ?? true,
        titleBn: cfg?.titleBn ?? "নিজের বক্স নিজেই সাজান",
        subtitleBn: cfg?.subtitleBn ?? "",
        stepKg: cfg?.stepKg && cfg.stepKg > 0 ? cfg.stepKg : 0.25,
        ribbonCardFee: cfg?.ribbonCardFee ?? 50,
        deliveryTiers: parseDeliveryTiers(cfg?.deliveryTiers),
        paymentNoteBn: cfg?.paymentNoteBn ?? "",
        // Box orders go to the dedicated number when set, otherwise to the quote number.
        whatsapp: (cfg?.whatsapp || meta?.whatsapp || "").slice(0, 20),
      },
      packages: packages.map((p) => ({
        id: p.id,
        nameBn: p.nameBn,
        descBn: p.descBn,
        icon: p.icon,
        chambers: p.chambers,
        sizes: parseSizes(p.sizes),
      })),
      dates: dates.map((d) => ({
        id: d.id,
        nameBn: d.nameBn,
        originBn: d.originBn,
        pricePerKg: d.pricePerKg,
        color: d.color,
        descBn: d.descBn,
        hasImage: Boolean(d.imageData),
        imageVersion: d.imageVersion,
      })),
      ribbons: ribbons.map((r) => ({
        id: r.id,
        nameBn: r.nameBn,
        color: r.color,
        price: r.price,
      })),
    };

    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("GET /api/box-builder failed", err);
    return NextResponse.json({ error: "বক্স বিল্ডার লোড করা যায়নি" }, { status: 500 });
  }
}
