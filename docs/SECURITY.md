# Keamanan

## Prinsip

1. **Server adalah otoritas.** Frontend tidak pernah dipercaya untuk menentukan role,
   saldo, XP, atau kepemilikan reward.
2. **Defense in depth.** RLS membatasi baris, grant kolom membatasi kolom, validasi UI
   hanya untuk kenyamanan.
3. **Secret tidak pernah ke browser.** Sejak pemisahan frontend/backend, browser tidak
   menerima kredensial database sama sekali: hanya `VITE_API_BASE_URL`. `SUPABASE_ANON_KEY`
   dan `service_role` hanya ada di server; `service_role` tidak dipakai runtime API.
4. **Role dari tabel.** Otoritas role dibaca dari `public.user_roles`, bukan
   `user_metadata` yang dapat diubah pengguna.

## Yang sudah diterapkan

### Lapisan API

- Seluruh akses database melewati backend (`backend/`); tidak ada endpoint PostgREST/Storage
  yang dipanggil browser.
- Backend memverifikasi access token ke penyedia identitas sebelum memakai klien data, lalu
  meneruskan JWT pemanggil. Karena `service_role` tidak dipakai, RLS, grant kolom, dan RPC
  `security definer` tetap berlaku meski ada bug pada route.
- Setiap route privat menolak request tanpa token (`401 authentication_required`).
- Input divalidasi tipe/panjang/rentang sebelum menyentuh database; update profil/pengaturan
  memakai allowlist kolom sehingga pemain tidak dapat mengubah `id`, role, atau saldo.
- Identitas pada query selalu diambil dari token (`/me`, `/progress/*`), bukan dari parameter
  yang dikirim browser.
- CORS menolak origin di luar `CORS_ORIGINS` (`403`), rate limit endpoint auth (in-memory,
  default 30/menit per IP), body JSON dibatasi 2 MB, upload 25 MB, bucket divalidasi
  (`avatars`, `content-media`) dan path menolak `..`.
- Token yang sudah logout langsung ditolak (cache verifikasi dibersihkan saat logout).

### Autentikasi

- Backend menangani register, login, logout, refresh, reset password (OTP), dan ganti
  password lewat penyedia identitas; frontend hanya menyimpan token.
- Supabase Auth (email + password), session dipersist dan di-refresh otomatis (frontend
  memperbarui 30 detik sebelum kedaluwarsa).
- Logout mencabut sesi di penyedia identitas, bukan hanya menghapus token lokal.
- Konfirmasi email dapat diaktifkan; UI menampilkan status “cek email”.
- Reset password memakai tautan resmi Supabase. Pesan permintaan reset selalu netral
  untuk mengurangi account enumeration.
- Error backend dipetakan ke pesan aman; detail mentah hanya masuk console.
- Tautan internal divalidasi (`/` dan bukan `//`) sebelum redirect.

### Otorisasi database

- RLS aktif pada `profiles`, `user_settings`, `user_roles`.
- `profiles`: pemain hanya dapat mengubah barisnya sendiri; `INSERT`/`DELETE` tidak
  diberikan ke API.
- `user_settings`: hanya baris sendiri.
- `user_roles`: hanya baca (sendiri atau staff), tanpa grant tulis.
- Grant kolom memastikan pemain tidak dapat mengubah `id` atau kolom di masa depan.
- Tabel bank soal (`questions`, `question_options`, `question_answers`, `question_media`,
  `question_pairs`) tidak diberi grant baca ke pemain; soal dan penilaian hanya lewat RPC.
- `question_pairs` menyimpan relasi kiri/kanan dan tidak pernah dikirim sebagai baris
  berpasangan. Payload hanya mengirim dua kolom terpisah.
- Fungsi `security definer` memakai `search_path` tetap.
- Fungsi bootstrap developer di-revoke dari `public`, `anon`, dan `authenticated`.
- Tabel sosial/liga (`friendships`, `notifications`, `league_*`, `game_events`,
  `user_event_claims`) di-revoke dari `anon`; hanya `authenticated` yang mendapat grant baca
  terbatas. `league_groups` dan `league_members` tidak diberi grant langsung sama sekali.
- `friendships` RLS hanya membuka relasi yang melibatkan pemanggil; `notifications` dan
  `league_results` hanya baris sendiri. Semua penulisan lewat RPC, bukan PostgREST.
- Profil publik hanya membagikan username, nama tampilan, avatar, dan bio. Email tetap di
  `auth.users` dan tidak pernah dibaca RPC sosial.
- Statistik pemain difilter `profile_visibility`: `private` selalu tertutup untuk pemain
  lain, `friends` hanya untuk relasi `accepted`, `public` untuk semua. Leaderboard global
  mengecualikan profil `private`.
- Aksi sensitif sosial memakai `auth.uid()` dari sesi, bukan ID dari body request:
  hanya addressee yang dapat menerima/menolak permintaan, klaim liga/event memakai baris
  milik pemanggil, dan hadiah ditulis dengan kunci unik agar idempoten.
- Toast merender teks dengan `textContent`, bukan `innerHTML`, sehingga judul quest/nama
  pemain yang memuat HTML tidak dieksekusi (diuji E2E).
- `audit_logs` append-only: hanya SELECT staff yang di-grant; INSERT/UPDATE/DELETE tidak
  diberikan ke `anon`/`authenticated`. Aktor dan role diambil dari sesi/`user_roles`, bukan
  input form. Penulisan hanya lewat helper internal `log_audit` yang di-revoke dari API.
- RPC Developer Dashboard (`get_developer_overview`, `get_developer_users`,
  `get_audit_logs`, `grant_reward`, `broadcast_notification`) memanggil `is_staff()` di
  server. Router staff-only hanya lapisan UX.
- `grant_reward` memvalidasi batas Koin/XP dan alasan, lalu menulis wallet, ledger, dan audit
  dalam satu transaksi. `broadcast_notification` membatasi 500 penerima onboarded, hanya
  mengirim notifikasi, dan menolak tautan eksternal.

### Frontend

- Tidak ada `service_role`, anon key, URL project, atau secret di bundle — hanya
  `VITE_API_BASE_URL` (diverifikasi dengan `grep` pada hasil build).
- Tidak ada SDK database di dependency frontend; seluruh IO lewat `services/api/client.ts`.
- Halaman privat tidak dirender sebelum guard sesi selesai.
- Hanya halaman yang relevan dimuat (lazy route), mengurangi permukaan yang tidak perlu.
- `noopener` tidak diperlukan saat ini karena tidak ada `target=_blank` dinamis.

## Belum diterapkan / batasan

Ini harus diselesaikan sebelum fitur terkait dinyatakan selesai:

| Area | Status | Rencana |
| --- | --- | --- |
| Otoritas XP/Koin/Hearts/Streak/level | XP, Koin, Hearts, Streak, dan level dihitung RPC/trigger server | Client hanya membaca snapshot; tidak ada grant tulis ke Hearts/Streak/wallet. Level diturunkan dari total XP. |
| Idempotensi reward | Lesson sudah idempoten | `lesson_attempt_id` unik + unique `answer_attempts`; reward lain memakai pola yang sama. |
| Rate limiting | In-memory di backend untuk endpoint auth (per proses) + bawaan Supabase Auth | Pindahkan ke penyimpanan bersama (mis. Redis) bila API dijalankan multi-instance; batasi juga endpoint admin. |
| Anti-cheat gameplay | Penilaian dan attempt sudah di server; timer belum | Tambah batas waktu wajar dan deteksi request berulang saat mode timed dibuat. |
| Audit log developer | `audit_logs` staff-only, append-only | Aktor dari `auth.uid()`, role dari `user_roles`; pemain tidak dapat membaca/menulis. Belum ada retensi/arsip otomatis. |
| Privasi profil | Profil dasar (username, nama, avatar, bio) publik; statistik mengikuti `private`/`friends`/`public` lewat RPC | Email tidak pernah dibagikan; audit ulang bila menambah kolom profil baru. |
| CSRF | SPA + Bearer token, tanpa cookie sesi aplikasi | Tidak ada form server-rendered. Bila kelak memakai cookie, tambahkan proteksi CSRF. |
| CSP | Belum diatur | Tambahkan header CSP di Vercel setelah daftar origin final. |
| Email provider | Brevo SMTP dipakai untuk email reset password | Kunci SMTP hanya disimpan di konfigurasi Supabase; rotasi bila bocor. Pembatasan IP SMTP dinonaktifkan karena server Supabase memakai IP dinamis. |
| PWA/offline write | Belum ada | Antrian attempt lokal + validasi server saat sync. |

## Operasional

- Jangan commit `.env`.
- Rotasi kunci jika pernah terekspos. Anon key boleh publik, tetapi tetap ikuti kebijakan
  project.
- Batasi akses SQL Editor ke pemilik project.
- Backup database sebelum migration besar.
- Tinjau policy setiap kali menambah tabel.
- Untuk pengujian isolasi, buat dua akun dan pastikan akun A tidak dapat membaca/mengubah
  data akun B.

## Pelaporan

Jika menemukan celah, jangan buka issue publik berisi detail eksploitasi. Catat langkah
reproduksi dan hubungi pemilik proyek.
