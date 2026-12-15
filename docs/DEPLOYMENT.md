# Deployment terpisah: frontend (Vercel/Pages) + backend API

Satu repository berisi dua aplikasi yang di-deploy sendiri-sendiri, ditambah satu database.

## Arsitektur

```text
GitHub repository (branch main)
├── GitHub Actions  → build frontend base /lentera/ → GitHub Pages (statis)
├── Integrasi Vercel → build frontend base /        → Vercel (statis)
└── Backend API      → Node 22 (`npm run build:api` → `npm start`) di host Node
                          │
                          ├── CORS_ORIGINS: daftar frontend yang diizinkan
                          └── Supabase (Postgres + Auth + Storage)
```

**Catatan penting:** frontend adalah file statis dan **tidak** memanggil database. Ia
memanggil API backend dengan Bearer token. Frontend mana pun — Vercel, GitHub Pages, atau
aplikasi baru — memakai API dan database yang sama selama:

- `VITE_API_BASE_URL` menunjuk ke API yang berjalan, dan
- origin-nya terdaftar di `CORS_ORIGINS` backend.

Hosting backend (Node host, container, atau platform serverless Node) **wajib tersedia**;
GitHub Pages maupun Vercel statis tidak dapat menjalankan server API. Tanpa API yang hidup,
aplikasi tetap terbuka tetapi data tidak dapat dimuat.

## Alamat

| Target | URL |
| --- | --- |
| GitHub Pages | `https://fardhancles-dot.github.io/lentera/` |
| Vercel (frontend) | `https://lentera-phi.vercel.app` |
| Backend API (Railway) | `https://lentera-api-production.up.railway.app/api/v1` |
| Backend API lama (Vercel serverless, cadangan) | `https://lentera-api-ten.vercel.app/api/v1` |

## Perbedaan build

| Target | Perintah | Base path | Output | Fallback route |
| --- | --- | --- | --- | --- |
| Vercel | `npm run build` | `/` | `frontend/dist` | `vercel.json` rewrite ke `index.html` |
| GitHub Pages | `npm run build:pages` | `/lentera/` | `frontend/dist` | `frontend/dist/404.html` salinan `index.html` |
| Backend API | `npm run build:api` | — | `backend/dist` | — |

`npm run build:pages` menjalankan `vite build --base=/lentera/` lalu
`scripts/pages-fallback.mjs` yang menyalin `index.html` menjadi `404.html` dan menulis
`.nojekyll` di `frontend/dist`. Router aplikasi memakai helper di `frontend/src/app/basePath.ts` untuk membuang prefix
saat mencocokkan route dan menambahkannya lagi saat menulis URL, sehingga tautan, refresh,
dan redirect email tetap benar di sub-path.

Jika nama repository berubah, ganti `/lentera/` di `package.json` (`build:pages`) dan di
`.github/workflows/deploy-pages.yml`.

## Environment variables

| Variabel | Dipakai | Rahasia? |
| --- | --- | --- |
| `VITE_API_BASE_URL` | build frontend (Vercel + GitHub Actions) | tidak |
| `VITE_APP_URL` | opsional, override URL redirect auth | tidak |
| `SUPABASE_URL` | runtime backend | tidak |
| `SUPABASE_ANON_KEY` | runtime backend | tidak untuk browser — hanya ada di server, tidak pernah masuk bundle |
| `CORS_ORIGINS` | runtime backend | tidak |

Kredensial Supabase **tidak lagi** dibutuhkan oleh build frontend. Jangan menaruh
`SUPABASE_ANON_KEY`, `service_role`, atau kunci SMTP di variabel `VITE_*`: semua nilai
`VITE_*` ikut terkirim ke browser.

Di build GitHub Pages, `VITE_APP_URL` harus memuat sub-path (`https://fardhancles-dot.github.io/lentera`)
atau dibiarkan kosong agar dihitung otomatis dari origin + base.

Jangan pernah menaruh service role key atau kunci SMTP di variabel `VITE_*`; semua nilai
`VITE_*` ikut terkirim ke browser.

### Vercel

Tambahkan `VITE_API_BASE_URL` di **Project Settings → Environment Variables** untuk
Production, Preview, dan Development, lalu redeploy. Tambahkan juga URL preview Vercel ke
`CORS_ORIGINS` backend bila preview perlu memuat data.

### GitHub Actions

Tambahkan **repository variable** `VITE_API_BASE_URL` (Settings → Secrets and variables →
Actions → Variables). Workflow juga menerima nilai yang sama dari Secrets sebagai fallback.

### Backend API

```bash
npm ci
npm run build:api
npm start:api     # PORT default 3001, butuh SUPABASE_URL + SUPABASE_ANON_KEY + CORS_ORIGINS
```

Pasang health check ke `GET /api/v1/health`; endpoint ini melaporkan apakah konfigurasi
database sudah terbaca. Dokumentasi runtime tersedia di `/api/docs`.

## Deploy backend API

Backend membutuhkan host yang menjalankan proses Node 22 terus-menerus (bukan hosting
statis). Dua jalur siap pakai:

### Opsi A — Docker (disarankan)

`backend/Dockerfile` adalah multi-stage build: dependency → compile TypeScript → runtime
minimal `node:22-alpine`, user non-root, `tini` untuk graceful shutdown, dan health check
bawaan.

```bash
docker build -t lentera-api backend
docker run --rm -p 3001:3001 --env-file .env lentera-api
curl http://localhost:3001/api/v1/health
```

Variabel yang wajib diberikan saat run/deploy:

| Variabel | Contoh | Catatan |
| --- | --- | --- |
| `SUPABASE_URL` | `https://xxxx.supabase.co` | Jangan pakai `VITE_` prefix. |
| `SUPABASE_ANON_KEY` | `eyJ...` | Bukan `service_role`. |
| `CORS_ORIGINS` | `https://lentera-phi.vercel.app,https://fardhancles-dot.github.io` | Origin frontend, dipisah koma. |
| `PORT` | `3001` | Host biasanya memberi nilai sendiri. |
| `NODE_ENV` | `production` | Sudah diset di image. |

Health check platform: `GET /api/v1/health` (harus `200` dan
`"databaseConfigured": true`).

### Opsi B — Procfile / buildpack

`backend/Procfile` berisi `web: node dist/server.js`. Pada host berbasis buildpack:

```text
Build command : npm ci && npm run build      (dijalankan di backend/)
Start command : node dist/server.js
```

Sertakan `backend/package-lock.json` (sudah ada) agar `npm ci` deterministik.

### Setelah backend berjalan

1. Pasang TLS/reverse proxy di depan API (HTTPS wajib untuk produksi).
2. Tambahkan origin frontend ke `CORS_ORIGINS`, lalu restart.
3. Hubungkan frontend ke API dengan satu perintah dari root repository:

```bash
npm run deploy:connect-api -- https://api.contoh.com/api/v1
```

Perintah itu memeriksa `GET /health`, menulis `frontend/.env.local`, menyetel env Vercel
(`production`, `preview`, `development`), dan menyetel repository variable GitHub Actions.
Gunakan `--dry-run` untuk melihat aksinya, atau `--skip-health` bila API belum dapat
diakses dari mesin ini.

Setelah cutover, hapus kredensial database lama dari hosting frontend:

```bash
npm run deploy:connect-api -- https://api.contoh.com/api/v1 --remove-legacy
```

Alasannya: Vite menyuntikkan **semua** variabel `VITE_*` ke `import.meta.env`, termasuk
yang tidak lagi dipakai kode. Selama `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` masih
terpasang di Vercel, URL project dan anon key tetap ikut ke bundle. Variabel lama itu aman
dihapus karena frontend tidak lagi membutuhkannya; nilainya tetap tersimpan di `.env` lokal
bila ingin rollback. Skrip juga memberi peringatan otomatis bila variabel tersebut masih
ada.

Jika `gh` belum login, setel manual: **Settings → Secrets and variables → Actions →
Variables → New repository variable** `VITE_API_BASE_URL`. Workflow juga menerima nilai
yang sama dari Secrets sebagai fallback.

4. Redeploy frontend (push ke `main`), lalu verifikasi terhadap API produksi:

```bash
API_BASE_URL=https://api.contoh.com/api/v1 node --env-file=.env scripts/verify-api-separation.mjs
```

`npm run build:pages` sengaja **gagal** bila `VITE_API_BASE_URL` kosong, karena GitHub
Pages tidak dapat mem-proxy `/api/*`. Gunakan `ALLOW_SAME_ORIGIN_API=1` hanya bila API
memang berada di origin yang sama.

## CI/CD

- **GitHub Pages:** `.github/workflows/deploy-pages.yml` berjalan pada setiap push ke
  `main` (dan bisa dijalankan manual). Workflow membangun ulang dari commit terbaru,
  mengunggah `dist` sebagai artifact, lalu men-deploy lewat `actions/deploy-pages`.
- **Vercel:** hubungkan repository GitHub ke project Vercel. Setiap push ke `main`
  memicu build dan deployment production otomatis.
- Kedua pipeline independen: kegagalan salah satu tidak membatalkan yang lain, dan
  masing-masing punya log sendiri. Tidak ada loop deployment karena workflow Pages hanya
  bereaksi pada push ke `main`, bukan pada hasil deployment.

## Konfigurasi Supabase

Redirect URL yang sudah didaftarkan (Authentication → URL Configuration):

- `https://fardhancles-dot.github.io/lentera/**`
- `https://lentera-phi.vercel.app/**`
- `https://lentera-*.vercel.app/**` (preview deployment)
- `http://localhost:5173/**`
- `http://localhost:4173/**`
- `http://localhost:3000/**`

Site URL diarahkan ke `https://lentera-phi.vercel.app`. Kedua domain tetap dapat memakai
reset password karena aplikasi mengirim `redirect_to` sesuai origin yang sedang dibuka.

## Akun lintas domain

Kedua website memakai project Supabase yang sama, sehingga akun, profil, progres, XP,
koin, dan leaderboard konsisten. Sesi Supabase disimpan di `localStorage` per origin,
jadi pengguna perlu login sekali di masing-masing domain — ini perilaku yang diizinkan
dan tidak memisahkan akun. Logout di satu domain tidak menghapus akun atau data.

Jangan menyalin sesi antar domain lewat query string atau iframe; itu menambah risiko
keamanan tanpa manfaat.

## CORS dan keamanan

CORS kini ditegakkan oleh backend (`CORS_ORIGINS`). Origin di luar daftar ditolak `403`,
dan preflight hanya mengembalikan origin yang terdaftar. Pola default mengizinkan
`localhost`, `*.vercel.app`, dan `*.github.io` agar preview berfungsi; domain produksi
sebaiknya tetap dicantumkan eksplisit.

CORS bukan satu-satunya kontrol: setiap request membawa JWT pengguna yang diverifikasi
backend, lalu RLS dan grant kolom menentukan baris/kolom mana yang boleh dibaca atau
ditulis. Anon key hanya ada di server; `service_role` tidak dipakai runtime sama sekali.

## Status deployment

Checklist langkah tersisa (deploy backend, env, penghubungan, verifikasi) ada di
**[DEPLOY_BACKEND_CHECKLIST.md](DEPLOY_BACKEND_CHECKLIST.md)**.

- Repository dibuat publik agar GitHub Pages tersedia pada paket GitHub saat ini.
- Pages sudah diaktifkan dengan source **GitHub Actions**.
- Repository variables `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` sudah diisi.
- Workflow berhasil membangun dan men-deploy; situs live di
  `https://fardhancles-dot.github.io/lentera/`.
- Project Vercel `dhancles/lentera` dibuat, environment variables diisi untuk
  Production/Preview/Development, dan production live di
  `https://lentera-phi.vercel.app`. Domain ini juga sudah masuk redirect URL Supabase.
- Repository GitHub `fardhancles-dot/lentera` sudah terhubung ke project Vercel. Push ke
  `main` otomatis membuat deployment Production, sedangkan push branch membuat deployment
  Preview. Integrasi ini diverifikasi pada 26 November 2026 lewat commit `725e995`.

> **Pembaruan 11 Desember 2026 — arsitektur terpisah.** Konfigurasi Vercel dan GitHub
> Pages kini hanya membangun frontend (`frontend/dist`) dan membaca `VITE_API_BASE_URL`.
> Build sudah diverifikasi lokal, tetapi **backend API belum di-deploy ke host mana pun**
> dan variabel `VITE_API_BASE_URL` di Vercel/Actions belum diubah. Sampai langkah itu
> dilakukan, situs produksi akan menampilkan aplikasi tanpa data. Status live di atas
> adalah catatan sebelum pemisahan.
>
> Paket deploy backend sudah tersedia (`backend/Dockerfile`, `backend/Procfile`) dan
> penghubung env disiapkan lewat `npm run deploy:connect-api -- <url-api>`.
> Langkah yang tersisa: (1) deploy `backend/` ke host Node, (2) isi `SUPABASE_URL`,
> `SUPABASE_ANON_KEY`, `CORS_ORIGINS` di host tersebut, (3) jalankan skrip penghubung untuk
> `VITE_API_BASE_URL` di Vercel + Actions, (4) jalankan `npm run verify:api` terhadap URL
> produksi. Ketiganya butuh akses ke host/akun dan belum dijalankan dari sesi ini.

> **Pembaruan 15 Desember 2026 — backend sementara di Vercel serverless.**
> Karena host Node permanen belum tersedia, backend di-deploy sementara sebagai Vercel
> Function di project terpisah `dhancles/lentera-api` (root `backend/`, entry
> `api/index.ts`, konfigurasi `backend/vercel.json`). Handler HTTP bersama kini di
> `backend/src/http/app.ts`; server lokal tetap berjalan seperti biasa.
>
> - URL produksi: `https://lentera-api-ten.vercel.app/api/v1` (health
>   `GET .../health` → 200, `databaseConfigured: true`; docs `/api/docs`).
> - Env `lentera-api` (production/preview/development): `SUPABASE_URL`,
>   `SUPABASE_ANON_KEY`, `CORS_ORIGINS`. Vercel Function memakai Node 22+; dokumen ini
>   memakai `SUPABASE_*` tanpa prefix `VITE_`.
> - Project frontend Vercel `dhancles/lentera`: `VITE_API_BASE_URL` sudah disetel untuk
>   Production, Preview, dan Development; `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY`
>   sudah dihapus. Frontend sudah di-deploy ulang; bundle live memuat URL API baru dan
>   tidak lagi memuat project ref/anon key Supabase.
> - `npm run verify:api` terhadap API produksi: **20 lulus, 0 gagal**.
> - `scripts/connect-backend-url.mjs` kini menambahkan `--no-sensitive` saat menyetel
>   `VITE_API_BASE_URL`, karena Vercel CLI menolak variabel `VITE_*` dengan visibility
>   secret di Production/Preview.
> - **Batasan sementara:** Vercel serverless membatasi body request ±4,5 MB, jadi upload
>   media 25 MB akan gagal; pindahkan ke host Node long-running (Railway/Docker/Render)
>   untuk produksi penuh. Tetap ada cold start.
> - Repository variable GitHub Actions `VITE_API_BASE_URL` sudah disetel ke
>   `https://lentera-api-ten.vercel.app/api/v1` dan diverifikasi lewat GitHub API
>   (15 Desember 2026).

> **Pembaruan 16 Desember 2026 — backend pindah ke Railway (host Node permanen).**
> Project Railway `lentera-api` dibuat dari folder `backend/` dengan Dockerfile yang sama;
> build image berjalan di builder Railway. Service `lentera-api` di region default,
> target port `3001`, status deployment `SUCCESS`.
>
> - URL publik: `https://lentera-api-production.up.railway.app/api/v1` (health 200,
>   `databaseConfigured: true`; docs `/api/docs` 200).
> - Variabel service: `NODE_ENV=production`, `PORT=3001`, `SUPABASE_URL`,
>   `SUPABASE_ANON_KEY`, `CORS_ORIGINS=http://localhost:5173,http://localhost:4173,https://lentera-phi.vercel.app,https://fardhancles-dot.github.io`.
> - `npm run verify:api-separation.mjs` terhadap URL Railway: **20 lulus, 0 gagal**.
> - `npm run deploy:connect-api -- https://lentera-api-production.up.railway.app/api/v1 --remove-legacy`
>   memperbarui `frontend/.env.local` dan env Vercel production/preview/development.
> - Repository variable GitHub Actions `VITE_API_BASE_URL` diperbarui ke URL Railway
>   lewat GitHub REST API (204).
> - Frontend Vercel sudah di-deploy ulang (`npx vercel --prod --yes`): bundel live memakai
>   URL Railway, tanpa kredensial Supabase, dan login live berhasil tanpa error konsol.
> - GitHub Pages belum di-deploy ulang setelah cutover karena commit belum di-push; workflow
>   akan memakai URL Railway saat push berikutnya ke `main`.
> - Backend Vercel lama (`lentera-api-ten.vercel.app`) masih hidup sebagai cadangan dan
>   belum dihapus. Batas body 4,5 MB tidak lagi berlaku di Railway: uji upload 6 MB ke
>   bucket `content-media` lewat Railway lulus 16 Desember 2026 (HTTP 200, file publik
>   terbaca utuh 6.291.456 byte, lalu dihapus; URL mengembalikan 400 setelah propagasi).
>   Upload 25 MB belum diuji.
> - Biaya Railway: usage workspace masih $0 pada saat deploy (estimasi $0,0002); pantau
>   billing di dashboard Railway.
>
## Integrasi Git Vercel

Satu push ke `main` memicu dua pipeline: Vercel Production dan GitHub Pages. Push ke branch
lain membuat Vercel Preview tanpa mengubah domain produksi. Koneksi dapat diperiksa dengan:

```bash
npx vercel git connect https://github.com/fardhancles-dot/lentera.git
# fardhancles-dot/lentera is already connected to your project.
```

Deployment manual `npx vercel --prod` tetap bisa dipakai untuk hotfix, tetapi bukan jalur
utama; alias produksi akan kembali diperbarui oleh push berikutnya ke `main`.

## Verifikasi yang sudah dilakukan

- `npm run typecheck` lulus.
- 10 unit test `tests/unit/basePath.test.ts` lulus.
- `npm run build` (Vercel) dan `npm run build:pages` (GitHub Pages) lulus.
- Simulasi lokal GitHub Pages di `/lentera/`: landing page tampil, 10 aset memakai prefix
  `/lentera/assets/`, klik tautan menghasilkan `/lentera/login`, deep link
  `/lentera/forgot-password` memuat halaman yang benar, dan request reset mengirim
  `redirect_to=http://localhost:4180/lentera/reset-password`.
- Simulasi lokal Vercel di root: aset di `/assets/`, navigasi ke `/login`, deep link
  `/forgot-password`, dan `redirect_to=http://localhost:4181/reset-password` benar.
- **Live Vercel:** aset dimuat dari `/assets/`, deep link `/profile` merespons 200,
  login akun uji berhasil, dan request reset mengirim
  `redirect_to=https://lentera-phi.vercel.app/reset-password`.
- **Lintas situs:** login dengan akun yang sama di Vercel dan GitHub Pages menghasilkan
  data identik — `@qaxvrnmxbrxhtzzavm`, Lv 4, 556 XP, 110 Koin, 5/5 Hearts, Streak 2 hari —
  tanpa error console di kedua situs.
- **Live GitHub Pages:** aset dimuat dari `/lentera/assets/`; login akun uji berhasil dan
  diarahkan ke `/lentera/app`; deep link `/lentera/profile` menampilkan halaman Profil
  dengan sesi yang bertahan; request reset mengirim
  `redirect_to=https://fardhancles-dot.github.io/lentera/reset-password`; tidak ada error
  console. Respons HTTP 404 untuk dokumen deep link adalah perilaku normal GitHub Pages
  karena `404.html` yang menyajikan aplikasi.
