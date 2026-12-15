# Project Handoff — Kondisi 16 Desember 2026

Diperbarui: 16 Desember 2026 (audit menyeluruh + perbaikan Paket 1).

## Status ringkas

Frontend dan backend sudah terpisah. Frontend (`frontend/`) hanya memanggil API lewat
`services/api/client.ts`; backend (`backend/`) adalah layanan Node 22 + TypeScript dengan
**161 endpoint** di `backend/src/modules/*.routes.ts` dan berjalan permanen di Railway
(`https://lentera-api-production.up.railway.app/api/v1`) sejak 16 Desember 2026. Database
punya **54 file migration**; histori migration remote sudah sinkron dengan CLI (`54` file
cocok). Frontend Vercel dan repository variable GitHub Actions sudah memakai URL Railway;
GitHub Pages akan mengikuti saat commit di-push ke `main`.

Bukti eksekusi 16 Desember 2026: `npm run typecheck` lulus 0 error, `npm test` **183 test
lulus (21 file)**, `npm run build` lulus, `npm run test:sql` lulus semua, dan
`verify:api-separation` **20 lulus** di API live maupun backend lokal. E2E penuh:
**11 lulus, 12 dilewati, 0 gagal**; yang dilewati butuh `SUPABASE_ACCESS_TOKEN` valid dan
akun kedua. Login live berhasil di Vercel dan GitHub Pages; bundel keduanya memakai API
produksi tanpa kredensial Supabase. Histori migration remote sudah disinkronkan (54 file,
7 versi 28–30 November ditandai applied). `verify:supabase` belum dijalankan ulang.

## Perbaikan Paket 1 (16 Desember 2026)

- Filter tab With Friends dibalik agar "Teman Aktif" hanya menampilkan teman dengan XP
  minggu ini > 0 dan "Semua Teman" menampilkan semua teman
  (`frontend/src/pages/with-friends.page.ts`).
- Tab "Event Spesial" di `/quests` kini memakai event mingguan nyata lewat
  `socialService.getActiveEvent()`/`claimEventReward()`; banner event juga mengikuti data
  nyata, bukan teks contoh (`frontend/src/pages/quests.page.ts`).
- Label "Top Up +" di Beranda diganti "Coin & Diamond" (`frontend/src/pages/home.page.ts`).
- Tiga skrip sementara `scripts/tmp-*.mjs` dihapus.
- Dokumentasi status diperbarui (`README.md`, `docs/TESTING.md`, dokumen ini, dan
  `docs/DEPLOY_BACKEND_CHECKLIST.md`).

## Paket 2 — Verifikasi (16 Desember 2026)

- `npm run test:sql` lulus semua; `verify:api-separation` 20 lulus di Vercel API lama dan
  backend lokal; E2E 11 lulus, 12 dilewati, 0 gagal.
- Histori migration remote disinkronkan (7 versi 28–30 November ditandai applied).

## Paket 3 — Backend pindah ke Railway (16 Desember 2026)

- Project Railway `lentera-api` dibuat dari folder `backend/`; deployment Dockerfile
  `SUCCESS`; domain `https://lentera-api-production.up.railway.app` dengan target port 3001.
- Variabel: `NODE_ENV`, `PORT`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `CORS_ORIGINS`.
- `verify:api-separation` ke URL Railway: **20 lulus, 0 gagal**.
- `frontend/.env.local`, env Vercel (3 lingkungan), dan variabel GitHub Actions sudah
  diperbarui ke URL Railway; frontend Vercel di-deploy ulang dan login live berhasil dengan
  0 error konsol. Tab Event di `/quests` dan tab With Friends sudah diverifikasi di situs live.
- Backend Vercel lama masih hidup sebagai cadangan. Uji upload media 6 MB ke bucket
  `content-media` lewat Railway lulus (HTTP 200, isi terbaca utuh, file uji dihapus).
  Upload 25 MB belum diuji.

## Catatan historis Stage 8 (11 November 2026)

Stage 8 menambahkan **Developer Dashboard staff-only**, **Reward Center satu akun**,
**broadcast notifikasi**, dan **audit log append-only** (78 unit test, 262 smoke check SQL,
83 verifikasi API, 14 E2E saat itu). Migration `20261111110000_developer_dashboard.sql`
sudah diterapkan ke project Supabase nyata.

## Yang selesai

- **Developer Dashboard** di `/developer`, hanya untuk role `developer`/`admin`:
  - overview jumlah pemain/onboarded/baru 7 hari, staff, lesson/latihan selesai, XP
    diberikan, Koin beredar, streak aktif, dan statistik konten;
  - pencarian maksimal 25 pemain berdasarkan email, username, atau nama tampilan;
  - form Reward Center untuk satu akun: 0–10.000 Koin dan/atau 0–100.000 XP, alasan wajib
    3–160 karakter;
  - form broadcast notifikasi `info` ke maksimal 500 pemain onboarded dengan tautan
    internal;
  - daftar audit log 30 entri terbaru dengan aktor, role, target, detail, dan waktu.
- **Audit log append-only** (`audit_logs`): aktor diambil dari `auth.uid()`, role dari
  `user_roles`; hanya SELECT staff yang di-grant. INSERT/UPDATE/DELETE tidak diberikan ke
  `anon`/`authenticated`. Penulisan hanya lewat helper internal `log_audit` yang dipanggil
  RPC `security definer`.
- **Reward atomik**: `grant_reward` menulis wallet, transaksi Koin, ledger XP, dan audit
  dalam satu transaksi. Source ledger/transaksi adalah `developer_grant`.
- **Otorisasi server**: semua RPC memanggil `public.is_staff()`; UI staff-only adalah
  lapisan kedua. Router mengalihkan pemain biasa dari `/developer` ke `/app`.
- **Integrasi**: route `/developer`, nav sidebar staff-only, ikon topbar staff-only, dan
  `frontend/src/styles/developer.css`. Bottom nav tetap enam item.
- **Cakupan yang sengaja belum dibangun**: CRUD konten (mapel/lesson/soal) dan editor
  Bahasa Sambas. Iterasi ini fokus dashboard, audit, dan reward.

## File utama

- `backend/supabase/migrations/20261111110000_developer_dashboard.sql`
- `frontend/src/types/developer.ts`, `frontend/src/types/database.ts`
- `frontend/src/repositories/developer.repository.ts`, `frontend/src/services/developer.service.ts`
- `frontend/src/pages/developer.page.ts`, `frontend/src/styles/developer.css`
- `frontend/src/app/router.ts`, `frontend/src/layouts/appLayout.ts`, `frontend/src/main.ts`
- `frontend/src/pages/wallet.page.ts` (label transaksi `developer_grant`)
- `tests/e2e/developer.spec.ts`
- `scripts/test-sql.mjs`, `scripts/verify-supabase.mjs`

## Verifikasi historis (11 November 2026)

| Perintah | Hasil |
| --- | --- |
| `npm run typecheck` | Lulus, 0 error |
| `npm test` | 78 test lulus (11 file) |
| `npm run build` | Lulus (peringatan ukuran chunk Phaser tetap ada, bukan error) |
| `npm run test:e2e` | **14 lulus**; dashboard 15,4 dtk |
| `npm run test:sql` | **262 check lulus** di PGlite |
| `npm run verify:supabase` | **83 check lulus** di project `xvrnmxbrxhtzzavmrlvy` |
| Migration nyata | `20261111110000_developer_dashboard.sql` diterapkan lewat Management API; RPC Stage 8 terbaca akun QA staff |

Alur E2E dashboard membuktikan: staff membuka `/developer` dan melihat enam metrik; mencari
akun pemain sementara lewat email; memilih akun; mengirim 3 Koin + 5 XP dengan alasan;
toast sukses; audit log memuat aksi `reward_grant`; wallet pemain menampilkan saldo dan
transaksi `Hadiah developer`; pemain biasa dialihkan dari `/developer` ke `/app` dan tidak
melihat tautan developer. Akun sementara dihapus dan baris audit uji dibersihkan lewat
service role setelah test.

## Catatan pengujian

- **Uji dengan akun pemilik: SKIP (disepakati 11 November 2026).** Password akun pemilik
  tidak diminta lewat chat. E2E memakai akun staff QA di `.env` dan akun pemain sementara
  lewat Admin API yang dihapus di `finally`.
- **Broadcast valid tidak dikirim dari E2E** agar tidak membuat notifikasi untuk seluruh
  pemain asli. Yang diuji: keberadaan form dan penolakan tautan eksternal lewat API;
  pengiriman nyata diverifikasi di PGlite.
- Audit log nyata dibaca staff; akses anon dan pemain biasa ditolak di SQL/API test.
- Uji browser tidak menjalankan grant kedua atau broadcast massal; race/idempotensi
  klaim lain tetap diuji di PGlite.
- Panduan UI belum ditinjau pembaca layar; overflow dashboard belum diuji pada viewport
  390px.
- Build masih menghasilkan peringatan chunk Phaser > 500 kB; bukan error.

## Sisa pekerjaan (per 16 Desember 2026)

1. **Verifikasi ulang penuh setelah pemisahan backend** — `test:sql`, `verify:api` live +
   lokal, dan E2E sebagian besar sudah lulus. Sisa: perbarui `SUPABASE_ACCESS_TOKEN` agar
   12 E2E yang dilewati dapat berjalan, serta jalankan `npm run verify:supabase`.
2. **Token Supabase** — `SUPABASE_ACCESS_TOKEN` di `.env` masih ditolak 401 Management API;
   histori migration sudah disinkronkan lewat `--password` (54 file cocok).
3. **Host Node permanen** — selesai: backend berjalan di Railway dan upload 6 MB sudah
   lulus. Sisa: uji batas 25 MB, lalu putuskan kapan backend Vercel lama dihapus.
4. **Fitur kompetisi UI-only** — tombol Ranked, Multiplayer, dan With Friends sudah
   dilepas dari Beranda dan menu; `/leaderboard/xp` (liga/XP nyata) kini menjadi papan
   utama yang ditautkan. `/ranked`, `/multiplayer`, `/with-friends`, dan `/leaderboard`
   (Leaderboard Rank) masih ada sebagai halaman desain lewat URL. Sisa: putuskan sistem
   pertandingan/rank nyata atau hapus halaman desainnya.
5. **Fitur admin yang belum ada** — suspend/reset password (butuh Supabase Admin API),
   backup/restore.
6. **Keamanan produksi** — header CSP di Vercel, rate limit bersama, log terstruktur.
7. **Migrasi tampilan halaman tersisa** — Wallet, Diamond, Pengaturan, Kotak Masuk, Teman,
   Admin, Learning Path/Lesson.
8. **Konten lanjutan** — tingkat `upper_intermediate`/`advanced`/`expert`, bank soal
   Bahasa Sambas.
9. **PWA/offline, AI, monetisasi**, dan audit aksesibilitas.
