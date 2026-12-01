import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const key = new URL(request.url).searchParams.get("key") ?? "";
  if (!key.startsWith("uploads/") || key.length > 1024 || key.includes("..") || key.includes("\\")) {
    return NextResponse.json({ error: "Kunci berkas tidak valid." }, { status: 400 });
  }
  if (!/\.(png|jpe?g|gif|webp|avif)$/i.test(key)) {
    return NextResponse.json({ error: "Hanya gambar yang memiliki URL publik." }, { status: 400 });
  }

  const publicBaseUrl = process.env.S3_PUBLIC_BASE_URL?.trim().replace(/\/$/, "");
  if (!publicBaseUrl) {
    return NextResponse.json({ error: "S3_PUBLIC_BASE_URL belum dikonfigurasi." }, { status: 503 });
  }

  const encodedKey = key.split("/").map((segment) => encodeURIComponent(segment)).join("/");
  return NextResponse.json({ url: `${publicBaseUrl}/${encodedKey}` }, {
    headers: { "Cache-Control": "public, max-age=3600" },
  });
}
