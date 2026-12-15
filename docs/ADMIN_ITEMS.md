# Panduan Admin — Katalog Item, Toko, dan Hadiah Event

Panduan singkat untuk mengelola item Lentera dari satu katalog. Semua data item
berasal dari tabel `shop_items`; toko, tas, slot gameplay, dan hadiah event
memakai ID item yang sama.

## Lokasi

**Admin → XP, misi, toko → tab `Item & Bantuan`**.

Tab ini menggantikan pengelolaan toko lama tanpa mengubah sidebar atau struktur
Admin CMS. Di dalamnya ada katalog item dan panel **Distribusi Item**.

## 1. Katalog item

Tabel katalog menampilkan:

| Kolom | Arti |
| --- | --- |
| Ikon | Ikon bawaan atau foto produk |
| Nama Item | Nama yang dilihat pemain |
| Kategori | Item Pendukung, Skin, Frame, atau Paket Spesial |
| Tipe Efek | Efek yang dijalankan mesin game |
| Harga | Harga Koin atau Diamond |
| Mata Uang | Koin atau Diamond |
| Toko | Item sedang dijual atau tidak |
| Event | Item boleh dipilih sebagai hadiah event atau tidak |
| Status | Aktif atau nonaktif |

### Menambah item

Klik **Tambah**, lalu isi:

- **Informasi dasar**: slug unik, nama, deskripsi, ikon/foto, kategori, jenis.
- **Efek**: tipe efek, bisa dipakai saat gameplay, sekali pakai.
- **Inventori**: batas tumpuk (1–20), penggunaan per item, status aktif.
- **Toko**: mata uang, harga Koin/Diamond, status dijual.
- **Event**: boleh menjadi hadiah event dan jumlah hadiah bawaan.

Slug tidak boleh sama dengan item lain. Gunakan huruf kecil, angka, dan tanda
hubung, misalnya `lampu-petunjuk`.

### Mengedit dan menonaktifkan

- **Edit** membuka form yang sama dengan data item terisi.
- **Nonaktifkan** mengarsipkan item: item hilang dari toko, tetapi inventori dan
  riwayat transaksi pemain tetap aman.
- Untuk mengaktifkan lagi, klik **Edit**, centang **Aktif** dan **Dijual di Toko
  Lentera**, lalu simpan.
- Jangan menghapus baris item yang sudah dimiliki pemain. Gunakan nonaktifkan.

### Tipe efek

Dua tipe efek yang benar-benar berfungsi:

- `hint_reveal_answer` — **Lampu Petunjuk** membuka jawaban resmi sekali.
- `shield_wrong_answer` — **Heart Shield** melindungi satu jawaban salah pada
  lesson. Item harus diaktifkan manual dari slot; aktivasi tidak mengurangi
  jumlah. Jumlah berkurang satu hanya saat perlindungan benar-benar dipakai.

Tipe efek lain tidak boleh dianggap aktif hanya karena datanya bisa disimpan.
Menambah efek baru memerlukan perubahan backend dan gameplay.

## 2. Menjual item di Toko Lentera

Agar item muncul dan bisa dibeli:

1. **Aktif** dicentang.
2. **Dijual di Toko Lentera** dicentang.
3. **Kategori** diisi **Item Pendukung** untuk item bantuan.
4. Harga dan mata uang diisi.
5. Item belum diarsipkan.

Harga dan stok selalu diperiksa server saat pembelian. Saldo tidak dipotong jika
item tidak tersedia, stok penuh, atau saldo kurang.

Lampu Petunjuk bawaan: **250 Koin**, maksimal tumpuk **20**.
Heart Shield bawaan: **300 Koin**, maksimal tumpuk **20**.

## 3. Menjadikan item sebagai hadiah event

1. Buka tab **Event**.
2. Tambah atau edit event: judul, periode, target XP, status aktif.
3. Pada **Item hadiah event**, pilih item dari katalog. Daftar ini hanya memuat
   item yang **boleh menjadi hadiah event** dan masih aktif.
4. Isi **Jumlah item hadiah**.
5. Simpan.

Saat pemain memenuhi target dan menekan klaim:

- hadiah Koin/XP tetap diberikan seperti sebelumnya;
- item ditambahkan ke inventori pemain;
- notifikasi hadiah dibuat;
- klaim kedua tidak menambah hadiah lagi.

Jika event tidak menampilkan pilihan item, periksa **Event** pada item katalog
dan pastikan item masih aktif.

## 4. Distribusi item ke pemain

Panel **Distribusi Item** memberikan atau mengurangi item langsung ke tas pemain.

1. Isi **Username pemain** (username unik, bukan nama tampilan).
2. Pilih item.
3. Isi jumlah 1–99.
4. Isi alasan.
5. Klik **Beri Item** atau **Kurangi**.

Perubahan langsung masuk ke `user_inventory` dan audit log. Pengurangan tidak
akan membuat jumlah menjadi negatif. Jika jumlah menjadi nol, item dilepas dari
slot pemain.

## 5. Cara item dipakai pemain

- Pemain membuka **Tas** di gameplay, lalu memasang item ke salah satu dari
  empat slot.
- Slot menyimpan konfigurasi di server dan bertahan setelah keluar/masuk game.
- Lampu Petunjuk hanya bisa dipakai jika terpasang di slot.
- Satu Lampu = satu kali bantuan. Jumlah berkurang satu di database.
- Soal yang sama tidak memakai Lampu kedua kali.
- Jika jawaban resmi tidak tersedia, Lampu tidak dikonsumsi.
- Heart Shield juga hanya bisa dipakai jika terpasang di slot.
- Menekan slot Heart Shield mengaktifkan perlindungan; menekannya lagi sebelum
  dipakai membatalkan aktivasi tanpa mengurangi item.
- Heart Shield hanya berlaku pada lesson dengan Hearts, bukan practice.
- Satu perlindungan menahan satu jawaban salah: Hearts tetap, soal tetap aktif,
  dan pemain boleh menjawab ulang. Item berkurang satu saat itu juga.
- Jawaban benar tidak mengonsumsi Heart Shield. Jika sesi berakhir sebelum
  dipakai, perlindungan dibatalkan tanpa mengurangi item.
- Jika jumlah mencapai nol, slot menjadi kosong.

## 6. Pemeriksaan cepat saat ada masalah

| Gejala | Yang diperiksa |
| --- | --- |
| Item tidak muncul di toko | Aktif, Dijual di Toko, kategori, belum diarsipkan |
| Item tidak bisa dibeli | Harga, mata uang, saldo pemain, batas tumpuk |
| Item tidak bisa dipakai | Sudah dipasang di slot, jumlah > 0, tipe efek didukung |
| Lampu tidak mengurangi jumlah | Soal harus aktif, jawaban resmi tersedia, item terpasang |
| Heart Shield tidak bisa diaktifkan | Item terpasang, jumlah > 0, sedang di lesson, bukan practice |
| Heart Shield aktif tetapi Hearts tetap berkurang | Pastikan item masih aktif di slot saat jawaban dikirim; perlindungan hanya sekali pakai |
| Event tidak memberi item | Item hadiah terhubung, item aktif, target event terpenuhi |
| Hadiah event tidak bisa diklaim dua kali | Perilaku yang benar; klaim disimpan di `user_event_claims` |

## 7. Keamanan dan audit

Status penerapan (15 Desember 2026): migration `20261128130000_item_system.sql` dan
`20261128140000_heart_shield.sql` sudah diterapkan dan diverifikasi di project Supabase
remote `xvrnmxbrxhtzzavmrlvy` (fallback koneksi database). Detail verifikasi ada di
[`DATABASE.md`](./DATABASE.md) bagian *Penerapan migration 28 November 2026*.

- Item, harga, dan hadiah divalidasi di RPC server, bukan di frontend.
- Pemain tidak bisa menulis inventori, slot, atau riwayat penggunaan secara
  langsung.
- Setiap perubahan admin dicatat di audit log dengan alasan.
- Riwayat pembelian ada di `shop_purchases`; riwayat pemakaian Lampu dan Heart
  Shield ada di `item_usage_log`. Aktivasi Heart Shield tersimpan di
  `heart_shield_activations`.
