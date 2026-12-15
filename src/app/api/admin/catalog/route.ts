import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isValidAdminCookie, ADMIN_COOKIE_NAME } from "@/lib/auth";

type UpdateBody = {
  stock?: Record<string, unknown>;
  packSizes?: Record<string, unknown>;
  types?: Record<string, { typeBn?: unknown; typeEn?: unknown; kgPerBox?: unknown }>;
  box?: Record<string, { originBn?: unknown; pricePerKg?: unknown; color?: unknown; inBoxBuilder?: unknown }>;
};

function unauthorized() {
  return NextResponse.json({ ok: false, error: "অনুমতি নেই" }, { status: 401 });
}

/** Owner-only: the per-product box-builder fields. The public catalog feed
 * never carries prices, so the admin panel pulls them from here instead. */
export async function GET(req: NextRequest) {
  if (!isValidAdminCookie(req.cookies.get(ADMIN_COOKIE_NAME)?.value)) return unauthorized();

  try {
    const products = await db.product.findMany({
      orderBy: { sortOrder: "asc" },
      select: {
        slug: true,
        originBn: true,
        pricePerKg: true,
        color: true,
        inBoxBuilder: true,
      },
    });
    const box: Record<string, { originBn: string; pricePerKg: number; color: string; inBoxBuilder: boolean }> = {};
    for (const p of products) {
      box[p.slug] = {
        originBn: p.originBn,
        pricePerKg: p.pricePerKg,
        color: p.color,
        inBoxBuilder: p.inBoxBuilder,
      };
    }
    return NextResponse.json({ ok: true, box }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("GET /api/admin/catalog failed", err);
    return NextResponse.json({ ok: false, error: "সার্ভার সমস্যা" }, { status: 500 });
  }
}

/** Owner-only: update stock status, pack sizes, quote-builder and box-builder fields. */
export async function POST(req: NextRequest) {
  if (!isValidAdminCookie(req.cookies.get(ADMIN_COOKIE_NAME)?.value)) {
    return unauthorized();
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

      // Box-builder fields: origin, per-kg price (box builder only — never the
      // quotation), preview swatch color and the box-builder on/off switch.
      const b = body.box?.[p.slug];
      if (b && typeof b === "object") {
        const update: Record<string, unknown> = {};
        if (typeof b.originBn === "string") {
          const origin = b.originBn.trim().slice(0, 40);
          if (origin !== p.originBn) update.originBn = origin;
        }
        if (b.pricePerKg !== undefined) {
          const n = Number(b.pricePerKg);
          if (Number.isFinite(n) && n >= 0 && Math.round(n) !== p.pricePerKg) {
            update.pricePerKg = Math.round(n);
          }
        }
        if (typeof b.color === "string" && /^#[0-9a-fA-F]{3,8}$/.test(b.color.trim()) && b.color.trim() !== p.color) {
          update.color = b.color.trim();
        }
        if (typeof b.inBoxBuilder === "boolean" && b.inBoxBuilder !== p.inBoxBuilder) {
          update.inBoxBuilder = b.inBoxBuilder;
        }
        if (Object.keys(update).length > 0) {
          await db.product.update({ where: { id: p.id }, data: update });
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
