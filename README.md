# LIMPO'S MUSIC PLAYER

**Shared Music Library — Edisi Biaya Rp0**

LIMPO'S MUSIC PLAYER adalah aplikasi pemutar musik web modern berbasis React, TypeScript, Vite, HTML5 Audio API, katalog JSON terpusat, dan penyimpanan lokal IndexedDB yang dirancang untuk beroperasi penuh dengan biaya **Rp0** menggunakan GitHub Free dan GitHub Pages.

## Fitur Utama

- **Perpustakaan Musik Bersama (`public/music.json`)**: Seluruh pengunjung mengakses katalog lagu, album, artis, genre, dan rekomendasi playlist yang sama.
- **Pemutar Audio HTML5 Berkelanjutan**: Play/Pause, Next/Previous, Seek bar, Volume & Mute, Shuffle, Repeat (Mati/Semua/Satu), serta Manajemen Antrean lagu yang tetap berjalan saat berpindah halaman.
- **Playlist Pribadi & Favorit (IndexedDB)**: Buat playlist, ubah nama, tambah/hapus lagu, atur urutan lagu, simpan favorit, dan catat riwayat pemutaran secara lokal di perangkat pengguna.
- **Progressive Web App (PWA)**: Dapat dipasang ke layar utama ponsel/desktop, mendukung cache aset antarmuka aplikasi tanpa mengunduh otomatis seluruh file MP3.
- **Desain Gelap Eksklusif**: Antarmuka berbahasa Indonesia dengan pilihan tema gelap (Obsidian Ungu, Biru Elektrik Malam, Hitam OLED Murni).

---

## Panduan Instalasi Lokal

1. Pastikan Node.js (versi 20+) sudah terpasang.
2. Instal dependensi proyek:
   ```bash
   npm install
   ```
3. Jalankan server pengembangan di `http://localhost:3000`:
   ```bash
   npm run dev
   ```
4. Untuk membangun versi produksi:
   ```bash
   npm run build
   ```
   Untuk menguji build subdirektori seperti GitHub Pages secara lokal:
   ```bash
   VITE_BASE_PATH=/nama-repositori-anda/ npm run build
   ```

---

## Panduan Mengelola Katalog & Mengunggah Lagu (Administrator)

Pengelolaan koleksi musik dilakukan langsung melalui repositori GitHub agar tetap **Rp0** dan bebas risiko kebocoran kata sandi di frontend:

1. **Siapkan File Audio & Cover Berizin**:
   - Gunakan hanya file musik karya sendiri atau yang memiliki izin distribusi publik.
   - Simpan file `.mp3` ke dalam folder `public/music/` (disarankan 128–192 kbps, nama huruf kecil tanpa spasi).
   - Simpan file gambar sampul rasio `1:1` (`.jpg`/`.webp`) ke dalam folder `public/covers/`.
2. **Perbarui `public/music.json`**:
   Tambahkan objek lagu baru ke dalam array `"tracks"` menggunakan jalur aset relatif:
   ```json
   {
     "id": "limpo-009",
     "title": "Judul Lagu Baru",
     "artist": "Nama Artis",
     "album": "Nama Album",
     "genre": "Synthwave",
     "duration": 185,
     "cover": "covers/nama-cover.jpg",
     "audioUrl": "music/nama-lagu.mp3",
     "year": 2026,
     "featured": false,
     "license": "Karya Original · Bebas Royalti Publik"
   }
   ```
   *(Anda juga dapat memakai **Generator Entri JSON Katalog** di halaman **Panduan Admin** langsung di dalam aplikasi).*
3. **Push ke GitHub**:
   ```bash
   git add public/music/ public/covers/ public/music.json
   git commit -m "Tambah lagu baru ke katalog"
   git push origin main
   ```

---

## Panduan Publikasi ke GitHub Pages (Rp0)

1. Buat repositori publik baru di GitHub (akun GitHub Free), lalu push seluruh kode proyek ke cabang `main`.
2. Buka tab **Settings → Pages** di repositori GitHub Anda.
3. Pada bagian **Build and deployment → Source**, pilih **GitHub Actions**.
4. Workflow `.github/workflows/deploy.yml` akan berjalan otomatis setiap kali Anda melakukan `push` ke cabang `main`, mengatur `VITE_BASE_PATH` sesuai nama repositori Anda, dan menerbitkan situs ke URL publik:
   `https://<username>.github.io/<nama-repositori>/`

### Batasan Kapasitas GitHub Free & GitHub Pages

- Ukuran file tunggal maksimal di GitHub adalah 100 MB (disarankan < 10 MB per file MP3).
- Disarankan menjaga ukuran total repositori di bawah 1 GB.
- Kuota bandwidth GitHub Pages memiliki batas wajar 100 GB/bulan. Jika lalu lintas mendekati batas, hentikan penambahan rilisan baru atau arsipkan berkas lama.
