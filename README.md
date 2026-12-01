# Ruang Berkas — Object Storage Uploader

Aplikasi responsif untuk upload dan mengelola gambar serta berkas pada layanan S3-compatible.

## Menjalankan lokal

Butuh Node.js 20.9 atau lebih baru.

```bash
cp .env.example .env.local
npm install
npm run dev
```

Isi `.env.local` dengan endpoint, bucket, kredensial S3, kata sandi admin, dan secret sesi acak minimal 32 karakter.

## Environment variables

- `S3_ENDPOINT` — endpoint API S3 atau R2
- `S3_REGION` — region provider, misalnya `auto`
- `S3_BUCKET` — nama bucket
- `S3_ACCESS_KEY_ID` — access key sisi server
- `S3_SECRET_ACCESS_KEY` — secret key sisi server
- `ADMIN_PASSWORD` — kata sandi dashboard
- `APP_SESSION_SECRET` — secret acak minimal 32 karakter
- `MAX_UPLOAD_BYTES` — batas ukuran per file; default 50 MiB

## Keamanan

Gunakan HTTPS dan kredensial khusus aplikasi dengan izin minimum. Jangan pernah menaruh Secret Key pada kode frontend atau environment dengan awalan `NEXT_PUBLIC_`. Rotasi kredensial lama yang pernah tampil atau dibagikan.

Atur CORS bucket agar mengizinkan metode `PUT` dan header `Content-Type` dari origin aplikasi, misalnya:

```json
[
  {
    "AllowedOrigins": ["http://localhost:3000", "https://domain-anda.example"],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["Content-Type", "*"],
    "MaxAgeSeconds": 3600
  }
]
```

## Scripts

- `npm run dev`
- `npm run build`
- `npm run start`
- `npm run typecheck`
