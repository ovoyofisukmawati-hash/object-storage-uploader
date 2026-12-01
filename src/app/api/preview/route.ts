import { NextResponse } from "next/server";
import { getBucket, isManagedKey } from "@/lib/s3";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const key = new URL(request.url).searchParams.get("key") ?? "";
  if (!isManagedKey(key) || !/\.(png|jpe?g|gif|webp|avif)$/i.test(key)) {
    return NextResponse.json({ error: "Preview hanya tersedia untuk gambar." }, { status: 400 });
  }

  const publicBaseUrl = process.env.S3_PUBLIC_BASE_URL?.trim().replace(/\/$/, "");
  if (!publicBaseUrl) {
    return NextResponse.json({
      error: "S3_PUBLIC_BASE_URL belum dikonfigurasi. Aktifkan akses publik bucket dan setel domain publik.",
      bucket: getBucket(),
      key,
    }, { status: 503 });
  }

  const encodedKey = key.split("/").map((segment) => encodeURIComponent(segment)).join("/");
  const url = `${publicBaseUrl}/${encodedKey}`;
  return NextResponse.redirect(url, {
    status: 302,
    headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" },
  });
}
