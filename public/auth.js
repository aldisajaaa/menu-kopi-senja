(function () {
  const $ = (id) => document.getElementById(id);
  const dlg = $("dlg-login");

  function tampil(user) {
    $("akun-info").textContent = user ? `Masuk sebagai ${user.username}` : "";
    $("btn-masuk").hidden = !!user;
    $("btn-keluar").hidden = !user;
    $("link-admin").hidden = !user;
  }

  async function panggil(path, opsi) {
    const res = await fetch(path, { credentials: "same-origin", ...opsi });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  }

  async function muatSesi() {
    try {
      const { data } = await panggil("/api/me");
      tampil(data.user || null);
    } catch {
      // Server login tidak tersedia (mis. halaman dibuka sebagai file statis): sembunyikan fitur akun.
      document.querySelector(".akun").hidden = true;
    }
  }

  $("btn-masuk").addEventListener("click", () => {
    $("login-error").textContent = "";
    $("form-login").reset();
    dlg.showModal();
    $("in-username").focus();
  });
  $("btn-batal").addEventListener("click", () => dlg.close());

  $("form-login").addEventListener("submit", async (e) => {
    e.preventDefault();
    const kirim = $("btn-kirim");
    kirim.disabled = true;
    $("login-error").textContent = "";
    try {
      const { ok, data } = await panggil("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: $("in-username").value, password: $("in-password").value }),
      });
      if (!ok) { $("login-error").textContent = data.error || "Gagal masuk."; return; }
      $("in-password").value = "";
      tampil(data.user);
      dlg.close();
    } catch {
      $("login-error").textContent = "Tidak bisa terhubung ke server.";
    } finally {
      kirim.disabled = false;
    }
  });

  $("btn-keluar").addEventListener("click", async () => {
    try { await panggil("/api/logout", { method: "POST" }); } catch { /* abaikan */ }
    tampil(null);
  });

  muatSesi();
})();
