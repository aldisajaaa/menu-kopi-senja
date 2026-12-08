(function () {
  const $ = (id) => document.getElementById(id);
  const KONDISI = { cerah: "☀️ Cerah", berawan: "⛅ Berawan", hujan: "🌧️ Hujan", badai: "⛈️ Badai petir", berkabut: "🌫️ Berkabut" };
  const rupiah = (n) => "Rp" + n.toLocaleString("id-ID");

  let daftar = [];
  let sedangEdit = null; // id menu yang diedit, null = tambah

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

  async function panggil(path, opsi = {}) {
    const headers = opsi.body ? { "Content-Type": "application/json" } : {};
    const res = await fetch(path, { credentials: "same-origin", headers, ...opsi });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  }

  function pesan(teks) { $("pesan").textContent = teks || ""; }

  function tampilArea(user) {
    $("area-login").hidden = !!user;
    $("area-admin").hidden = !user;
    $("btn-keluar").hidden = !user;
    $("akun-info").textContent = user ? `Masuk sebagai ${user.username}` : "";
  }

  async function muatSesi() {
    try {
      const { data } = await panggil("/api/me");
      tampilArea(data.user || null);
      if (data.user) await muatMenu();
    } catch {
      $("area-login").hidden = false;
      $("login-error").textContent = "Tidak bisa terhubung ke server.";
    }
  }

  async function muatMenu() {
    const { ok, status, data } = await panggil("/api/admin/menu");
    if (status === 401) { tampilArea(null); return; }
    if (!ok) { pesan("Gagal memuat menu."); return; }
    daftar = data.menu;
    render();
  }

  function render() {
    const tb = $("isi-tabel");
    tb.replaceChildren();
    if (daftar.length === 0) {
      tb.append(el("tr", {}, el("td", { colspan: "5" }, "Belum ada menu. Klik “Tambah menu”.")));
      return;
    }
    for (const m of daftar) {
      const cek = el("input", { type: "checkbox", "aria-label": `Tersedia: ${m.nama}`, onchange: (e) => ubahTersedia(m, e.target) });
      cek.checked = m.tersedia;
      tb.append(el("tr", { class: m.tersedia ? "" : "nonaktif" },
        el("td", {}, `${m.emoji} ${m.nama}`.trim()),
        el("td", {}, `${m.kategori} · ${m.suhu}`),
        el("td", {}, rupiah(m.harga)),
        el("td", {}, cek),
        el("td", { class: "aksi" },
          el("button", { type: "button", class: "chip", onclick: () => bukaForm(m) }, "Ubah"),
          el("button", { type: "button", class: "chip bahaya", onclick: () => hapus(m) }, "Hapus"),
        ),
      ));
    }
  }

  async function ubahTersedia(m, cek) {
    cek.disabled = true;
    const { ok, data } = await panggil(`/api/admin/menu/${m.id}`, { method: "PUT", body: JSON.stringify({ tersedia: cek.checked }) });
    if (ok) { Object.assign(m, data.menu); pesan(`“${m.nama}” ${m.tersedia ? "ditampilkan" : "disembunyikan"}.`); }
    else { cek.checked = !cek.checked; pesan(data.error || "Gagal mengubah."); }
    render();
  }

  async function hapus(m) {
    if (!confirm(`Hapus “${m.nama}” secara permanen? Untuk sementara, lebih aman matikan “Tersedia”.`)) return;
    const { ok, data } = await panggil(`/api/admin/menu/${m.id}`, { method: "DELETE" });
    if (ok) { daftar = daftar.filter((x) => x.id !== m.id); pesan(`“${m.nama}” dihapus.`); render(); }
    else pesan(data.error || "Gagal menghapus.");
  }

  // --- form tambah / ubah ---
  function renderCocok(terpilih) {
    const w = $("f-cocok");
    w.replaceChildren();
    for (const [k, t] of Object.entries(KONDISI)) {
      const cb = el("input", { type: "checkbox", value: k });
      cb.checked = terpilih.includes(k);
      w.append(el("label", { class: "chip cek" }, cb, " " + t));
    }
  }

  function bukaForm(m) {
    sedangEdit = m ? m.id : null;
    $("judul-form").textContent = m ? "Ubah menu" : "Tambah menu";
    $("form-error").textContent = "";
    $("f-nama").value = m ? m.nama : "";
    $("f-kategori").value = m ? m.kategori : "kopi";
    $("f-suhu").value = m ? m.suhu : "panas";
    $("f-harga").value = m ? m.harga : "";
    $("f-emoji").value = m ? m.emoji : "";
    $("f-deskripsi").value = m ? m.deskripsi : "";
    $("f-alasan").value = m ? m.alasan : "";
    $("f-populer").value = m ? m.populer : 5;
    $("f-tersedia").checked = m ? m.tersedia : true;
    renderCocok(m ? m.cocok : []);
    $("dlg-menu").showModal();
    $("f-nama").focus();
  }

  $("btn-tambah").addEventListener("click", () => bukaForm(null));
  $("btn-batal-menu").addEventListener("click", () => $("dlg-menu").close());

  $("form-menu").addEventListener("submit", async (e) => {
    e.preventDefault();
    const tombol = $("btn-simpan");
    tombol.disabled = true;
    $("form-error").textContent = "";
    const cocokDipilih = [...$("f-cocok").querySelectorAll("input:checked")].map((i) => i.value);
    // Pertahankan urutan lama untuk kondisi yang sudah ada (urutan pertama = paling cocok).
    const lama = sedangEdit ? daftar.find((x) => x.id === sedangEdit).cocok : [];
    const cocok = [...lama.filter((k) => cocokDipilih.includes(k)), ...cocokDipilih.filter((k) => !lama.includes(k))];
    const payload = {
      nama: $("f-nama").value, kategori: $("f-kategori").value, suhu: $("f-suhu").value,
      harga: Number($("f-harga").value), emoji: $("f-emoji").value, deskripsi: $("f-deskripsi").value,
      alasan: $("f-alasan").value, populer: Number($("f-populer").value), tersedia: $("f-tersedia").checked, cocok,
    };
    try {
      const url = sedangEdit ? `/api/admin/menu/${sedangEdit}` : "/api/admin/menu";
      const { ok, status, data } = await panggil(url, { method: sedangEdit ? "PUT" : "POST", body: JSON.stringify(payload) });
      if (status === 401) { $("dlg-menu").close(); tampilArea(null); return; }
      if (!ok) { $("form-error").textContent = data.error || "Gagal menyimpan."; return; }
      $("dlg-menu").close();
      pesan(`“${data.menu.nama}” tersimpan.`);
      await muatMenu();
    } catch {
      $("form-error").textContent = "Tidak bisa terhubung ke server.";
    } finally {
      tombol.disabled = false;
    }
  });

  // --- login & logout ---
  $("form-login").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("login-error").textContent = "";
    try {
      const { ok, data } = await panggil("/api/login", {
        method: "POST", body: JSON.stringify({ username: $("in-username").value, password: $("in-password").value }),
      });
      if (!ok) { $("login-error").textContent = data.error || "Gagal masuk."; return; }
      $("in-password").value = "";
      tampilArea(data.user);
      await muatMenu();
    } catch {
      $("login-error").textContent = "Tidak bisa terhubung ke server.";
    }
  });

  $("btn-keluar").addEventListener("click", async () => {
    try { await panggil("/api/logout", { method: "POST" }); } catch { /* abaikan */ }
    daftar = [];
    tampilArea(null);
  });

  muatSesi();
})();
