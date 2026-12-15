# Laporan Audit & Migrasi — Pemisahan Frontend / Backend

Tanggal: 11 Desember 2026. Dokumen ini mencatat audit kondisi nyata sebelum perubahan,
pemetaan seluruh sistem, perubahan yang dilakukan, dan bukti pengujian. Angka dan
kesimpulan diambil dari eksekusi kode, bukan perkiraan.

## 1. Ringkasan

| Sebelum | Sesudah |
| --- | --- |
| SPA Vite memanggil Supabase PostgREST, Auth, dan Storage **langsung dari browser** dengan anon key. | SPA hanya memanggil **API backend** dengan Bearer token. Tidak ada SDK/endpoint database di bundle. |
| Tidak ada lapisan API; "backend" = database + RPC. | `backend/` adalah layanan HTTP mandiri (Node 22 + TypeScript) yang menangani auth, validasi, storage, dan seluruh akses data. |
| Satu `package.json`, satu build, satu deployment. | `frontend/` dan `backend/` punya `package.json`, tsconfig, env, dan build sendiri; dapat dijalankan/di-deploy terpisah. |
| Aturan bisnis hanya di RPC PostgreSQL. | **Tidak berubah** — RPC + RLS tetap otoritas; backend meneruskan JWT pemanggil. |
| — | `shared/contracts/api.ts` (tipe transport) dan dokumentasi API yang dihasilkan dari kode. |

Database **tidak diubah**: tidak ada migration baru, tidak ada perubahan tabel/kolom/policy,
tidak ada reset, dan tidak ada data yang dihapus.

## 2. Teknologi yang ditemukan (audit)

| Kategori | Temuan |
| --- | --- |
| Bahasa | TypeScript (strict) di seluruh aplikasi; SQL (PostgreSQL) untuk skema, RPC, trigger, policy; JavaScript ESM untuk script tooling (`scripts/*.mjs`). |
| Build/dev | Vite 8.3.6, Node ≥ 22, `tsc --noEmit`, Vitest 5.1.0, Playwright 1.65. |
| UI | DOM/CSS tanpa framework; design token CSS; `@fontsource-variable/nunito`. |
| Game | Phaser 4.2.1, dimuat lazy (chunk terpisah). |
| Backend (lama) | Supabase: PostgreSQL + GoTrue (Auth) + PostgREST + Storage; RPC `security definer`; RLS + column grants. |
| Backend (baru) | Node `node:http` + `@supabase/supabase-js` (hanya di server). |
| Hosting | Vercel (SPA), GitHub Pages (SPA, base `/lentera/`), Supabase (database/auth/storage). |
| Lain-lain | Web Audio API + Web Speech API (browser), SMTP Brevo (dikonfigurasi di Supabase, bukan kode), Supabase Management API (script maintenance). |

Tidak ditemukan: framework backend, ORM, queue/worker, cron, websocket/Realtime channel,
payment provider, i18n runtime, service worker/PWA, atau SSR/server actions.

## 3. Arsitektur lama (kondisi aktual sebelum perubahan)

Alur data yang ada:

```text
page → service → repository → SupabaseClient (@supabase/supabase-js)
                                    ├── .rpc(...)        → PostgREST → PostgreSQL
                                    ├── .from(...)       → PostgREST → PostgreSQL
                                    ├── .auth.*          → GoTrue
                                    └── .storage.*       → Storage
```

Temuan penting:

1. **70+ pemanggilan RPC** dan **±40 query tabel** tersebar di 16 repository, semuanya
   berjalan di browser.
2. **Auth** (register, login, logout, reset password, OTP, ganti password) dijalankan
   browser langsung ke GoTrue; `onAuthStateChange` menjadi sumber event sesi.
3. **Upload** avatar dan media admin langsung ke bucket Storage dari browser.
4. Anon key dan URL project Supabase tertanam di bundle (`VITE_*`), bersama seluruh
   pengetahuan skema (nama tabel, nama RPC, parameter).
5. Aturan bisnis **sudah** berada di database: RPC atomik, trigger Hearts/Streak, ledger
   XP/Koin, RLS, dan grant kolom. Frontend tidak dipercaya soal reward.
6. Tidak ada endpoint HTTP milik proyek, sehingga frontend lain tidak punya cara memakai
   logika yang sama tanpa menyalin kode repository.

Kesimpulan audit: yang perlu dipisahkan bukan "logika bisnis" (sudah di database), melainkan
**lapisan akses + autentikasi + validasi + storage** yang saat ini hidup di browser.

## 4. Pemetaan sistem (lama → baru)

### A. Frontend (tetap di `frontend/`)

| Fitur | Lokasi lama | Lokasi baru | Perubahan |
| --- | --- | --- | --- |
| Router, guard, cleanup | `frontend/src/app/router.ts` | sama | Tidak berubah. |
| Halaman & layout | `frontend/src/pages`, `layouts` | sama | Tidak berubah desain; hanya teks setup/login/register disesuaikan. |
| Komponen & style | `components`, `styles` | sama | Tidak berubah. |
| Phaser & mini-game | `game/*` | sama | Tidak berubah. |
| Store sesi | `stores/session.store.ts` | sama | Sumber event: SDK Supabase → event API. |
| Player/rewards/notification store | `stores/*` | sama | Tidak berubah (memakai service/repository). |
| Service domain | `services/*` | sama | Tidak berubah alur; tetap validasi + pemetaan error. |
| Akses data | `repositories/*` (Supabase) | `repositories/*` (HTTP) | Ditulis ulang memakai `services/api/client.ts`. |
| Klien database | `services/supabase/client.ts` | dihapus | Diganti `services/api/{client,tokenStore,authEvents,auth}.ts`. |

### B. Backend (baru, `backend/src`)

| Fitur | Lokasi lama | Endpoint baru |
| --- | --- | --- |
| Register / login / logout / refresh | GoTrue via browser | `/auth/register`, `/auth/login`, `/auth/logout`, `/auth/refresh`, `/auth/session`, `/auth/recovery-session` |
| Lupa & reset password | GoTrue via browser | `/auth/password/forgot`, `/auth/password/verify`, `/auth/password` |
| Profil & pengaturan | `.from('profiles'/'user_settings')` | `GET /me`, `PATCH /me/profile`, `PATCH /me/settings`, `GET /me/username-available`, `POST /me/onboarding` |
| Katalog & kurikulum | 19 query di `curriculum.repository` | `/curriculum/catalog`, `/curriculum/subjects/{slug}`, `/curriculum/{courses,levels,units,nodes,lessons,lesson-stats}/lookup`, `/curriculum/sections`, `/curriculum/level-node-index` |
| Riwayat attempt | `.from('lesson_attempts')` | `GET /lessons/{lessonId}/attempts` |
| Lesson engine | RPC `start_lesson`, `submit_attempt_answer`, `complete_lesson_attempt` | `POST /lessons/{nodeId}/attempts`, `POST /lesson-attempts/{id}/answers`, `POST /lesson-attempts/{id}/complete` |
| Practice engine | RPC practice | `POST /practice/sessions`, `/answers`, `/complete`, `POST /practice/review-sessions` |
| Progression & wallet | RPC player | `GET /me/player-state`, `GET /me/wallet`, `POST /me/hearts/refill`, `POST /me/diamonds/exchange`, `GET /me/daily-goal`, `POST /study-sessions/ping` |
| Mastery | RPC mastery | `GET /me/mastery` |
| Quest, achievement, toko, inventory | RPC rewards | `GET /me/quests`, `POST /quests/{id}/claim`, `GET /me/achievements`, `GET /shop`, `POST /shop/items/{id}/purchase`, `/me/quick-items`, `/me/items/*`, `/me/inventory*`, `POST /learning-nodes/{id}/reward/claim` |
| Friends Quest | RPC friends | `GET/POST /friend-quests`, `POST /friend-quests/join`, `POST /friend-quests/{id}/claim` |
| Sosial, liga, leaderboard, event | RPC social | `/players/*`, `/friend-requests*`, `/friends/{id}`, `/me/friends`, `/leaderboard`, `/me/league`, `/leagues/{week}/claim`, `/events/active`, `/reference/player-levels` |
| Notifikasi | RPC notifications | `/me/notifications*`, `/me/notification-indicators`, `/me/achievements/seen`, `/me/inbox/read` |
| Developer dashboard | RPC developer | `/developer/overview`, `/developer/users`, `/developer/audit-logs`, `/developer/rewards`, `/developer/notifications` |
| Admin CMS/curriculum/gamifikasi | ±50 RPC admin | Satu endpoint per operasi di bawah `/admin/*` |
| Upload & hapus file | `storage.from(bucket)` | `POST/DELETE /storage/{bucket}` |
| Konten publik & musik | RPC content/music | `GET /content/site`, `/content/pages/{slug}`, `/content/announcements`, `/music/active` |
| Health | — | `GET /health` |

Daftar lengkap 161 endpoint ada di **[API.md](API.md)** (dihasilkan dari kode).

### C. Database (tidak berubah)

| Aset | Lokasi | Status |
| --- | --- | --- |
| Migration (skema, RLS, grant, RPC, trigger) | `backend/supabase/migrations/` | Tidak diubah satu file pun. |
| Seed kurikulum | `backend/supabase/seed/` | Tidak diubah. |
| Data pengguna, progres, ekonomi | Supabase project | Tidak disentuh; tidak ada reset/truncate. |
| Policy & permission | Migration | Tetap berlaku; backend memakai JWT pemain. |

### D. Shared contracts (baru)

`shared/contracts/api.ts` — tipe envelope (`{ data }` / `{ error }`), sesi, hasil auth, nama
event auth, dan `PageResult`. Berisi tipe saja, tanpa implementasi backend.

### E. Integrasi eksternal

| Integrasi | Status | Penanggung jawab |
| --- | --- | --- |
| Supabase PostgreSQL | Dipakai (tidak berubah) | Backend |
| Supabase Auth (GoTrue) | Dipakai lewat backend | Backend |
| Supabase Storage | Dipakai lewat backend | Backend |
| SMTP Brevo | Konfigurasi project Supabase (di luar kode) | Supabase |
| Vercel / GitHub Pages | Build frontend saja | Deployment |
| Web Audio / Web Speech | Tetap di browser | Frontend |
| Supabase Management API | Script maintenance (`scripts/*.mjs`) | Tooling |
| Pembayaran | Tidak ada | — |

## 5. Perubahan kode

### Baru

- `backend/` — seluruh layanan API: `server.ts`, `routes.ts`, `http/*`, `data/supabase.ts`,
  `modules/*.routes.ts`, `docs/openapi.ts`, plus `package.json`, `tsconfig.json`,
  `.env.example`.
- `frontend/package.json`, `frontend/tsconfig.json`, `frontend/.env.example`.
- `frontend/src/services/api/{client,tokenStore,authEvents,auth}.ts`.
- `shared/contracts/api.ts`.
- `scripts/dev-all.mjs`, `scripts/generate-api-doc.ts`, `scripts/verify-api-separation.mjs`.
- `docs/API.md`, `docs/MIGRATION_REPORT.md` (dokumen ini).

### Diubah

- 16 repository frontend → HTTP (`lesson`, `practice`, `player`, `rewards`, `social`,
  `mastery`, `study`, `music`, `content`, `curriculum`, `profile`, `progress`,
  `friendsQuest`, `developer`, `admin`).
- `stores/session.store.ts`, `services/auth.service.ts`, `services/authErrors.ts`,
  `services/profile.service.ts`, `config/env.ts`.
- Halaman `login`, `register`, `setup` (teks konfigurasi saja).
- `frontend/vite.config.ts` (root + `frontend/dist`), `tsconfig.json`,
  `package.json` (orkestrator), `vercel.json`, workflow Pages, `scripts/pages-fallback.mjs`,
  `playwright.config.ts`, `.env.example`, `.gitignore`.
- `tests/e2e/friends-quest.spec.ts` (membaca token dari penyimpanan baru).
- `tests/unit/authErrors.test.ts` (tipe lokal, bukan tipe SDK).
- `docs/ARCHITECTURE.md`, `README.md`, dan catatan terkait.

### Dihapus

- `frontend/src/services/supabase/client.ts`
- `frontend/src/repositories/auth.repository.ts`

## 6. Kontrak API

- Sukses `{ "data": … }`; gagal `{ "error": { code, message, details?, requestId } }`.
- Kode error meneruskan kode PostgreSQL/GoTrue sehingga pemetaan pesan lama tetap bekerja
  (`23505` → username/email duplikat, `42501` → izin ditolak, `otp_expired` → kode
  kedaluwarsa).
- Validasi tipe/rentang di backend sebelum database (`422`), JSON rusak (`400`), body besar
  (`413`), rate limit auth (`429`), token tidak sah (`401`), origin asing (`403`).
- OpenAPI 3.1 tersedia runtime di `/api/v1/openapi.json`, halaman `/api/docs`.

## 7. Verifikasi (bukti eksekusi)

| Pemeriksaan | Perintah | Hasil |
| --- | --- | --- |
| TypeScript frontend + shared + tests | `npx tsc --noEmit` | **Lulus, 0 error.** |
| TypeScript backend | `npx tsc -p backend/tsconfig.json --noEmit` | **Lulus, 0 error.** |
| TypeScript frontend (tsconfig mandiri) | `npx tsc -p frontend/tsconfig.json --noEmit` | **Lulus, 0 error.** |
| Unit test | `npx vitest run` | **181 test lulus (20 file).** |
| Build frontend | `npx vite build --config frontend/vite.config.ts` | **Lulus**, output `frontend/dist`, Phaser tetap chunk terpisah. |
| Build backend | `npx tsc -p backend/tsconfig.json` | **Lulus**, output `backend/dist`. |
| API + pemisahan (database nyata) | `node --env-file=.env scripts/verify-api-separation.mjs` | **20/20 lulus** (lihat rincian di bawah). |
| Browser E2E | `npm run test:e2e` | **11 lulus, 12 dilewati, 0 gagal** (5,6 menit). |
| Kebocoran kredensial di bundle | `grep` pada `frontend/dist` | Tidak ada URL project Supabase maupun anon key. |

Rincian `verify-api-separation.mjs` (semua lulus):

1. `/health` dapat diakses tanpa frontend dan melaporkan konfigurasi database.
2. Endpoint privat menolak tanpa token (`401 authentication_required`).
3. Konten publik berjalan tanpa sesi.
4. CORS mengizinkan origin terdaftar (`204`) dan menolak origin asing (`403`).
5. Login lewat API mengembalikan sesi.
6. Token diverifikasi backend (`/auth/session`).
7. Profil + pengaturan + role dimuat dari `/me` (akun uji: role `developer`).
8. Katalog kurikulum terbaca (21 baris).
9. State pemain, wallet, quest, toko, mastery terbaca.
10. Ambang level terbaca (30 level).
11. Refresh token menghasilkan access token baru dan token itu dapat memakai API.
12. Logout mencabut sesi; token yang sudah logout ditolak (`401`).

E2E yang lulus: simpan profil + persist setelah reload, semua rute aplikasi tanpa error
konsol, Toko/Tas, lesson (mulai → jawab → feedback → lanjut), layout mobile tanpa overflow,
reduced motion, Practice Hub, form auth mobile, redirect root, audio setelah gesture, dan
peta petualangan. E2E yang dilewati adalah yang mensyaratkan `SUPABASE_ACCESS_TOKEN`
(pembuatan akun sementara, reset password, dua akun) atau akun kedua; kondisi ini sudah ada
sebelum migrasi.

## 8. Uji independensi

| Persyaratan | Bukti |
| --- | --- |
| Frontend berjalan tanpa backend di dalam prosesnya | `npm run dev` menyajikan UI tanpa memuat kode backend; tidak ada import dari `backend/`. |
| Backend berjalan tanpa frontend | `npm run dev:api` + `verify-api-separation.mjs` berjalan tanpa dev server frontend. |
| Komunikasi lewat API | Seluruh repository memakai `apiClient`; tidak ada `@supabase/supabase-js` di frontend. |
| Backend tidak bergantung pada komponen UI | `backend/` tidak mengimpor apa pun dari `frontend/`. |
| Backend dapat dipakai frontend baru | Kontrak di `docs/API.md` + OpenAPI; auth berbasis Bearer, tanpa asumsi UI. |
| Frontend dapat diganti tanpa mengubah backend | Backend tidak menyimpan state UI; CORS origin dapat ditambah via env. |
| Database tetap berfungsi | 20/20 verifikasi terhadap database nyata; tidak ada migration yang diubah. |
| Autentikasi tetap berjalan | Login, sesi, refresh, logout, dan pencabutan token teruji di atas. |
| Fitur lama tetap tersedia | 161 endpoint menutup seluruh RPC/query yang sebelumnya dipanggil browser. |

## 9. Batasan dan pekerjaan lanjutan

1. **Hosting backend belum disediakan.** Konfigurasi Vercel/Pages sekarang hanya membangun
   frontend dan membutuhkan `VITE_API_BASE_URL` yang menunjuk ke API yang berjalan. Tanpa
   itu, halaman akan tampil tetapi data gagal dimuat. Langkah deploy backend (mis. Node host
   + `CORS_ORIGINS`) bukan bagian dari perubahan kode ini dan belum dijalankan.
2. **E2E bergerbang lingkungan.** 12 test dilewati karena `SUPABASE_ACCESS_TOKEN` / akun
   kedua tidak tersedia. Test tersebut belum dijalankan ulang setelah migrasi; helper token
   di `friends-quest.spec.ts` sudah disesuaikan ke penyimpanan baru.
3. **Rate limit in-memory** per proses dan hanya pada endpoint auth.
4. **Skema respons OpenAPI generik** (`data` tanpa detail per endpoint); dokumentasi
   parameter lengkap ada di `docs/API.md`.
5. **Belum ada observability terpusat** (log masih stdout).
6. **Uji beban/performa API** belum dilakukan.
7. Perubahan visual tidak dilakukan; satu-satunya perubahan teks UI adalah banner
   konfigurasi di halaman login/register/setup yang sebelumnya menyebut variabel Supabase.

## 10. Cara mengembalikan (rollback)

Perubahan ini murni di sisi kode dan konfigurasi; database tidak tersentuh. Untuk kembali ke
arsitektur lama, cukup checkout commit sebelumnya (frontend memakai Supabase langsung).
Tidak ada langkah pemulihan data yang diperlukan karena tidak ada data yang diubah atau
dihapus.
