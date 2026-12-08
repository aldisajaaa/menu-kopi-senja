# Kedai Kopi Senja — Menu & Rekomendasi Cuaca

Aplikasi web statis (HTML + CSS + JavaScript, tanpa build, tanpa dependensi) yang
menampilkan menu kedai dan **3 rekomendasi menu berdasarkan cuaca**.

> Semua data menu, nama, deskripsi, dan harga di `menu.js` adalah **dummy**.
> Ganti isinya dengan menu asli kapan saja; strukturnya dijelaskan di bagian atas file itu.

## Menjalankan di lokal

```bash
cd menu-kopi-senja
python3 -m http.server 8000
# buka http://localhost:8000
```

Membuka `index.html` langsung dari file juga bisa, tetapi deteksi lokasi
biasanya butuh `localhost` atau HTTPS.

## Cara kerja

- **Cuaca otomatis**: tombol "Deteksi cuaca otomatis" meminta izin lokasi, lalu memanggil
  API Open-Meteo (tanpa API key) untuk kode cuaca dan suhu. Koordinat (dibulatkan 2 desimal)
  hanya dikirim saat tombol ditekan.
- **Cuaca manual**: pilih Cerah / Berawan / Hujan / Badai petir / Berkabut. Selalu tersedia
  sebagai cadangan jika izin lokasi ditolak atau jaringan gagal.
- **Skor rekomendasi** (`recommend.js`): menu yang tag `cocok`-nya memuat kondisi cuaca mendapat
  skor tinggi; jika suhu diketahui, suhu ≥ 30°C mengutamakan menu dingin dan suhu ≤ 24°C
  mengutamakan menu panas. Hasilnya diambil 3 teratas dengan upaya berbeda kategori
  (kopi / non-kopi / makanan).

## Struktur

| File | Fungsi |
|------|--------|
| `index.html` | Halaman |
| `style.css` | Tampilan |
| `menu.js` | Data menu dummy |
| `recommend.js` | Logika pemetaan cuaca dan skor (tanpa DOM) |
| `app.js` | Antarmuka, geolokasi, pemanggilan API cuaca |

## Status

Belum dideploy ke mana pun.
