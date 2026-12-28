# Keputusan Teknis dan Penggunaan AI

## Keputusan Teknis

| Keputusan                                                        | Alasan                                                               |
| ---------------------------------------------------------------- | -------------------------------------------------------------------- |
| SvelteKit untuk tampilan dan API                                 | Satu proyek untuk keduanya, sesuai saran penugasan                   |
| Cloudflare Workers dan D1                                        | Ada paket gratis, database dan aplikasi di satu tempat               |
| Hak akses dicek di server                                        | Tampilan bisa dilewati, misalnya dengan mengganti ID di alamat       |
| Data milik pihak lain dijawab 404                                | Supaya tidak ketahuan data itu ada atau tidak                        |
| Kolom `version` pada task                                        | Perubahan dari data lama ditolak (409), tidak menimpa diam-diam      |
| `d1.batch` untuk perubahan task                                  | Status, riwayat, dan notifikasi tersimpan sekaligus atau batal semua |
| Sesi disimpan di database                                        | Logout langsung membatalkan sesi                                     |
| Password di-hash PBKDF2-SHA256, 100.000 iterasi                  | Batas maksimal di Workers                                            |
| Kode berbahasa Inggris, komentar dan dokumen berbahasa Indonesia | Kode konsisten, penjelasan mudah dipahami                            |
| Migrasi awal dibuat ulang                                        | Skema berganti nama sebelum pernah di-deploy                         |

## Keterbatasan yang Diketahui

- Login di staging belum diuji terhadap batas CPU.

- Riwayat aktivitas dan persetujuan hanya dilindungi di tingkat aplikasi. Orang yang punya akses langsung ke database masih bisa mengubahnya.
- Pembuatan proyek, task, dan milestone tidak sepenuhnya atomik. Kalau pencatatan riwayat gagal, data baru dihapus kembali.
- Waktu proses hash password di paket gratis Cloudflare belum diukur.

## Penggunaan AI

Saya memakai Claude (AI dari Anthropic) untuk:

- Menjelaskan konsep, karena sebelumnya saya belum pernah memakai Svelte.
- Menulis sebagian besar kode, tes, dan draf dokumen.
- Membantu mencari penyebab error.

Yang saya lakukan sendiri: menyalin dan menjalankan kode, menjalankan tes, melaporkan error, menentukan pilihan seperti pnpm dan aturan bahasa, serta commit ke repository.

## Penggunaan AI

- Claude: bimbingan, penyusunan prompt, review.
- GitHub Copilot dan Kilo Code: menulis sebagian kode.
