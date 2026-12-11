import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isValidAdminCookie, ADMIN_COOKIE_NAME } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Where quote requests are delivered — configured by the owner in the admin panel. */
type SettingsBody = {
  whatsapp?: unknown;
  email?: unknown;
};

/** Normalize a WhatsApp number to digits only (wa.me wants no "+", spaces or dashes). */
function cleanWhatsapp(v: unknown, max = 20): string {
  if (typeof v !== "string") return "";
  return v.replace(/[^0-9]/g, "").slice(0, max);
}

function cleanEmail(v: unknown, max = 120): string {
  if (typeof v !== "string") return "";
  return v.trim().toLowerCase().slice(0, max);
}

/** Owner-only: read the current quote-delivery settings. */
export async function GET(req: NextRequest) {
  if (!isValidAdminCookie(req.cookies.get(ADMIN_COOKIE_NAME)?.value)) {
    return NextResponse.json({ ok: false, error: "অনুমতি নেই" }, { status: 401 });
  }
  const meta = await db.siteMeta.findUnique({ where: { id: "main" } });
  return NextResponse.json(
    { ok: true, whatsapp: meta?.whatsapp ?? "", email: meta?.email ?? "" },
    { headers: { "Cache-Control": "no-store" } }
  );
}

/** Owner-only: save where quotes should be sent (WhatsApp number / e-mail). */
export async function PUT(req: NextRequest) {
  if (!isValidAdminCookie(req.cookies.get(ADMIN_COOKIE_NAME)?.value)) {
    return NextResponse.json({ ok: false, error: "অনুমতি নেই" }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as SettingsBody | null;
  if (!body) {
    return NextResponse.json({ ok: false, error: "ভুল ডেটা" }, { status: 400 });
  }

  const whatsapp = cleanWhatsapp(body.whatsapp);
  const email = cleanEmail(body.email);

  if (!whatsapp && !email) {
    return NextResponse.json(
      { ok: false, error: "WhatsApp নম্বর বা ইমেইল — অন্তত একটি দিন" },
      { status: 400 }
    );
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ ok: false, error: "ইমেইল ঠিক নয়" }, { status: 400 });
  }
  if (whatsapp && whatsapp.length < 8) {
    return NextResponse.json(
      { ok: false, error: "WhatsApp নম্বরে কান্ট্রি কোডসহ ডিজিট দিন (যেমন 8801731779724)" },
      { status: 400 }
    );
  }

  try {
    await db.siteMeta.upsert({
      where: { id: "main" },
      update: { whatsapp, email },
      create: { id: "main", whatsapp, email },
    });
    return NextResponse.json({ ok: true, whatsapp, email });
  } catch (err) {
    console.error("PUT /api/admin/settings failed", err);
    return NextResponse.json({ ok: false, error: "সার্ভার সমস্যা" }, { status: 500 });
  }
}
