import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ensureBoxSeed } from "@/lib/box-seed";
import { ensureSeed } from "@/lib/seed";
import { parseDeliveryTiers, parseSizes } from "@/lib/box-pricing";
import type { BoxBuilderPublicData } from "@/lib/box-types";

export const dynamic = "force-dynamic";

/**
 * Public Box Builder feed — everything the "নিজের বক্স সাজান" wizard renders.
 * Date varieties come straight from the product catalog (the owner manages
 * products — name, origin, per-kg price, photo — from the admin panel), so only
 * products that exist and are in stock can be scooped into boxes. When the
 * feature is disabled the config says so and the UI shows a friendly notice.
 */
export async function GET() {
  try {
    await ensureBoxSeed();
    await ensureSeed();

    const [cfg, meta, packages, products, ribbons] = await Promise.all([
      db.boxConfig.findUnique({ where: { id: "main" } }),
      db.siteMeta.findUnique({ where: { id: "main" }, select: { whatsapp: true } }),
      db.boxPackage.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
      db.product.findMany({
        where: { inBoxBuilder: true, stock: "available" },
        orderBy: { sortOrder: "asc" },
      }),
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
      dates: products.map((p) => ({
        id: p.slug,
        nameBn: p.nameBn,
        originBn: p.originBn,
        pricePerKg: p.pricePerKg,
        color: p.color,
        descBn: p.descBn,
        hasImage: Boolean(p.imageData),
        imageVersion: p.imageVersion,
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
