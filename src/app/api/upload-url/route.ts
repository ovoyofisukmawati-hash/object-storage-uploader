import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { hasValidSession, unauthorized } from "@/lib/auth";
import { getBucket, getS3Client, maxUploadBytes } from "@/lib/s3";

export const runtime = "nodejs";

const allowedTypes = new Set([
  "image/jpeg", "image/png", "image/gif", "image/webp", "image/avif",
  "application/pdf", "text/plain", "text/csv", "application/json",
  "application/zip", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/msword", "application/vnd.ms-excel", "application/octet-stream",
]);

function safeExtension(filename: string) {
  return filename.toLowerCase().match(/\.[a-z0-9]{1,10}$/)?.[0] ?? "";
}

export async function POST(request: Request) {
  if (!(await hasValidSession())) return unauthorized();
  try {
    const body: unknown = await request.json();
    if (typeof body !== "object" || body === null) return NextResponse.json({ error: "Data berkas tidak valid." }, { status: 400 });
    const { name, type, size } = body as { name?: unknown; type?: unknown; size?: unknown };
    if (typeof name !== "string" || name.length < 1 || name.length > 255 || typeof size !== "number" || !Number.isSafeInteger(size) || size < 1) {
      return NextResponse.json({ error: "Nama atau ukuran berkas tidak valid." }, { status: 400 });
    }
    const contentType = typeof type === "string" && type ? type.toLowerCase() : "application/octet-stream";
    if (!allowedTypes.has(contentType)) return NextResponse.json({ error: "Jenis berkas ini belum didukung." }, { status: 415 });
    if (size > maxUploadBytes()) return NextResponse.json({ error: `Ukuran berkas melebihi batas ${Math.floor(maxUploadBytes() / 1024 / 1024)} MB.` }, { status: 413 });

    const key = `uploads/${randomUUID()}${safeExtension(name)}`;
    const command = new PutObjectCommand({ Bucket: getBucket(), Key: key, ContentType: contentType, ContentLength: size });
    const uploadUrl = await getSignedUrl(getS3Client(), command, { expiresIn: 300 });
    return NextResponse.json({ uploadUrl, key }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Tidak dapat menyiapkan upload.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
