# Lentera · Aplikasi Mobile Landscape (PWA + Capacitor)

Dokumen ini menjelaskan hasil audit dan cara menjalankan Lentera di HP Android/iOS
dalam mode landscape penuh (tanpa address bar, tanpa mode portrait).

## 1. Teknologi proyek (hasil audit)

- Frontend: TypeScript + Vite, vanilla DOM (bukan framework SPA), routing sendiri
  (`frontend/src/app/router.ts`) berbasis History API dengan dukungan base path
  (`frontend/src/app/basePath.ts`).
- Gaya: CSS biasa per area (`frontend/src/styles/*.css`). Halaman aplikasi memakai
  kerangka `.dk-ref` (`frontend/src/layouts/appLayout.ts`) dan sistem desain
  `design-reference.css` + `design.css`.
- Gameplay: halaman soal DOM (latihan, lesson, With Friends). Phaser hanya dipakai
  untuk peta petualangan/maskot, bukan canvas utama gameplay.
- Sebelum perubahan ini belum ada PWA: tidak ada manifest, service worker, maupun
  ikon aplikasi. `index.html` sudah memakai `viewport-fit=cover`.
- Desktop (>= 1024px) tidak diubah.

## 2. File yang ditambahkan/diubah

| File | Fungsi |
| --- | --- |
| `frontend/public/manifest.webmanifest` | Manifest PWA: `display: fullscreen`, `orientation: landscape`, ikon, warna. |
| `frontend/public/sw.js` | Service worker app shell (aset statis & navigasi offline sederhana; API tidak di-cache). |
| `frontend/public/icons/*` | Ikon 192, 512, maskable 512, apple-touch-icon 180. |
| `frontend/index.html` | Link manifest, apple-touch-icon, meta iOS web app, viewport tanpa zoom. |
| `frontend/src/app/mobileExperience.ts` | Fullscreen + `screen.orientation.lock('landscape')` saat sentuhan pertama di browser mobile; kunci ulang saat aplikasi kembali aktif; sembunyikan status bar di aplikasi native. |
| `frontend/src/styles/mobile-landscape.css` | Perbaikan akar masalah tata letak landscape (<= 1023px): tinggi viewport penuh, baris grid per halaman, panel daftar bergulir internal, token ukuran lokal untuk halaman lama, safe area, auth, gameplay, dan hasil. |
| `frontend/src/styles/design-reference.css`, `design.css` | Aturan mobile lama dibatasi ke portrait; aturan skala desktop (`>=1024px`) juga berlaku di landscape mobile. |
| `capacitor.config.ts`, `android/`, `ios/` | Wrapper native Capacitor 9 (appId `com.lentera.game`). |
| `android/app/src/main/AndroidManifest.xml` | `android:screenOrientation="landscape"` pada `MainActivity`. |
| `ios/App/App/Info.plist`, `ios/App/App/AppDelegate.swift` | `UISupportedInterfaceOrientations` hanya LandscapeLeft/LandscapeRight; `UIRequiresFullScreen`; `supportedInterfaceOrientationsFor` mengembalikan `.landscape`; status bar disembunyikan. |

## 2b. Penyebab landscape sebelumnya gagal (audit)

1. `mobile-landscape.css` lama memaksa `.content:not(.legacy):not(.home)` memakai
   `height: auto; min-height: 100dvh; grid-template-rows: auto`. Grid auto ini
   menambah baris liar sehingga panel daftar (mis. Notifikasi) membesar jauh
   melewati layar dan gambar ikon ikut membesar.
2. Salinan desain punya `@media (max-height:520px)` yang mengubah halaman menjadi
   `height:auto`, `min-height:100dvh`, `.hero{min-height:230px}`, dan
   `.mascot{height:230px!important}`. Semua ponsel landscape (360-430px) masuk
   aturan ini, sehingga komposisi desktop pecah dan menyisakan ruang kosong.
3. Halaman yang memakai markup `.nt-item` belum punya aturan CSS (desain memakai
   `.nt`), dan ikon keadaan kosong `.nt-empty .art` tidak dibatasi ukurannya.
4. Maskot halaman dalam diposisikan di tengah kanan dan menutupi HUD header.
5. Halaman lama (`.content.legacy`: Wallet, Pengaturan, Teman, Mastery, dll.)
   memakai ukuran dan jarak desktop sehingga terlalu besar di layar pendek.
6. Halaman permainan (`.play-shell`) berada di luar `.dk-ref`; aturan
   `html,body{overflow:hidden}` yang lama dapat memotong konten yang perlu digulir.
7. Di browser biasa, `screen.orientation.lock()` hanya boleh dipanggil setelah
   interaksi pengguna dan umumnya butuh fullscreen; browser tidak mengizinkan
   situs memaksa rotasi saat halaman pertama dibuka. Manifest `orientation`
   hanya dihormati saat PWA terinstal / aplikasi native.

## 3. Perilaku per platform

| Platform | Penguncian landscape | Fullscreen / tanpa URL bar |
| --- | --- | --- |
| Android Chrome biasa | `manifest` diabaikan di mode browser; halaman pertama bisa tetap portrait (batasan browser). Sentuhan pertama meminta fullscreen lalu `screen.orientation.lock('landscape')` (didukung Chrome Android). | Fullscreen setelah sentuhan pertama. |
| Android PWA (terinstal) | `orientation: landscape` + `display: fullscreen` di manifest diterapkan sistem saat aplikasi dibuka; API lock juga dipanggil. | Ya, layar penuh tanpa address bar. |
| Android aplikasi native (Capacitor) | Dikunci di `AndroidManifest.xml` (`screenOrientation="landscape"`) sejak Activity dibuat. | Ya; status bar disembunyikan lewat plugin Status Bar. |
| iPhone Safari biasa | **Tidak didukung**: iOS tidak menyediakan `screen.orientation.lock()` dan Safari tidak membaca `orientation` manifest. Tidak ada layar perantara palsu. | Tidak; Safari tetap menampilkan UI browser. |
| iPhone PWA Home Screen | Safari iOS tidak menerapkan `orientation` manifest (aplikasi mengikuti rotasi perangkat). | Ya (standalone), tetapi orientasi tidak terkunci. |
| iPhone aplikasi native (Capacitor) | Dikunci di `Info.plist`: hanya LandscapeLeft/LandscapeRight, sehingga aplikasi selalu dibuka landscape. | Ya; status bar disembunyikan. |

Kesimpulan: untuk **jaminan landscape-only di iPhone**, aplikasi native Capacitor
adalah satu-satunya cara yang benar. Di Android, PWA sudah cukup saat dibuka
dari ikon layar utama, dan native memberi jaminan penuh.

## 4. Instalasi PWA

### Android (Chrome)
1. Buka situs Lentera di Chrome.
2. Menu titik tiga → **Instal aplikasi** / **Tambahkan ke layar utama**.
3. Buka dari ikon Lentera; aplikasi terbuka fullscreen landscape.

### iOS (Safari)
1. Buka situs di Safari → tombol **Bagikan** → **Tambah ke Layar Utama**.
2. Buka dari ikon; tampil standalone tanpa address bar, tetapi rotasi mengikuti
   perangkat (batasan iOS). Gunakan aplikasi native bila orientasi harus terkunci.

## 5. Membangun aplikasi native

```bash
npm install
npm run mobile:sync       # build web + salin ke android/ dan ios/
npx cap open android      # butuh Android Studio (JDK 21/25)
npx cap open ios          # butuh macOS + Xcode
```

- APK/AAB: `cd android && ./gradlew assembleDebug` (atau lewat Android Studio).
- iOS: buka `ios/App/App.xcodeproj` di Xcode lalu jalankan ke perangkat.
- Setelah mengubah kode web, jalankan `npm run mobile:sync` lagi.

## 6. Keterbatasan dan catatan pengujian

- Penguncian otomatis di Chrome Android hanya bisa diuji penuh di perangkat nyata
  atau emulator; di lingkungan build ini yang diverifikasi adalah manifest,
  service worker, ikon, layout responsif, dan konfigurasi native.
- iOS Safari tidak mendukung fullscreen dokumen maupun orientation lock; ini
  keterbatasan platform, bukan bug aplikasi.
- Android 16 mengabaikan batasan orientasi untuk aplikasi yang menargetkan API 36
  pada layar dengan lebar terkecil >= 600dp (tablet/foldable); ponsel tetap terkunci.
- Pembangunan APK/IPA belum dijalankan di mesin ini (butuh Android SDK / macOS Xcode).
