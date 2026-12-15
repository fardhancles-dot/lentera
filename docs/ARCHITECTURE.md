# Arsitektur

## Ringkasan

Lentera terdiri dari **dua aplikasi yang benar-benar terpisah** dan sebuah database
PostgreSQL terkelola:

```text
frontend/  (Vite + TypeScript SPA)          backend/  (Node + TypeScript API)
┌──────────────────────────────┐            ┌────────────────────────────────┐
│ pages / layouts / components │            │ HTTP router + validasi         │
│ game (Phaser, lazy)          │            │ autentikasi & otorisasi        │
│ services / stores            │  HTTPS     │ modul domain → RPC database    │
│ repositories ────────────────┼───────────▶│ storage upload/delete          │
│ API client (satu-satunya IO) │  Bearer    │ konfigurasi Supabase (secret)  │
└──────────────────────────────┘            └───────────────┬────────────────┘
                                                            │ anon key + JWT pemanggil
                                                            ▼
                                              Supabase PostgreSQL + Auth + Storage
                                              (RLS, grant kolom, RPC security definer)
```

Aturan yang dipegang:

- **Frontend tidak menyimpan kredensial database.** Bundle browser hanya berisi
  `VITE_API_BASE_URL` dan kode UI.
- **Backend tidak mengenal UI.** Semua endpoint mengembalikan data domain, bukan markup
  atau payload yang dirancang untuk satu halaman.
- **Database tetap sumber kebenaran aturan bisnis.** XP, Koin, Hearts, Streak, level,
  hadiah, ranking, dan kunci jawaban hanya dihitung di dalam PostgreSQL; backend
  memvalidasi input lalu meneruskan token pemain.

## Struktur proyek

```text
.
├── frontend/                    # aplikasi web mandiri
│   ├── index.html
│   ├── vite.config.ts           # root = frontend/, output = frontend/dist
│   ├── package.json             # dependency & script frontend
│   ├── tsconfig.json
│   ├── .env.example             # hanya VITE_API_BASE_URL + branding
│   ├── public/
│   └── src/
│       ├── app/                 # router history API + guard + cleanup
│       ├── components/          # komponen DOM, ikon SVG, ilustrasi
│       ├── config/              # brand, env, katalog avatar
│       ├── game/                # Phaser (lazy) + renderer mini-game
│       ├── layouts/             # shell aplikasi & split layout auth
│       ├── pages/               # halaman
│       ├── repositories/        # satu-satunya pemanggil API per domain
│       ├── services/            # validasi, aturan tampilan, pemetaan error
│       │   └── api/             # client HTTP, token store, event auth
│       ├── stores/              # session, player, rewards, notifikasi
│       ├── styles/
│       └── types/               # tipe database & sesi (payload API)
├── backend/                     # layanan API mandiri
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example             # SUPABASE_URL / ANON_KEY / CORS
│   ├── src/
│   │   ├── server.ts            # entry HTTP
│   │   ├── routes.ts            # registry seluruh endpoint
│   │   ├── config/env.ts
│   │   ├── data/supabase.ts     # client per-token + verifikasi JWT
│   │   ├── docs/openapi.ts      # OpenAPI dari registry
│   │   ├── http/                # router, validasi, error, CORS, respons
│   │   └── modules/             # route per domain
│   └── supabase/                # migration + seed (aset database)
│       ├── migrations/
│       └── seed/
├── shared/
│   └── contracts/api.ts         # tipe kontrak transport (tanpa implementasi)
├── tests/                       # unit (Vitest) + browser (Playwright)
├── scripts/                     # verifikasi, seed, tooling
├── docs/
└── package.json                 # orkestrator + tooling QA
```

`backend/supabase/migrations` tetap dipertahankan apa adanya: Supabase CLI mencari folder
itu, dan memindahkannya akan memutus `npm run setup:supabase` serta riwayat migration.
Database bukan milik frontend maupun backend secara eksklusif — keduanya hanya
menghormati kontrak yang sama.

## Lapisan frontend

| Lapisan | Lokasi | Tanggung jawab |
| --- | --- | --- |
| Entry | `frontend/src/main.ts` | Style, boot splash, router, reduced-motion. |
| Routing | `frontend/src/app/router.ts` | Match path, guard, lazy page, cleanup, intercept link. |
| Halaman | `frontend/src/pages/*` | Merakit DOM, memanggil service, keadaan loading/error. |
| Layout | `frontend/src/layouts/*` | Shell navigasi dan split layout auth. |
| Service | `frontend/src/services/*` | Validasi input, aturan tampilan, pemetaan error ke bahasa Indonesia. |
| Repository | `frontend/src/repositories/*` | Satu-satunya pemanggil endpoint API per domain. |
| API client | `frontend/src/services/api/client.ts` | Base URL, Bearer token, refresh, envelope, error. |
| Token & event | `frontend/src/services/api/{tokenStore,authEvents,auth}.ts` | Penyimpanan token, refresh, event sesi, operasi auth. |
| State | `frontend/src/stores/*` | Cache sesi, player, rewards, indikator notifikasi. |
| Game | `frontend/src/game/*` | Scene Phaser + renderer mini-game; tidak mengenal backend. |
| Tipe | `frontend/src/types/*` | Bentuk payload database/sesi yang dikonsumsi UI. |

Aturan dependensi: **page → service → repository → api client**. Komponen dan util tidak
mengimpor repository. Game tidak mengimpor API; hasil attempt dikirim halaman lewat
`lesson.service`.

## Lapisan backend

| Lapisan | Lokasi | Tanggung jawab |
| --- | --- | --- |
| Entry | `backend/src/server.ts` | HTTP server, CORS/security header, docs, graceful shutdown. |
| Registry | `backend/src/routes.ts` | Satu daftar route untuk router dan OpenAPI. |
| Router | `backend/src/http/router.ts` | Pencocokan path, body, rate limit, pemanggilan handler. |
| Validasi | `backend/src/http/validate.ts` | Tipe, panjang, rentang, required/optional parameter. |
| Error | `backend/src/http/errors.ts` | Pemetaan error PostgREST/GoTrue → status HTTP + kode stabil. |
| Auth | `backend/src/modules/auth.routes.ts` | Register, login, refresh, logout, reset/verifikasi, ganti password. |
| Data | `backend/src/data/supabase.ts` | Client per-token, verifikasi JWT (cache 30 detik), storage. |
| Domain | `backend/src/modules/*.routes.ts` | Route profil, kurikulum, lesson, latihan, hadiah, sosial, admin, storage. |
| Dokumentasi | `backend/src/docs/openapi.ts` | OpenAPI 3.1 dari registry. |

## Model kepercayaan

```text
Browser                 Backend API                 PostgreSQL
────────                ───────────                 ──────────
JWT pemain  ──────────▶ verifikasi /auth/v1/user
                        buat client ber-JWT  ─────▶ auth.uid() + RLS
validasi UI             validasi tipe/rentang  ──▶ constraint + RPC
kirim jawaban  ───────▶ teruskan argumen      ──▶ grade_question, reward ledger
terima data publik ◀─── envelope { data }     ◀── payload tanpa kunci jawaban
```

- Browser **tidak pernah** menerima `is_correct`, kunci jawaban, atau saldo yang bisa
  dikirim balik.
- Backend **tidak pernah** memakai `service_role`. Setiap query berjalan dengan JWT
  pemanggil, sehingga policy database tetap berlaku meski ada bug di route.
- Token diverifikasi ke Supabase sebelum dipakai; token yang dicabut (logout) langsung
  ditolak.
- Endpoint publik hanya yang memang di-grant ke `anon` (konten CMS, musik, health).
  Data kurikulum dan ekonomi membutuhkan sesi login sesuai grant database yang ada.

## Autentikasi dan sesi

1. `POST /auth/login` memanggil penyedia identitas dan mengembalikan
   `{ access_token, refresh_token, expires_at }`.
2. Frontend menyimpan token di `localStorage` (`lentera.auth.v1`) dan mengirimnya sebagai
   Bearer pada setiap request.
3. `services/api/client.ts` menyegarkan token otomatis 30 detik sebelum kedaluwarsa; bila
   refresh gagal, token dihapus dan event `SIGNED_OUT` dipancarkan.
4. Respons `401` memicu satu percobaan refresh lalu mengulang request.
5. Tautan pemulihan (`#access_token=…&type=recovery`) diadopsi lewat
   `/auth/recovery-session`, hash dibersihkan dari address bar, dan session store masuk
   mode `recoveryMode` seperti sebelumnya.
6. Role tetap dibaca dari `public.user_roles` lewat `/me`, bukan dari metadata pengguna.

## Penyimpanan file

- `POST /api/v1/storage/{bucket}` menerima body biner + `X-Object-Path` (atau query
  `path`), divalidasi backend (bucket allowlist `avatars`/`content-media`, path tanpa
  `..`), lalu diunggah memakai JWT pemain sehingga policy Storage berlaku.
- `DELETE /api/v1/storage/{bucket}?path=…` menghapus satu atau beberapa objek.
- URL publik dibentuk backend (`/storage/v1/object/public/...`); frontend tidak perlu
  mengetahui struktur bucket.

## Konfigurasi

### Frontend (`frontend/.env.local`)

| Variabel | Wajib | Fungsi |
| --- | --- | --- |
| `VITE_API_BASE_URL` | ya (produksi) | Alamat API, mis. `https://api.contoh.com/api/v1`. |
| `VITE_GAME_NAME`, `VITE_GAME_TAGLINE`, `VITE_GAME_VERSION`, `VITE_SUPPORT_URL`, `VITE_APP_URL` | tidak | Override branding & redirect email. |

Saat `vite dev` tanpa nilai, frontend memakai `http://localhost:3001/api/v1`.

### Backend (`.env` root atau `backend/.env`)

| Variabel | Wajib | Fungsi |
| --- | --- | --- |
| `SUPABASE_URL` | ya | URL project (fallback `VITE_SUPABASE_URL`). |
| `SUPABASE_ANON_KEY` | ya | Anon key (fallback `VITE_SUPABASE_ANON_KEY`). |
| `PORT` | tidak | Default `3001`. |
| `API_HOST` | tidak | Default `0.0.0.0`. |
| `CORS_ORIGINS` | produksi | Daftar origin frontend yang diizinkan. |
| `AUTH_RATE_LIMIT_PER_MINUTE` | tidak | Default 30. |

`service_role`, `SUPABASE_ACCESS_TOKEN`, dan password database **tidak** dipakai runtime
API; hanya untuk script migration/verifikasi di mesin pengembang.

## Menjalankan

```bash
npm install                 # tooling root (vite, vitest, playwright, tsx)
npm run dev:api             # backend  → http://localhost:3001/api/v1  (docs /api/docs)
npm run dev                 # frontend → http://localhost:5173
# atau keduanya: npm run dev:all
```

Bagian yang independen:

```bash
cd backend  && npm install && npm run dev
cd frontend && npm install && npm run dev
```

## Keputusan teknis

| Keputusan | Alasan |
| --- | --- |
| Backend Node `http` tanpa framework | Tidak menambah dependency runtime; routing, validasi, dan CORS cukup ringkas dan dapat diaudit. |
| Supabase tetap database + penyedia identitas | Tidak ada migrasi data, RLS/RPC yang sudah teruji tetap berlaku. |
| Token diteruskan, bukan diganti service key | Otorisasi tetap di database; backend tidak bisa melewati policy. |
| Katalog endpoint deklaratif (`routes.ts`) | Satu sumber untuk router + OpenAPI + dokumen; menambah endpoint tidak membuat dokumentasi basi. |
| Frontend memakai `fetch` biasa | Menghapus SDK database dari bundle; kontrak API eksplisit dan dapat dipakai frontend lain. |
| Kontrak bersama hanya tipe | `shared/contracts/api.ts` tidak mengimpor kode backend, sehingga frontend tidak bergantung pada implementasi internal. |
| Build terpisah (`frontend/dist`, `backend/dist`) | Masing-masing dapat di-deploy dan di-scale sendiri. |

## Keputusan lama yang tetap berlaku

| Keputusan | Alasan |
| --- | --- |
| Tanpa framework UI | Bundle kecil, kontrol penuh markup/aksesibilitas. |
| Phaser 4.2.1 lazy | Game engine tidak memperberat halaman non-game. |
| RPC atomik untuk onboarding, lesson, latihan, reward | Mengurangi state setengah jadi dan mencegah reward ganda. |
| Hearts/Streak lewat trigger | Aturan berlaku untuk semua jalur tulis. |
| Level dari ambang XP | Tidak ada angka level yang bisa dikirim pemain. |
| Seed generated + UUID deterministik | Konten dapat direview dan dijalankan ulang tanpa duplikasi. |

## Utang teknis yang diketahui

- Rate limit hanya in-memory (per proses) dan baru diterapkan pada endpoint auth; deployment
  multi-instance membutuhkan penyimpanan bersama (mis. Redis) bila ingin ketat.
- Dokumentasi OpenAPI belum menyertakan skema respons detail per endpoint (payload domain
  masih `Json`); lihat `docs/API.md` untuk daftar parameter.
- Belum ada observability terpusat; log masih stdout.
- Belum ada i18n, PWA/service worker, atau Edge Function.
- `subject_overview` fallback tetap dipertahankan di backend untuk database yang view-nya
  masih `security_invoker`.
- E2E yang membutuhkan `SUPABASE_ACCESS_TOKEN` (akun sementara, reset password, dua akun)
  dilewati bila token tidak tersedia; lihat `docs/TESTING.md`.
