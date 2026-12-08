// Server HTTP tanpa dependensi: file statis dari ./public + API login.
const http = require("node:http");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { db, verifyPassword, DUMMY_HASH, sha256 } = require("./db");

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, "public");
const COOKIE = "senja_sid";
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const SECURE = process.env.NODE_ENV === "production" ? "; Secure" : "";

const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".ico": "image/x-icon",
};

// Pembatas percobaan login per IP: 5 gagal / 15 menit (dalam memori).
const gagal = new Map();
const BATAS = 5, JENDELA = 15 * 60 * 1000;
function terkunci(ip) {
  const g = gagal.get(ip);
  if (!g) return false;
  if (Date.now() - g.mulai > JENDELA) { gagal.delete(ip); return false; }
  return g.n >= BATAS;
}
function catatGagal(ip) {
  const g = gagal.get(ip);
  if (!g || Date.now() - g.mulai > JENDELA) gagal.set(ip, { n: 1, mulai: Date.now() });
  else g.n++;
}

function kirimJson(res, status, obj, headers = {}) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers });
  res.end(JSON.stringify(obj));
}

function ambilCookie(req) {
  for (const bagian of (req.headers.cookie || "").split(";")) {
    const [k, ...v] = bagian.trim().split("=");
    if (k === COOKIE) return v.join("=");
  }
  return null;
}

function userDariSesi(req) {
  const token = ambilCookie(req);
  if (!token) return null;
  return db.prepare(
    `SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`
  ).get(sha256(token), Date.now()) || null;
}

function bacaJson(req) {
  return new Promise((resolve, reject) => {
    if (!(req.headers["content-type"] || "").startsWith("application/json")) return reject(new Error("tipe"));
    let data = "";
    req.on("data", (c) => { data += c; if (data.length > 4096) { reject(new Error("besar")); req.destroy(); } });
    req.on("end", () => { try { resolve(JSON.parse(data || "{}")); } catch { reject(new Error("json")); } });
    req.on("error", reject);
  });
}

async function api(req, res, url) {
  const ip = req.socket.remoteAddress || "?";

  if (url === "/api/me" && req.method === "GET") {
    const u = userDariSesi(req);
    return kirimJson(res, 200, { user: u ? { username: u.username } : null });
  }

  if (url === "/api/login" && req.method === "POST") {
    if (terkunci(ip)) return kirimJson(res, 429, { error: "Terlalu banyak percobaan. Coba lagi nanti." });
    let body;
    try { body = await bacaJson(req); } catch { return kirimJson(res, 400, { error: "Permintaan tidak valid." }); }
    const username = typeof body.username === "string" ? body.username.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!username || !password || username.length > 64 || password.length > 256)
      return kirimJson(res, 400, { error: "Username dan password wajib diisi." });

    const user = db.prepare("SELECT id, username, password_hash FROM users WHERE username = ?").get(username);
    const cocok = verifyPassword(password, user ? user.password_hash : DUMMY_HASH);
    if (!user || !cocok) { catatGagal(ip); return kirimJson(res, 401, { error: "Username atau password salah." }); }

    gagal.delete(ip);
    const token = crypto.randomBytes(32).toString("hex");
    db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(Date.now());
    db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
      .run(sha256(token), user.id, Date.now() + SESSION_MS);
    return kirimJson(res, 200, { user: { username: user.username } }, {
      "Set-Cookie": `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_MS / 1000}${SECURE}`,
    });
  }

  if (url === "/api/logout" && req.method === "POST") {
    const token = ambilCookie(req);
    if (token) db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha256(token));
    return kirimJson(res, 200, { ok: true }, {
      "Set-Cookie": `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${SECURE}`,
    });
  }

  kirimJson(res, 404, { error: "Tidak ditemukan." });
}

function statis(req, res, url) {
  if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405); return res.end(); }
  let rel;
  try { rel = decodeURIComponent(url); } catch { res.writeHead(400); return res.end(); }
  if (rel === "/") rel = "/index.html";
  const file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); return res.end("404 Tidak ditemukan"); }
    res.writeHead(200, {
      "Content-Type": TYPES[path.extname(file)] || "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(req.method === "HEAD" ? undefined : buf);
  });
}

const server = http.createServer((req, res) => {
  const url = (req.url || "/").split("?")[0];
  if (url.startsWith("/api/")) api(req, res, url).catch(() => kirimJson(res, 500, { error: "Kesalahan server." }));
  else statis(req, res, url);
});

if (require.main === module) {
  server.listen(PORT, () => console.log(`Kedai Kopi Senja berjalan di http://localhost:${PORT}`));
}
module.exports = server;
