# Dokumentasi Endpoint Khawarizmi WorkOS

## Aturan Umum

- Semua endpoint memakai JSON.
- Selain login, semua endpoint wajib sudah login (cookie `session`). Kalau belum: `401`.
- Data yang bukan hak pengguna dijawab `404`, sama seperti data yang tidak ada.
- Pesan error berbentuk `{ "message": "..." }`.

| Kode      | Arti                                              |
| --------- | ------------------------------------------------- |
| 200 / 201 | Berhasil / data baru dibuat                       |
| 400       | Isian kurang atau bentuknya salah                 |
| 401       | Belum login, atau email/password salah            |
| 403       | Role tidak diizinkan                              |
| 404       | Tidak ditemukan atau bukan hak pengguna           |
| 409       | Data sudah diubah orang lain, atau data sudah ada |
| 422       | Melanggar aturan bisnis                           |
| 500       | Gagal menyimpan                                   |

## Autentikasi

| Method | Alamat           | Body                | Keterangan                    |
| ------ | ---------------- | ------------------- | ----------------------------- |
| POST   | /api/auth/login  | `email`, `password` | Membuat sesi (berlaku 7 hari) |
| POST   | /api/auth/logout | -                   | Menghapus sesi                |
| GET    | /api/auth/me     | -                   | `id`, `name`, `role` pengguna |

Login dibatasi 5 percobaan gagal per 15 menit per email+IP; jika terkunci jawaban 429.

## Proyek

| Method | Alamat                       | Siapa             | Body / keterangan                                                                                                  |
| ------ | ---------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------ |
| GET    | /api/projects                | Semua role        | Hanya proyek yang menjadi haknya, beserta `clientName` dari klien proyek                                           |
| POST   | /api/projects                | Admin, PM         | `name`, `clientId`, `deadline` (YYYY-MM-DD, tidak boleh sebelum hari ini WIB). PM pembuat otomatis menjadi anggota |
| GET    | /api/projects/:id            | Yang berhak       | Detail proyek                                                                                                      |
| GET    | /api/clients                 | Admin, PM         | Daftar klien: `id`, `name`                                                                                         |
| GET    | /api/users                   | Admin, PM         | Daftar pengguna PM dan Developer: `id`, `name`, `role`; tanpa `passwordHash`                                       |
| POST   | /api/projects/:id/members    | Admin, PM anggota | `userId` (PM atau Developer). Sudah menjadi anggota: 409                                                           |
| GET    | /api/projects/:id/members    | Admin, PM anggota | Daftar anggota proyek: `id`, `name`, `role`, `joinedAt`; proyek lain: 404                                          |
| GET    | /api/projects/:id/milestones | Yang berhak       | Milestone beserta `taskCount` dan `approvedCount`                                                                  |
| POST   | /api/projects/:id/milestones | Admin, PM anggota | `title`, `dueDate` (opsional)                                                                                      |
| GET    | /api/projects/:id/activity   | Admin, PM anggota | Riwayat aktivitas proyek                                                                                           |

## Task

| Method | Alamat                          | Siapa                     | Body / keterangan                                                                             |
| ------ | ------------------------------- | ------------------------- | --------------------------------------------------------------------------------------------- |
| GET    | /api/tasks                      | Semua role                | Hanya task dari proyek yang menjadi haknya, beserta `assigneeName`                            |
| POST   | /api/projects/:id/tasks         | Admin, PM anggota         | `title`; opsional `description`, `priority`, `dueDate`, `assigneeId`, `milestoneId`           |
| GET    | /api/tasks/:id                  | Yang berhak               | Detail task beserta `projectName`, `clientName`, dan `assigneeName`                           |
| PATCH  | /api/tasks/:id                  | Admin, PM anggota         | `version` dan kolom yang diubah. Status tidak bisa diubah di sini. Task Approved: 422         |
| PATCH  | /api/tasks/:id/status           | Developer yang ditugaskan | `toStatus`, `version`                                                                         |
| POST   | /api/tasks/:id/approve          | Client pemilik proyek     | `version`. Task harus In Review                                                               |
| POST   | /api/tasks/:id/request-revision | Client pemilik proyek     | `version`, `reason` (wajib). Task harus In Review                                             |
| GET    | /api/tasks/:id/approvals        | Yang berhak               | Riwayat keputusan klien beserta `clientName`                                                  |
| GET    | /api/tasks/:id/comments         | Yang berhak               | Daftar komentar                                                                               |
| POST   | /api/tasks/:id/comments         | Yang berhak               | `body` (maksimal 2000 karakter)                                                               |
| GET    | /api/tasks/:id/activity         | Admin, PM                 | Riwayat perubahan hanya untuk task itu; nilai assignee dan milestone ditampilkan sebagai nama |

Nilai `priority`: `Low`, `Medium`, `High`. Assignee harus Developer yang menjadi anggota proyek.

Perpindahan lewat `/status`: To Do → In Progress → In Review, dan Revision → In Progress.

## Notifikasi dan Dashboard

| Method | Alamat                      | Keterangan                                                                                                                                                                                                                      |
| ------ | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | /api/notifications          | Notifikasi milik sendiri, terbaru di atas. Setiap item menyertakan `isRead` untuk jumlah belum dibaca                                                                                                                           |
| PATCH  | /api/notifications/:id/read | Tandai sudah dibaca. Milik orang lain: 404                                                                                                                                                                                      |
| GET    | /api/dashboard              | `projects` (progres), `lateTasks`, `activeTasks` sesuai hak pengguna. `lateTasks` dan `activeTasks` menyertakan `projectName` serta `assigneeName` (`null` bila belum ada). Tanggal hari ini dihitung memakai zona Asia/Jakarta |

## Contoh

Developer mencoba mengembalikan task Approved ke In Progress:

`PATCH /api/tasks/5/status`

```json
{ "toStatus": "In Progress", "version": 4 }
```

Jawaban `422`:

```json
{ "message": "Invalid status transition" }
```
