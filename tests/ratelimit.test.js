// Pembatas login dipisah ke file sendiri: statusnya di memori per proses, jadi tidak
// boleh bercampur dengan tes lain yang juga login dari IP yang sama.
const { before, after, test } = require("node:test");
const assert = require("node:assert/strict");
const { USERNAME, PASSWORD, mulai, kirim, masuk } = require("./helper");

let app;
before(async () => { app = await mulai(); });
after(async () => { await app.stop(); });

test("5 login gagal diperbolehkan, ke-6 diblokir (429) — bahkan dengan password benar", async () => {
  for (let i = 0; i < 5; i++) {
    const r = await kirim(app.base, "POST", "/api/login", { body: { username: USERNAME, password: "salah" + i } });
    assert.equal(r.status, 401, `percobaan ${i + 1}`);
  }
  const ke6 = await kirim(app.base, "POST", "/api/login", { body: { username: USERNAME, password: "salah" } });
  assert.equal(ke6.status, 429);
  const benar = await masuk(app.base);
  assert.equal(benar.status, 429, "terkunci berlaku juga untuk password benar");
  assert.ok(!benar.headers.get("set-cookie"));
});
