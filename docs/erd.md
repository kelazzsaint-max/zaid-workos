# ERD Khawarizmi WorkOS

## Diagram Hubungan

```mermaid
erDiagram
client |o--o{ user : "punya akun"
client ||--o{ project : memiliki
user ||--o{ project : membuat
user ||--o{ project_member : ikut
project ||--o{ project_member : "punya anggota"
project ||--o{ milestone : punya
project ||--o{ task : punya
milestone |o--o{ task : mengelompokkan
user |o--o{ task : mengerjakan
task ||--o{ comment : punya
user ||--o{ comment : menulis
task ||--o{ approval : punya
project ||--o{ approval : mencakup
user ||--o{ approval : memutuskan
user ||--o{ activity_log : melakukan
project ||--o{ activity_log : mencatat
user ||--o{ notification : menerima
user ||--o{ session : "punya sesi"
login_attempt ||--o{ login_attempt : "percobaan login"
```

## Kolom Tiap Tabel

| Tabel          | Kolom                                                                                                                                                          |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| client         | id, name                                                                                                                                                       |
| user           | id, name, email (unik), password_hash, role, client_id (hanya untuk Client)                                                                                    |
| project        | id, name, client_id, deadline, created_by                                                                                                                      |
| project_member | user_id, project_id, joined_at                                                                                                                                 |
| milestone      | id, project_id, title, due_date (boleh kosong)                                                                                                                 |
| task           | id, project_id, milestone_id (boleh kosong), title, description (boleh kosong), status, priority, assignee_id (boleh kosong), due_date (boleh kosong), version |
| comment        | id, task_id, user_id, body, created_at                                                                                                                         |
| approval       | id, task_id, project_id, client_user_id, decision, reason (boleh kosong), created_at                                                                           |
| activity_log   | id, actor_id, action, entity_type, entity_id, project_id, before, after, created_at                                                                            |
| notification   | id, user_id, message, is_read, created_at                                                                                                                      |
| session        | id, user_id, created_at, expires_at                                                                                                                            |
| login_attempt  | email, ip, attempts, window_start (kunci gabungan email + ip)                                                                                                  |

## Catatan Desain

- Hak akses dicek lewat proyek: Client berdasarkan `client_id`, anggota tim berdasarkan `project_member`.
- Tabel `approval` dan `activity_log` hanya ditambah barisnya. Aplikasi tidak menyediakan cara untuk mengubah atau menghapusnya.
- Kolom `version` pada `task` mencegah perubahan yang bentrok saling menimpa.
- Tabel `session` menyimpan sesi login. Sesi berlaku 7 hari.
- Password tidak disimpan asli, hanya hasil hash-nya (PBKDF2).
- Tabel `login_attempt` membatasi percobaan login: maksimal 5 percobaan gagal per 15 menit per email + IP.
