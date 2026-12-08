// Helper tes: database sementara + server pada port acak. Pakai SEBELUM require("../server").
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kopisenja-test-"));
process.env.DB_PATH = path.join(dir, "test.db");

const USERNAME = "penguji";
const PASSWORD = "pass-uji-123";

async function mulai() {
  const { db, hashPassword } = require("../db");
  db.prepare("INSERT INTO users (username, password_hash) VALUES (?, ?)").run(USERNAME, hashPassword(PASSWORD));
  const server = require("../server");
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const stop = async () => {
    await new Promise((r) => server.close(r));
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  };
  return { db, base, port: server.address().port, stop };
}

// JSON helper dengan cookie opsional.
async function kirim(base, metode, jalur, { body, cookie, tipe = "application/json", mentah } = {}) {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined || mentah !== undefined) headers["Content-Type"] = tipe;
  const res = await fetch(base + jalur, {
    method: metode, headers, redirect: "manual",
    body: mentah !== undefined ? mentah : body !== undefined ? JSON.stringify(body) : undefined,
  });
  const teks = await res.text();
  let data = null;
  try { data = JSON.parse(teks); } catch { /* bukan JSON */ }
  return { status: res.status, headers: res.headers, data, teks };
}

async function masuk(base, username = USERNAME, password = PASSWORD) {
  const r = await kirim(base, "POST", "/api/login", { body: { username, password } });
  const set = r.headers.get("set-cookie") || "";
  return { ...r, cookie: set.split(";")[0] };
}

// Permintaan HTTP mentah agar path tidak dinormalisasi (fetch/URL membuang "..").
function mentahGet(port, jalur) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, path: jalur, method: "GET" }, (res) => {
      res.resume();
      res.on("end", () => resolve(res.statusCode));
    });
    req.on("error", reject);
    req.end();
  });
}

module.exports = { USERNAME, PASSWORD, mulai, kirim, masuk, mentahGet };
