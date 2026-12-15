# Spesifikasi Keamanan Firestore — LIMPO'S MUSIC PLAYER

## 1. Data Invariants (Invarian Data)

1. **Public Non-PII Catalog**: Koleksi `/catalog_tracks/{trackId}` hanya menyimpan metadata lagu publik (`visibility == 'public'`) dan UID pembuat (`createdByUid`). Tidak ada PII (`email`, nomor telepon, atau alamat) yang boleh disimpan di `/catalog_tracks`.
2. **Verified Admin Only Writes**: Hanya Bootstrap Admin (`limpodaeng554@gmail.com` dengan `email_verified == true`) atau pengguna terverifikasi yang tercatat di `/admins/$(request.auth.uid)` yang dapat membuat, memperbarui, atau menghapus dokumen di `/catalog_tracks/{trackId}`.
3. **Strict PII Isolation for Admins**: Koleksi `/admins/{uid}` berisi `email` (PII). Operasi `list` diblokir total (`allow list: if false`), dan `get` hanya diizinkan untuk `isOwner(uid)` yang terverifikasi atau `isBootstrapAdmin()`. Hanya `isBootstrapAdmin()` yang dapat menulis `/admins/{uid}` (mencegah self-assigned privilege escalation).
4. **Path & ID Integrity**: Semua ID dokumen (`trackId`, `uid`) divalidasi dengan `isValidId()`, maksimal 128 karakter alfanumerik/`_`/`-`, dan `incoming().id == trackId` pada `/catalog_tracks/{trackId}`.
5. **Immutable Audit & Safe URLs**: `createdByUid` dan `createdAt` tidak dapat diubah saat `update`. `createdAt == request.time` pada `create` dan `updatedAt == request.time` pada `create` maupun `update`. `audioUrl` dan `cover` harus berada dalam batas ukuran (1..1000 karakter) dan cocok dengan jalur relatif aman (`music/...` atau `covers/...`) atau URL `https://`.
6. **Scoped List Enforcement**: `allow list` pada `/catalog_tracks` mewajibkan `resource.data.visibility == 'public'` agar tidak ada pembacaan tanpa kondisi.
7. **Public Branding Single-Doc Gate**: `/site_settings/{settingId}` hanya mengizinkan `get` pada dokumen `'branding'` (`list` diblokir total), berisi data non-PII (nama situs, banner, ikon, preferensi tampilan), dan hanya dapat ditulis/diubah/direset oleh Administrator terverifikasi dengan stempel waktu `request.time` dan validasi URL aman.
8. **Atomic Play Counter Increment Only**: Pembaruan publik tanpa login pada `/catalog_tracks/{trackId}` hanya diperbolehkan untuk menambah `playCount` tepat sebesar `+1` (`affectedKeys().hasOnly(['playCount'])`), tanpa dapat mengubah field lain atau mengurangi/memalsukan angka lonjakan.

## 2. The "Dirty Dozen" Payloads (12 Uji Penetrasi Keamanan)

Semua payload berikut **HARUS** mengembalikan `PERMISSION_DENIED`:

1. **Unauthenticated Create on CatalogTrack**: Pengunjung anonim (belum login) mencoba `setDoc` ke `/catalog_tracks/hack-001`.
2. **Non-Admin Verified User Create**: Pengguna yang login dengan email lain (bukan `limpodaeng554@gmail.com` dan tidak ada di `/admins`) mencoba membuat lagu di `/catalog_tracks/unauth-001`.
3. **Unverified Admin Email Spoof**: Token dengan `email: "limpodaeng554@gmail.com"` tetapi `email_verified: false` mencoba membuat lagu di `/catalog_tracks/spoof-001`.
4. **Self-Assigned Admin Escalation**: Pengguna biasa mencoba membuat dokumen `/admins/{myUid}` dengan `role: "admin"` untuk menaikkan hak akses dirinya sendiri.
5. **Shadow / Ghost Field Injection**: Admin mencoba menyisipkan field liar `isSponsoredSecret: true` saat membuat atau memperbarui dokumen `/catalog_tracks/limpo-101`.
6. **Identity Spoofing on Create**: Admin mencoba menetapkan `createdByUid: "uid-orang-lain"` yang berbeda dari `request.auth.uid`.
7. **Immutable Field Tampering on Update**: Admin mencoba mengubah `createdAt` atau `createdByUid` saat memperbarui lagu yang sudah ada.
8. **Timestamp Forgery (Client Time)**: Admin mencoba mengirim `createdAt` dengan stempel waktu buatan klien bukan `serverTimestamp()` (`request.time`).
9. **ID Poisoning / Path Mismatch**: Admin mencoba menulis dokumen ke `/catalog_tracks/id-a` dengan payload `id: "id-b"` atau ID sepanjang 200+ karakter / karakter ilegal (`../admin`).
10. **XSS / Unsafe Protocol URL Injection**: Admin mencoba mengisi `audioUrl: "javascript:alert(1)"` atau `cover: "data:text/html,<script>..."`.
11. **Denial-of-Wallet Oversized String**: Admin mencoba mengirim `title` sepanjang 5.000 karakter (> batas 200 karakter) atau `duration: -10`.
12. **PII Blanket Read on `/admins`**: Pengguna terautentikasi non-admin mencoba membaca `/admins/{adminUid}` atau melakukan query `list` pada `/admins`.
