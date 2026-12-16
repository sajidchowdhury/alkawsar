import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ensureBoxSeed } from "@/lib/box-seed";
import { parseDeliveryTiers, priceOrder } from "@/lib/box-pricing";
import { sendBoxOrderEmail } from "@/lib/mailer";
import type { BoxConfigPublic, BoxOrderPayload } from "@/lib/box-types";

export const dynamic = "force-dynamic";

/** Normalize a Bangladeshi mobile number to 01XXXXXXXXX; null when invalid. */
function normalizePhone(p: unknown): string | null {
  const s = String(p ?? "").replace(/[\s\-()+.]/g, "");
  if (/^8801[3-9]\d{8}$/.test(s)) return `0${s.slice(3)}`;
  if (/^01[3-9]\d{8}$/.test(s)) return s;
  return null;
}

/** Public: place a box order. Totals are recomputed server-side from the DB. */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as BoxOrderPayload | null;
  if (!body) {
    return NextResponse.json({ ok: false, error: "ভুল ডেটা" }, { status: 400 });
  }

  const phone = normalizePhone(body.phone);
  if (!phone) {
    return NextResponse.json({ ok: false, error: "সঠিক বাংলাদেশি মোবাইল নম্বর দিন (01XXXXXXXXX)" }, { status: 400 });
  }

  try {
    await ensureBoxSeed();

    const [cfg, meta] = await Promise.all([
      db.boxConfig.findUnique({ where: { id: "main" } }),
      db.siteMeta.findUnique({ where: { id: "main" }, select: { whatsapp: true, email: true } }),
    ]);
    if (cfg && !cfg.enabled) {
      return NextResponse.json({ ok: false, error: "বক্স বিল্ডার এখন বন্ধ আছে" }, { status: 403 });
    }

    const config: BoxConfigPublic = {
      enabled: cfg?.enabled ?? true,
      titleBn: cfg?.titleBn ?? "",
      subtitleBn: cfg?.subtitleBn ?? "",
      stepKg: cfg?.stepKg && cfg.stepKg > 0 ? cfg.stepKg : 0.25,
      ribbonCardFee: cfg?.ribbonCardFee ?? 50,
      deliveryTiers: parseDeliveryTiers(cfg?.deliveryTiers),
      paymentNoteBn: cfg?.paymentNoteBn ?? "",
      whatsapp: (cfg?.whatsapp || meta?.whatsapp || "").slice(0, 20),
    };

    const priced = await priceOrder(
      {
        name: body.name,
        phone,
        address: body.address,
        boxes: body.boxes,
      },
      config
    );
    if (!priced) {
      return NextResponse.json({ ok: false, error: "বক্সের তথ্য ভুল — আবার সাজিয়ে চেষ্টা করুন" }, { status: 400 });
    }

    // Generate a unique public order id (DB-####).
    let orderId = "";
    for (let i = 0; i < 6; i += 1) {
      const candidate = `DB-${1000 + Math.floor(Math.random() * 9000)}`;
      const clash = await db.boxOrder.findUnique({ where: { id: candidate }, select: { id: true } });
      if (!clash) {
        orderId = candidate;
        break;
      }
    }
    if (!orderId) orderId = `DB-${Date.now().toString().slice(-6)}`;

    const order = await db.boxOrder.create({
      data: {
        id: orderId,
        name: String(body.name ?? "").trim().slice(0, 60),
        phone,
        address: String(body.address ?? "").trim().slice(0, 200),
        boxes: JSON.stringify(priced.lines),
        boxTotal: priced.boxTotal,
        deliveryKg: priced.deliveryKg,
        delivery: priced.delivery,
        grandTotal: priced.grandTotal,
      },
    });

    // Notify the owner by e-mail (admin panel → settings → e-mail). A missing
    // Gmail SMTP config or an SMTP hiccup must never fail the order itself.
    let emailed = false;
    const ownerEmail = (meta?.email ?? "").trim();
    if (ownerEmail) {
      try {
        emailed = await sendBoxOrderEmail(ownerEmail, {
          orderId: order.id,
          name: order.name,
          phone: order.phone,
          address: order.address,
          lines: priced.lines,
          boxTotal: priced.boxTotal,
          deliveryKg: priced.deliveryKg,
          delivery: priced.delivery,
          grandTotal: priced.grandTotal,
        });
      } catch (err) {
        console.error("box order e-mail failed", err);
      }
    }

    return NextResponse.json({
      ok: true,
      orderId: order.id,
      boxTotal: priced.boxTotal,
      delivery: priced.delivery,
      deliveryKg: priced.deliveryKg,
      grandTotal: priced.grandTotal,
      whatsapp: config.whatsapp,
      emailed,
    });
  } catch (err) {
    console.error("POST /api/box-builder/order failed", err);
    return NextResponse.json({ ok: false, error: "সার্ভার সমস্যা — একটু পরে চেষ্টা করুন" }, { status: 500 });
  }
}
