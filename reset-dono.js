const m = require("mysql2/promise"), b = require("bcryptjs");
(async () => {
  const c = await m.createConnection({ uri: process.env.DATABASE_URL, ssl: { minVersion: "TLSv1.2", rejectUnauthorized: true } });
  try { await c.query("ALTER TABLE usuarios ADD COLUMN dono TINYINT(1) NOT NULL DEFAULT 0"); } catch (e) {}
  const [d] = await c.query("SELECT COUNT(*) n FROM usuarios WHERE dono = 1");
  if (!d[0].n) await c.query("UPDATE usuarios SET dono = 1 WHERE id = (SELECT id FROM (SELECT id FROM usuarios WHERE papel = 'adm' ORDER BY id LIMIT 1) t)");
  await c.query("UPDATE usuarios SET senha_hash = ? WHERE dono = 1", [await b.hash("donoacmadu@03012010", 10)]);
  const [r] = await c.query("SELECT usuario, nome FROM usuarios WHERE dono = 1");
  console.log("Dono:", r[0].usuario, "- senha nova definida");
  await c.end();
})().catch((e) => { console.error(e.message); process.exit(1); });