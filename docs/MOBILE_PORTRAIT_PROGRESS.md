# Progres Optimasi Mobile Portrait Lentera

Tanggal catatan: 20 Desember 2026
Status: **SEDANG BERJALAN — dilanjutkan 21 Desember 2026**

## Ruang lingkup

Optimasi tata letak seluruh halaman Lentera untuk HP **portrait** tanpa redesign.
Desain, warna, font, ikon, maskot, bayangan, dan animasi tetap sama.
Desktop dan mode landscape tidak boleh berubah.
File utama: `frontend/src/styles/mobile-portrait.css`, di-import paling akhir di
`frontend/src/main.ts` (setelah `mobile-landscape.css`).
Semua aturan baru dibungkus
`@media (max-width: 1023px) and (orientation: portrait)`.

## Sudah dikerjakan

1. **Header mobile portrait**
   - `.hdr-avatar` dipatok 40x40 (sebelumnya avatar membesar sampai 130px dan
     header setinggi ~202px sehingga menutupi konten).
   - Tombol bulat/back 40x40, brand pill dipadatkan.
   - `.stats-m` menjadi grid 2x2 pill 30px.
   - Tinggi header turun menjadi ~111–115px di semua halaman.

2. **Beranda (`/app`)**
   - Grid lama memberi tinggi baris 26px ke kartu Target sehingga kartu
     menumpuk di bawah menu.
   - `.content.home` diubah menjadi flex column yang bisa di-scroll:
     hero → target → menu → side (wallet/misi) → promo.
   - Hero, maskot, kartu target, menu, wallet, misi, dan promo sudah
     proporsional di 390x844 dan 320x568.

3. **Audit awal**
   - Audit 26 route pada 390x844 dan 320x568 (screenshot + metrics).
   - Halaman yang sudah terlihat rapi: `/app`, `/learn`, `/practice`,
     `/mastery`, `/wallet`, `/diamond`, `/inventory`, `/friends`,
     `/friends-quest`, `/multiplayer`, `/with-friends`, `/classroom`,
     `/profile/edit`, `/profile/followers`, `/inbox`, `/settings` (kecuali
     catatan di bawah).
   - Skrip audit sementara dan folder `audit-shots/` sudah dihapus sebelum
     commit; dapat dibuat ulang bila diperlukan.

## Penyebab bug yang sudah ditemukan (belum diperbaiki)

### 1. Ranked (`/ranked`) — tampilan bertumpuk
- Aturan portrait lama membuat `.rk-body{display:grid}`, tetapi anak-anaknya
  masih membawa `grid-area: rl / rc / rr / rb` dari layout desktop.
- Di grid baru, nama area itu tidak ada sehingga browser membuat baris
  implisit dan semua kartu saling menimpa.
- Rencana perbaikan: set `grid-template-areas` eksplisit
  (`"center center" "left season" "bar bar"`), reset `grid-area` tiap anak,
  lalu di lebar <=359px susun `left` dan `season` satu kolom.

### 2. Notifikasi (`/notifications`) — layout rusak
- Markup memakai `.nt-head`, `.nt-bar`, `.nt-list`, `.nt-pg`, `.nt-item`.
- CSS lama mengharapkan `.nt-hero` (grid-area `nh`) dan `.nt-panel`
  (grid-area `nl`). `.fr-head` membawa `grid-area: fh` sehingga membuat kolom
  implisit; konten hanya selebar ~51px dan kelihatan acak.
- Rencana perbaikan: petakan `.nt-head → nh`, `.nt-bar → nb`,
  `.nt-list → nl`, `.nt-pg → np`; samakan gaya `.nt-item` / `.nt-more`
  seperti blok landscape; tombol detail turun ke baris sendiri bila sempit.

### 3. Hadiah Rank (`/rank-rewards`) — 5 kolom terjepit (~65px)
- Markup menaruh `.tier` langsung di dalam `.hr-main` (tanpa pembungkus
  `.hr-tiers`), jadi aturan portrait `.hr-tiers` tidak pernah kena.
- `.hr-main` adalah flex, sehingga 5 kartu tier menyusut agar muat.
- Rencana perbaikan: jadikan `.hr-main` grid
  `repeat(5, minmax(132px, 1fr))` dengan `overflow-x:auto`; tier bisa di-scroll
  horizontal tanpa mengecil.

### 4. Riwayat Rank (`/rank-history`) — empty state terpotong
- `.rh-cards` memakai 5 kolom / lebar ~830px. Saat kosong, `p.empty` ikut
  berada di grid selebar 830px sehingga teks terpotong di kanan.
- Rencana perbaikan: bila `.rh-cards` hanya berisi `.empty` (gunakan `:has`),
  jadikan blok satu kolom lebar 100%; teks dibungkus normal. Saat ada kartu,
  tetap scroll horizontal dengan kartu min ~112px.

### 5. Leaderboard (`/leaderboard`) — maskot menutupi header
- `.lb-mascot-img` diposisikan absolute terhadap `.content` dengan
  `top:-2px`, jadi menutupi header mobile; `right:-3vw` juga keluar layar
  di 320px.
- Rencana perbaikan: pindahkan `top` ke bawah header (~118–124px), kecilkan
  tinggi (`clamp(84px, 22vw, 108px)`), `right: 0`, `z-index:0`.
- `/leaderboard/xp` terlihat rapi di 320; audit sempat menandai `.badge`
  lebar 396px, perlu dicek ulang apakah elemen tersembunyi.

### 6. Profil (`/profile`) — kartu melebar di 320px
- `.pf2` grid punya kolom implisit ~351px (min-content) sehingga kartu
  keluar ke kanan (kanan 369px di viewport 320px). Baris XP juga tidak muat.
- Rencana perbaikan: `.pf2{grid-template-columns:minmax(0,1fr)}`,
  `.pf2-card{min-width:0;max-width:100%}`, `.content.profile` satu kolom
  eksplisit. Di <=360px: avatar 78px, padding lebih kecil, `.pf2-xp` wrap
  dengan progress bar di baris sendiri.

### 7. Guild (`/guild`) — tab terpotong di 320px
- `.gd-rail` memang bisa scroll horizontal, tetapi tab "Tournament" terpotong
  tanpa petunjuk. Di 390px sudah rapi.
- Rencana perbaikan: di <=379px gunakan grid 3 kolom, tab vertikal
  (ikon di atas label), izinkan label 2 baris.

### 8. Misi (`/quests`) — banner event sempit di 320px
- Padding kiri 64px + tombol "Lihat Event" menyisakan `.ev` hanya ~71px,
  teks "Event Spesial: Festival Lentera" pecah 4 baris dan bertumpuk dengan
  tombol.
- Rencana perbaikan: `.ms-event .ev{flex:1 1 auto;min-width:0}`,
  `.ms-event .btn{flex:none;padding:6px 8px;font-size:.66rem}`; biarkan tinggi
  banner tumbuh otomatis.

### 9. Kotak Masuk (`/inbox`) — baris tidak sejajar
- Aturan `@media (max-width:480px)` di `social.css` membuat `.inbox-row`
  `flex-wrap:wrap` dan `.inbox-row__actions{width:100%}`. Hasilnya avatar
  turun ke bawah nama dan tombol Follow berada di baris terpisah.
- Rencana perbaikan: di portrait kembali ke satu baris
  (`flex-wrap:nowrap; align-items:center`) dengan actions `width:auto`.

### 10. Catatan kecil
- Tab di Toko/Inventaris/Misi (`.tabs`) sudah bisa scroll horizontal, tetapi
  sebagian tab terpotong di layar sempit. Pastikan `overflow-x:auto` tetap
  bekerja dan halaman tidak ikut overflow.
- Beberapa teks kecil 7.3–9.3px (With Friends, Ruang Kelas, Profil, Latihan);
  pertimbangkan menaikkan minimum ke ~10–11px.
- Beranda: pill resource sempat tampil "—" karena data lambat dimuat (bukan
  masalah layout). Greeting pill dan ruang kosong hero bisa dirapikan sedikit.

## Belum diaudit / belum diuji

- Peta belajar `/learn/:subject`, detail materi, halaman lesson/play,
  `/practice/play`, hasil latihan.
- Multiplayer/ranked gameplay, lobby With Friends, hasil pertandingan,
  statistik pertandingan.
- Auth (`/login`, `/register`, `/forgot-password`, `/reset-password`),
  `/onboarding`.
- Modal, popup, dropdown, drawer, toast.
- Ukuran 360x640, 360x740, 375x667, 375x812, 393x852, 412x915, 430x932
  (baru diuji 390x844 dan 320x568).
- Verifikasi ulang desktop 1280x720 dan landscape 844x390.
- `npm run typecheck`, `npm run build`, dan `npx cap copy` setelah revisi akhir.

## Catatan rilis

- Perubahan yang di-commit pada titik ini: perbaikan landscape/PWA sebelumnya
  + header & Beranda portrait. Perbaikan halaman lain di atas **belum**
  diimplementasikan.
- Backend produksi: `https://lentera-api-production.up.railway.app/api/v1`
  (endpoint `/multiplayer/subjects` sudah 200).
