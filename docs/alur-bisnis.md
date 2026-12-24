# Alur Bisnis Khawarizmi WorkOS

## Alur Kerja Proyek

```mermaid
flowchart TD
A["Admin atau PM membuat proyek untuk satu klien"] --> B["Admin atau PM menambah anggota (PM atau Developer)"]
B --> C["Admin atau PM membuat milestone (opsional)"]
C --> D["Admin atau PM membuat task dan memilih Developer"]
D --> E["Developer mendapat notifikasi lalu mengerjakan task"]
E --> F["Developer mengirim task untuk direview"]
F --> G["Klien mendapat notifikasi"]
G --> H{"Keputusan klien"}
H -->|Setuju| I["Task Approved (selesai)"]
H -->|"Minta revisi, alasan wajib"| J["Task Revision"]
J --> E
```

## Perubahan Status Task

```mermaid
stateDiagram-v2
state "To Do" as todo
state "In Progress" as progress
state "In Review" as review
state "Revision" as revision
state "Approved" as approved

[*] --> todo
todo --> progress : Developer
progress --> review : Developer
review --> approved : Client
review --> revision : Client (dengan alasan)
revision --> progress : Developer
approved --> [*]
```

## Aturan Penting

- Developer hanya boleh mengubah status task yang ditugaskan kepadanya.
- Hanya Client pemilik proyek yang boleh menyetujui atau meminta revisi.
- Task yang sudah Approved tidak bisa diubah lagi, termasuk dikembalikan ke In Progress.
- Client hanya bisa melihat data proyek miliknya sendiri.
- Setiap perubahan membawa nomor `version`. Kalau datanya sudah diubah orang lain, permintaan ditolak (409) dan pengguna harus memuat ulang.
- Pembuatan proyek, milestone, task, penambahan anggota, perubahan status, dan keputusan klien dicatat di riwayat aktivitas.
