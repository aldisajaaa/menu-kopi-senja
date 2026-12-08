// Koneksi database SQLite (modul bawaan Node: node:sqlite) + helper kata sandi.
const { DatabaseSync } = require("node:sqlite");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const DB_PATH = process.env.DB_PATH || path.join(__dirname, "data", "kopisenja.db");
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS menu (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    nama      TEXT NOT NULL,
    kategori  TEXT NOT NULL CHECK (kategori IN ('kopi','non-kopi','makanan')),
    suhu      TEXT NOT NULL CHECK (suhu IN ('panas','dingin')),
    harga     INTEGER NOT NULL CHECK (harga >= 0),
    emoji     TEXT NOT NULL DEFAULT '',
    deskripsi TEXT NOT NULL DEFAULT '',
    cocok     TEXT NOT NULL DEFAULT '[]',   -- JSON: urutan kondisi cuaca yang cocok
    populer   INTEGER NOT NULL DEFAULT 5 CHECK (populer BETWEEN 1 AND 10),
    alasan    TEXT NOT NULL DEFAULT '',
    tersedia  INTEGER NOT NULL DEFAULT 1 CHECK (tersedia IN (0,1))
  );
`);

// Isi awal tabel menu dari data dummy, hanya jika masih kosong.
if (db.prepare("SELECT COUNT(*) AS n FROM menu").get().n === 0) {
  const dummy = require("./public/menu.js");
  const ins = db.prepare(
    `INSERT INTO menu (nama, kategori, suhu, harga, emoji, deskripsi, cocok, populer, alasan)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  db.exec("BEGIN");
  for (const m of dummy) {
    ins.run(m.nama, m.kategori, m.suhu, m.harga, m.emoji, m.deskripsi, JSON.stringify(m.cocok), m.populer, m.alasan);
  }
  db.exec("COMMIT");
}

// Format: scrypt$<salt hex>$<hash hex>
function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

function verifyPassword(password, stored) {
  const [alg, saltHex, hashHex] = String(stored).split("$");
  if (alg !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = crypto.scryptSync(password, Buffer.from(saltHex, "hex"), expected.length);
  return crypto.timingSafeEqual(actual, expected);
}

// Hash tiruan agar waktu respons sama saat username tidak ada.
const DUMMY_HASH = hashPassword(crypto.randomBytes(8).toString("hex"));

const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");

module.exports = { db, hashPassword, verifyPassword, DUMMY_HASH, sha256 };
