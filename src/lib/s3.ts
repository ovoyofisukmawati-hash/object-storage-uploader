import { S3Client } from "@aws-sdk/client-s3";

let client: S3Client | undefined;

export function getS3Client() {
  const { S3_ENDPOINT, S3_REGION, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY } = process.env;
  if (!S3_ENDPOINT || !S3_REGION || !S3_ACCESS_KEY_ID || !S3_SECRET_ACCESS_KEY || !process.env.S3_BUCKET) {
    throw new Error("Konfigurasi Object Storage belum lengkap. Periksa environment variables S3_ di server.");
  }
  client ??= new S3Client({
    endpoint: S3_ENDPOINT,
    region: S3_REGION,
    forcePathStyle: true,
    credentials: { accessKeyId: S3_ACCESS_KEY_ID, secretAccessKey: S3_SECRET_ACCESS_KEY },
  });
  return client;
}

export function getBucket() {
  if (!process.env.S3_BUCKET) throw new Error("S3_BUCKET belum dikonfigurasi.");
  return process.env.S3_BUCKET;
}

export function maxUploadBytes() {
  const configured = Number(process.env.MAX_UPLOAD_BYTES ?? 50 * 1024 * 1024);
  return Number.isSafeInteger(configured) && configured > 0 ? configured : 50 * 1024 * 1024;
}

export function isManagedKey(key: string) {
  return key.startsWith("uploads/") && key.length <= 1024 && !key.includes("..") && !key.includes("\\");
}
