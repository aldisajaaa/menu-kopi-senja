// Membuat/memperbarui user. Kredensial TIDAK disimpan di repo:
//   SEED_USERNAME=... SEED_PASSWORD=... npm run seed
const { db, hashPassword } = require("../db");

const username = process.env.SEED_USERNAME;
const password = process.env.SEED_PASSWORD;
if (!username || !password) {
  console.error("Set SEED_USERNAME dan SEED_PASSWORD, contoh:\n  SEED_USERNAME=admin SEED_PASSWORD='rahasia' npm run seed");
  process.exit(1);
}
db.prepare(
  `INSERT INTO users (username, password_hash) VALUES (?, ?)
   ON CONFLICT(username) DO UPDATE SET password_hash = excluded.password_hash`
).run(username, hashPassword(password));
// Password berubah -> sesi lama user ini dicabut.
db.prepare("DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE username = ?)").run(username);
console.log(`User "${username}" tersimpan.`);
