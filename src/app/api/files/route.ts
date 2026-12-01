import { DeleteObjectCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import { hasValidSession, unauthorized } from "@/lib/auth";
import { getBucket, getS3Client, isManagedKey } from "@/lib/s3";

export const runtime = "nodejs";

export async function GET() {
  if (!(await hasValidSession())) return unauthorized();
  try {
    const result = await getS3Client().send(new ListObjectsV2Command({ Bucket: getBucket(), Prefix: "uploads/", MaxKeys: 500 }));
    const files = (result.Contents ?? []).filter((item) => item.Key && isManagedKey(item.Key)).map((item) => ({
      key: item.Key!,
      size: item.Size ?? 0,
      lastModified: item.LastModified?.toISOString() ?? null,
    })).sort((a, b) => (b.lastModified ?? "").localeCompare(a.lastModified ?? ""));
    return NextResponse.json({ files });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal memuat daftar berkas.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  if (!(await hasValidSession())) return unauthorized();
  try {
    const key = new URL(request.url).searchParams.get("key") ?? "";
    if (!isManagedKey(key)) return NextResponse.json({ error: "Berkas tidak valid." }, { status: 400 });
    await getS3Client().send(new DeleteObjectCommand({ Bucket: getBucket(), Key: key }));
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal menghapus berkas.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
