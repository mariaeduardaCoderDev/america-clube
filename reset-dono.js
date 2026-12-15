const m = require("mysql2/promise");
const b = require("bcryptjs");
const readline = require("readline/promises");
const { stdin: input, stdout: output } = require("process");

(async () => {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL não definida.");
  }

  const rl = readline.createInterface({ input, output });
  let senhaTemp = "";

  try {
    senhaTemp = (await rl.question("Digite a senha temporária para o dono: ")).trim();
  } finally {
    rl.close();
  }

  if (!senhaTemp || senhaTemp.length < 6) {
    throw new Error("Informe uma senha temporária com pelo menos 6 caracteres.");
  }

  const c = await m.createConnection({
    uri: process.env.DATABASE_URL,
    ssl: { minVersion: "TLSv1.2", rejectUnauthorized: true },
  });

  try {
    try { await c.query("ALTER TABLE usuarios ADD COLUMN dono TINYINT(1) NOT NULL DEFAULT 0"); } catch (e) {}
    try { await c.query("ALTER TABLE usuarios ADD COLUMN trocar_senha TINYINT(1) NOT NULL DEFAULT 0"); } catch (e) {}

    const [d] = await c.query("SELECT COUNT(*) n FROM usuarios WHERE dono = 1");
    if (!d[0].n) {
      await c.query(
        "UPDATE usuarios SET dono = 1 WHERE id = (SELECT id FROM (SELECT id FROM usuarios WHERE papel = 'adm' ORDER BY id LIMIT 1) t)"
      );
    }

    const hash = await b.hash(senhaTemp, 10);
    await c.query("UPDATE usuarios SET senha_hash = ?, trocar_senha = 1 WHERE dono = 1", [hash]);

    const [r] = await c.query("SELECT usuario, nome FROM usuarios WHERE dono = 1");
    if (!r.length) throw new Error("Nenhum usuário dono encontrado na tabela usuarios.");

    console.log("Dono:", r[0].usuario, "- senha temporária definida (troca obrigatória no login).");
  } finally {
    await c.end();
  }
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
