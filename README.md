# Lentera

Game edukasi 2D berbasis web untuk jenjang SMA/SMK. Materi sekolah dirancang menjadi
petualangan: peta belajar, lesson interaktif, mini-game, XP, Koin, streak, quest, dan
Developer Dashboard.

Maskot: **Kiko**, roh daun penjaga Lentera. Identitas, warna, dan teks brand terpusat di
`frontend/src/config/brand.ts` dan dapat ditimpa lewat environment variable.

> **Status proyek per 16 Desember 2026 (audit menyeluruh + perbaikan Paket 1).**
> Frontend dan backend sudah terpisah: frontend memanggil API saja (tidak ada SDK database
> di browser), backend Node + TypeScript punya **161 endpoint** dan berjalan di Railway
> (`https://lentera-api-production.up.railway.app/api/v1`). Database punya **54 file
> migration** (termasuk bank soal PAI 1.000 soal, ekonomi Diamond, katalog item, dan Heart
> Shield); histori migration remote sudah sinkron dengan CLI. Bukti eksekusi 16 Desember
> 2026: `npm run typecheck` lulus, **183 unit test lulus (21 file)**, `npm run build`
> lulus, `test:sql` lulus semua, `verify:api` **20 lulus** di API live dan lokal, E2E
> **11 lulus, 12 dilewati, 0 gagal** (yang dilewati butuh token uji valid dan akun kedua).
> **Yang masih hanya tampilan atau belum ada:** `/ranked`, `/multiplayer`, `/with-friends`
> (tombol pertandingan), PWA/offline, AI, pembayaran. Menu utama kini hanya menunjuk ke
> fitur nyata; `Ranked`, `Multiplayer`, `With Friends`, dan `Leaderboard Rank` tidak
> ditautkan dan hanya bisa dibuka lewat URL.
> Rincian ada di **[docs/PROJECT_HANDOFF.md](docs/PROJECT_HANDOFF.md)** dan
> **[docs/PROJECT_HISTORY.md](docs/PROJECT_HISTORY.md)**.

---

## Deployment

| Target | Status | Pantau |
| --- | --- | --- |
| GitHub Pages | ![Deploy GitHub Pages](https://github.com/fardhancles-dot/lentera/actions/workflows/deploy-pages.yml/badge.svg?branch=main) | [Workflow runs](https://github.com/fardhancles-dot/lentera/actions/workflows/deploy-pages.yml) · [Situs](https://fardhancles-dot.github.io/lentera/) |
| Vercel | Production otomatis dari push ke `main`; branch lain menjadi Preview | [Deployments](https://vercel.com/dhancles/lentera/deployments) · [Check commit](https://github.com/fardhancles-dot/lentera/commits/main) · [Situs](https://lentera-phi.vercel.app) |
| Backend API (Railway) | Host Node permanen, Dockerfile `backend/` | [Health](https://lentera-api-production.up.railway.app/api/v1/health) · [Docs](https://lentera-api-production.up.railway.app/api/docs) |

Badge GitHub Pages menampilkan hasil workflow terakhir untuk `main`. Vercel tidak
menyediakan badge status publik tanpa autentikasi; status build-nya tampil sebagai check
**Vercel** pada commit di GitHub dan di halaman Deployments project. Detail alur deploy ada
di **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**.

---

## Status implementasi

| Area | Status | Keterangan |
| --- | --- | --- |
| Fondasi Vite + TypeScript + Phaser 4 | **Implemented · Tested (build)** | Phaser dimuat lazy hanya saat stage maskot atau peta petualangan tampil. |
| Design system & layout responsif | **Implemented · Verified (browser smoke)** | Token warna, komponen, sidebar desktop, bottom nav mobile. |
| Landing page + maskot interaktif | **Implemented · Verified** | Kiko digambar vector dengan Phaser, idle/blink/celebrate. |
| Peta petualangan Phaser + animasi Kiko | **Implemented · Tested (unit + build + browser berakun)** | `createKiko` dengan 13 state animasi dipakai ulang oleh maskot dan peta; peta di `/learn/:subject` punya status selesai/sedang dikerjakan/siap/terkunci/pratinjau, pemilih area DOM yang aksesibel, penanda posisi, palet berbeda per area, layout wide/compact dengan koordinat terpisah, dan dukungan `prefers-reduced-motion`. |
| Sistem audio | **Implemented · Tested (unit + browser smoke); pemutaran belum diverifikasi telinga** | Musik dan SFX disintesis Web Audio, volume mengikuti pengaturan pemain, mute lokal di topbar, autoplay-safe. |
| Pipeline aset | **Implemented · Tested (unit)** | `frontend/src/game/assets/manifest.ts` + loader Phaser, lisensi tercatat di `docs/ASSETS.md`. |
| Register / login / logout | **Implemented · E2E verified** | Login API, payload lesson, grading, dan Practice Hub diuji ke project Supabase nyata. |
| Registrasi tanpa verifikasi email & lupa password | **Implemented · E2E + API + real-email verified** | Registrasi dengan password minimal 6 karakter langsung mendapat sesi (Confirm email dimatikan di project). Reset password memakai OTP 6 angka resmi Supabase: kode benar/salah, pemakaian ulang, password baru 6 karakter, dan login ulang diuji lewat API; alur tautan reset diuji E2E. SMTP produksi Brevo terpasang: email reset sungguhan terkirim ke Gmail, kode 6 angka diterima, password baru bisa dipakai login, dan kode yang sama ditolak saat dipakai ulang. |
| Onboarding profil | **Implemented · E2E (via helper akun uji)** | Username, avatar, nama, target harian, zona waktu. Atomik via RPC. |
| Profil & pengaturan cloud | **Implemented · E2E verified** | Simpan nama tampilan/bio dan preferensi reduced motion ± persist setelah reload diuji browser. |
| Database & RLS | **Implemented · Tested (PGlite + Supabase API)** | 54 file migration; objek 28–30 November sudah ada di remote (histori CLI belum sinkron); 183 unit test lulus (16 Des 2026). |
| Kurikulum & bank soal | **Implemented · Tested (SQL + E2E)** | 10 mapel, 22 level aktif, 57 lesson, 231 soal, 12 tipe soal, 7 jenis node; 7 mapel inti + Bahasa Sambas. Bank soal PAI 1.000 soal (3 jenjang, 100 materi, 1.004 level) dimuat terpisah lewat migration. |
| Learning path & progres per mapel | **Implemented · Tested (SQL smoke)** | Node selesai/aktif/terkunci, unlock ditegakkan server, progres per course/node. |
| Lesson engine & halaman hasil | **Implemented · Tested (SQL smoke + E2E)** | Kunci jawaban tidak dikirim ke browser; XP/Koin idempoten per attempt. Halaman lesson menampilkan lima riwayat percobaan terakhir milik pemain (akurasi, skor, benar/total) dari `lesson_attempts` dengan RLS. |
| Gameplay 20 mini-game | **20/20 implemented · Tested (SQL + API + E2E alur jawab)** | 12 tipe soal punya layar; 7 mode latihan; Conversation bertahap dan Story dengan pilihan respons. E2E menjawab satu soal lesson dan satu soal latihan sampai feedback; 20 mekanik belum dijelajahi satu per satu di browser. |
| Practice Hub & sesi latihan | **Implemented · Tested (SQL + E2E)** | Sesi server, timer, combo, bonus kecepatan, XP idempoten, unit chooser. E2E memulai sesi nyata dan memeriksa feedback penilaian. |
| Friends Quest | **Implemented · Tested (SQL + API + E2E dua akun)** | Co-op lewat kode undangan, target XP gabungan, kontribusi dari XP lesson/latihan server, klaim sekali per anggota. E2E membuat quest, bergabung dengan akun kedua, memeriksa 2/8 anggota, klaim bersamaan, persistensi, dan penolakan non-anggota. |
| XP, Koin, Hearts, Streak & level | **Implemented · Tested (SQL + Supabase API)** | Ledger XP/Koin, Hearts dengan regenerasi/refill, Streak harian, 30 level akun, dan halaman `/wallet` dengan riwayat transaksi. Semua angka berasal dari RPC server. |
| Reward level, milestone Streak, quest & achievement | **Implemented · Tested (SQL + Supabase API)** | Hadiah level dan milestone Streak otomatis lewat trigger; 3 quest harian + 3 mingguan dan 8 achievement dihitung dari ledger XP. Halaman `/quests` dan `/wallet`; UI belum diuji browser dengan akun nyata. |
| Toko & inventory | **Implemented · Tested (SQL + Supabase API)** | Katalog dua item consumable, pembelian atomik, tas terpisah, Ramuan Hati, dan Perisai Streak (maksimal 2). Halaman `/shop` dan `/inventory`; UI belum diuji browser dengan akun nyata. |
| Mastery, review terjadwal & node hadiah | **Implemented · Tested (SQL + Supabase API + unit)** | `user_question_mastery` per soal, interval 1/3/7/14/30 hari, halaman `/mastery`, mode Review Terjadwal, dan 22 node hadiah level dengan klaim idempoten. UI belum diuji browser. |
| Teman, notifikasi & privasi profil | **Implemented · Tested (SQL + API + E2E dua akun)** | Pencarian pemain, permintaan/terima/hapus teman, notifikasi, dan visibilitas statistik `private`/`friends`/`public`. Statistik hanya dibuka server sesuai relasi dan pengaturan. |
| Liga, leaderboard & event mingguan | **Implemented · Tested (SQL + API + E2E dua akun)** | 10 tier, grup mingguan maksimal 30 pemain, promosi 5 teratas, degradasi 5 terbawah bila minimal 10 pemain, hadiah `10 + tier × 5` Koin, leaderboard global/teman, event mingguan 100 XP → 25 Koin, dan klaim idempoten. |
| Developer Dashboard | **Implemented · Tested (SQL + API + E2E)** | `/developer` staff-only: overview, pencarian pemain, Reward Center satu akun, broadcast maksimal 500 penerima, dan audit log append-only. E2E mengirim hadiah ke akun sementara dan memastikan pemain biasa ditolak. |
| Admin CMS | **Implemented · Tested (SQL + API + E2E)** | `/admin` dengan 13 modul: kurikulum, bank soal, media, background, musik, gamifikasi (quest, achievement, item, level, streak, liga, event, Hearts, Diamond), website & pengumuman, pengguna & reward, sosial, analytics, audit & izin. |
| Ranked, Multiplayer, With Friends, Leaderboard Rank | **UI-only (tidak ditautkan)** | Halaman hanya desain dan tidak ditautkan dari menu utama. Tombol utama Beranda mengarah ke Belajar, Papan Peringkat XP (`/leaderboard/xp`), Latihan, dan Teman. Lihat `docs/UI_MIGRATION.md`. |
| PWA / offline / AI / monetisasi | **Not implemented** | Direncanakan setelah gameplay stabil. |

Legenda status: **Implemented** (kode ada), **Tested** (ada bukti eksekusi), **Configured**
(kredensial/opsi sudah diisi), **Pending credential**, **Placeholder**, **Not implemented**.

---

## Teknologi

- **HTML5 + CSS3** — halaman aplikasi, formulir, profil, pengaturan.
- **TypeScript** (strict) — seluruh logic aplikasi dan game.
- **Vite 8** — dev server dan build.
- **Phaser 4.2.1** — area gameplay 2D (stage maskot dan peta petualangan).
- **Node 22 + TypeScript** — backend API (`backend/`), tanpa framework HTTP tambahan.
- **Supabase** — PostgreSQL, Auth, dan Storage. Diakses **hanya oleh backend** lewat anon key
  + JWT pemain; frontend tidak pernah menerima kredensial ini.
- **Vitest** — unit test.
- **Playwright** — smoke test browser (landing); test peta membutuhkan akun E2E.

Node.js **22+** diperlukan (Phaser 4 mensyaratkan Node 22 saat build).

---

## Arsitektur terpisah

Frontend dan backend adalah dua aplikasi mandiri yang berkomunikasi lewat HTTP API.

- `frontend/` — SPA Vite + TypeScript. Hanya menangani tampilan/interaksi dan memanggil API.
  Bundle browser **tidak** berisi kredensial database.
- `backend/` — layanan API Node + TypeScript. Menangani autentikasi, validasi, upload file,
  dan seluruh akses database. RPC `security definer` + RLS tetap menjadi otoritas aturan
  bisnis; backend meneruskan JWT pemain sehingga policy database tidak bisa dilewati.
- `shared/contracts/` — tipe transport yang dipakai kedua sisi (tanpa implementasi).
- `backend/supabase/` — migration + seed database (tidak berubah oleh pemisahan).

Rincian lengkap: **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** dan
**[docs/MIGRATION_REPORT.md](docs/MIGRATION_REPORT.md)**.

## Menjalankan proyek

```bash
npm install                        # tooling root (vite, vitest, playwright, tsx)
cp .env.example .env               # backend: SUPABASE_URL + SUPABASE_ANON_KEY
cp frontend/.env.example frontend/.env.local   # VITE_API_BASE_URL
npm run dev:all                    # backend + frontend sekaligus
```

- Frontend: `http://localhost:5173`
- API: `http://localhost:3001/api/v1` — dokumentasi di `http://localhost:3001/api/docs`

Menjalankan terpisah (dua terminal):

```bash
npm run dev:api   # backend saja
npm run dev       # frontend saja
```

Setiap bagian juga dapat berdiri sendiri: `cd backend && npm install && npm run dev` atau
`cd frontend && npm install && npm run dev`.

Tanpa backend yang berjalan, aplikasi tetap menampilkan landing page dan halaman
masuk/daftar dengan peringatan, serta panduan setup di `/setup`. Form akun tidak akan
mengirim request.

Panduan Supabase, migrasi, dan environment: **[docs/SETUP.md](docs/SETUP.md)**.
Deployment terpisah Vercel + GitHub Pages + API: **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**.
Referensi endpoint: **[docs/API.md](docs/API.md)**.

### Scripts

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Dev server frontend (Vite). |
| `npm run dev:api` | Backend API dengan watch + `.env` root. |
| `npm run dev:all` | Backend + frontend sekaligus (dipakai E2E). |
| `npm run build` | Typecheck + build frontend ke `frontend/dist/`. |
| `npm run build:api` | Compile backend ke `backend/dist/`. |
| `npm run start:api` | Jalankan backend hasil build. |
| `npm run preview` | Menyajikan hasil build frontend. |
| `npm run typecheck` | TypeScript frontend + backend tanpa emit. |
| `npm run verify:api` | Verifikasi API terhadap database nyata (butuh backend berjalan). |
| `npm run docs:api` | Regenerasi `docs/API.md` dari registry route. |
| `npm run deploy:connect-api -- <url>` | Hubungkan URL backend ke `.env.local`, Vercel, dan Actions. |
| `npm test` | Unit test Vitest. |
| `npm run test:watch` | Unit test mode watch. |
| `npm run test:e2e` | Smoke test browser via Playwright (memakai Chrome terpasang; butuh `.env` untuk test berakun). |
| `npm run test:sql` | Smoke test migration, RPC, reward, dan RLS di PGlite. |
| `npm run verify:supabase` | Verifikasi login, payload satu soal per level, grading, hasil lesson, Practice Hub, Friends Quest, sosial/liga/event, notifikasi, privasi, dan idempotensi reward di Supabase nyata. |
| `npm run verify:auto-levels` | Verifikasi browser: tambah soal per mapel, level otomatis, peta publik, gameplay satu soal, edit/arsip, dan cleanup. |
| `npm run db:apply-catalog-fix` | Menerapkan migration view katalog lewat Supabase Management API (`SUPABASE_ACCESS_TOKEN`); `-- --dry-run` untuk pratinjau. |
| `npm run seed:build` | Validasi konten dan regenerasi migration seed kurikulum. |

---

## Struktur proyek

```text
.
├── frontend/                    # aplikasi mandiri (build → frontend/dist)
│   ├── index.html
│   ├── vite.config.ts
│   ├── package.json             # dependency + script frontend
│   ├── tsconfig.json
│   ├── .env.example             # hanya VITE_API_BASE_URL + branding
│   ├── public/
│   └── src/
│       ├── app/                 # history router + guard akses + cleanup halaman
│       ├── components/          # ikon SVG, avatar, form, toast, brand art
│       ├── config/              # brand, env, katalog avatar
│       ├── game/                # Phaser (lazy) + renderer mini-game
│       ├── layouts/             # auth layout, app shell
│       ├── pages/               # auth, onboarding, beranda, belajar, lesson, latihan, profil
│       ├── repositories/        # satu-satunya pemanggil endpoint API
│       ├── services/            # validasi, aturan tampilan, pemetaan error
│       │   └── api/             # client HTTP, token store, event auth
│       ├── stores/              # session, player, rewards, notifikasi
│       ├── styles/
│       ├── types/               # tipe payload database & sesi
│       ├── utils/
│       └── main.ts
├── backend/                     # layanan API mandiri (build → backend/dist)
│   ├── package.json
│   ├── tsconfig.json
│   ├── Dockerfile               # image produksi multi-stage + healthcheck
│   ├── Procfile                 # web: node dist/server.js
│   ├── .env.example             # SUPABASE_URL / ANON_KEY / CORS
│   ├── src/
│   │   ├── server.ts            # entry HTTP + docs + graceful shutdown
│   │   ├── routes.ts            # registry seluruh endpoint
│   │   ├── config/env.ts
│   │   ├── data/supabase.ts     # client per-token + verifikasi JWT + storage
│   │   ├── docs/openapi.ts
│   │   ├── http/                # router, validasi, error, CORS, respons
│   │   └── modules/             # auth, profil, kurikulum, gameplay, sosial, admin, storage
│   └── supabase/
│       ├── migrations/          # seluruh migration database
│       └── seed/                # sumber + generator seed kurikulum
├── shared/
│   └── contracts/api.ts         # tipe kontrak transport (tanpa implementasi backend)
├── tests/
│   ├── unit/                    # unit test Vitest
│   └── e2e/                     # browser test Playwright (menjalankan dua proses)
├── scripts/                     # verifikasi API, seed, smoke test SQL
├── docs/                        # dokumentasi teknis + laporan audit & migrasi
├── package.json                 # orkestrator + tooling QA
├── tsconfig.json
├── vitest.config.ts
├── playwright.config.ts
├── vercel.json
└── .github/workflows/           # deploy GitHub Pages (frontend saja)
```

Frontend menghasilkan `frontend/dist`, backend menghasilkan `backend/dist`. Vercel dan
GitHub Pages hanya membangun frontend; keduanya memakai `VITE_API_BASE_URL` yang sama.
Kredensial Supabase hanya dibaca backend dari `.env` root (atau `backend/.env`). Perintah
Supabase CLI tetap dijalankan dari `backend/` (skrip `npm run setup:supabase` sudah
mengarahkan sendiri).

---

## Dokumentasi

- [ARCHITECTURE.md](docs/ARCHITECTURE.md) — arsitektur baru, lapisan, model kepercayaan, env.
- [API.md](docs/API.md) — referensi 161 endpoint (dihasilkan dari kode) + aturan auth/CORS.
- [MIGRATION_REPORT.md](docs/MIGRATION_REPORT.md) — audit, pemetaan fitur, perubahan, bukti uji.
- [DATABASE.md](docs/DATABASE.md) — skema, RLS, fungsi, cara menambah tabel.
- [SETUP.md](docs/SETUP.md) — Supabase, email, migrasi, backend + frontend, troubleshooting.
- [DEPLOYMENT.md](docs/DEPLOYMENT.md) — deployment terpisah frontend (Vercel/Pages) + backend API.
- [DEPLOY_BACKEND_CHECKLIST.md](docs/DEPLOY_BACKEND_CHECKLIST.md) — checklist langkah deploy backend yang belum dijalankan.
- [SECURITY.md](docs/SECURITY.md) — model keamanan dan batasan yang diketahui.
- [GAME_DESIGN.md](docs/GAME_DESIGN.md) — identitas visual, maskot, motion.
- [GAMEPLAY.md](docs/GAMEPLAY.md) — rencana lesson engine & 20 mini-game, status nyata.
- [TESTING.md](docs/TESTING.md) — test yang ada, checklist manual, gap.
- [AUDIT.md](docs/AUDIT.md) — laporan audit kondisi nyata, temuan, dan rencana lanjutan.
- [AUDIT_STAGE4.md](docs/AUDIT_STAGE4.md) — snapshot audit Tahap 4 sebelum perbaikan.
- [STAGE4_COMPLETION.md](docs/STAGE4_COMPLETION.md) — laporan akhir Tahap 4 dan bukti pengujian.
- [PROJECT_HISTORY.md](docs/PROJECT_HISTORY.md) — catatan per sesi pengembangan.
- [SESSION_2026-11-09.md](docs/SESSION_2026-11-09.md) — catatan percakapan dan status sesi lima mini-game.

Dokumentasi sistem reward lanjutan, audit log, dan Developer Dashboard diperbarui bersama
implementasinya agar tidak berisi janji kosong.

---

## Prinsip kerja

1. Functionality sebelum tampilan.
2. Reward dan progres tidak boleh hanya hidup di frontend.
3. Setiap fitur diberi status jujur: implemented, tested, configured, pending, atau
   not implemented.
4. Jangan membuat tombol atau halaman yang tidak berfungsi.
5. RLS dan grant kolom adalah garis pertahanan utama, bukan menyembunyikan tombol.

Dibangun bertahap sesuai prioritas pemilik proyek.
