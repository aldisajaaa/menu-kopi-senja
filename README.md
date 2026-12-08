# Kedai Kopi Senja — Menu, Rekomendasi Cuaca & Login

Aplikasi web untuk menampilkan menu kedai dan **3 rekomendasi menu berdasarkan cuaca**,
dengan **login** yang terhubung ke database SQLite. Tanpa dependensi npm.

> Data menu, nama, deskripsi, dan harga adalah **dummy**. Saat database pertama kali dibuat,
> tabel `menu` diisi otomatis dari `public/menu.js`; setelah itu menu dikelola lewat halaman admin
> dan `menu.js` hanya berfungsi sebagai data awal serta cadangan jika halaman dibuka tanpa server.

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

3. Buka `http://localhost:3000`, klik **Masuk**, lalu **Kelola menu** (atau buka `/admin.html`).

Database dibuat otomatis di `data/kopisenja.db` (sudah di-`.gitignore`). Lokasi dan port
bisa diubah lewat env `DB_PATH` dan `PORT`. Menjalankan `npm run seed` lagi untuk username
yang sama akan mengganti passwordnya dan mencabut sesi lamanya.

## Mengelola menu (admin)

Setelah login, halaman `/admin.html` memungkinkan:

- **Tambah / ubah** menu (nama, kategori, panas/dingin, harga, emoji, deskripsi, cuaca yang cocok,
  alasan rekomendasi, popularitas 1–10).
- **Sembunyikan / tampilkan** menu lewat kotak centang "Tersedia" (mis. saat stok habis).
  Menu yang disembunyikan tidak tampil di daftar publik dan tidak ikut direkomendasikan.
- **Hapus** menu secara permanen (ada konfirmasi).

Semua input divalidasi di server (kategori, harga bilangan bulat, kondisi cuaca yang dikenal, dll.).
Semua user yang login saat ini punya hak admin yang sama; belum ada peran terpisah.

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
| GET | `/api/menu` | Daftar menu yang tersedia (publik) |
| GET | `/api/admin/menu` | Semua menu termasuk yang disembunyikan (wajib login) |
| POST | `/api/admin/menu` | Tambah menu (wajib login, body JSON) |
| PUT | `/api/admin/menu/:id` | Ubah menu; boleh parsial, mis. `{"tersedia": false}` (wajib login) |
| DELETE | `/api/admin/menu/:id` | Hapus menu (wajib login) |

## Cara kerja rekomendasi

- **Cuaca otomatis**: tombol "Deteksi cuaca otomatis" meminta izin lokasi, lalu memanggil
  Open-Meteo (tanpa API key) untuk kode cuaca dan suhu. Koordinat (dibulatkan 2 desimal)
  hanya dikirim saat tombol ditekan.
- **Cuaca manual**: Cerah / Berawan / Hujan / Badai petir / Berkabut, selalu tersedia.
- **Skor** (`public/recommend.js`): menu yang tag `cocok`-nya memuat kondisi cuaca dapat skor
  tinggi; suhu ≥ 30°C mengutamakan menu dingin, ≤ 24°C mengutamakan menu panas. Tiga teratas
  diusahakan beda kategori.

## Tes otomatis

```bash
npm test
```

Memakai test runner bawaan Node (`node:test`), tanpa dependensi. Setiap tes memakai database
sementara dan port acak, jadi tidak menyentuh `data/kopisenja.db`. Cakupan:

- `tests/recommend.test.js` — pemetaan kode cuaca, aturan skor, variasi kategori, integritas data dummy.
- `tests/api.test.js` — login/logout/sesi, penyimpanan hash, CRUD menu, validasi input,
  endpoint admin wajib login, dan file server tidak bisa diakses lewat HTTP.
- `tests/ratelimit.test.js` — pembatas percobaan login.

Belum tercakup: antarmuka di browser (tombol, dialog, halaman admin) dan panggilan ke Open-Meteo asli.
Workflow GitHub Actions (`.github/workflows/test.yml`) menjalankan `npm test` di Node 22.

## Struktur

| Path | Fungsi |
|------|--------|
| `server.js` | Server HTTP: file statis + API login |
| `db.js` | Koneksi SQLite, skema (users, sessions, menu), pengisian awal menu, hash password |
| `scripts/seed-user.js` | Membuat/memperbarui user |
| `tests/` | Tes otomatis (`npm test`) |
| `public/` | Frontend: `index.html`, `style.css`, `app.js`, `auth.js`, `admin.html`, `admin.js`, `menu.js`, `recommend.js` |

## Status

Belum dideploy ke mana pun.
