import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/setup-access";
import { requireUser } from "@/lib/server-user";

export const dynamic = "force-dynamic";

const ALLOWED_PNG = /^(1h|4h)_(backtest|walk_forward)_(classification_report|confusion_matrix|prediction_error|rocauc|pr_curve)\.png$/;
const ASSET_DIR = path.join(process.cwd(), "public", "admin-yellowbrick");

/** Menyajikan ringkasan dan gambar grafik Yellowbrick khusus untuk akun admin. */
export async function GET(req: NextRequest) {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;
  if (!isAdmin(user)) return NextResponse.json({ error: "Hanya admin." }, { status: 403 });

  const manifest = req.nextUrl.searchParams.get("manifest");
  if (manifest === "1") {
    try {
      const raw = await fs.readFile(path.join(ASSET_DIR, "manifest.json"), "utf-8");
      return new NextResponse(raw, {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
      });
    } catch {
      return NextResponse.json({ error: "Manifest Yellowbrick belum tersedia." }, { status: 404 });
    }
  }

  const file = req.nextUrl.searchParams.get("file") ?? "";
  if (!ALLOWED_PNG.test(file)) {
    return NextResponse.json({ error: "Nama berkas grafik tidak valid." }, { status: 400 });
  }

  try {
    const buf = await fs.readFile(path.join(ASSET_DIR, file));
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch {
    return NextResponse.json({ error: "Gambar Yellowbrick tidak ditemukan." }, { status: 404 });
  }
}
