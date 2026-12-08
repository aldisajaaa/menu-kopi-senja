(function () {
  const { KONDISI, kodeKeKondisi, rekomendasi } = window.Rekomendasi;
  let MENU = window.MENU || []; // cadangan bila API tidak tersedia

  const LABEL = {
    cerah: { ikon: "☀️", teks: "Cerah" },
    berawan: { ikon: "⛅", teks: "Berawan" },
    hujan: { ikon: "🌧️", teks: "Hujan" },
    badai: { ikon: "⛈️", teks: "Badai petir" },
    berkabut: { ikon: "🌫️", teks: "Berkabut" },
  };
  const KATEGORI = { semua: "Semua", kopi: "Kopi", "non-kopi": "Non-kopi", makanan: "Makanan" };

  const rupiah = (n) => "Rp" + n.toLocaleString("id-ID");
  const $ = (id) => document.getElementById(id);

  function el(tag, attrs = {}, ...anak) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") e.className = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    for (const a of anak) e.append(a);
    return e;
  }

  // --- pilihan cuaca manual ---
  let kondisiAktif = null;
  function renderChips() {
    const wadah = $("chips");
    wadah.replaceChildren();
    for (const k of KONDISI) {
      const b = el("button", {
        type: "button", class: "chip", role: "radio",
        "aria-checked": String(k === kondisiAktif),
        onclick: () => pilih(k, null, "Dipilih manual."),
      }, `${LABEL[k].ikon} ${LABEL[k].teks}`);
      wadah.append(b);
    }
  }

  let suhuTerakhir = null;
  function pilih(kondisi, suhuC, catatan) {
    kondisiAktif = kondisi;
    suhuTerakhir = suhuC;
    renderChips();
    const suhuTeks = typeof suhuC === "number" ? ` · ${Math.round(suhuC)}°C` : "";
    $("status").textContent = `${LABEL[kondisi].ikon} ${LABEL[kondisi].teks}${suhuTeks}. ${catatan || ""}`.trim();
    tampilkanRekomendasi(kondisi, suhuC);
  }

  function tampilkanRekomendasi(kondisi, suhuC) {
    const hasil = rekomendasi(MENU, kondisi, suhuC);
    if (hasil.length === 0) { $("rekomendasi").hidden = true; return; }
    $("rekomendasi").hidden = false;
    $("ringkasan").textContent = `Cuaca ${LABEL[kondisi].teks.toLowerCase()}${
      typeof suhuC === "number" ? ` dengan suhu sekitar ${Math.round(suhuC)}°C` : ""
    } — ini pilihan kami:`;
    const ol = $("daftar-rek");
    ol.replaceChildren();
    hasil.forEach((m, i) => {
      ol.append(el("li", { class: "kartu" },
        el("span", { class: "nomor", "aria-hidden": "true" }, String(i + 1)),
        el("div", { class: "emoji", "aria-hidden": "true" }, m.emoji),
        el("h3", {}, m.nama),
        el("p", { class: "alasan" }, m.alasan),
        el("p", { class: "desk" }, m.deskripsi),
        el("p", { class: "harga" }, rupiah(m.harga)),
      ));
    });
    $("rekomendasi").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  // --- deteksi otomatis (geolokasi + Open-Meteo) ---
  function deteksi() {
    const status = $("status");
    const tombol = $("btn-deteksi");
    if (!navigator.geolocation) {
      status.textContent = "Browser ini tidak mendukung lokasi. Silakan pilih cuaca manual.";
      return;
    }
    tombol.disabled = true;
    status.textContent = "Mencari lokasimu…";
    navigator.geolocation.getCurrentPosition(async (pos) => {
      try {
        status.textContent = "Mengambil data cuaca…";
        const { latitude, longitude } = pos.coords;
        const url = "https://api.open-meteo.com/v1/forecast?latitude=" + latitude.toFixed(2) +
          "&longitude=" + longitude.toFixed(2) + "&current=temperature_2m,weather_code&timezone=auto";
        const res = await fetch(url);
        if (!res.ok) throw new Error("HTTP " + res.status);
        const data = await res.json();
        const cur = data && data.current;
        if (!cur || typeof cur.weather_code !== "number") throw new Error("Format data tidak dikenali");
        pilih(kodeKeKondisi(cur.weather_code), cur.temperature_2m, "Terdeteksi otomatis.");
      } catch (e) {
        status.textContent = "Gagal mengambil cuaca otomatis. Silakan pilih cuaca manual.";
      } finally {
        tombol.disabled = false;
      }
    }, () => {
      status.textContent = "Izin lokasi ditolak atau gagal. Silakan pilih cuaca manual.";
      tombol.disabled = false;
    }, { timeout: 10000, maximumAge: 10 * 60 * 1000 });
  }

  // --- daftar menu lengkap ---
  let filter = "semua";
  function renderFilter() {
    const w = $("filter");
    w.replaceChildren();
    for (const [k, t] of Object.entries(KATEGORI)) {
      w.append(el("button", {
        type: "button", class: "chip", "aria-pressed": String(k === filter),
        onclick: () => { filter = k; renderFilter(); renderMenu(); },
      }, t));
    }
  }
  function renderMenu() {
    const ul = $("daftar-menu");
    ul.replaceChildren();
    if (MENU.length === 0) { ul.append(el("li", { class: "baris" }, "Belum ada menu yang tersedia.")); return; }
    for (const m of MENU.filter((x) => filter === "semua" || x.kategori === filter)) {
      ul.append(el("li", { class: "baris" },
        el("span", { class: "emoji-kecil", "aria-hidden": "true" }, m.emoji),
        el("div", { class: "info" },
          el("strong", {}, m.nama),
          el("span", { class: "desk" }, m.deskripsi),
        ),
        el("span", { class: "harga" }, rupiah(m.harga)),
      ));
    }
  }

  $("btn-deteksi").addEventListener("click", deteksi);
  async function muatMenu() {
    try {
      const res = await fetch("/api/menu", { credentials: "same-origin" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      if (!Array.isArray(data.menu)) throw new Error("format");
      MENU = data.menu;
    } catch {
      // Dibuka tanpa server (file statis): pakai data dummy dari menu.js.
    }
    renderMenu();
    if (kondisiAktif) tampilkanRekomendasi(kondisiAktif, suhuTerakhir);
  }

  renderChips();
  renderFilter();
  renderMenu();
  muatMenu();
})();
