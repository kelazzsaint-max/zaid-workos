# \# Khawarizmi WorkOS

# 

# Aplikasi web untuk mengelola proyek dan klien di software house. Ada empat role: Admin, PM, Developer, dan Client.

# 

# \## Status Saat Ini

# 

# \- Selesai: backend (API), database, data contoh, dan tes otomatis.

# \- Belum: tampilan web (UI) dan staging.

# 

# \## Teknologi

# 

# SvelteKit 3, TypeScript, Cloudflare Workers, Cloudflare D1, Drizzle ORM, dan Vitest.

# 

# \## Menjalankan di Komputer Lokal

# 

# Kebutuhan: Node.js dan pnpm. Akun Cloudflare tidak diperlukan untuk mode lokal.

# 

# ```bash

# pnpm install

# pnpm exec wrangler d1 migrations apply zaid-workos-db --local

# pnpm db:seed

# pnpm dev

# ```

# 

# Aplikasi berjalan di `http://localhost:5173`. Perintah `pnpm db:seed` menghapus data lokal lama lalu mengisinya lagi.

# 

# \## Akun Demo

# 

# Password semua akun: `demo12345` (hanya untuk data contoh).

# 

# | Email | Role | Keterangan |

# | --- | --- | --- |

# | admin@example.com | Admin | Semua proyek |

# | sinta@example.com | PM | Anggota 4 proyek |

# | budi@example.com | Developer | Anggota proyek 1 dan 2 |

# | andi@example.com | Developer | Anggota proyek 3 dan 4 |

# | bakery@example.com | Client | Jaya Bakery |

# | cafe@example.com | Client | Senja Cafe |

# 

# \## Menjalankan Tes

# 

# ```bash

# pnpm test       # tes logika

# pnpm test:d1    # tes dengan database D1 lokal

# ```

# 

# \## Dokumentasi

# 

# \- \[Kebutuhan sistem](docs/kebutuhan.md)

# \- \[ERD](docs/erd.md)

# \- \[Alur bisnis](docs/alur-bisnis.md)

# \- \[Endpoint API](docs/api.md)

