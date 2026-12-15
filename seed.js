// Uso (no seu computador):
//   DATABASE_URL="mysql://..." node seed.js SENHA_ADM SENHA_TECNICO
// Cria as tabelas, copia para o banco as seções que AINDA NÃO existem lá (nunca sobrescreve o que
// já foi editado pelo painel) e cria/atualiza os 2 usuários iniciais.
// Depois disso, senhas e novos usuários podem ser gerenciados pelo próprio painel do ADM.
const fs = require("fs"), mysql = require("mysql2/promise"), bcrypt = require("bcryptjs");
(async () => {
  const [sAdm, sTec] = process.argv.slice(2);
  if (!process.env.DATABASE_URL || !sAdm || !sTec) return console.log("Faltam DATABASE_URL ou as senhas. Veja o topo do arquivo.");
  const A = new Function(fs.readFileSync("data.js", "utf8") + "; return AMERICA_DATA;")();
  const secoes = {
    partidas: A.partidas,
    elenco: A.modalidades.futebol.atletas,
    comissao: A.modalidades.futebol.comissao,
    parceiros: A.parceiros,
    noticias: A.noticias,
    gestao: A.gestao,
    historia: A.historia,
  };
  const c = await mysql.createConnection({ uri: process.env.DATABASE_URL, ssl: { minVersion: "TLSv1.2", rejectUnauthorized: true }, multipleStatements: true });
  await c.query(fs.readFileSync("schema.sql", "utf8"));
  for (const [k, v] of Object.entries(secoes))
    await c.query("INSERT IGNORE INTO secoes (chave, conteudo) VALUES (?, ?)", [k, JSON.stringify(v || [])]);
  for (const [u, n, p, s] of [["adm", "Administrador", "adm", sAdm], ["tecnico", "Técnico", "tecnico", sTec]])
    await c.query("INSERT INTO usuarios (usuario, nome, papel, senha_hash) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE senha_hash = VALUES(senha_hash)", [u, n, p, await bcrypt.hash(s, 10)]);
  console.log("Pronto! Banco criado e preenchido."); await c.end();
})().catch((e) => { console.error(e.message); process.exit(1); });
