# UI Migration — Desain Baru Lentera SiKiko

Dokumen ini mencatat pemindahan desain dari folder referensi
`C:\Users\farda\Downloads\lentera-sikiko` ke proyek utama ini.

Prinsip yang dipakai: **UI baru + sistem lama = satu game terintegrasi.**
Tidak ada tabel, RPC, API, atau store lama yang dihapus, dan folder referensi
tidak diubah sama sekali.

---

## 1. Sumber desain

- Folder: `C:\Users\farda\Downloads\lentera-sikiko`
- Isi: aplikasi Vite + TypeScript tanpa backend, 12 komponen halaman
  (`Home`, `Learn`, `Practice`, `Store`, `Mission`, `Profile`, `Bag`,
  `Friends`, `Leaderboard`, `Notifications`, `Navigation`, `Mascot`),
  `icons.ts`, `state.ts` (dummy), `styles/main.css`, `styles/animations.css`.
- Halaman yang **tidak ada** di folder referensi: Learning Path/peta belajar,
  Unit & Level, tampilan Lesson, halaman hasil Lesson, Wallet, Diamond,
  Pengaturan, Kotak Masuk, Teman, Admin. Untuk halaman-halaman itu tampilan
  lama dipertahankan (tidak dikarang desain baru).
- Catatan aset: folder referensi **tidak** berisi foto/bitmap latar dunia,
  karakter, kastil, atau pohon. Semua itu digambar sebagai CSS + SVG di
  `main.css` / `Mascot.ts` / `icons.ts`. Satu-satunya berkas biner adalah
  `public/assets/mascot/leaderboard-mascot.png`.
- Karena itu "salin aset" berarti memindahkan SVG dan CSS-nya, bukan menyalin
  gambar yang tidak ada.

## 2. Halaman yang disalin ke proyek utama

| Desain referensi | Hasil di proyek utama | Status |
|---|---|---|
| Sidebar + header + drawer + bottom nav | `layouts/appLayout.ts` (seluruh shell aplikasi) | Selesai, terhubung |
| Beranda (`Home.ts`) | `pages/home.page.ts` + `/app` | Selesai, terhubung |
| Belajar (`Learn.ts`) | `pages/learn.page.ts` + `/learn` | Selesai, terhubung |
| Latihan (`Practice.ts`) | `pages/practice.page.ts` + `/practice` | Selesai, terhubung |
| Toko (`Store.ts`) | `pages/shop.page.ts` + `/shop` | **Selesai sesi ini**, terhubung |
| Misi (`Mission.ts`) | `pages/quests.page.ts` + `/quests` | **Selesai sesi ini**, terhubung |
| Profil (`Profile.ts`) | `pages/profile.page.ts` + `/profile` | **Selesai sesi ini**, terhubung |
| Tas (`Bag.ts`) | `pages/inventory.page.ts` + `/inventory` | **Selesai sesi ini**, terhubung |
| Notifikasi (`Notifications.ts`) | `pages/notifications.page.ts` + `/notifications` | **Selesai sesi ini**, terhubung |
| With Friends (`Friends.ts`) | `pages/with-friends.page.ts` + `/with-friends` | **Disalin ulang sesi terakhir** dengan markup referensi, **UI-only** |
| Leaderboard (`Leaderboard.ts`) | `pages/leaderboard-rank.page.ts` + `/leaderboard` | **Disalin ulang sesi terakhir** dengan markup referensi, **UI-only** |
| Tombol Ranked di Beranda | `pages/ranked.page.ts` + `/ranked` | Halaman baru, **UI-only** |
| Tombol Multiplayer di Beranda | `pages/multiplayer.page.ts` + `/multiplayer` | Halaman baru, **UI-only** |
| Peta belajar, Lesson, hasil Lesson, Wallet, Diamond, Pengaturan, Kotak Masuk, Teman, Admin | Halaman lama tetap dipakai di dalam shell baru | **Belum ada desain referensi** (lihat §9) |

## 3. Komponen desain yang dipindahkan (sesi ini)

Semua memakai kelas CSS referensi apa adanya dari `design-reference.css`
(salinan `main.css` yang di-scope ke `.dk-ref`), bukan kelas baru:

- **Toko**: `.hero.st-hero`, `.hello.ic`, `.name`, `.sub`, `.coin-card`
  (`.cc-n`, `.cc-sep`), `.tabs`/`.tab`, `.store-items`, `.item`, `.thumb`,
  `.it-tx`, `.it-buy`, `.price`, `.btn`.
- **Misi**: `.hero.ms-hero`, `.tabs`, `.ms-panel`, `.ms-ic`, `.ms-left`,
  `.ms-grid`, `.item.ms`, `.bar`/`u`, `.ms-event` (`.ev`, `.ms-exp`), serta
  komponen Prestasi `.pf-ach` / `.pf-badges` / `.pf-b`.
- **Profil**: `.hero.pf-hero`, `.pf-back`, `.pf-one`, `.pf-user`, `.pf-av`,
  `.pf-edit`, `.pf-info`, `.pf-row`, `.pf-h`, `.pf-btn`, `.xp`/`.lv`/`.bar`,
  `.join`, `.pf-rank` (`.rk`, `.rk-b`, `.rk-t`, `.cc-sep`), `.pf-stats`
  (`.sa`–`.sd`), `.pf-ach`, `.pf-badges`, `.pf-b`, `.pf-all`.
- **Tas**: `.hero.bag-hero`, `.hello.plain`, `.bag-main`, `.tabs`,
  `.bag-grid`, `.bg-card`, `.bg-th`, `.bg-tx`, `.tag`, `.bg-act`,
  `.btn-ghost`, `.bg-more`.
- **Notifikasi**: `.fr-head.nt-head`, `.nt-bell`, `.nt-bar`, `.nt-tabs`,
  `.nt-clear` (state `.ask`), `.nt-list`, `.nt-item` (`.unread`, `.open`),
  `.nt-ic`, `.nt-tx`, `.nt-btn`, `.nt-more`, `.nt-empty`, `.nt-pg`,
  `.nt-pb`, `.nt-cur`.
- Maskot: `Mascot('shop')`, `Mascot('flag')`, `Mascot('peek')` dari
  `components/designMascot.ts`.
- Ilustrasi/ikon: `art.*` dan `icon()` dari `components/designArt.ts`
  (`potion`, `okbadge`, `bookblue`, `target2`, `coin`, `diamond`, `island`,
  `backpack`, `bronze`, `barsv`, `medal1`, `hexbook`, `hexgreen`, `hexcal`,
  `crown`, `bellg`, `trophy`, `okc`, `star`, `bookgreen`, `clockg`, dll).

Tambahan kecil di `styles/design.css` (hanya penyambung, bukan desain baru):

- `.dk-ref .pf-av .avatar` — avatar asli pemain menggantikan siluet statis.
- `.dk-ref .pf-copy` — tombol salin username memakai ikon `copy` desain.
- `.dk-ref .ms-panel .ms-ach` — jarak blok Prestasi di dalam panel Misi.
- `.dk-ref .content.store .mascot` — batas ukuran maskot Toko (lihat §8).
- `@media (min-width:1024px)` aturan baris panel Misi (lihat §8).
- `.dk-ref .content.train` / `.pr-main` / `.pr-panel` — perbaikan hero dan tab
  Latihan (lihat §8).
- `.dk-ref .content.home` (mobile) — susunan satu kolom Beranda di layar kecil
  karena desain hanya mendefinisikan grid tiga kolom (lihat §8).
- `.dr-layer` — lapisan drawer desain agar isinya bisa diklik (lihat §8).
- `.dk-ref .bag-hero .mascot` — batas ukuran maskot Tas di desktop dan mobile.

Komponen With Friends dan Leaderboard yang disalin ulang:

- **With Friends**: `.fr-head`, `.fr-back`, `.fr-chips` (`.chip`, `.chip-btn`),
  `.dd` (`.dd-menu`), `.fr-arena`, `.slot`, `.medal` (`.m-ring`, `.m-in`,
  `.flag-id`, `.m-lv`, `.ghost`), `.pod`, `.vs`, `.fr-bar`, `.go`, `.fr-panel`,
  `.ftabs`/`.ftab`, `.fr-list`, `.fr-row`, `.pavw`, `.fr-nm`, `.inv`, `.fr-search`.
- **Leaderboard**: `.content.leaderboard`, `.lb-mascot-img`, `.lb-body`,
  `.lb-left`, `.lb-card`, `.lb-emb.sm`, `.lb-cb`, `.lb-bar`, `.lb-gift`,
  `.lb-center`, `.lb-stage`, `.lb-glow`, `.lb-emb`, `.lb-prog`, `.lb-tg`,
  `.lb-pod`, `.lb-panel`, `.lb-tabs`/`.lb-tab`, `.lb-list`, `.lb-row`
  (`.me`), `.lb-av`, `.lb-nm`, `.lb-pt`.

## 4. Aset yang dipindahkan

- `public/assets/mascot/leaderboard-mascot.png` → `frontend/public/assets/mascot/leaderboard-mascot.png`
- `src/icons.ts` → `frontend/src/components/designArt.ts` (ikon garis + ilustrasi SVG)
- `src/components/Mascot.ts` → `frontend/src/components/designMascot.ts`
  (maskot Kiko: membaca buku, memegang bendera, peti emas, melambai, mengintip,
  bermahkota)
- `src/styles/main.css` → `frontend/src/styles/design-reference.css`
  (salinan apa adanya, di-scope `.dk-ref`)
- `src/styles/animations.css` → `frontend/src/styles/design-animations.css`
- Latar dunia (awan, perbukitan, kastil, pohon) ditulis ulang sebagai
  `.dk-scene` di `design.css`, mengikuti nilai CSS referensi.
- Tidak ada `node_modules`, cache, `.git`, `.env`, atau kredensial yang disalin.

## 5. Berkas proyek utama yang diubah

Baru:

- `frontend/src/styles/design.css` — seluruh tampilan desain baru (kelas `dk-*`)
  dan penyambung halaman hasil migrasi.
- `frontend/src/styles/design-reference.css`
- `frontend/src/styles/design-animations.css`
- `frontend/src/components/designArt.ts`
- `frontend/src/components/designMascot.ts`
- `frontend/src/pages/with-friends.page.ts`
- `frontend/src/pages/leaderboard-rank.page.ts`
- `frontend/src/pages/ranked.page.ts`
- `frontend/src/pages/multiplayer.page.ts`
- `frontend/public/assets/mascot/leaderboard-mascot.png`

Diubah:

- `frontend/src/layouts/appLayout.ts` — shell baru; `pageHeader()` dipertahankan.
- `frontend/src/pages/home.page.ts` — Beranda baru.
- `frontend/src/pages/learn.page.ts` — Belajar baru.
- `frontend/src/pages/practice.page.ts` — Latihan baru.
- `frontend/src/pages/shop.page.ts` — Toko baru (sesi ini).
- `frontend/src/pages/quests.page.ts` — Misi baru (sesi ini).
- `frontend/src/pages/profile.page.ts` — Profil baru (sesi ini).
- `frontend/src/pages/inventory.page.ts` — Tas baru (sesi ini).
- `frontend/src/pages/notifications.page.ts` — Notifikasi baru (sesi ini).
- `frontend/src/app/router.ts` — rute baru.
- `frontend/src/main.ts` — impor stylesheet desain baru.
- `tests/e2e/app-smoke.spec.ts`, `tests/e2e/social.spec.ts` — selector
  disesuaikan dengan shell dan halaman desain baru (cakupan pengujian sama).

## 6. Navigasi baru dan pemetaan ke sistem lama

Sidebar (desain baru): Beranda, Belajar, Latihan, Toko, Misi, Profil, Tas,
With Friends, Leaderboard, Lainnya.

| Item | Rute | Sistem |
|---|---|---|
| Beranda | `/app` | `sessionStore`, `playerStore`, `studyService` |
| Belajar | `/learn` | kurikulum + peta belajar (lama, utuh) |
| Latihan | `/practice` | practice system (lama, utuh) |
| Toko | `/shop` | `rewardsStore` (katalog + pembelian koin, lama) |
| Misi | `/quests` | `rewardsStore` quest + achievement (lama) |
| Profil | `/profile` | akun + `playerStore` + `rewardsStore` + `socialService` |
| Tas | `/inventory` | `rewardsStore` inventory + `useItem` (lama) |
| With Friends | `/with-friends` | UI-only (tidak ditautkan dari menu) |
| Leaderboard | `/leaderboard` | UI-only (Leaderboard Rank, tidak ditautkan dari menu) |
| Lainnya → Teman | `/friends` | friends system (lama, utuh) |
| Lainnya → Wallet | `/wallet` | wallet (lama, utuh) |
| Lainnya → Kotak Masuk | `/inbox` | inbox (lama, utuh) |
| Lainnya → Notifikasi | `/notifications` | `socialService` notifikasi (lama) |
| Sidebar → Leaderboard / Lainnya → Papan XP Mingguan | `/leaderboard/xp` | papan XP/liga utama (utuh) |
| Lainnya → Pengaturan | `/settings` | settings (lama, utuh) |
| Lainnya → Admin Dashboard | `/admin` | hanya staff, guard router tetap aktif |
| Lainnya → Ganti Latar Foto | — | dihapus; background hanya diatur Admin CMS |
| Lainnya → Latar Bawaan | — | dihapus; background mengikuti Admin CMS |
| Lainnya → Keluar | — | `sessionStore.signOut()` |

Navigasi bawah (mobile) mengikuti desain: Beranda, Belajar, Latihan, Toko, Profil.
Misi tetap terjangkau lewat drawer "Lainnya".

## 7. Integrasi sistem lama per halaman (sesi ini)

- **Toko** — katalog, harga, stok, dan saldo koin dari `rewardsStore.loadShop()`;
  tombol Beli memanggil `rewardsStore.purchase()` (server yang menghitung saldo),
  lalu menampilkan toast dan memperbarui kartu. Tidak ada katalog dummy.
  Dua item nyata (`heart_potion`, `streak_freeze`) dipetakan ke kategori
  "Item Pendukung"; kategori desain lain menampilkan keadaan kosong.
- **Misi** — misi harian/mingguan dari `rewardsStore.loadQuests()`, progres,
  target, periode berakhir (dihitung dari `periodEnd` server), dan klaim lewat
  `rewardsStore.claimQuest()`. Prestasi dari `rewardsStore.loadAchievements()`
  memakai komponen `.pf-ach` desain. Tab "Event Spesial" jujur kosong karena
  sistem event belum ada.
- **Profil** — nama, username, ID akun, dan tanggal bergabung dari
  `sessionStore`; level/XP/streak dari `playerStore`; jumlah prestasi dari
  `rewardsStore`; Followers/Following dari `socialService.getFriendProfile()`;
  Edit Profil ke `/profile/edit`; tombol salin username menyalin ke clipboard.
- **Tas** — item, jumlah, dan perisai aktif dari `rewardsStore.loadInventory()`;
  tombol Gunakan/Aktifkan memanggil `rewardsStore.useItem()` dengan aturan
  server (nyawa penuh, perisai maksimal 2); Detail menampilkan info item nyata.
- **Notifikasi** — daftar nyata dari `socialService.getNotifications()`,
  "Lihat Detail" membuka isi dan menandai dibaca lewat
  `socialService.markNotificationsRead()`, "Tandai Dibaca" menandai semua,
  "Hapus Semua" menghapus notifikasi yang sudah dibaca lewat
  `socialService.deleteReadNotifications()` (dua ketukan, seperti desain),
  dan `notificationIndicatorsStore` disegarkan setelah setiap perubahan.
  Paginasi 4 item per halaman mengikuti desain.
- **With Friends** — arena dan panel mengikuti markup referensi. Teman nyata
  dari `socialService.getFriends()`; mapel di dropdown dari
  `curriculumService.loadCatalog()`. Tidak ada room/pertandingan, jadi tombol
  aksi dinonaktifkan dan tidak ada data pemain palsu.
- **Leaderboard Rank** — arena, emblem, dan panel dari markup referensi; isi
  papan hanya baris "Kamu" + pesan kosong. Tidak ada peringkat, poin rank,
  promosi, atau degradasi yang dibuat-buat.
- **Background global** — tidak ada lagi pemilih latar untuk pemain. Tombol
  header, item "Ganti Latar Foto", dan "Latar Bawaan" sudah dihapus. Satu
  pengaturan di Admin CMS → Pengaturan Background menyimpan gambar desktop dan
  mobile di `site_settings`; gambar yang sama dipakai peta level dan halaman
  game sesuai ukuran layar.

## 8. Teman vs With Friends, Leaderboard Rank

Keduanya sengaja berbeda halaman, berbeda tampilan, dan berbeda sistem:

- **Teman** (`/friends`) — desain dan sistem lama tidak diubah. Masuk lewat
  "Lainnya". Label, ikon, layout, dan fungsinya tetap.
- **With Friends** (`/with-friends`) — desain baru dari folder referensi
  (arena 1 vs 1, podium, panel teman). Tidak ada sistem pertandingan, jadi
  tombol "Mulai Pertandingan", "Pengaturan Room", "Pilih Mapel", dan
  "Mode Permainan" dinonaktifkan, dan panel teman menampilkan keadaan kosong
  yang jujur (tanpa nama pemain palsu). Tab kedua desain ("Teman Online")
  diganti "Teman Aktif": aplikasi tidak punya data presence, jadi isinya teman
  dengan XP minggu ini > 0 dan statusnya menampilkan XP tersebut, bukan
  klaim "online". Daftar pencarian memakai teman nyata.
- Tidak ada pengalihan salah satu menu ke halaman yang lain.

Leaderboard Rank:

- Halaman `/leaderboard` menampilkan desain Leaderboard Rank
  (emblem perisai bersayap, mahkota, maskot bermahkota).
- Tidak ada algoritma rank, poin rank, promosi, atau degradasi.
- Poin rank ditampilkan sebagai `—` / "Belum tersedia"; tidak ada papan
  peringkat berisi nama pemain palsu.
- XP lama tidak dipakai sebagai poin rank. Papan XP/liga lama tetap ada di
  `/leaderboard/xp` dan sejak Paket 4A menjadi papan utama: menu sidebar
  "Leaderboard", tombol "Papan Peringkat" di Beranda, dan tautan "Liga" di Teman
  menunjuk ke `/leaderboard/xp`. Halaman `/leaderboard` (Leaderboard Rank) tidak
  lagi ditautkan dari menu.
- Tombol Ranked, Multiplayer, dan With Friends di Beranda sudah diganti dengan
  Latihan, Teman, dan Papan Peringkat; ketiga halaman desain itu tidak lagi
  ditautkan dari menu.
- Blok "Ranked" di Profil juga hanya visual ("Belum tersedia"), mengikuti
  aturan yang sama.

## 9. Yang belum dimigrasi / belum dibuat

Belum ada desain referensinya, jadi tampilan lama dipertahankan dan tetap
berfungsi penuh di shell baru:

- Learning Path / peta belajar (`/learn/:subject`), Unit & Level, tampilan
  Lesson (`/learn/:subject/lesson/:slug/play`), dan halaman hasil Lesson.
- Wallet (`/wallet`), Diamond (`/diamond`), Pengaturan (`/settings`),
  Kotak Masuk (`/inbox`), Teman (`/friends`), Admin/Developer.
- Halaman Notifikasi kini memakai desain baru; isi Kotak Masuk tetap halaman
  lama karena desainnya tidak disediakan.

Belum dibuat sistemnya (hanya tampilan): Ranked, Leaderboard Rank,
Multiplayer, With Friends, event misi, katalog skin/frame/paket.

## 10. Bug yang ditemukan dan diperbaiki

1. **Peta belajar tidak terlihat.** `learn-subject.page.ts` menaikkan kelas
   `shell__main--journey` pada `.shell__main` terdekat dan mengandalkan
   `.page` untuk tinggi `height:100%` peta. Shell baru menghapus keduanya
   sehingga `.journey-map` berukuran 0 (Playwright: `hidden`). Perbaikan:
   `<main>` baru tetap memakai kelas `shell__main` + pembungkus `.page`, dan
   `design.css` menambahkan mode layar penuh (`.dk-content.shell__main--journey`)
   tanpa padding dengan tinggi mengikuti header + navigasi bawah baru.
2. **Pengujian browser memakai selector shell lama** (`.topbar__title`,
   `.bottom-nav__item`, `.nav-item`, `.drawer-nav__item`, `.resource-chip`).
   Diperbarui ke selector `.dk-*`; cakupan pengujian tidak dikurangi.
3. **Toko tidak terjangkau di mobile.** Sidebar baru tersembunyi di layar kecil,
   jadi Toko dipindahkan ke navigasi bawah (sesuai desain) dan Misi ke drawer.
4. **Panel Misi menghimpit hero (sesi ini).** Baris grid `.content.mission`
   (`minmax(0,1fr) auto auto auto`) membuat hero menyusut ke 0 ketika panel
   memuat misi nyata + blok Prestasi; tabs dan panel menimpa judul. Di layar
   lebar panel diberi baris `minmax(0,1.4fr)` dan `overflow-y:auto` — pola yang
   sama sudah dipakai desain untuk layar kecil. Hero, tab, dan banner event
   kembali pada posisinya.
5. **Maskot Toko membesar menutupi judul (sesi ini).** Di desain, maskot Toko
   berukuran mengikuti tinggi hero. Katalog nyata hanya berisi dua item,
   sehingga hero memanjang dan maskot ikut membesar sampai menutupi judul
   "Toko Lentera SiKiko". Ukuran maskot dibatasi ke `clamp(220px,24vw,320px)`
   sesuai nilai desain aslinya; posisi tidak diubah.
6. **Selector e2e ternyata belum sesuai kenyataan (sesi ini).** Dokumen
   sebelumnya menyatakan selector sudah diperbarui, tetapi `app-smoke.spec.ts`
   dan `social.spec.ts` masih memakai `.dk-topbar__title`, `.dk-bottomnav`,
   `.shop-card`, `.inventory-card`, `.profile-hero__*`, dan `.notification`.
   Selector diganti ke kelas shell/halaman yang benar-benar dipakai
   (`.content h1`, `.subjects .subj`, `.store-items .item`, `.bag-grid`,
   `.pf-h`, `.pf-id`, `.nt-item`, `.bnav`, `.hdr--m`, `.dr-item`), dan regex
   judul `/mastery` disesuaikan dengan judul halaman sebenarnya
   ("Mastery & Review"). Cakupan pengujian tetap sama.
7. **Drawer "Lainnya" tidak bisa diklik (sesi terakhir).** Drawer desain
   dibungkus `.dk-drawer-layer` milik drawer lama, yang selalu
   `pointer-events:none; visibility:hidden` sampai diberi `data-open`. Akibatnya
   seluruh item drawer (termasuk navigasi) tampak tetapi tidak merespons klik.
   Drawer kini memakai lapisan sendiri `.dr-layer` yang aktif saat
   `.drawer-open`. Diversifikasi: pilih latar foto, reset latar, dan navigasi
   drawer diuji ulang lewat Playwright dan berhasil.
8. **Hero/tab Latihan menembus panel dan panel melar (sesi terakhir).** Baris
   grid `.content.train` membuat hero menyusut; tab mapel yang panjang memaksa
   `.pr-panel` melebar sampai 1623 px sehingga kartu mode terpotong di kanan.
   Baris hero diberi `minmax(0,1fr) minmax(0,2.4fr) auto`, tab dibuat
   `overflow-x:auto`, dan `.pr-main`/`.pr-panel`/`.mode-grid` diberi
   `min-width:0`. Panel kini pas 370 px di layar 390 px.
9. **Beranda terpotong di mobile (sesi terakhir).** Desain hanya mendefinisikan
   grid tiga kolom (`target menu side`) dan aturan mobile global
   `min-height:0` untuk hero, sehingga di 390 px kartu saling menghimpit dan
   teks terpotong. Beranda mendapat susunan satu kolom
   (`hero → target → menu → side → promo`) dengan hero beri
   `min-height:clamp(190px,50vw,268px)` dan maskot diperkecil agar tidak
   menutupi subjudul. Desktop tidak berubah.
10. **Maskot Toko/Tas menutupi judul di mobile (sesi terakhir).** Batas ukuran
   maskot desktop ikut berlaku di layar kecil. Batas itu kini dibungkus
   `@media (min-width:1024px)`; di mobile maskot Toko diberi lebar teks 64%
   agar judul "Toko Lentera SiKiko" tetap terbaca, dan maskot Tas diperkecil ke
   `clamp(105px,15vh,135px)` sehingga "Tas Saya" utuh.
11. **Label tombol "Undang" hilang dan maskot Leaderboard menutupi CTA
   (sesi terakhir).** Label diletakkan di dalam `attrs` sehingga tidak menjadi
   teks; dipindah ke `text`. Maskot Leaderboard diberi `z-index` yang benar
   agar tombol "Hadiah Liga" tetap bisa diklik.

Catatan kesetiaan desain: pada halaman **Tas**, desain asli menempatkan maskot
besar di kiri sehingga sebagian judul tertutup. Bagian itu **tidak**
dipertahankan mentah-mentah karena membuat judul tidak terbaca: ukuran maskot
dibatasi (bukan dipindah atau dihapus), posisi dan gaya tetap sesuai sumber.
Semua penyesuaian mobile di atas hanya mengubah ukuran/susunan responsif;
warna, tipografi, ikon, dan ilustrasi tetap dari desain.

## 11. Pengujian yang dijalankan

| Pemeriksaan | Hasil |
|---|---|
| `npx tsc --noEmit` | Lulus |
| `npm run build` | Lulus |
| `npx vitest run` | 181 test lulus (20 berkas) |
| `npm run test:e2e -- tests/e2e/app-smoke.spec.ts` | 5 test browser lulus (semua rute, Toko/Tas, lesson, overflow mobile 10 rute, reduced motion) |
| Interaksi halaman hasil migrasi (Playwright, akun QA) | Tab Toko (2 item / kategori kosong), tab Misi (6 misi, 3 mingguan, event kosong, 8 prestasi), tab Tas (2 item, kategori kosong), Profil (Lv 6, 1.225/1.350 XP, ID tampil, statistik 1.225 / 6 / 4-8 / 5 hari), Notifikasi (buka detail → `aria-expanded=true`), **0 error console** |
| Screenshot 1440×900 dan 390×844 untuk Toko, Misi, Profil, Tas, Notifikasi | Dibandingkan dengan aplikasi referensi yang dijalankan di port 5174; struktur, warna, radius, dan posisi komponen sama. Tidak ada scroll horizontal. |
| Screenshot 1440×900 dan 390×844 untuk Beranda, Belajar, Latihan, With Friends, Leaderboard (sesi terakhir) | Semua konten muat di lebar layar; hero, panel, tab, dan maskot tidak saling menimpa. 0 error console. |
| Drawer "Lainnya" tanpa latar foto (Playwright) | Item "Ganti Latar Foto" dan "Latar Bawaan" tidak ada; tidak ada input berkas latar di layout pemain. |

Tidak dijalankan pada sesi ini: `social.spec.ts` (butuh `SUPABASE_ACCESS_TOKEN`
untuk membuat dua akun sementara) dan `stage6.spec.ts` (alur peta/audio).
Selector keduanya sudah disesuaikan dengan halaman baru.

## 12. Langkah berikutnya

1. Desain Learning Path, Unit & Level, Lesson, dan hasil Lesson bila pemilik
   menyediakan halamannya; saat ini halaman tersebut memakai desain lama.
2. Desain Wallet, Diamond, Pengaturan, Kotak Masuk, Teman, dan Admin agar
   seluruh aplikasi memakai satu bahasa visual.
3. Bangun sistem Ranked/Leaderboard Rank (poin, tier, promosi) terpisah dari XP.
4. Bangun sistem With Friends (undangan, room, pertandingan) dan event misi
   setelah desainnya disetujui.
5. Tambahkan aset latar bitmap bila pemilik menyediakan file aslinya; saat ini
   latar dunia memakai SVG/CSS seperti folder referensi.

## 13. Migrasi desain terbaru dari `D:\asset lenteraa` (Desember 2026)

Folder `lentera-sikiko` berisi desain yang lebih baru dari migrasi di atas:
Ruang Kelas, Guild, Ranked, Hadiah Rank, Riwayat Rank, profil `pf2-*`, dan HUD
Beranda `hx-*` tanpa sidebar. Desain disalin, bukan dibuat ulang.

- `main.css` sumber di-scope ulang oleh `scripts/scope-design-css.mjs` menjadi
  `frontend/src/styles/design-reference.css` (1626 aturan, scope `.dk-ref`).
  Satu `}` berlebih di sumber setelah `@media` Guild dibuang oleh scoper.
- `designArt.ts` diisi ikon/art baru dari `icons.ts` sumber (guild, rank, koin,
  diamond, kunci, kartu, dll.); `designRank.ts` menyalin `RankDemo.ts`.
- Shell `appLayout.ts` memakai tombol kembali global, HUD Beranda, bottom nav
  mobile, dan drawer. Menu utama ditambahkan ke drawer agar tetap terjangkau
  di desktop (desain sumber tidak punya sidebar).
- Halaman baru: `/classroom`, `/guild`, `/rank-rewards`, `/rank-history`.
  Semuanya **UI-only** dan jujur: tidak ada data palsu; tombol aksi yang belum
  punya backend dinonaktifkan. Panel teman Ruang Kelas memakai data teman asli.
- Halaman yang dihubungkan ulang dengan sistem lama: Beranda (`home.page.ts`),
  Profil (`profileView.ts`), Leaderboard (`leaderboard-rank.page.ts`), Ranked
  (`ranked.page.ts`).
- Aset guild disalin ke `frontend/public/assets/guild/`.
- `rank-system` (pustaka animasi rank mandiri, 353 berkas) tidak diimpor oleh
  `lentera-sikiko`; belum disalin ke bundle produksi karena backend rank belum ada.
  Visual `RankDemo.ts` sudah dipakai untuk emblem Ranked/Profil/Hadiah.
- Pengujian: typecheck lulus, build lulus, 183 unit test lulus, 15 uji rute
  baru desktop+mobile lulus tanpa error console/overflow. Uji rute penuh
  `app-smoke.spec.ts` terhambat `ERR_INSUFFICIENT_RESOURCES` dari Vite dev server
  saat banyak reload berturut-turut (muncul acak, bukan pada rute tertentu).
