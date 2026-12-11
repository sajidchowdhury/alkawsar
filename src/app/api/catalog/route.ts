import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ensureSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";

/**
 * Public catalog feed — the single source of truth the website displays.
 * Products and categories only; rates are never published — visitors ask
 * for them through the quotation flow.
 */
export async function GET() {
  try {
    await ensureSeed();

    const [products, meta, categories] = await Promise.all([
      db.product.findMany({ orderBy: { sortOrder: "asc" } }),
      db.siteMeta.findUnique({ where: { id: "main" } }),
      db.category.findMany({ orderBy: { sortOrder: "asc" } }),
    ]);

    const data = {
      products: products.map((p) => ({
        slug: p.slug,
        nameBn: p.nameBn,
        nameEn: p.nameEn,
        gradeBn: p.gradeBn,
        descBn: p.descBn,
        category: p.category,
        typeBn: p.typeBn,
        typeEn: p.typeEn,
        kgPerBox: p.kgPerBox > 0 ? p.kgPerBox : 3,
        stock: p.stock,
        packSizeBn: p.packSizeBn,
        hasImage: Boolean(p.imageData),
        imageVersion: p.imageVersion,
        updatedAt: p.updatedAt.toISOString(),
      })),
      categories: categories.map((c) => ({
        id: c.id,
        labelBn: c.labelBn,
        hasImage: Boolean(c.imageData),
        imageVersion: c.imageVersion,
        imagePath: c.imagePath,
      })),
      meta: {
        whatsapp: meta?.whatsapp ?? "",
        email: meta?.email ?? "",
        updatedAt: (meta?.updatedAt ?? new Date()).toISOString(),
      },
    };

    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("GET /api/catalog failed", err);
    return NextResponse.json({ error: "পণ্যের তালিকা লোড করা যায়নি" }, { status: 500 });
  }
}
