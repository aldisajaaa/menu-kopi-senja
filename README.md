# Kedai Kopi Senja — Menu, Rekomendasi Cuaca & Login

Aplikasi web untuk menampilkan menu kedai dan **3 rekomendasi menu berdasarkan cuaca**,
dengan **login** yang terhubung ke database SQLite. Tanpa dependensi npm.

> Data menu, nama, deskripsi, dan harga di `public/menu.js` adalah **dummy**.

## Kebutuhan

Node.js **22.5 atau lebih baru** (memakai modul bawaan `node:sqlite`, yang di Node 22
masih berstatus eksperimental — itu sebabnya skrip memakai `--no-warnings`).

## Menjalankan di lokal

1. Buat user (kredensial tidak disimpan di repo; isi sendiri):

   ```bash
   SEED_USERNAME=namauser SEED_PASSWORD='passwordkuat' npm run seed
   ```

2. Jalankan server:

   ```bash
   npm start
   ```

3. Buka `http://localhost:3000`, klik **Masuk**.

Database dibuat otomatis di `data/kopisenja.db` (sudah di-`.gitignore`). Lokasi dan port
bisa diubah lewat env `DB_PATH` dan `PORT`. Menjalankan `npm run seed` lagi untuk username
yang sama akan mengganti passwordnya dan mencabut sesi lamanya.

## Login & keamanan

- Password disimpan sebagai hash **scrypt** dengan salt acak; bukan teks asli.
- Sesi: token acak 256-bit di cookie `HttpOnly` + `SameSite=Strict`; yang disimpan di database
  hanya hash SHA-256 token. Masa berlaku 7 hari; `Secure` aktif jika `NODE_ENV=production`.
- Pembatas percobaan: 5 login gagal per IP per 15 menit (disimpan di memori, hilang saat
  server restart, dan tidak memperhitungkan proxy di depan server).
- Hanya folder `public/` yang disajikan; `server.js`, `db.js`, dan `data/` tidak bisa diakses
  lewat HTTP.
- **Pakai password yang kuat** untuk penggunaan sungguhan, dan pasang HTTPS di depan server
  sebelum dipublikasikan.

## Endpoint

| Method | Path | Fungsi |
|--------|------|--------|
| GET | `/api/me` | User yang sedang login (atau `null`) |
| POST | `/api/login` | Body JSON `{username, password}` |
| POST | `/api/logout` | Akhiri sesi |

## Cara kerja rekomendasi

- **Cuaca otomatis**: tombol "Deteksi cuaca otomatis" meminta izin lokasi, lalu memanggil
  Open-Meteo (tanpa API key) untuk kode cuaca dan suhu. Koordinat (dibulatkan 2 desimal)
  hanya dikirim saat tombol ditekan.
- **Cuaca manual**: Cerah / Berawan / Hujan / Badai petir / Berkabut, selalu tersedia.
- **Skor** (`public/recommend.js`): menu yang tag `cocok`-nya memuat kondisi cuaca dapat skor
  tinggi; suhu ≥ 30°C mengutamakan menu dingin, ≤ 24°C mengutamakan menu panas. Tiga teratas
  diusahakan beda kategori.

## Struktur

| Path | Fungsi |
|------|--------|
| `server.js` | Server HTTP: file statis + API login |
| `db.js` | Koneksi SQLite, skema, hash password |
| `scripts/seed-user.js` | Membuat/memperbarui user |
| `public/` | Frontend: `index.html`, `style.css`, `app.js`, `auth.js`, `menu.js`, `recommend.js` |

## Status

Belum dideploy ke mana pun.
