// Tes logika rekomendasi dan integritas data menu dummy (tanpa server/database).
const test = require("node:test");
const assert = require("node:assert/strict");
const MENU = require("../public/menu.js");
const { KONDISI, kodeKeKondisi, rekomendasi } = require("../public/recommend.js");

const item = (o) => ({ id: "x", nama: "X", kategori: "kopi", suhu: "panas", harga: 1, emoji: "", deskripsi: "",
  cocok: ["hujan"], populer: 5, alasan: "", ...o });

test("kodeKeKondisi: memetakan kode cuaca WMO", () => {
  const tabel = {
    0: "cerah", 1: "cerah", 2: "berawan", 3: "berawan", 45: "berkabut", 48: "berkabut",
    51: "hujan", 55: "hujan", 61: "hujan", 65: "hujan", 67: "hujan", 80: "hujan", 82: "hujan",
    71: "hujan", 77: "hujan", 85: "hujan", 95: "badai", 96: "badai", 99: "badai",
  };
  for (const [kode, harapan] of Object.entries(tabel)) {
    assert.equal(kodeKeKondisi(Number(kode)), harapan, `kode ${kode}`);
  }
});

test("kodeKeKondisi: kode tak dikenal jatuh ke 'berawan'", () => {
  assert.equal(kodeKeKondisi(-1), "berawan");
  assert.equal(kodeKeKondisi(999), "berawan");
});

test("data menu dummy: id unik dan field valid", () => {
  const ids = new Set();
  for (const m of MENU) {
    assert.ok(!ids.has(m.id), `id ganda: ${m.id}`);
    ids.add(m.id);
    assert.ok(m.nama && m.nama.length <= 80, `nama: ${m.id}`);
    assert.ok(["kopi", "non-kopi", "makanan"].includes(m.kategori), `kategori: ${m.id}`);
    assert.ok(["panas", "dingin"].includes(m.suhu), `suhu: ${m.id}`);
    assert.ok(Number.isInteger(m.harga) && m.harga > 0, `harga: ${m.id}`);
    assert.ok(Number.isInteger(m.populer) && m.populer >= 1 && m.populer <= 10, `populer: ${m.id}`);
    assert.ok(m.cocok.length > 0 && m.cocok.every((k) => KONDISI.includes(k)), `cocok: ${m.id}`);
    assert.equal(new Set(m.cocok).size, m.cocok.length, `cocok duplikat: ${m.id}`);
  }
});

test("setiap kondisi cuaca punya minimal 3 menu yang cocok di data dummy", () => {
  for (const k of KONDISI) {
    assert.ok(MENU.filter((m) => m.cocok.includes(k)).length >= 3, `kurang menu untuk ${k}`);
  }
});

test("rekomendasi: selalu 3 menu unik untuk tiap kondisi (suhu diketahui atau tidak)", () => {
  for (const k of KONDISI) {
    for (const suhu of [undefined, 20, 27, 34]) {
      const hasil = rekomendasi(MENU, k, suhu);
      assert.equal(hasil.length, 3, `${k} @ ${suhu}`);
      assert.equal(new Set(hasil.map((m) => m.id)).size, 3, `unik ${k} @ ${suhu}`);
    }
  }
});

test("rekomendasi: kategori berbeda bila memungkinkan", () => {
  for (const k of KONDISI) {
    const kategori = new Set(rekomendasi(MENU, k).map((m) => m.kategori));
    assert.equal(kategori.size, 3, `kategori ${k}`);
  }
});

test("rekomendasi: menu yang tidak cocok dengan cuaca tidak mengalahkan yang cocok", () => {
  const cocok = item({ id: "a", cocok: ["hujan"], populer: 1 });
  const tidak = item({ id: "b", cocok: ["cerah"], populer: 10 });
  assert.equal(rekomendasi([tidak, cocok], "hujan", undefined, 1)[0].id, "a");
});

test("rekomendasi: suhu panas (>=30) mengutamakan menu dingin; suhu dingin (<=24) menu panas", () => {
  const panas = item({ id: "p", suhu: "panas", cocok: ["cerah"] });
  const dingin = item({ id: "d", suhu: "dingin", cocok: ["cerah"] });
  assert.equal(rekomendasi([panas, dingin], "cerah", 34, 1)[0].id, "d");
  assert.equal(rekomendasi([panas, dingin], "cerah", 20, 1)[0].id, "p");
});

test("rekomendasi: deterministik (hasil sama untuk input sama)", () => {
  const a = rekomendasi(MENU, "hujan", 25).map((m) => m.id);
  const b = rekomendasi(MENU, "hujan", 25).map((m) => m.id);
  assert.deepEqual(a, b);
});

test("rekomendasi: tidak mengubah array menu asli", () => {
  const salinan = MENU.map((m) => m.id);
  rekomendasi(MENU, "cerah", 33);
  assert.deepEqual(MENU.map((m) => m.id), salinan);
});

test("rekomendasi: menu kurang dari 3 atau kosong tidak error", () => {
  assert.deepEqual(rekomendasi([], "hujan"), []);
  assert.equal(rekomendasi([item({ id: "1" }), item({ id: "2" })], "hujan").length, 2);
});
