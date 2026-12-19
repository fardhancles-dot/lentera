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
| `frontend/src/app/mobileExperience.ts` | Fullscreen + `screen.orientation.lock('landscape')` saat sentuhan pertama di browser mobile; sembunyikan status bar di aplikasi native. |
| `frontend/src/styles/mobile-landscape.css` | Tata letak desktop yang diskalakan untuk ponsel landscape (<= 1023px), safe area, gulir vertikal bila konten panjang. |
| `frontend/src/styles/design-reference.css`, `design.css` | Aturan mobile lama dibatasi ke portrait; aturan skala desktop (`>=1024px`) juga berlaku di landscape mobile. |
| `capacitor.config.ts`, `android/`, `ios/` | Wrapper native Capacitor 9 (appId `com.lentera.game`). |
| `android/app/src/main/AndroidManifest.xml` | `android:screenOrientation="landscape"` pada `MainActivity`. |
| `ios/App/App/Info.plist` | `UISupportedInterfaceOrientations` hanya LandscapeLeft/LandscapeRight; `UIRequiresFullScreen`; status bar disembunyikan. |

## 3. Perilaku per platform

| Platform | Penguncian landscape | Fullscreen / tanpa URL bar |
| --- | --- | --- |
| Android Chrome biasa | `manifest` diabaikan di mode browser; sentuhan pertama meminta fullscreen lalu `screen.orientation.lock('landscape')` (didukung Chrome Android). | Fullscreen setelah sentuhan pertama. |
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
