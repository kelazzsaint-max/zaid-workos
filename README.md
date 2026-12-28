# Khawarizmi WorkOS

Aplikasi web untuk mengelola proyek dan klien di software house. Ada empat role: Admin, PM, Developer, dan Client.

## Fitur

- Autentikasi dengan sesi di database, logout langsung membatalkan sesi.
- Pembatasan percobaan login: 5 kegagalan per 15 menit per email+IP.
- Proyek, anggota, milestone, task, komentar, persetujuan klien, riwayat aktivitas, notifikasi, dashboard.
- Isolasi data per klien dan per proyek.

## Teknologi

SvelteKit, TypeScript, Cloudflare Workers, Cloudflare D1, Drizzle ORM, dan Vitest.

## Staging

https://zaid-workos.mamboo.workers.dev

## Menjalankan di Komputer Lokal

Kebutuhan: Node.js dan pnpm.

```bash
pnpm install
pnpm exec wrangler d1 migrations apply zaid-workos-db --local
pnpm db:seed
pnpm dev
```

Aplikasi berjalan di `http://localhost:5173`. Perintah `pnpm db:seed` menghapus data lokal lama lalu mengisinya lagi.

## Konfigurasi

- `wrangler.jsonc`: binding D1 `DB`, nama database `zaid-workos-db`, folder migrasi `drizzle`.
- Database D1 lokal dibuat otomatis oleh Wrangler.

## Migrasi dan Seed

```bash
pnpm exec wrangler d1 migrations apply zaid-workos-db --local
pnpm db:seed
```

Peringatan: seed hanya untuk database kosong. Jangan jalankan seed pada database produksi yang sudah berisi data.

## Menjalankan Tes

```bash
pnpm test
pnpm test:d1
```

## Deploy

```bash
pnpm exec wrangler d1 migrations apply zaid-workos-db --remote
pnpm build
pnpm exec wrangler deploy
```

## Akun Demo

Password semua akun: `demo12345` (hanya untuk data contoh).

| Email              | Role      | Keterangan             |
| ------------------ | --------- | ---------------------- |
| admin@example.com  | Admin     | Semua proyek           |
| sinta@example.com  | PM        | Anggota 4 proyek       |
| budi@example.com   | Developer | Anggota proyek 1 dan 2 |
| andi@example.com   | Developer | Anggota proyek 3 dan 4 |
| bakery@example.com | Client    | Jaya Bakery            |
| cafe@example.com   | Client    | Senja Cafe             |

## Dokumentasi

- [Kebutuhan sistem](docs/kebutuhan.md)
- [ERD](docs/erd.md)
- [Alur bisnis](docs/alur-bisnis.md)
- [Endpoint API](docs/api.md)
- [Keputusan teknis](docs/keputusan.md)
