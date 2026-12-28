# Kebutuhan Sistem

## Matriks Role dan Aksi

| Aksi                                       | Admin | PM                  | Developer                      | Client          |
| ------------------------------------------ | ----- | ------------------- | ------------------------------ | --------------- |
| Buat proyek                                | Ya    | Ya                  | Tidak                          | Tidak           |
| Lihat proyek dan task                      | Semua | Proyek yang diikuti | Proyek yang diikuti            | Proyek miliknya |
| Tambah anggota proyek                      | Ya    | Proyek yang diikuti | Tidak                          | Tidak           |
| Lihat daftar klien                         | Ya    | Ya                  | Tidak                          | Tidak           |
| Lihat daftar pengguna PM/Developer         | Ya    | Ya                  | Tidak                          | Tidak           |
| Lihat anggota proyek                       | Semua | Proyek yang diikuti | Tidak                          | Tidak           |
| Buat milestone                             | Ya    | Proyek yang diikuti | Tidak                          | Tidak           |
| Buat, ubah, dan assign task                | Ya    | Proyek yang diikuti | Tidak                          | Tidak           |
| Ubah status task                           | Tidak | Tidak               | Task yang ditugaskan kepadanya | Tidak           |
| Setujui atau minta revisi                  | Tidak | Tidak               | Tidak                          | Proyek miliknya |
| Baca dan tulis komentar                    | Ya    | Proyek yang diikuti | Proyek yang diikuti            | Proyek miliknya |
| Lihat riwayat aktivitas                    | Semua | Proyek yang diikuti | Tidak                          | Tidak           |
| Ubah task dan lihat riwayat perubahan task | Ya    | Proyek yang diikuti                  | Tidak                          | Tidak           |

## Alur Status Task

| Dari        | Ke          | Siapa yang boleh          | Syarat             |
| ----------- | ----------- | ------------------------- | ------------------ |
| To Do       | In Progress | Developer yang ditugaskan | -                  |
| In Progress | In Review   | Developer yang ditugaskan | -                  |
| In Review   | Approved    | Client pemilik proyek     | -                  |
| In Review   | Revision    | Client pemilik proyek     | Alasan wajib diisi |
| Revision    | In Progress | Developer yang ditugaskan | -                  |

## Aturan Penting

- Semua perpindahan di luar tabel di atas ditolak oleh server.
- Contoh yang ditolak: To Do langsung ke Approved, dan Approved kembali ke In Progress.
- Approved adalah status akhir. Task-nya tidak bisa diubah atau dibuka kembali. Kalau ada kesalahan, buat task baru supaya riwayat keputusan klien tetap utuh.
