# API Backend Lentera

Referensi ini **dihasilkan dari kode backend** (`backend/src/routes.ts`) dengan
`npm run docs:api`. Jangan menyunting tabel secara manual: ubah route lalu regenerasi.

- Base URL pengembangan: `http://localhost:3001/api/v1`
- Spesifikasi OpenAPI 3.1 (runtime): `GET /api/v1/openapi.json`
- Dokumentasi interaktif: `GET /api/docs`

## Aturan umum

1. **Envelope respons.** Sukses: `{ "data": … }`. Gagal:
   `{ "error": { "code", "message", "details?", "requestId" } }`.
2. **Autentikasi.** Kirim `Authorization: Bearer <access_token>` dari
   `POST /auth/login`. Backend memverifikasi token lalu meneruskannya ke database,
   sehingga RLS, grant kolom, dan RPC `security definer` tetap menjadi penegak aturan.
3. **Kode error** meneruskan kode PostgreSQL (`23505`, `42501`, `P0001`, …) atau kode
   GoTrue (`invalid_credentials`, `otp_expired`, …) agar pemetaan pesan di frontend tetap
   stabil.
4. **Validasi.** Tipe, panjang, dan rentang parameter diperiksa backend sebelum menyentuh
   database (`422` bila gagal, `400` untuk JSON rusak, `429` untuk rate limit).
5. **CORS.** Hanya origin di `CORS_ORIGINS` (plus `localhost`, `*.vercel.app`,
   `*.github.io`) yang diizinkan; origin lain ditolak `403`.
6. **Independen dari UI.** Semua endpoint di bawah dapat dipakai frontend mana pun;
   tidak ada payload yang dirancang untuk satu halaman tertentu.
7. **Upload file** memakai `POST /api/v1/storage/{bucket}` dengan body biner dan
   header `X-Object-Path`, atau query `path`.

## Ringkasan

| Tag | Endpoint |
| --- | --- |
| Sistem | 1 |
| Auth | 9 |
| Profil | 5 |
| Progres | 3 |
| Kurikulum | 10 |
| Lesson | 4 |
| Latihan | 4 |
| Pemain | 6 |
| Mastery | 1 |
| Hadiah | 15 |
| Friends Quest | 4 |
| Konten | 4 |
| Sosial | 19 |
| Notifikasi | 7 |
| Developer | 5 |
| Admin | 62 |
| Storage | 2 |

---

## Sistem

### Status API dan konfigurasi database

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/health` | Publik | — |

Respons sukses:

```json
{ "data": … }
```


---

## Auth

### Daftar akun baru

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Publik | — |

**Body JSON**

- `email` (3–254)
- `password` (6–200)
- `displayName` (1–60)

Respons sukses:

```json
{ "data": … }
```

### Masuk dengan email dan password

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/login` | Publik | — |

**Body JSON**

- `email` (3–254)
- `password` (1–200)

Respons sukses:

```json
{ "data": … }
```

### Perbarui access token memakai refresh token

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/refresh` | Publik | — |

**Body JSON**

- `refreshToken` (10–)

Respons sukses:

```json
{ "data": … }
```

### Adopsi sesi dari tautan pemulihan password

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/recovery-session` | Publik | — |

**Body JSON**

- `accessToken` (10–)
- `refreshToken` (10–)

Respons sukses:

```json
{ "data": … }
```

### Validasi token dan kembalikan identitas pemilik sesi

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/auth/session` | Butuh `Authorization: Bearer <access_token>` | — |

Respons sukses:

```json
{ "data": … }
```

### Cabut sesi aktif

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/logout` | Butuh `Authorization: Bearer <access_token>` | — |

Respons sukses:

```json
{ "data": … }
```

### Kirim kode pemulihan password ke email

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/password/forgot` | Publik | — |

**Body JSON**

- `email` (3–254)
- `redirectTo` (opsional, –2048)

Respons sukses:

```json
{ "data": … }
```

### Tukar kode pemulihan dengan sesi

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/password/verify` | Publik | — |

**Body JSON**

- `email` (3–254)
- `token` (4–12)

Respons sukses:

```json
{ "data": … }
```

### Simpan password baru untuk sesi aktif

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/password` | Butuh `Authorization: Bearer <access_token>` | — |

**Body JSON**

- `password` (6–200)

Respons sukses:

```json
{ "data": … }
```


---

## Profil

### Identitas, profil, pengaturan, dan role pemain yang sedang login

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/me` | Butuh `Authorization: Bearer <access_token>` | — |

Respons sukses:

```json
{ "data": … }
```

### Perbarui profil pemain (hanya kolom yang diizinkan)

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PATCH` | `/api/v1/me/profile` | Butuh `Authorization: Bearer <access_token>` | — |

Respons sukses:

```json
{ "data": … }
```

### Perbarui pengaturan pemain

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PATCH` | `/api/v1/me/settings` | Butuh `Authorization: Bearer <access_token>` | — |

Respons sukses:

```json
{ "data": … }
```

### Periksa ketersediaan username

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/me/username-available` | Butuh `Authorization: Bearer <access_token>` | — |

**Query**

- `username` (3–32)

Respons sukses:

```json
{ "data": … }
```

### Selesaikan onboarding secara atomik

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/me/onboarding` | Butuh `Authorization: Bearer <access_token>` | `complete_onboarding` |

**Body JSON**

- `username → p_username` (3–32)
- `displayName → p_display_name` (1–60)
- `avatarKey → p_avatar_key` (1–60)
- `dailyGoal → p_daily_goal` (integer, 5–240)
- `timezone → p_timezone` (1–64)

Respons sukses:

```json
{ "data": … }
```


---

## Progres

### Progres course milik pemain

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/progress/courses` | Butuh `Authorization: Bearer <access_token>` | — |

Respons sukses:

```json
{ "data": … }
```

### Progres node milik pemain

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/progress/nodes` | Butuh `Authorization: Bearer <access_token>` | — |

Respons sukses:

```json
{ "data": … }
```

### Node hadiah yang sudah diklaim pemain

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/progress/reward-claims` | Butuh `Authorization: Bearer <access_token>` | — |

Respons sukses:

```json
{ "data": … }
```


---

## Kurikulum

### Katalog mata pelajaran beserta jumlah level, unit, lesson, dan soal

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/curriculum/catalog` | Butuh `Authorization: Bearer <access_token>` | — |

Respons sukses:

```json
{ "data": … }
```

### Detail satu mata pelajaran berdasarkan slug

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/curriculum/subjects/:slug` | Butuh `Authorization: Bearer <access_token>` | — |

**Path**

- `slug` (1–120)

Respons sukses:

```json
{ "data": … }
```

### Daftar course milik satu mata pelajaran

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/curriculum/courses/lookup` | Butuh `Authorization: Bearer <access_token>` | — |

**Body JSON**

- `subjectId` (1–)

Respons sukses:

```json
{ "data": … }
```

### Daftar level untuk sekumpulan course

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/curriculum/levels/lookup` | Butuh `Authorization: Bearer <access_token>` | — |

**Body JSON**

- `courseIds` (string[])

Respons sukses:

```json
{ "data": … }
```

### Daftar unit untuk sekumpulan level

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/curriculum/units/lookup` | Butuh `Authorization: Bearer <access_token>` | — |

**Body JSON**

- `levelIds` (string[])

Respons sukses:

```json
{ "data": … }
```

### Daftar node aktif untuk sekumpulan unit

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/curriculum/nodes/lookup` | Butuh `Authorization: Bearer <access_token>` | — |

**Body JSON**

- `unitIds` (string[])

Respons sukses:

```json
{ "data": … }
```

### Daftar lesson berdasarkan id

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/curriculum/lessons/lookup` | Butuh `Authorization: Bearer <access_token>` | — |

**Body JSON**

- `ids` (string[])

Respons sukses:

```json
{ "data": … }
```

### Statistik jumlah soal dan tipe soal per lesson

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/curriculum/lesson-stats/lookup` | Butuh `Authorization: Bearer <access_token>` | — |

**Body JSON**

- `ids` (string[])

Respons sukses:

```json
{ "data": … }
```

### Pembatas peta belajar untuk satu mata pelajaran

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/curriculum/sections` | Butuh `Authorization: Bearer <access_token>` | — |

**Query**

- `subjectId` (1–)

Respons sukses:

```json
{ "data": … }
```

### Indeks node playable per mata pelajaran untuk progres katalog

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/curriculum/level-node-index` | Butuh `Authorization: Bearer <access_token>` | — |

Respons sukses:

```json
{ "data": … }
```


---

## Lesson

### Riwayat percobaan lesson milik pemain (RLS)

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/lessons/:lessonId/attempts` | Butuh `Authorization: Bearer <access_token>` | — |

**Path**

- `lessonId` (1–)

**Query**

- `limit` (integer, default 5, 1–50)

Respons sukses:

```json
{ "data": … }
```

### Mulai attempt lesson untuk satu node

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/lessons/:nodeId/attempts` | Butuh `Authorization: Bearer <access_token>` | `start_lesson` |

**Path**

- `nodeId → p_node_id` (1–)

Respons sukses:

```json
{ "data": … }
```

### Kirim jawaban; penilaian dilakukan server

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/lesson-attempts/:attemptId/answers` | Butuh `Authorization: Bearer <access_token>` | `submit_attempt_answer` |

**Path**

- `attemptId → p_attempt_id` (1–)

**Body JSON**

- `questionId → p_question_id` (1–)
- `answer → p_answer` (json)

Respons sukses:

```json
{ "data": … }
```

### Selesaikan attempt dan hitung progres + reward

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/lesson-attempts/:attemptId/complete` | Butuh `Authorization: Bearer <access_token>` | `complete_lesson_attempt` |

**Path**

- `attemptId → p_attempt_id` (1–)

Respons sukses:

```json
{ "data": … }
```


---

## Latihan

### Mulai sesi latihan untuk satu mode

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/practice/sessions` | Butuh `Authorization: Bearer <access_token>` | `start_practice` |

**Body JSON**

- `mode → p_mode` (1–)
- `courseId → p_course_id` (1–)
- `unitId → p_unit_id` (opsional)

Respons sukses:

```json
{ "data": … }
```

### Kirim jawaban latihan beserta durasi menjawab

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/practice/sessions/:sessionId/answers` | Butuh `Authorization: Bearer <access_token>` | `submit_practice_answer` |

**Path**

- `sessionId → p_session_id` (1–)

**Body JSON**

- `questionId → p_question_id` (1–)
- `answer → p_answer` (json)
- `elapsedMs → p_elapsed_ms` (integer, 0–600000)

Respons sukses:

```json
{ "data": … }
```

### Selesaikan sesi latihan dan berikan XP sekali

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/practice/sessions/:sessionId/complete` | Butuh `Authorization: Bearer <access_token>` | `complete_practice_session` |

**Path**

- `sessionId → p_session_id` (1–)

Respons sukses:

```json
{ "data": … }
```

### Mulai sesi review terjadwal (spaced repetition)

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/practice/review-sessions` | Butuh `Authorization: Bearer <access_token>` | `start_scheduled_review` |

**Body JSON**

- `courseId → p_course_id` (1–)

Respons sukses:

```json
{ "data": … }
```


---

## Pemain

### Snapshot progres pemain (level, XP, Hearts, Streak)

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/me/player-state` | Butuh `Authorization: Bearer <access_token>` | `get_player_state` |

Respons sukses:

```json
{ "data": … }
```

### Saldo dan riwayat transaksi pemain

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/me/wallet` | Butuh `Authorization: Bearer <access_token>` | `get_my_wallet` |

Respons sukses:

```json
{ "data": … }
```

### Isi ulang Hearts memakai Koin

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/me/hearts/refill` | Butuh `Authorization: Bearer <access_token>` | `refill_hearts` |

Respons sukses:

```json
{ "data": … }
```

### Tukar Diamond menjadi Koin

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/me/diamonds/exchange` | Butuh `Authorization: Bearer <access_token>` | `exchange_diamonds_to_coins` |

**Body JSON**

- `diamonds → p_diamonds` (integer, 1–100000)

Respons sukses:

```json
{ "data": … }
```

### Target harian dan progres hari ini

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/me/daily-goal` | Butuh `Authorization: Bearer <access_token>` | `get_my_daily_goal` |

Respons sukses:

```json
{ "data": … }
```

### Catat sesi belajar aktif

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/study-sessions/ping` | Butuh `Authorization: Bearer <access_token>` | `ping_study_session` |

**Body JSON**

- `attemptId → p_attempt_id` (1–)

Respons sukses:

```json
{ "data": … }
```


---

## Mastery

### Ringkasan penguasaan soal dan jadwal review

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/me/mastery` | Butuh `Authorization: Bearer <access_token>` | `get_my_mastery` |

Respons sukses:

```json
{ "data": … }
```


---

## Hadiah

### Quest harian dan mingguan pemain

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/me/quests` | Butuh `Authorization: Bearer <access_token>` | `get_my_quests` |

Respons sukses:

```json
{ "data": … }
```

### Klaim hadiah quest

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/quests/:questId/claim` | Butuh `Authorization: Bearer <access_token>` | `claim_quest_reward` |

**Path**

- `questId → p_quest_id` (1–)

Respons sukses:

```json
{ "data": … }
```

### Daftar achievement pemain

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/me/achievements` | Butuh `Authorization: Bearer <access_token>` | `get_my_achievements` |

Respons sukses:

```json
{ "data": … }
```

### Katalog toko

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/shop` | Butuh `Authorization: Bearer <access_token>` | `get_shop_catalog` |

Respons sukses:

```json
{ "data": … }
```

### Beli item toko

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/shop/items/:itemId/purchase` | Butuh `Authorization: Bearer <access_token>` | `purchase_shop_item` |

**Path**

- `itemId → p_item_id` (1–)

Respons sukses:

```json
{ "data": … }
```

### Slot item cepat pemain

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/me/quick-items` | Butuh `Authorization: Bearer <access_token>` | `get_quick_items` |

Respons sukses:

```json
{ "data": … }
```

### Pasang item ke slot cepat

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PUT` | `/api/v1/me/quick-items/:slot` | Butuh `Authorization: Bearer <access_token>` | `set_quick_item` |

**Path**

- `slot → p_slot` (integer, 1–2)

**Body JSON**

- `itemId → p_item_id` (1–)

Respons sukses:

```json
{ "data": … }
```

### Kosongkan slot item cepat

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `DELETE` | `/api/v1/me/quick-items/:slot` | Butuh `Authorization: Bearer <access_token>` | `clear_quick_item` |

**Path**

- `slot → p_slot` (integer, 1–2)

Respons sukses:

```json
{ "data": … }
```

### Pakai item bantuan pada satu soal

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/me/items/hint` | Butuh `Authorization: Bearer <access_token>` | `use_hint_item` |

**Body JSON**

- `itemId → p_item_id` (1–)
- `contextType → p_context_type` (1–)
- `contextId → p_context_id` (1–)
- `questionId → p_question_id` (1–)

Respons sukses:

```json
{ "data": … }
```

### Aktifkan Perisai Hati pada satu attempt

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/me/items/heart-shield` | Butuh `Authorization: Bearer <access_token>` | `activate_heart_shield` |

**Body JSON**

- `itemId → p_item_id` (1–)
- `attemptId → p_attempt_id` (1–)
- `questionId → p_question_id` (1–)

Respons sukses:

```json
{ "data": … }
```

### Status Perisai Hati pada attempt

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/lesson-attempts/:attemptId/heart-shield` | Butuh `Authorization: Bearer <access_token>` | `get_heart_shield_status` |

**Path**

- `attemptId → p_attempt_id` (1–)

Respons sukses:

```json
{ "data": … }
```

### Batalkan aktivasi Perisai Hati

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `DELETE` | `/api/v1/heart-shields/:activationId` | Butuh `Authorization: Bearer <access_token>` | `cancel_heart_shield` |

**Path**

- `activationId → p_activation_id` (1–)

Respons sukses:

```json
{ "data": … }
```

### Isi tas item pemain

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/me/inventory` | Butuh `Authorization: Bearer <access_token>` | `get_my_inventory` |

Respons sukses:

```json
{ "data": … }
```

### Pakai item dari tas

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/me/inventory/:itemId/use` | Butuh `Authorization: Bearer <access_token>` | `use_inventory_item` |

**Path**

- `itemId → p_item_id` (1–)

Respons sukses:

```json
{ "data": … }
```

### Klaim hadiah node level

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/learning-nodes/:nodeId/reward/claim` | Butuh `Authorization: Bearer <access_token>` | `claim_reward_node` |

**Path**

- `nodeId → p_node_id` (1–)

Respons sukses:

```json
{ "data": … }
```


---

## Friends Quest

### Daftar Friends Quest pemain

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/friend-quests` | Butuh `Authorization: Bearer <access_token>` | `get_my_friend_quests` |

Respons sukses:

```json
{ "data": … }
```

### Buat Friends Quest baru

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/friend-quests` | Butuh `Authorization: Bearer <access_token>` | `create_friend_quest` |

**Body JSON**

- `title → p_title` (3–80)
- `targetXp → p_target_xp` (integer, 10–100000)
- `rewardXp → p_reward_xp` (integer, 0–10000)
- `rewardCoins → p_reward_coins` (integer, 0–10000)

Respons sukses:

```json
{ "data": … }
```

### Gabung Friends Quest memakai kode undangan

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/friend-quests/join` | Butuh `Authorization: Bearer <access_token>` | `join_friend_quest` |

**Body JSON**

- `code → p_code` (3–16)

Respons sukses:

```json
{ "data": … }
```

### Klaim hadiah Friends Quest

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/friend-quests/:questId/claim` | Butuh `Authorization: Bearer <access_token>` | `claim_friend_quest_reward` |

**Path**

- `questId → p_quest_id` (1–)

Respons sukses:

```json
{ "data": … }
```


---

## Konten

### Musik latar aktif

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/music/active` | Publik | `get_background_music` |

Respons sukses:

```json
{ "data": … }
```

### Konten situs publik (branding, pengaturan, halaman)

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/content/site` | Publik | `get_public_site_content` |

Respons sukses:

```json
{ "data": … }
```

### Halaman publik berdasarkan slug

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/content/pages/:slug` | Publik | `get_public_page` |

**Path**

- `slug → p_slug` (1–120)

Respons sukses:

```json
{ "data": … }
```

### Pengumuman yang sedang aktif

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/content/announcements` | Publik | `get_active_announcements` |

Respons sukses:

```json
{ "data": … }
```


---

## Sosial

### Cari pemain berdasarkan username atau nama tampilan

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/players/search` | Butuh `Authorization: Bearer <access_token>` | `search_players` |

**Query**

- `q → p_query` (1–60)

Respons sukses:

```json
{ "data": … }
```

### Ikuti pemain lain

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/players/:username/follow` | Butuh `Authorization: Bearer <access_token>` | `follow_player` |

**Path**

- `username → p_username` (1–32)

Respons sukses:

```json
{ "data": … }
```

### Berhenti mengikuti pemain

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `DELETE` | `/api/v1/players/:userId/follow` | Butuh `Authorization: Bearer <access_token>` | `unfollow_player` |

**Path**

- `userId → p_user_id` (1–)

Respons sukses:

```json
{ "data": … }
```

### Saran pemain untuk diikuti

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/players/suggestions` | Butuh `Authorization: Bearer <access_token>` | `get_follow_suggestions` |

**Query**

- `limit → p_limit` (integer, default 12, 1–50)

Respons sukses:

```json
{ "data": … }
```

### Pengikut baru pemain

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/me/new-followers` | Butuh `Authorization: Bearer <access_token>` | `get_new_followers` |

**Query**

- `limit → p_limit` (integer, default 30, 1–100)

Respons sukses:

```json
{ "data": … }
```

### Daftar pengikut pemain

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/players/:username/followers` | Butuh `Authorization: Bearer <access_token>` | `get_followers` |

**Path**

- `username → p_username` (1–32)

Respons sukses:

```json
{ "data": … }
```

### Daftar akun yang diikuti pemain

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/players/:username/following` | Butuh `Authorization: Bearer <access_token>` | `get_following` |

**Path**

- `username → p_username` (1–32)

Respons sukses:

```json
{ "data": … }
```

### Kirim permintaan pertemanan

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/friend-requests` | Butuh `Authorization: Bearer <access_token>` | `send_friend_request` |

**Body JSON**

- `username → p_username` (1–32)

Respons sukses:

```json
{ "data": … }
```

### Terima atau tolak permintaan pertemanan

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/friend-requests/:requestId/respond` | Butuh `Authorization: Bearer <access_token>` | `respond_friend_request` |

**Path**

- `requestId → p_request_id` (1–)

**Body JSON**

- `accept → p_accept` (boolean)

Respons sukses:

```json
{ "data": … }
```

### Hapus pertemanan

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `DELETE` | `/api/v1/friends/:userId` | Butuh `Authorization: Bearer <access_token>` | `remove_friend` |

**Path**

- `userId → p_user_id` (1–)

Respons sukses:

```json
{ "data": … }
```

### Daftar teman pemain

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/me/friends` | Butuh `Authorization: Bearer <access_token>` | `get_my_friends` |

Respons sukses:

```json
{ "data": … }
```

### Profil publik pemain sesuai pengaturan privasi

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/players/:username/friend-profile` | Butuh `Authorization: Bearer <access_token>` | `get_friend_profile` |

**Path**

- `username → p_username` (1–32)

Respons sukses:

```json
{ "data": … }
```

### Ambang XP setiap level pemain

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/reference/player-levels` | Butuh `Authorization: Bearer <access_token>` | — |

Respons sukses:

```json
{ "data": … }
```

### Aktivitas teman terbaru

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/me/friend-activity` | Butuh `Authorization: Bearer <access_token>` | `get_friend_activity` |

**Query**

- `limit → p_limit` (integer, default 20, 1–50)

Respons sukses:

```json
{ "data": … }
```

### Peringkat global atau teman

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/leaderboard` | Butuh `Authorization: Bearer <access_token>` | `get_leaderboard` |

**Query**

- `scope → p_scope` (6–7)

Respons sukses:

```json
{ "data": … }
```

### Liga mingguan pemain

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/me/league` | Butuh `Authorization: Bearer <access_token>` | `get_my_league` |

Respons sukses:

```json
{ "data": … }
```

### Klaim hadiah liga mingguan

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/leagues/:weekStart/claim` | Butuh `Authorization: Bearer <access_token>` | `claim_league_reward` |

**Path**

- `weekStart → p_week_start` (10–10)

Respons sukses:

```json
{ "data": … }
```

### Event mingguan yang sedang aktif

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/events/active` | Butuh `Authorization: Bearer <access_token>` | `get_active_event` |

Respons sukses:

```json
{ "data": … }
```

### Klaim hadiah event aktif

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/events/active/claim` | Butuh `Authorization: Bearer <access_token>` | `claim_event_reward` |

Respons sukses:

```json
{ "data": … }
```


---

## Notifikasi

### Notifikasi pemain

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/me/notifications` | Butuh `Authorization: Bearer <access_token>` | `get_my_notifications` |

Respons sukses:

```json
{ "data": … }
```

### Tandai satu atau semua notifikasi sebagai dibaca

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/me/notifications/read` | Butuh `Authorization: Bearer <access_token>` | `mark_notifications_read` |

**Body JSON**

- `id → p_id` (opsional)

Respons sukses:

```json
{ "data": … }
```

### Hapus semua notifikasi yang sudah dibaca

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `DELETE` | `/api/v1/me/notifications/read` | Butuh `Authorization: Bearer <access_token>` | `delete_my_read_notifications` |

Respons sukses:

```json
{ "data": … }
```

### Hapus satu notifikasi

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `DELETE` | `/api/v1/me/notifications/:id` | Butuh `Authorization: Bearer <access_token>` | `delete_my_notification` |

**Path**

- `id → p_id` (1–)

Respons sukses:

```json
{ "data": … }
```

### Indikator lonceng, inbox, dan achievement

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/me/notification-indicators` | Butuh `Authorization: Bearer <access_token>` | `get_notification_indicators` |

Respons sukses:

```json
{ "data": … }
```

### Tandai achievement baru sudah dilihat

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/me/achievements/seen` | Butuh `Authorization: Bearer <access_token>` | `mark_achievements_seen` |

Respons sukses:

```json
{ "data": … }
```

### Tandai inbox notifikasi sudah dibaca

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/me/inbox/read` | Butuh `Authorization: Bearer <access_token>` | `mark_inbox_notifications_read` |

Respons sukses:

```json
{ "data": … }
```


---

## Developer

### Overview metrik untuk staf developer

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/developer/overview` | Butuh `Authorization: Bearer <access_token>` | `get_developer_overview` |

Respons sukses:

```json
{ "data": … }
```

### Cari pemain untuk Reward Center

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/developer/users` | Butuh `Authorization: Bearer <access_token>` | `get_developer_users` |

**Query**

- `query → p_query` (1–80)

Respons sukses:

```json
{ "data": … }
```

### Audit log terbaru

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/developer/audit-logs` | Butuh `Authorization: Bearer <access_token>` | `get_audit_logs` |

**Query**

- `limit → p_limit` (integer, default 30, 1–100)

Respons sukses:

```json
{ "data": … }
```

### Berikan Koin/XP ke satu pemain

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/developer/rewards` | Butuh `Authorization: Bearer <access_token>` | `grant_reward` |

**Body JSON**

- `userId → p_user_id` (1–)
- `coins → p_coins` (integer, 0–1000000)
- `xp → p_xp` (integer, 0–1000000)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Broadcast notifikasi ke penerima yang dipilih

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/developer/notifications` | Butuh `Authorization: Bearer <access_token>` | `broadcast_notification` |

**Body JSON**

- `title → p_title` (3–120)
- `body → p_body` (3–1000)
- `link → p_link` (opsional, –2048)

Respons sukses:

```json
{ "data": … }
```


---

## Admin

### Konteks, role, dan permission staf

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/context` | Butuh `Authorization: Bearer <access_token>` | `admin_get_context` |

Respons sukses:

```json
{ "data": … }
```

### Metrik ringkas dashboard admin

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/overview` | Butuh `Authorization: Bearer <access_token>` | `admin_get_overview` |

Respons sukses:

```json
{ "data": … }
```

### Analitik pemain untuk N hari terakhir

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/analytics` | Butuh `Authorization: Bearer <access_token>` | `admin_get_analytics` |

**Query**

- `days → p_days` (integer, default 30, 1–365)

Respons sukses:

```json
{ "data": … }
```

### Pemeriksaan kesehatan konten

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/content-health` | Butuh `Authorization: Bearer <access_token>` | `admin_content_health` |

Respons sukses:

```json
{ "data": … }
```

### Daftar pemain dengan filter role dan pencarian

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/users` | Butuh `Authorization: Bearer <access_token>` | `admin_list_users` |

**Query**

- `search → p_search` (opsional, –80)
- `role → p_role` (opsional, –20)
- `page → p_page` (integer, default 1, 1–10000)
- `pageSize → p_page_size` (integer, default 25, 1–100)

Respons sukses:

```json
{ "data": … }
```

### Detail satu pemain

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/users/:userId` | Butuh `Authorization: Bearer <access_token>` | `admin_get_user_detail` |

**Path**

- `userId → p_user_id` (1–)

Respons sukses:

```json
{ "data": … }
```

### Ubah role pemain

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PATCH` | `/api/v1/admin/users/:userId/role` | Butuh `Authorization: Bearer <access_token>` | `admin_set_user_role` |

**Path**

- `userId → p_user_id` (1–)

**Body JSON**

- `role → p_role` (3–20)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Matriks permission per role

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/role-permissions` | Butuh `Authorization: Bearer <access_token>` | — |

Respons sukses:

```json
{ "data": … }
```

### Ubah permission sebuah role

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PATCH` | `/api/v1/admin/role-permissions` | Butuh `Authorization: Bearer <access_token>` | `admin_set_role_permission` |

**Body JSON**

- `role → p_role` (3–20)
- `permission → p_permission` (2–60)
- `allowed → p_allowed` (boolean)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Audit log admin terbaru

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/audit-logs` | Butuh `Authorization: Bearer <access_token>` | `get_audit_logs` |

**Query**

- `limit → p_limit` (integer, default 50, 1–200)

Respons sukses:

```json
{ "data": … }
```

### Struktur kurikulum lengkap

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/curriculum` | Butuh `Authorization: Bearer <access_token>` | `admin_list_curriculum` |

Respons sukses:

```json
{ "data": … }
```

### Kategori mata pelajaran yang tersedia

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/subject-categories` | Butuh `Authorization: Bearer <access_token>` | `admin_list_subject_categories` |

Respons sukses:

```json
{ "data": … }
```

### Ubah kategori mata pelajaran

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PATCH` | `/api/v1/admin/subjects/:subjectId/category` | Butuh `Authorization: Bearer <access_token>` | `admin_set_subject_category` |

**Path**

- `subjectId → p_subject_id` (1–)

**Body JSON**

- `category → p_category` (2–40)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Simpan mata pelajaran

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PUT` | `/api/v1/admin/subjects` | Butuh `Authorization: Bearer <access_token>` | `admin_save_subject` |

**Body JSON**

- `payload → p_payload` (json)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Simpan course

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PUT` | `/api/v1/admin/courses` | Butuh `Authorization: Bearer <access_token>` | `admin_save_course` |

**Body JSON**

- `payload → p_payload` (json)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Simpan level

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PUT` | `/api/v1/admin/levels` | Butuh `Authorization: Bearer <access_token>` | `admin_save_level` |

**Body JSON**

- `payload → p_payload` (json)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Simpan unit

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PUT` | `/api/v1/admin/units` | Butuh `Authorization: Bearer <access_token>` | `admin_save_unit` |

**Body JSON**

- `payload → p_payload` (json)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Simpan lesson

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PUT` | `/api/v1/admin/lessons` | Butuh `Authorization: Bearer <access_token>` | `admin_save_lesson` |

**Body JSON**

- `payload → p_payload` (json)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Simpan node pembelajaran

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PUT` | `/api/v1/admin/nodes` | Butuh `Authorization: Bearer <access_token>` | `admin_save_node` |

**Body JSON**

- `payload → p_payload` (json)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Daftar pembatas peta belajar

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/sections` | Butuh `Authorization: Bearer <access_token>` | `admin_list_learning_sections` |

**Query**

- `subjectId → p_subject_id` (opsional)

Respons sukses:

```json
{ "data": … }
```

### Simpan pembatas peta belajar

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PUT` | `/api/v1/admin/sections` | Butuh `Authorization: Bearer <access_token>` | `admin_save_learning_section` |

**Body JSON**

- `payload → p_payload` (json)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Hapus pembatas peta belajar

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `DELETE` | `/api/v1/admin/sections/:sectionId` | Butuh `Authorization: Bearer <access_token>` | `admin_delete_learning_section` |

**Path**

- `sectionId → p_section_id` (1–)

**Body JSON**

- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Ubah urutan entitas kurikulum

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/admin/reorder` | Butuh `Authorization: Bearer <access_token>` | `admin_reorder` |

**Body JSON**

- `entity → p_entity` (2–40)
- `ids → p_ids` (string[])
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Daftar soal dengan filter

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/questions` | Butuh `Authorization: Bearer <access_token>` | `admin_list_questions` |

**Query**

- `lessonId → p_lesson_id` (opsional)
- `subjectId → p_subject_id` (opsional)
- `type → p_type` (opsional)
- `search → p_search` (opsional, –80)
- `status → p_status` (opsional)
- `page → p_page` (integer, default 1, 1–10000)
- `pageSize → p_page_size` (integer, default 25, 1–100)

Respons sukses:

```json
{ "data": … }
```

### Detail satu soal

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/questions/:questionId` | Butuh `Authorization: Bearer <access_token>` | `admin_get_question` |

**Path**

- `questionId → p_question_id` (1–)

Respons sukses:

```json
{ "data": … }
```

### Simpan soal

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PUT` | `/api/v1/admin/questions` | Butuh `Authorization: Bearer <access_token>` | `admin_save_question` |

**Body JSON**

- `payload → p_payload` (json)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Buat level otomatis dari soal baru

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/admin/questions/levels` | Butuh `Authorization: Bearer <access_token>` | `admin_create_question_level` |

**Body JSON**

- `payload → p_payload` (json)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Aktifkan atau arsipkan soal

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PATCH` | `/api/v1/admin/questions/:questionId/active` | Butuh `Authorization: Bearer <access_token>` | `admin_set_question_active` |

**Path**

- `questionId → p_question_id` (1–)

**Body JSON**

- `active → p_active` (boolean)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Hapus beberapa soal

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `DELETE` | `/api/v1/admin/questions` | Butuh `Authorization: Bearer <access_token>` | `admin_delete_questions` |

**Body JSON**

- `questionIds → p_question_ids` (string[])
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Pengaturan situs

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/site-settings` | Butuh `Authorization: Bearer <access_token>` | `admin_get_site_settings` |

Respons sukses:

```json
{ "data": … }
```

### Simpan pengaturan situs

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PUT` | `/api/v1/admin/site-settings` | Butuh `Authorization: Bearer <access_token>` | `admin_save_site_settings` |

**Body JSON**

- `payload → p_payload` (json)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Daftar halaman CMS

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/pages` | Butuh `Authorization: Bearer <access_token>` | `admin_list_pages` |

Respons sukses:

```json
{ "data": … }
```

### Detail halaman CMS

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/pages/:pageId` | Butuh `Authorization: Bearer <access_token>` | `admin_get_page` |

**Path**

- `pageId → p_page_id` (1–)

Respons sukses:

```json
{ "data": … }
```

### Simpan halaman CMS

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PUT` | `/api/v1/admin/pages` | Butuh `Authorization: Bearer <access_token>` | `admin_save_page` |

**Body JSON**

- `payload → p_payload` (json)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Daftar pengumuman

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/announcements` | Butuh `Authorization: Bearer <access_token>` | `admin_list_announcements` |

Respons sukses:

```json
{ "data": … }
```

### Simpan pengumuman

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PUT` | `/api/v1/admin/announcements` | Butuh `Authorization: Bearer <access_token>` | `admin_save_announcement` |

**Body JSON**

- `payload → p_payload` (json)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Perkirakan jumlah penerima notifikasi

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/admin/audience/estimate` | Butuh `Authorization: Bearer <access_token>` | `admin_estimate_audience` |

**Body JSON**

- `audience → p_audience` (2–40)

Respons sukses:

```json
{ "data": … }
```

### Kirim notifikasi ke audiens

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/admin/notifications` | Butuh `Authorization: Bearer <access_token>` | `admin_send_notification` |

**Body JSON**

- `title → p_title` (3–120)
- `body → p_body` (3–1000)
- `link → p_link` (opsional, –2048)
- `audience → p_audience` (2–40)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Daftar media pustaka

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/media` | Butuh `Authorization: Bearer <access_token>` | `admin_list_media` |

**Query**

- `search → p_search` (opsional, –80)
- `kind → p_kind` (opsional)
- `page → p_page` (integer, default 1, 1–10000)
- `pageSize → p_page_size` (integer, default 25, 1–100)

Respons sukses:

```json
{ "data": … }
```

### Daftarkan file yang sudah diunggah ke pustaka media

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/admin/media/register` | Butuh `Authorization: Bearer <access_token>` | `admin_register_media` |

**Body JSON**

- `storagePath → p_storage_path` (1–)
- `url → p_url` (8–2048)
- `kind → p_kind` (3–10)
- `mimeType → p_mime_type` (3–120)
- `sizeBytes → p_size_bytes` (integer, 1–)
- `altText → p_alt_text` (opsional, –300)
- `width → p_width` (integer, opsional, 1–)
- `height → p_height` (integer, opsional, 1–)

Respons sukses:

```json
{ "data": … }
```

### Arsipkan media

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/admin/media/:mediaId/archive` | Butuh `Authorization: Bearer <access_token>` | `admin_archive_media` |

**Path**

- `mediaId → p_media_id` (1–)

**Body JSON**

- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Hapus beberapa media

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `DELETE` | `/api/v1/admin/media` | Butuh `Authorization: Bearer <access_token>` | `admin_delete_media` |

**Body JSON**

- `mediaIds → p_media_ids` (string[])
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Daftar musik latar

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/music` | Butuh `Authorization: Bearer <access_token>` | `admin_list_background_music` |

Respons sukses:

```json
{ "data": … }
```

### Daftarkan musik yang sudah diunggah

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/admin/music` | Butuh `Authorization: Bearer <access_token>` | `admin_register_background_music` |

**Body JSON**

- `title → p_title` (1–120)
- `storagePath → p_storage_path` (1–)
- `url → p_url` (8–2048)
- `mimeType → p_mime_type` (3–120)
- `sizeBytes → p_size_bytes` (integer, 1–)

Respons sukses:

```json
{ "data": … }
```

### Aktifkan atau nonaktifkan musik

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PATCH` | `/api/v1/admin/music/:id/active` | Butuh `Authorization: Bearer <access_token>` | `admin_set_background_music_active` |

**Path**

- `id → p_id` (1–)

**Body JSON**

- `active → p_active` (boolean)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Jadikan musik utama

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/admin/music/:id/primary` | Butuh `Authorization: Bearer <access_token>` | `admin_set_primary_background_music` |

**Path**

- `id → p_id` (1–)

**Body JSON**

- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Hapus musik

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `DELETE` | `/api/v1/admin/music/:id` | Butuh `Authorization: Bearer <access_token>` | `admin_delete_background_music` |

**Path**

- `id → p_id` (1–)

**Body JSON**

- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Konfigurasi gamifikasi

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/gamification` | Butuh `Authorization: Bearer <access_token>` | `admin_get_gamification` |

Respons sukses:

```json
{ "data": … }
```

### Daftar item

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/items` | Butuh `Authorization: Bearer <access_token>` | `admin_get_items` |

Respons sukses:

```json
{ "data": … }
```

### Simpan item

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PUT` | `/api/v1/admin/items` | Butuh `Authorization: Bearer <access_token>` | `admin_save_item` |

**Body JSON**

- `payload → p_payload` (json)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Tetapkan hadiah item untuk event

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/admin/events/:eventId/reward` | Butuh `Authorization: Bearer <access_token>` | `admin_set_event_reward` |

**Path**

- `eventId → p_event_id` (1–)

**Body JSON**

- `itemId → p_item_id` (opsional)
- `quantity → p_quantity` (integer, 0–999)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Bagikan atau tarik item dari satu pemain

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/admin/items/distribute` | Butuh `Authorization: Bearer <access_token>` | `admin_distribute_item` |

**Body JSON**

- `username → p_username` (1–32)
- `itemId → p_item_id` (1–)
- `delta → p_delta` (integer, -999–999)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Ringkasan ekonomi Diamond

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/diamonds` | Butuh `Authorization: Bearer <access_token>` | `admin_get_diamond_overview` |

**Query**

- `limit → p_limit` (integer, default 50, 1–200)

Respons sukses:

```json
{ "data": … }
```

### Ubah hadiah Diamond sebuah quest

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PATCH` | `/api/v1/admin/quests/:questId/diamonds` | Butuh `Authorization: Bearer <access_token>` | `admin_save_quest_diamonds` |

**Path**

- `questId → p_quest_id` (1–)

**Body JSON**

- `rewardDiamonds → p_reward_diamonds` (integer, 0–9999)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Simpan kurs Diamond → Koin

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PUT` | `/api/v1/admin/diamond-rates` | Butuh `Authorization: Bearer <access_token>` | `admin_save_diamond_exchange_rate` |

**Body JSON**

- `diamonds → p_diamonds` (integer, 1–10000)
- `coins → p_coins` (integer, 1–1000000)
- `isActive → p_is_active` (boolean)
- `sortOrder → p_sort_order` (integer, 0–999)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Simpan katalog game (quest, achievement, event)

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PUT` | `/api/v1/admin/game-catalog` | Butuh `Authorization: Bearer <access_token>` | `admin_save_game_catalog` |

**Body JSON**

- `kind → p_kind` (2–40)
- `payload → p_payload` (json)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Simpan pengaturan regenerasi Hearts

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/admin/hearts/settings` | Butuh `Authorization: Bearer <access_token>` | `admin_save_heart_settings` |

**Body JSON**

- `regenMinutes → p_regen_minutes` (integer, 1–1440)

Respons sukses:

```json
{ "data": … }
```

### Simpan item toko

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PUT` | `/api/v1/admin/shop-items` | Butuh `Authorization: Bearer <access_token>` | `admin_save_shop_item` |

**Body JSON**

- `payload → p_payload` (json)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Data pertemanan dan permintaan

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/social` | Butuh `Authorization: Bearer <access_token>` | `admin_list_social` |

**Query**

- `search → p_search` (opsional, –80)
- `status → p_status` (opsional)
- `page → p_page` (integer, default 1, 1–10000)
- `pageSize → p_page_size` (integer, default 25, 1–100)

Respons sukses:

```json
{ "data": … }
```

### Daftar Friends Quest

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/friend-quests` | Butuh `Authorization: Bearer <access_token>` | `admin_list_friend_quests` |

**Query**

- `search → p_search` (opsional, –80)

Respons sukses:

```json
{ "data": … }
```

### Hapus pertemanan

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `DELETE` | `/api/v1/admin/friendships/:friendshipId` | Butuh `Authorization: Bearer <access_token>` | `admin_remove_friendship` |

**Path**

- `friendshipId → p_friendship_id` (1–)

**Body JSON**

- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```

### Ubah target dan hadiah Friends Quest

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `PATCH` | `/api/v1/admin/friend-quests/:questId` | Butuh `Authorization: Bearer <access_token>` | `admin_update_friend_quest` |

**Path**

- `questId → p_quest_id` (1–)

**Body JSON**

- `targetXp → p_target_xp` (integer, 1–100000)
- `rewardXp → p_reward_xp` (integer, 0–10000)
- `rewardCoins → p_reward_coins` (integer, 0–10000)
- `reason → p_reason` (3–500)

Respons sukses:

```json
{ "data": … }
```


---

## Storage

### Unggah objek ke bucket penyimpanan

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `POST` | `/api/v1/storage/:bucket` | Butuh `Authorization: Bearer <access_token>` | — |

**Path**

- `bucket` (1–40)

**Query**

- `path` (1–512)
- `upsert` (boolean, opsional, default false)

Respons sukses:

```json
{ "data": … }
```

### Hapus satu atau beberapa objek penyimpanan

| Method | Path | Akses | Fungsi database |
| --- | --- | --- | --- |
| `DELETE` | `/api/v1/storage/:bucket` | Butuh `Authorization: Bearer <access_token>` | — |

**Path**

- `bucket` (1–40)

**Query**

- `path` (string[])

Respons sukses:

```json
{ "data": … }
```

---

## Alur autentikasi

```text
POST /auth/register  → { user, session | needsEmailConfirmation }
POST /auth/login     → { user, session }
GET  /auth/session   → { user }            (Bearer)
POST /auth/refresh   → { user, session }   { refreshToken }
POST /auth/logout    → { ok: true }        (Bearer, mencabut sesi)
POST /auth/password/forgot  → { ok: true } { email, redirectTo? }
POST /auth/password/verify  → { user, session, recovery: true }
POST /auth/password         → { ok: true } (Bearer)
POST /auth/recovery-session → { user, session, recovery: true }
```

## Menambah frontend baru

1. Login lewat endpoint auth, simpan `access_token` + `refresh_token`.
2. Panggil endpoint domain dengan header Bearer.
3. Perbarui token lewat `/auth/refresh` sebelum kedaluwarsa (frontend ini memakai
   ambang 30 detik).
4. Tambahkan origin frontend baru ke `CORS_ORIGINS` backend.

Tidak ada perubahan backend yang diperlukan selama kontrak di atas dipatuhi.
