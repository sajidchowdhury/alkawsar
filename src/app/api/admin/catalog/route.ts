import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isValidAdminCookie, ADMIN_COOKIE_NAME } from "@/lib/auth";

type UpdateBody = {
  stock?: Record<string, unknown>;
  packSizes?: Record<string, unknown>;
  types?: Record<string, { typeBn?: unknown; typeEn?: unknown; kgPerBox?: unknown }>;
};

/** Owner-only: update stock status, pack sizes and quote-builder fields. */
export async function POST(req: NextRequest) {
  if (!isValidAdminCookie(req.cookies.get(ADMIN_COOKIE_NAME)?.value)) {
    return NextResponse.json({ ok: false, error: "অনুমতি নেই" }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as UpdateBody | null;
  if (!body) {
    return NextResponse.json({ ok: false, error: "ভুল ডেটা" }, { status: 400 });
  }

  try {
    const products = await db.product.findMany();
    let changed = 0;

    for (const p of products) {
      const stock = body.stock?.[p.slug];
      if ((stock === "available" || stock === "coming") && stock !== p.stock) {
        await db.product.update({ where: { id: p.id }, data: { stock } });
        changed += 1;
      }

      const packSize = body.packSizes?.[p.slug];
      if (typeof packSize === "string") {
        const cleaned = packSize.trim().slice(0, 30);
        if (cleaned && cleaned !== p.packSizeBn) {
          await db.product.update({ where: { id: p.id }, data: { packSizeBn: cleaned } });
          changed += 1;
        }
      }

      // Quote-builder fields: product family (sidebar grouping) and kg per box.
      const t = body.types?.[p.slug];
      if (t && typeof t === "object") {
        const typeBn = typeof t.typeBn === "string" ? t.typeBn.trim().slice(0, 40) : "";
        const typeEn = typeof t.typeEn === "string" ? t.typeEn.trim().slice(0, 40) : "";
        const kgRaw = Number(t.kgPerBox);
        const kgPerBox = Number.isFinite(kgRaw) && kgRaw > 0 && kgRaw <= 100 ? kgRaw : null;
        if (
          typeBn !== p.typeBn ||
          typeEn !== p.typeEn ||
          (kgPerBox !== null && kgPerBox !== p.kgPerBox)
        ) {
          await db.product.update({
            where: { id: p.id },
            data: {
              ...(typeBn !== p.typeBn ? { typeBn } : {}),
              ...(typeEn !== p.typeEn ? { typeEn } : {}),
              ...(kgPerBox !== null && kgPerBox !== p.kgPerBox ? { kgPerBox } : {}),
            },
          });
          changed += 1;
        }
      }
    }

    return NextResponse.json({ ok: true, changed });
  } catch (err) {
    console.error("POST /api/admin/catalog failed", err);
    return NextResponse.json({ ok: false, error: "সার্ভার সমস্যা" }, { status: 500 });
  }
}
