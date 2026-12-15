# Cloudflare Worker Share Endpoint — LIMPO'S MUSIC PLAYER (Rp0)

Worker ringan ini membuat tautan bagikan lagu di **LIMPO'S MUSIC PLAYER** menampilkan **cover album asli dari Cloudinary**, **judul lagu**, **nama artis**, **nama aplikasi**, dan deskripsi `"Dengarkan lagu ini di LIMPO'S MUSIC PLAYER"` di pratinjau **WhatsApp, Facebook, Telegram, X/Twitter, dan Discord** — tetap **100% gratis (Rp0)** tanpa Firebase Admin SDK maupun Cloudinary API Secret.

---

## Cara Kerja Arsitektur (Rp0)

1. Saat pengguna mengklik **Bagikan** di aplikasi, URL yang disalin mengarah ke Worker ini:
   `https://<nama-worker>.<subdomain>.workers.dev/?lagu=<id-lagu>`
2. Ketika **crawler media sosial** (WhatsApp, Facebook, Telegram, Twitter, Discord) membuka tautan tersebut:
   - Worker membaca dokumen publik `catalog_tracks/<id-lagu>` melalui **Firestore REST API publik** (sesuai `firestore.rules`: hanya dokumen `visibility == 'public'`).
   - Worker mengoptimalkan URL cover Cloudinary (`f_jpg,q_auto:good,w_1200,h_1200,c_limit`) agar cepat terbaca WhatsApp & Facebook.
   - Worker mengembalikan HTTP `200 OK` berisi tag Open Graph (`og:title`, `og:description`, `og:image`, `og:type`, `og:url`, `og:site_name`) dan Twitter Card.
3. Ketika **pengguna manusia (browser)** mengklik tautan tersebut:
   - Worker langsung mengarahkan (`302 Redirect`) ke:
     `https://limpodaeng554-collab.github.io/limpos-music-player/?lagu=<id-lagu>`
   - Aplikasi GitHub Pages otomatis memilih & menyiapkan lagu tersebut untuk diputar.

---

## Langkah Deployment Cloudflare Workers Free (Rp0)

### Cara 1: Langsung via Dashboard Cloudflare (Paling Cepat, Tanpa Install CLI)

1. Buka [dash.cloudflare.com](https://dash.cloudflare.com/) dan daftar / masuk dengan akun gratis (tidak perlu kartu kredit).
2. Di menu kiri, pilih **Workers & Pages** → klik **Create** → **Create Worker**.
3. Beri nama Worker, misalnya: `limpos-music-share` → klik **Deploy**.
4. Klik **Edit code** → hapus kode contoh bawaan, lalu salin seluruh isi file `cloudflare-worker/src/index.js` ke editor Worker.
5. Klik **Deploy** di pojok kanan atas.
6. Catat URL Worker Anda, misalnya:
   `https://limpos-music-share.<username>.workers.dev`

*(Opsional)* Di tab **Settings → Variables and Secrets** Worker tersebut, Anda dapat menambahkan Environment Variables teks biasa jika perlu mengganti nilai bawaan:
- `GITHUB_PAGES_URL` = `https://limpodaeng554-collab.github.io/limpos-music-player/`
- `FIREBASE_PROJECT_ID` = `gen-lang-client-0864172414`
- `FIRESTORE_DATABASE_ID` = `ai-studio-limposmusicplaye-e1f21a74-b2e5-4d45-a10e-9ccafdaa25c9`
- `SITE_NAME` = `LIMPO'S MUSIC PLAYER`

---

### Cara 2: Menggunakan Wrangler CLI (Dari Terminal)

```bash
cd cloudflare-worker
npx wrangler login
npx wrangler deploy
```

Setelah selesai, Wrangler akan menampilkan URL publik `https://limpos-music-share.<subdomain>.workers.dev`.

---

## Menghubungkan Worker ke GitHub Pages (`VITE_SHARE_WORKER_URL`)

Agar tombol **Bagikan** di `https://limpodaeng554-collab.github.io/limpos-music-player/` otomatis menghasilkan tautan Cloudflare Worker Anda:

1. Buka repositori GitHub Anda → **Settings → Secrets and variables → Actions**.
2. Pilih tab **Variables** (bukan Secrets) → klik **New repository variable**.
3. Isi:
   - **Name**: `VITE_SHARE_WORKER_URL`
   - **Value**: `https://limpos-music-share.<subdomain>.workers.dev` (ganti dengan URL Worker asli Anda)
4. Buka tab **Actions** → pilih workflow **Publikasikan ke GitHub Pages** → klik **Run workflow** (atau lakukan push commit baru ke cabang `main`) agar build produksi terbaru menyertakan `VITE_SHARE_WORKER_URL`.

> **Catatan keamanan**: Jangan pernah menaruh Firebase Admin credentials atau Cloudinary API Secret di `wrangler.toml`, Worker code, maupun GitHub Variables frontend. Worker hanya membaca koleksi publik `catalog_tracks` yang sudah diizinkan oleh `firestore.rules`.

---

## Cara Menguji Preview Media Sosial Setelah Deploy Worker

Ganti `<URL-WORKER-ANDA>` dan `<ID-LAGU>` dengan ID lagu asli yang sudah diunggah ke Firestore:

1. **Uji respons crawler lewat terminal (`curl`)**:
   ```bash
   curl -i -A "WhatsApp/2.24.0" "https://<URL-WORKER-ANDA>/?lagu=<ID-LAGU>"
   ```
   Pastikan muncul HTTP `200 OK` beserta `<meta property="og:image" content="https://res.cloudinary.com/..." />`, `og:title`, `og:description`, `og:type`, dan `og:url`.
2. **Uji redirect browser manusia**:
   ```bash
   curl -I -A "Mozilla/5.0" "https://<URL-WORKER-ANDA>/?lagu=<ID-LAGU>"
   ```
   Pastikan muncul `HTTP/2 302` dengan header `location: https://limpodaeng554-collab.github.io/limpos-music-player/?lagu=<ID-LAGU>`.
3. **Uji langsung dengan crawler resmi**:
   - **Facebook Sharing Debugger**: https://developers.facebook.com/tools/debug/ (tempel URL Worker, lalu klik *Scrape Again* bila perlu).
   - **Telegram**: kirim URL Worker ke bot resmi `@WebpageBot` untuk menyegarkan & memverifikasi cache preview.
   - **WhatsApp**: tempel URL Worker di kolom chat WhatsApp (tunggu 1–2 detik hingga kartu gambar cover muncul sebelum menekan kirim).
