import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isValidAdminCookie, ADMIN_COOKIE_NAME } from "@/lib/auth";
import { ensureBoxSeed } from "@/lib/box-seed";
import { parseDeliveryTiers, parseSizes } from "@/lib/box-pricing";
import type { BoxCartLine, BoxOrderPublic } from "@/lib/box-types";

export const dynamic = "force-dynamic";

// ─── guards & helpers ────────────────────────────────────────────────────────

function unauthorized() {
  return NextResponse.json({ ok: false, error: "অনুমতি নেই" }, { status: 401 });
}

function cleanStr(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function cleanColor(v: unknown): string {
  const s = typeof v === "string" ? v.trim() : "";
  return /^#[0-9a-fA-F]{3,8}$/.test(s) ? s : "";
}

function cleanPrice(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
}

function cleanWhatsapp(v: unknown): string {
  return typeof v === "string" ? v.replace(/[^0-9]/g, "").slice(0, 20) : "";
}

/** Validate + serialize the sizes array of a package. */
function cleanSizes(v: unknown): string | null {
  if (!Array.isArray(v) || v.length === 0 || v.length > 12) return null;
  const out: { kg: number; price: number }[] = [];
  for (const s of v) {
    if (!s || typeof s !== "object") return null;
    const kg = Number((s as { kg?: unknown }).kg);
    if (!Number.isFinite(kg) || kg <= 0 || kg > 50) return null;
    out.push({ kg: Math.round(kg * 1000) / 1000, price: cleanPrice((s as { price?: unknown }).price) });
  }
  // unique kg values, ascending
  out.sort((a, b) => a.kg - b.kg);
  for (let i = 1; i < out.length; i += 1) {
    if (out[i].kg === out[i - 1].kg) return null;
  }
  return JSON.stringify(out);
}

function cleanDeliveryTiers(v: unknown): string | null {
  if (!Array.isArray(v) || v.length === 0 || v.length > 20) return null;
  const out: [number, number][] = [];
  for (const t of v) {
    if (!Array.isArray(t) || t.length < 2) return null;
    const kg = Number(t[0]);
    const charge = Number(t[1]);
    if (!Number.isFinite(kg) || kg < 0 || !Number.isFinite(charge) || charge < 0) return null;
    out.push([Math.round(kg * 1000) / 1000, Math.round(charge)]);
  }
  out.sort((a, b) => a[0] - b[0]);
  return JSON.stringify(out);
}

function parseOrderBoxes(raw: string): BoxCartLine[] {
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? (arr as BoxCartLine[]) : [];
  } catch {
    return [];
  }
}

function toOrderPublic(o: {
  id: string;
  name: string;
  phone: string;
  address: string;
  boxes: string;
  boxTotal: number;
  deliveryKg: number;
  delivery: number;
  grandTotal: number;
  status: string;
  createdAt: Date;
}): BoxOrderPublic {
  return {
    id: o.id,
    name: o.name,
    phone: o.phone,
    address: o.address,
    boxes: parseOrderBoxes(o.boxes),
    boxTotal: o.boxTotal,
    deliveryKg: o.deliveryKg,
    delivery: o.delivery,
    grandTotal: o.grandTotal,
    status: o.status,
    createdAt: o.createdAt.toISOString(),
  };
}

// ─── GET: everything the management panel needs ──────────────────────────────

export async function GET(req: NextRequest) {
  if (!isValidAdminCookie(req.cookies.get(ADMIN_COOKIE_NAME)?.value)) return unauthorized();

  try {
    await ensureBoxSeed();
    const [cfg, packages, dates, ribbons, orders, meta] = await Promise.all([
      db.boxConfig.findUnique({ where: { id: "main" } }),
      db.boxPackage.findMany({ orderBy: { sortOrder: "asc" } }),
      db.boxDate.findMany({ orderBy: { sortOrder: "asc" } }),
      db.boxRibbon.findMany({ orderBy: { sortOrder: "asc" } }),
      db.boxOrder.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
      db.siteMeta.findUnique({ where: { id: "main" }, select: { whatsapp: true } }),
    ]);

    return NextResponse.json(
      {
        ok: true,
        config: {
          enabled: cfg?.enabled ?? true,
          titleBn: cfg?.titleBn ?? "",
          subtitleBn: cfg?.subtitleBn ?? "",
          stepKg: cfg?.stepKg ?? 0.25,
          ribbonCardFee: cfg?.ribbonCardFee ?? 50,
          deliveryTiers: parseDeliveryTiers(cfg?.deliveryTiers),
          paymentNoteBn: cfg?.paymentNoteBn ?? "",
          whatsapp: cfg?.whatsapp ?? "",
          effectiveWhatsapp: (cfg?.whatsapp || meta?.whatsapp || "").slice(0, 20),
        },
        packages: packages.map((p) => ({
          id: p.id,
          nameBn: p.nameBn,
          descBn: p.descBn,
          icon: p.icon,
          chambers: p.chambers,
          sizes: parseSizes(p.sizes),
          sortOrder: p.sortOrder,
          active: p.active,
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
          sortOrder: d.sortOrder,
          active: d.active,
        })),
        ribbons: ribbons.map((r) => ({
          id: r.id,
          nameBn: r.nameBn,
          color: r.color,
          price: r.price,
          sortOrder: r.sortOrder,
          active: r.active,
        })),
        orders: orders.map(toOrderPublic),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("GET /api/admin/box-builder failed", err);
    return NextResponse.json({ ok: false, error: "সার্ভার সমস্যা" }, { status: 500 });
  }
}

// ─── PUT: save the config card ───────────────────────────────────────────────

type ConfigBody = {
  enabled?: unknown;
  titleBn?: unknown;
  subtitleBn?: unknown;
  stepKg?: unknown;
  ribbonCardFee?: unknown;
  deliveryTiers?: unknown;
  paymentNoteBn?: unknown;
  whatsapp?: unknown;
};

export async function PUT(req: NextRequest) {
  if (!isValidAdminCookie(req.cookies.get(ADMIN_COOKIE_NAME)?.value)) return unauthorized();

  const body = (await req.json().catch(() => null)) as ConfigBody | null;
  if (!body) return NextResponse.json({ ok: false, error: "ভুল ডেটা" }, { status: 400 });

  const stepKgRaw = Number(body.stepKg);
  const stepKg = Number.isFinite(stepKgRaw) && stepKgRaw > 0 && stepKgRaw <= 5 ? Math.round(stepKgRaw * 1000) / 1000 : 0.25;
  const fee = cleanPrice(body.ribbonCardFee);
  const tiers = cleanDeliveryTiers(body.deliveryTiers);
  if (body.deliveryTiers !== undefined && tiers === null) {
    return NextResponse.json({ ok: false, error: "ডেলিভারি চার্জের ধাপগুলো ঠিক নয়" }, { status: 400 });
  }

  try {
    await db.boxConfig.upsert({
      where: { id: "main" },
      update: {
        enabled: typeof body.enabled === "boolean" ? body.enabled : true,
        titleBn: cleanStr(body.titleBn, 80) || "নিজের বক্স নিজেই সাজান",
        subtitleBn: cleanStr(body.subtitleBn, 160),
        stepKg,
        ribbonCardFee: fee,
        ...(tiers !== null ? { deliveryTiers: tiers } : {}),
        paymentNoteBn: cleanStr(body.paymentNoteBn, 300),
        whatsapp: cleanWhatsapp(body.whatsapp),
      },
      create: {
        id: "main",
        enabled: typeof body.enabled === "boolean" ? body.enabled : true,
        titleBn: cleanStr(body.titleBn, 80) || "নিজের বক্স নিজেই সাজান",
        subtitleBn: cleanStr(body.subtitleBn, 160),
        stepKg,
        ribbonCardFee: fee,
        ...(tiers !== null ? { deliveryTiers: tiers } : { deliveryTiers: "[]" }),
        paymentNoteBn: cleanStr(body.paymentNoteBn, 300),
        whatsapp: cleanWhatsapp(body.whatsapp),
      },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PUT /api/admin/box-builder failed", err);
    return NextResponse.json({ ok: false, error: "সার্ভার সমস্যা" }, { status: 500 });
  }
}

// ─── POST: create / update / delete packages, dates and ribbons ─────────────

type EntityBody = {
  kind?: unknown; // package | date | ribbon
  action?: unknown; // create | update | delete
  data?: unknown;
};

export async function POST(req: NextRequest) {
  if (!isValidAdminCookie(req.cookies.get(ADMIN_COOKIE_NAME)?.value)) return unauthorized();

  const body = (await req.json().catch(() => null)) as EntityBody | null;
  if (!body || typeof body.kind !== "string" || typeof body.action !== "string" || !body.data || typeof body.data !== "object") {
    return NextResponse.json({ ok: false, error: "ভুল ডেটা" }, { status: 400 });
  }

  const data = body.data as Record<string, unknown>;
  const id = typeof data.id === "string" ? data.id.trim() : "";

  try {
    // ── packages ──
    if (body.kind === "package") {
      if (body.action === "create") {
        const nameBn = cleanStr(data.nameBn, 60);
        if (!nameBn) return NextResponse.json({ ok: false, error: "প্যাকেজিংয়ের নাম দিন" }, { status: 400 });
        const sizes = cleanSizes(data.sizes ?? [{ kg: 1, price: 0 }]);
        if (!sizes) return NextResponse.json({ ok: false, error: "সাইজগুলো ঠিক নয়" }, { status: 400 });
        const icon = ["paper", "carton", "plastic"].includes(String(data.icon)) ? String(data.icon) : "paper";
        const chambersRaw = Number(data.chambers);
        const chambers = Number.isInteger(chambersRaw) && chambersRaw >= 0 && chambersRaw <= 24 ? chambersRaw : 0;
        const max = await db.boxPackage.aggregate({ _max: { sortOrder: true } });
        const row = await db.boxPackage.create({
          data: {
            nameBn,
            descBn: cleanStr(data.descBn, 120),
            icon,
            chambers,
            sizes,
            sortOrder: (max._max.sortOrder ?? 0) + 1,
          },
        });
        return NextResponse.json({ ok: true, id: row.id });
      }
      if (body.action === "update") {
        if (!id) return NextResponse.json({ ok: false, error: "আইডি দিন" }, { status: 400 });
        const update: Record<string, unknown> = {};
        const nameBn = cleanStr(data.nameBn, 60);
        if (nameBn) update.nameBn = nameBn;
        if (data.descBn !== undefined) update.descBn = cleanStr(data.descBn, 120);
        if (data.icon !== undefined && ["paper", "carton", "plastic"].includes(String(data.icon))) update.icon = String(data.icon);
        if (data.chambers !== undefined) {
          const chambersRaw = Number(data.chambers);
          if (Number.isInteger(chambersRaw) && chambersRaw >= 0 && chambersRaw <= 24) update.chambers = chambersRaw;
        }
        if (data.sizes !== undefined) {
          const sizes = cleanSizes(data.sizes);
          if (!sizes) return NextResponse.json({ ok: false, error: "সাইজগুলো ঠিক নয়" }, { status: 400 });
          update.sizes = sizes;
        }
        if (typeof data.active === "boolean") update.active = data.active;
        await db.boxPackage.update({ where: { id }, data: update });
        return NextResponse.json({ ok: true });
      }
      if (body.action === "delete") {
        if (!id) return NextResponse.json({ ok: false, error: "আইডি দিন" }, { status: 400 });
        await db.boxPackage.delete({ where: { id } });
        return NextResponse.json({ ok: true });
      }
    }

    // ── dates ──
    if (body.kind === "date") {
      if (body.action === "create") {
        const nameBn = cleanStr(data.nameBn, 60);
        if (!nameBn) return NextResponse.json({ ok: false, error: "খেজুরের নাম দিন" }, { status: 400 });
        const max = await db.boxDate.aggregate({ _max: { sortOrder: true } });
        const row = await db.boxDate.create({
          data: {
            nameBn,
            originBn: cleanStr(data.originBn, 40),
            pricePerKg: cleanPrice(data.pricePerKg),
            color: cleanColor(data.color) || "#6b4423",
            descBn: cleanStr(data.descBn, 200),
            sortOrder: (max._max.sortOrder ?? 0) + 1,
          },
        });
        return NextResponse.json({ ok: true, id: row.id });
      }
      if (body.action === "update") {
        if (!id) return NextResponse.json({ ok: false, error: "আইডি দিন" }, { status: 400 });
        const update: Record<string, unknown> = {};
        const nameBn = cleanStr(data.nameBn, 60);
        if (nameBn) update.nameBn = nameBn;
        if (data.originBn !== undefined) update.originBn = cleanStr(data.originBn, 40);
        if (data.pricePerKg !== undefined) update.pricePerKg = cleanPrice(data.pricePerKg);
        if (data.color !== undefined) update.color = cleanColor(data.color) || "#6b4423";
        if (data.descBn !== undefined) update.descBn = cleanStr(data.descBn, 200);
        if (typeof data.active === "boolean") update.active = data.active;
        await db.boxDate.update({ where: { id }, data: update });
        return NextResponse.json({ ok: true });
      }
      if (body.action === "delete") {
        if (!id) return NextResponse.json({ ok: false, error: "আইডি দিন" }, { status: 400 });
        await db.boxDate.delete({ where: { id } });
        return NextResponse.json({ ok: true });
      }
    }

    // ── ribbons ──
    if (body.kind === "ribbon") {
      if (body.action === "create") {
        const nameBn = cleanStr(data.nameBn, 60);
        if (!nameBn) return NextResponse.json({ ok: false, error: "রিবনের নাম দিন" }, { status: 400 });
        const max = await db.boxRibbon.aggregate({ _max: { sortOrder: true } });
        const row = await db.boxRibbon.create({
          data: {
            nameBn,
            color: cleanColor(data.color),
            price: cleanPrice(data.price),
            sortOrder: (max._max.sortOrder ?? 0) + 1,
          },
        });
        return NextResponse.json({ ok: true, id: row.id });
      }
      if (body.action === "update") {
        if (!id) return NextResponse.json({ ok: false, error: "আইডি দিন" }, { status: 400 });
        const update: Record<string, unknown> = {};
        const nameBn = cleanStr(data.nameBn, 60);
        if (nameBn) update.nameBn = nameBn;
        if (data.color !== undefined) update.color = cleanColor(data.color);
        if (data.price !== undefined) update.price = cleanPrice(data.price);
        if (typeof data.active === "boolean") update.active = data.active;
        await db.boxRibbon.update({ where: { id }, data: update });
        return NextResponse.json({ ok: true });
      }
      if (body.action === "delete") {
        if (!id) return NextResponse.json({ ok: false, error: "আইডি দিন" }, { status: 400 });
        await db.boxRibbon.delete({ where: { id } });
        return NextResponse.json({ ok: true });
      }
    }

    return NextResponse.json({ ok: false, error: "অজানা অনুরোধ" }, { status: 400 });
  } catch (err) {
    console.error("POST /api/admin/box-builder failed", err);
    return NextResponse.json({ ok: false, error: "সার্ভার সমস্যা" }, { status: 500 });
  }
}

// ─── PATCH: order status ─────────────────────────────────────────────────────

export async function PATCH(req: NextRequest) {
  if (!isValidAdminCookie(req.cookies.get(ADMIN_COOKIE_NAME)?.value)) return unauthorized();

  const body = (await req.json().catch(() => null)) as { orderId?: unknown; status?: unknown } | null;
  const orderId = body && typeof body.orderId === "string" ? body.orderId.trim() : "";
  const status = body && typeof body.status === "string" ? body.status : "";
  if (!orderId || !["new", "done"].includes(status)) {
    return NextResponse.json({ ok: false, error: "ভুল ডেটা" }, { status: 400 });
  }

  try {
    await db.boxOrder.update({ where: { id: orderId }, data: { status } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PATCH /api/admin/box-builder failed", err);
    return NextResponse.json({ ok: false, error: "অর্ডার পাওয়া যায়নি" }, { status: 404 });
  }
}

// ─── DELETE: remove an order ─────────────────────────────────────────────────

export async function DELETE(req: NextRequest) {
  if (!isValidAdminCookie(req.cookies.get(ADMIN_COOKIE_NAME)?.value)) return unauthorized();

  const orderId = req.nextUrl.searchParams.get("orderId");
  if (!orderId) return NextResponse.json({ ok: false, error: "আইডি দিন" }, { status: 400 });

  try {
    await db.boxOrder.delete({ where: { id: orderId } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/admin/box-builder failed", err);
    return NextResponse.json({ ok: false, error: "অর্ডার পাওয়া যায়নি" }, { status: 404 });
  }
}
