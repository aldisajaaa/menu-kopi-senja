// Tes API: login/sesi, CRUD menu, validasi, dan keamanan file statis.
// Catatan: pembatas login dihitung per IP; tes di file ini sengaja memakai < 5 login gagal.
const { before, after, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { USERNAME, PASSWORD, mulai, kirim, masuk, mentahGet } = require("./helper");

let app, base;
before(async () => { app = await mulai(); base = app.base; });
after(async () => { await app.stop(); });

const menuValid = (o = {}) => ({ nama: "Kopi Uji", kategori: "kopi", suhu: "dingin", harga: 15000,
  emoji: "☕", deskripsi: "Uji", cocok: ["cerah"], populer: 5, alasan: "Uji", tersedia: true, ...o });

describe("file statis", () => {
  it("menyajikan halaman utama dan admin", async () => {
    for (const p of ["/", "/index.html", "/admin.html", "/app.js", "/style.css"]) {
      const r = await kirim(base, "GET", p);
      assert.equal(r.status, 200, p);
    }
    assert.match((await kirim(base, "GET", "/")).headers.get("content-type"), /text\/html/);
  });

  it("tidak membocorkan kode server, database, atau package.json", async () => {
    for (const p of ["/server.js", "/db.js", "/package.json", "/README.md", "/data/kopisenja.db", "/scripts/seed-user.js"]) {
      assert.equal((await kirim(base, "GET", p)).status, 404, p);
    }
  });

  it("menolak path traversal (mentah dan ter-encode)", async () => {
    for (const p of ["/../server.js", "/%2e%2e/server.js", "/..%2fserver.js", "/%2e%2e%2f%2e%2e%2fetc/passwd"]) {
      const kode = await mentahGet(app.port, p);
      assert.ok(kode === 403 || kode === 404 || kode === 400, `${p} -> ${kode}`);
    }
  });

  it("menolak metode selain GET/HEAD pada file statis", async () => {
    assert.equal((await kirim(base, "POST", "/index.html", { body: {} })).status, 405);
  });
});

describe("login dan sesi", () => {
  it("/api/me tanpa cookie -> user null", async () => {
    const r = await kirim(base, "GET", "/api/me");
    assert.equal(r.status, 200);
    assert.deepEqual(r.data, { user: null });
  });

  it("menolak kredensial salah dengan pesan yang sama untuk user tak ada dan password salah", async () => {
    const a = await kirim(base, "POST", "/api/login", { body: { username: USERNAME, password: "salah" } });
    const b = await kirim(base, "POST", "/api/login", { body: { username: "tidakada", password: "salah" } });
    assert.equal(a.status, 401);
    assert.equal(b.status, 401);
    assert.deepEqual(a.data, b.data);
    assert.ok(!a.headers.get("set-cookie"));
  });

  it("menolak body tidak valid: bukan JSON, tipe salah, field kosong/bukan string, terlalu panjang", async () => {
    const kasus = [
      { mentah: "bukan json", tipe: "application/json" },
      { mentah: "username=a&password=b", tipe: "application/x-www-form-urlencoded" },
      { body: {} },
      { body: { username: "", password: "" } },
      { body: { username: 123, password: ["x"] } },
      { body: { username: "a".repeat(65), password: "x" } },
      { body: { username: "a", password: "x".repeat(257) } },
    ];
    for (const k of kasus) {
      const r = await kirim(base, "POST", "/api/login", k);
      assert.equal(r.status, 400, JSON.stringify(k).slice(0, 60));
    }
  });

  it("login benar: cookie HttpOnly + SameSite=Strict, tanpa membocorkan hash", async () => {
    const r = await masuk(base);
    assert.equal(r.status, 200);
    assert.deepEqual(r.data, { user: { username: USERNAME } });
    const set = r.headers.get("set-cookie");
    assert.match(set, /senja_sid=[0-9a-f]{64}/);
    assert.match(set, /HttpOnly/i);
    assert.match(set, /SameSite=Strict/i);
    assert.ok(!r.teks.includes("scrypt"));
  });

  it("username tidak peka huruf besar/kecil", async () => {
    assert.equal((await masuk(base, USERNAME.toUpperCase())).status, 200);
  });

  it("sesi: /api/me mengenali cookie, logout mencabutnya", async () => {
    const { cookie } = await masuk(base);
    assert.deepEqual((await kirim(base, "GET", "/api/me", { cookie })).data, { user: { username: USERNAME } });
    const keluar = await kirim(base, "POST", "/api/logout", { cookie });
    assert.equal(keluar.status, 200);
    assert.match(keluar.headers.get("set-cookie"), /Max-Age=0/);
    assert.deepEqual((await kirim(base, "GET", "/api/me", { cookie })).data, { user: null });
  });

  it("cookie palsu atau sesi kedaluwarsa tidak diterima", async () => {
    assert.deepEqual((await kirim(base, "GET", "/api/me", { cookie: "senja_sid=" + "0".repeat(64) })).data, { user: null });
    const { cookie } = await masuk(base);
    app.db.prepare("UPDATE sessions SET expires_at = ?").run(Date.now() - 1000);
    assert.deepEqual((await kirim(base, "GET", "/api/me", { cookie })).data, { user: null });
  });

  it("di database: password tersimpan sebagai hash scrypt dan token sesi hanya sebagai hash", async () => {
    const { cookie } = await masuk(base);
    const token = cookie.split("=")[1];
    const u = app.db.prepare("SELECT password_hash FROM users WHERE username = ?").get(USERNAME);
    assert.match(u.password_hash, /^scrypt\$[0-9a-f]+\$[0-9a-f]+$/);
    assert.ok(!u.password_hash.includes(PASSWORD));
    const baris = app.db.prepare("SELECT token_hash FROM sessions").all();
    assert.ok(baris.length > 0);
    assert.ok(baris.every((b) => b.token_hash !== token && /^[0-9a-f]{64}$/.test(b.token_hash)));
  });
});

describe("menu publik", () => {
  it("terisi dari data awal (17 menu) dan hanya yang tersedia", async () => {
    const r = await kirim(base, "GET", "/api/menu");
    assert.equal(r.status, 200);
    assert.equal(r.data.menu.length, 17);
    assert.ok(r.data.menu.every((m) => m.tersedia === true && Array.isArray(m.cocok) && m.cocok.length > 0));
  });
});

describe("menu admin", () => {
  it("semua endpoint admin menolak tanpa login (401)", async () => {
    for (const [metode, jalur, body] of [["GET", "/api/admin/menu"], ["POST", "/api/admin/menu", menuValid()],
      ["PUT", "/api/admin/menu/1", { tersedia: false }], ["DELETE", "/api/admin/menu/1"]]) {
      assert.equal((await kirim(base, metode, jalur, { body })).status, 401, `${metode} ${jalur}`);
    }
    assert.equal((await kirim(base, "GET", "/api/menu")).data.menu.length >= 1, true);
  });

  it("cookie dari sesi yang sudah logout tidak bisa mengubah menu", async () => {
    const { cookie } = await masuk(base);
    await kirim(base, "POST", "/api/logout", { cookie });
    assert.equal((await kirim(base, "POST", "/api/admin/menu", { cookie, body: menuValid() })).status, 401);
  });

  it("menolak input tidak valid (400) dan tidak menyimpan apa pun", async () => {
    const { cookie } = await masuk(base);
    const sebelum = app.db.prepare("SELECT COUNT(*) n FROM menu").get().n;
    const buruk = [
      menuValid({ nama: "" }), menuValid({ nama: "   " }), menuValid({ nama: "x".repeat(81) }), menuValid({ nama: 5 }),
      menuValid({ kategori: "salah" }), menuValid({ suhu: "hangat" }),
      menuValid({ harga: -1 }), menuValid({ harga: 1.5 }), menuValid({ harga: "100" }), menuValid({ harga: 10_000_001 }),
      menuValid({ cocok: [] }), menuValid({ cocok: ["salju"] }), menuValid({ cocok: ["cerah", "cerah"] }), menuValid({ cocok: "cerah" }),
      menuValid({ populer: 0 }), menuValid({ populer: 11 }), menuValid({ populer: 2.5 }),
      menuValid({ tersedia: "ya" }), menuValid({ deskripsi: "x".repeat(201) }), menuValid({ alasan: "x".repeat(161) }),
      menuValid({ emoji: "x".repeat(17) }),
    ];
    for (const b of buruk) {
      const r = await kirim(base, "POST", "/api/admin/menu", { cookie, body: b });
      assert.equal(r.status, 400, JSON.stringify(b).slice(0, 80));
    }
    assert.equal((await kirim(base, "POST", "/api/admin/menu", { cookie, tipe: "text/plain", mentah: "{}" })).status, 400);
    assert.equal(app.db.prepare("SELECT COUNT(*) n FROM menu").get().n, sebelum);
  });

  it("alur lengkap: tambah, baca, ubah parsial, sembunyikan, tampilkan, hapus", async () => {
    const { cookie } = await masuk(base);

    const buat = await kirim(base, "POST", "/api/admin/menu", { cookie, body: menuValid({ nama: "  Kopi Alur  ", cocok: ["hujan", "cerah"] }) });
    assert.equal(buat.status, 201);
    const id = buat.data.menu.id;
    assert.equal(buat.data.menu.nama, "Kopi Alur"); // di-trim
    assert.deepEqual(buat.data.menu.cocok, ["hujan", "cerah"]); // urutan dipertahankan

    const publik = () => kirim(base, "GET", "/api/menu").then((r) => r.data.menu);
    assert.ok((await publik()).some((m) => m.id === id));

    const ubah = await kirim(base, "PUT", `/api/admin/menu/${id}`, { cookie, body: { harga: 22000 } });
    assert.equal(ubah.status, 200);
    assert.equal(ubah.data.menu.harga, 22000);
    assert.equal(ubah.data.menu.nama, "Kopi Alur"); // field lain tetap

    const sembunyi = await kirim(base, "PUT", `/api/admin/menu/${id}`, { cookie, body: { tersedia: false } });
    assert.equal(sembunyi.data.menu.tersedia, false);
    assert.ok(!(await publik()).some((m) => m.id === id), "tidak boleh tampil di publik");
    assert.ok((await kirim(base, "GET", "/api/admin/menu", { cookie })).data.menu.some((m) => m.id === id), "tetap tampil di admin");

    await kirim(base, "PUT", `/api/admin/menu/${id}`, { cookie, body: { tersedia: true } });
    assert.ok((await publik()).some((m) => m.id === id));

    assert.equal((await kirim(base, "PUT", `/api/admin/menu/${id}`, { cookie, body: { harga: -5 } })).status, 400);
    assert.equal((await kirim(base, "GET", "/api/admin/menu", { cookie })).data.menu.find((m) => m.id === id).harga, 22000);

    assert.equal((await kirim(base, "DELETE", `/api/admin/menu/${id}`, { cookie })).status, 200);
    assert.ok(!(await publik()).some((m) => m.id === id));
    assert.equal((await kirim(base, "DELETE", `/api/admin/menu/${id}`, { cookie })).status, 404);
  });

  it("id tidak ada -> 404; id bukan angka -> tidak cocok route (404)", async () => {
    const { cookie } = await masuk(base);
    assert.equal((await kirim(base, "PUT", "/api/admin/menu/999999", { cookie, body: { harga: 1 } })).status, 404);
    assert.equal((await kirim(base, "DELETE", "/api/admin/menu/999999", { cookie })).status, 404);
    assert.equal((await kirim(base, "GET", "/api/admin/menu/abc", { cookie })).status, 404);
  });

  it("karakter HTML disimpan apa adanya sebagai data (frontend memakai textContent)", async () => {
    const { cookie } = await masuk(base);
    const r = await kirim(base, "POST", "/api/admin/menu", { cookie, body: menuValid({ nama: "<img src=x onerror=alert(1)>" }) });
    assert.equal(r.status, 201);
    assert.equal(r.data.menu.nama, "<img src=x onerror=alert(1)>");
    await kirim(base, "DELETE", `/api/admin/menu/${r.data.menu.id}`, { cookie });
  });
});

describe("endpoint lain", () => {
  it("jalur /api tak dikenal -> 404 JSON", async () => {
    const r = await kirim(base, "GET", "/api/tidak-ada");
    assert.equal(r.status, 404);
    assert.ok(r.data && r.data.error);
  });
});
