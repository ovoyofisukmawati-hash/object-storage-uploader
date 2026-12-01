import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { NextResponse } from "next/server";
import { hasValidSession, unauthorized } from "@/lib/auth";
import { getBucket, getS3Client, isManagedKey } from "@/lib/s3";

export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!(await hasValidSession())) return unauthorized();
  const key = new URL(request.url).searchParams.get("key") ?? "";
  if (!isManagedKey(key) || !/\.(png|jpe?g|gif|webp|avif)$/i.test(key)) {
    return NextResponse.json({ error: "Preview hanya tersedia untuk gambar." }, { status: 400 });
  }
  try {
    const url = await getSignedUrl(getS3Client(), new GetObjectCommand({
      Bucket: getBucket(),
      Key: key,
      ResponseContentDisposition: "inline",
    }), { expiresIn: 120 });
    return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal membuat preview.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
