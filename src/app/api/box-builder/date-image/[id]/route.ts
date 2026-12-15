import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Detect content type from the base64 header (uploads are JPEG/PNG/WebP). */
function sniffContentType(b64: string): string {
  if (b64.startsWith("/9j/")) return "image/jpeg";
  if (b64.startsWith("iVBORw0KGgo")) return "image/png";
  if (b64.startsWith("UklGR")) return "image/webp";
  return "image/jpeg";
}

/**
 * Public Box Builder date image endpoint — serves the owner-uploaded photo for
 * a date variety. Versioned URL (?v=imageVersion) caches hard but busts right.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const row = await db.boxDate.findUnique({
      where: { id },
      select: { imageData: true },
    });

    if (!row?.imageData) {
      return NextResponse.json({ error: "ছবি নেই" }, { status: 404 });
    }

    const clean = row.imageData.includes(",")
      ? row.imageData.slice(row.imageData.indexOf(",") + 1)
      : row.imageData;
    const bytes = Buffer.from(clean, "base64");
    if (bytes.length === 0) {
      return NextResponse.json({ error: "ছবি নেই" }, { status: 404 });
    }

    return new NextResponse(bytes, {
      headers: {
        "Content-Type": sniffContentType(clean),
        "Content-Length": String(bytes.length),
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (err) {
    console.error("GET /api/box-builder/date-image failed", err);
    return NextResponse.json({ error: "সার্ভার সমস্যা" }, { status: 500 });
  }
}
