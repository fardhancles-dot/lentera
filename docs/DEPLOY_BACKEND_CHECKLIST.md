# Checklist deploy backend & penghubungan API

Dokumen ini mencatat langkah yang **belum dijalankan** beserta kondisi yang sudah
terverifikasi, supaya bisa dilanjutkan kapan saja tanpa mengulang audit.

Status terakhir diperbarui: **15 Desember 2026** — backend live sementara di Vercel serverless
(`https://lentera-api-ten.vercel.app/api/v1`); repository variable GitHub Actions sudah
disetel; host Node permanen masih tertunda.

---

## Kondisi saat ini

### Sudah selesai dan diuji

- [x] `backend/Dockerfile` (multi-stage, `node:22-alpine`, non-root, `tini`, HEALTHCHECK).
- [x] `backend/.dockerignore`, `backend/Procfile` (`web: node dist/server.js`).
- [x] `backend/package-lock.json` → `npm ci --prefix backend` lulus, `npm run build` lulus.
- [x] `node backend/dist/server.js` melayani `GET /api/v1/health` → **200**.
- [x] `scripts/connect-backend-url.mjs` + `npm run deploy:connect-api`:
      `--dry-run` benar, URL invalid → exit 2, health gagal → exit 1.
- [x] `scripts/require-api-url.mjs` dipakai `build:pages`: tanpa env → exit 1,
      dengan env → build lulus.
- [x] `docs/DEPLOYMENT.md` memuat bagian "Deploy backend API".
- [x] Backend di-deploy sementara ke Vercel serverless (project `dhancles/lentera-api`,
      root `backend/`, entry `api/index.ts`, `backend/vercel.json`).
- [x] Env `lentera-api` production/preview/development: `SUPABASE_URL`,
      `SUPABASE_ANON_KEY`, `CORS_ORIGINS`.
- [x] `VITE_API_BASE_URL` ada di project Vercel `dhancles/lentera` untuk
      production/preview/development.
- [x] `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` sudah dihapus dari Vercel;
      bundle live tidak lagi memuat project ref/anon key Supabase.
- [x] Verifikasi `scripts/verify-api-separation.mjs` terhadap API produksi:
      **20 lulus, 0 gagal**.
- [x] `scripts/connect-backend-url.mjs` kini memakai `--no-sensitive` untuk variabel
      `VITE_API_BASE_URL` (Vercel CLI 59 menolak `VITE_*` dengan visibility secret).
- [x] Repository variable Actions `VITE_API_BASE_URL` disetel ke
      `https://lentera-api-ten.vercel.app/api/v1` (dibuat 15 Desember 2026, diverifikasi
      lewat GitHub REST API). Catatan: `gh` CLI sendiri belum login karena token Git
      tersimpan hanya punya akses repo, tanpa scope `read:org`.

### Menunggu (penyebab)

- [ ] Backend masih di Vercel serverless; batas body ±4,5 MB membuat upload media 25 MB
      gagal. Deploy ke host Node long-running (Railway via Docker, Render, atau VPS)
      tetap diperlukan untuk produksi penuh. Cold start juga masih ada.
- [ ] Push ke `main` belum dilakukan; workflow Pages siap jalan dengan variable Actions
      yang sudah ada saat commit lokal di-push.

---

## 1. Deploy backend

Pilih salah satu. Syarat hasil akhir: `https://<host>/api/v1/health` mengembalikan
`200` dengan `"databaseConfigured": true`.

### Railway (Dockerfile, bisa dari CLI)

```bash
railway login
railway init          # buat project baru
railway up            # build dari backend/Dockerfile
railway variables --set "SUPABASE_URL=..." --set "SUPABASE_ANON_KEY=..." \
  --set "CORS_ORIGINS=https://lentera-phi.vercel.app,https://fardhancles-dot.github.io"
railway domain        # menghasilkan https://<service>.up.railway.app
```

Sintaks flag CLI Railway berubah antar versi (mesin ini memakai v5.43.3); jalankan
`railway --help` bila ada perintah yang ditolak, atau set env/domain lewat dashboard.

### Render (dashboard, ada free tier)

1. **New → Web Service** → pilih repo.
2. **Root Directory** `backend`.
3. **Build Command** `npm ci && npm run build`.
4. **Start Command** `node dist/server.js`.
5. **Health Check Path** `/api/v1/health`.
6. Environment: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `CORS_ORIGINS`, `NODE_ENV=production`.
7. Instance **Free**.

Catatan: instance gratis tidur saat idle; request pertama bisa 30–60 detik.

### VPS / Docker

```bash
docker build -t lentera-api backend
docker run -d --name lentera-api -p 3001:3001 --env-file .env --restart unless-stopped lentera-api
```

Pasang reverse proxy + TLS (Caddy/Nginx) di depannya. Jangan deploy ke Vercel
serverless: batas body ±4,5 MB akan memutus upload media yang saat ini menerima 25 MB.

---

## 2. Environment backend

```env
SUPABASE_URL=https://<project>.supabase.co
SUPABASE_ANON_KEY=eyJ...
CORS_ORIGINS=https://lentera-phi.vercel.app,https://fardhancles-dot.github.io
PORT=3001              # biasanya diisi host
NODE_ENV=production
```

Nilai `SUPABASE_*` ada di `.env` lokal. Jangan memakai `service_role`.

---

## 3. Hubungkan `VITE_API_BASE_URL`

```bash
npm run deploy:connect-api -- https://<host>/api/v1 --dry-run   # pratinjau
npm run deploy:connect-api -- https://<host>/api/v1 --remove-legacy
```

Yang dilakukan skrip:

1. validasi URL dan `GET {url}/health` (berhenti bila gagal);
2. menulis `frontend/.env.local`;
3. menyetel `VITE_API_BASE_URL` di Vercel production/preview/development;
4. menyetel repository variable Actions bila `gh` sudah login;
5. `--remove-legacy` menghapus `VITE_SUPABASE_*` dari Vercel.

Tanpa `gh` login, set manual: GitHub → **Settings → Secrets and variables → Actions →
Variables → New repository variable** → `VITE_API_BASE_URL`. Workflow juga menerima
nilai dari Secrets sebagai fallback.

---

## 4. Deploy ulang frontend

```bash
git add -A
git commit -m "chore(deploy): siapkan paket backend dan penghubung API"
git push origin main
```

Vercel build ulang memakai env baru; workflow Pages berjalan otomatis. Bila
`VITE_API_BASE_URL` kosong, `build:pages` sengaja gagal (Pages tidak bisa mem-proxy
`/api/*`). Bypass hanya untuk API same-origin: `ALLOW_SAME_ORIGIN_API=1`.

---

## 5. Verifikasi produksi

```bash
API_BASE_URL=https://<host>/api/v1 node --env-file=.env scripts/verify-api-separation.mjs
```

Harapan: **20 lulus, 0 gagal**.

Cakupan: health, penolakan tanpa token (401), CORS allow/deny, login, sesi, profil,
katalog, player state, wallet, quest, toko, mastery, refresh, logout, token pascalogout
ditolak.

Pemeriksaan tambahan:

- [ ] Bundle Vercel tidak lagi memuat project ref Supabase maupun anon key.
- [ ] Halaman login Vercel berhasil masuk dan memuat data.
- [ ] Halaman GitHub Pages berhasil masuk (membuktikan `CORS_ORIGINS` benar).
- [ ] `frontend/dist/404.html` dan `.nojekyll` ada pada artefak Pages.

---

## Troubleshooting

| Gejala | Penyebab | Tindakan |
| --- | --- | --- |
| `403 origin_not_allowed` | origin frontend tidak terdaftar | tambahkan ke `CORS_ORIGINS`, restart backend |
| Banner "Backend belum dikonfigurasi" | `VITE_API_BASE_URL` kosong saat build | set env, redeploy |
| `/health` 502/503 | env Supabase tidak terbaca | isi `SUPABASE_URL`/`SUPABASE_ANON_KEY`, restart |
| `build:pages` gagal | variable Actions kosong | set `VITE_API_BASE_URL` |
| Halaman kosong tanpa error | URL API salah atau instance tidur | cek `/health`, buka URL langsung |
| Upload gagal di Vercel serverless | batas body 4,5 MB | pindah ke host Node long-running |

---

## Status deploy sementara Vercel

```bash
# Deploy ulang backend dari root repository
npx vercel --cwd backend --prod --yes

# Deploy ulang frontend (memakai env Vercel)
npx vercel --prod --yes
```

URL backend: `https://lentera-api-ten.vercel.app/api/v1` (alias produksi project
`lentera-api`). Health check: `GET .../api/v1/health` → 200.

## Catatan jujur

- Docker **tidak terpasang** di mesin pengembangan ini, jadi image belum pernah
  di-build; Dockerfile hanya diverifikasi statis. Build TypeScript dan hasil
  `backend/dist` sudah diuji jalan.
- 12 dari 23 E2E dilewati karena `SUPABASE_ACCESS_TOKEN` dan akun penguji kedua tidak
  tersedia — bukan kegagalan, tetapi juga belum dicakup.
- Perubahan adapter Vercel, perbaikan skrip penghubung, dan dokumentasi ini masih
  belum di-commit/di-push.
