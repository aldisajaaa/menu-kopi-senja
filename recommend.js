// Logika rekomendasi: murni (tanpa DOM) supaya mudah diuji.
(function (root) {
  const KONDISI = ["cerah", "berawan", "hujan", "badai", "berkabut"];

  // Kode cuaca WMO (dipakai Open-Meteo) -> kondisi sederhana
  function kodeKeKondisi(code) {
    if (code === 0 || code === 1) return "cerah";
    if (code === 2 || code === 3) return "berawan";
    if (code === 45 || code === 48) return "berkabut";
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "hujan";
    if (code >= 71 && code <= 77) return "hujan";
    if (code === 85 || code === 86) return "hujan";
    if (code >= 95 && code <= 99) return "badai";
    return "berawan";
  }

  function skor(item, kondisi, suhuC) {
    let s = 0;
    if (item.cocok.includes(kondisi)) s += 5;
    // urutan kecocokan: kondisi yang disebut lebih awal dianggap lebih cocok
    const idx = item.cocok.indexOf(kondisi);
    if (idx === 0) s += 1;
    if (typeof suhuC === "number") {
      if (suhuC >= 30 && item.suhu === "dingin") s += 2;
      if (suhuC >= 30 && item.suhu === "panas") s -= 2;
      if (suhuC <= 24 && item.suhu === "panas") s += 2;
      if (suhuC <= 24 && item.suhu === "dingin") s -= 1;
    }
    s += item.populer / 10; // pemecah seri
    return s;
  }

  // Ambil 3 teratas; usahakan berbeda kategori agar bervariasi.
  function rekomendasi(menu, kondisi, suhuC, jumlah = 3) {
    const ranked = menu
      .map((item) => ({ item, skor: skor(item, kondisi, suhuC) }))
      .sort((a, b) => b.skor - a.skor || a.item.nama.localeCompare(b.item.nama));
    const hasil = [];
    const kategoriTerpakai = new Set();
    for (const r of ranked) {
      if (hasil.length === jumlah) break;
      if (!kategoriTerpakai.has(r.item.kategori)) {
        hasil.push(r.item);
        kategoriTerpakai.add(r.item.kategori);
      }
    }
    for (const r of ranked) {
      if (hasil.length === jumlah) break;
      if (!hasil.includes(r.item)) hasil.push(r.item);
    }
    return hasil;
  }

  const api = { KONDISI, kodeKeKondisi, skor, rekomendasi };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Rekomendasi = api;
})(typeof window !== "undefined" ? window : globalThis);
