import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { NextResponse } from "next/server";
import { hasValidSession, unauthorized } from "@/lib/auth";
import { getBucket, getS3Client, isManagedKey } from "@/lib/s3";

export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!(await hasValidSession())) return unauthorized();
  const key = new URL(request.url).searchParams.get("key") ?? "";
  if (!isManagedKey(key)) return NextResponse.json({ error: "Berkas tidak valid." }, { status: 400 });
  try {
    const name = key.split("/").at(-1)?.replace(/["\\\r\n]/g, "_") ?? "file";
    const url = await getSignedUrl(getS3Client(), new GetObjectCommand({
      Bucket: getBucket(),
      Key: key,
      ResponseContentDisposition: `attachment; filename="${name}"`,
    }), { expiresIn: 120 });
    return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal membuat tautan berkas.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
