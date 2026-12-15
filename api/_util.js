// Funções compartilhadas pela API (o "_" no nome impede o Vercel de tratar como rota)
const { db, PERMISSOES, usuarioDoPedido } = require("./_lib");

// Seções novas liberadas aqui, sem precisar mexer no _lib.js
const EXTRA = { adm: ["comissao", "parceiros"], tecnico: ["comissao"] };
const permitidas = (papel) => [...new Set([...(PERMISSOES[papel] || []), ...(EXTRA[papel] || [])])];
const permitidasDe = (u) => permitidas(typeof u === "string" ? u : (u && u.papel));

let pronto = false;
const jaExiste = (e) => e && (e.code === "ER_DUP_FIELDNAME" || /duplicate column/i.test(e.message || ""));

// Cria/atualiza as tabelas sozinho (não precisa rodar SQL na mão)
async function garantirEsquema() {
  if (pronto) return;
  const q = (s, p) => db().query(s, p);
  await q("CREATE TABLE IF NOT EXISTS secoes_historico (id INT AUTO_INCREMENT PRIMARY KEY, chave VARCHAR(30) NOT NULL, conteudo LONGTEXT NOT NULL, salvo_em TIMESTAMP NULL, por VARCHAR(50) NULL, INDEX idx_chave (chave, id))");
  try { await q("ALTER TABLE secoes_historico ADD COLUMN criado_em TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP"); } catch (e) { if (!jaExiste(e)) throw e; }
  await q("CREATE TABLE IF NOT EXISTS auditoria (id INT AUTO_INCREMENT PRIMARY KEY, em TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP, usuario VARCHAR(50) NOT NULL, papel VARCHAR(10) NULL, acao VARCHAR(30) NOT NULL, secao VARCHAR(30) NULL, resumo VARCHAR(400) NULL, versao_id INT NULL, INDEX idx_secao (secao, id))");
  await q("CREATE TABLE IF NOT EXISTS login_tentativas (chave VARCHAR(120) PRIMARY KEY, falhas INT NOT NULL DEFAULT 0, janela_ini BIGINT NOT NULL DEFAULT 0, bloqueado_ate BIGINT NOT NULL DEFAULT 0)");
  try { await q("ALTER TABLE usuarios ADD COLUMN dono TINYINT(1) NOT NULL DEFAULT 0"); } catch (e) { if (!jaExiste(e)) throw e; }
  try { await q("ALTER TABLE usuarios ADD COLUMN trocar_senha TINYINT(1) NOT NULL DEFAULT 0"); } catch (e) { if (!jaExiste(e)) throw e; }
  // Se ainda não existe dono, o ADM mais antigo vira o dono
  const [d] = await q("SELECT COUNT(*) AS n FROM usuarios WHERE dono = 1");
  if (!Number(d[0].n)) {
    const [a] = await q("SELECT id FROM usuarios WHERE papel = 'adm' ORDER BY id LIMIT 1");
    if (a.length) await q("UPDATE usuarios SET dono = 1 WHERE id = ?", [a[0].id]);
  }
  pronto = true;
}

// Quem está fazendo o pedido, conferido NO BANCO (se foi excluído ou rebaixado, perde o acesso na hora)
async function usuarioAtual(req) {
  const t = usuarioDoPedido(req);
  if (!t) return null;
  await garantirEsquema();
  const [r] = await db().query("SELECT usuario, nome, papel, dono, trocar_senha FROM usuarios WHERE usuario = ?", [t.user]);
  if (!r.length) return null;
  return {
    user: r[0].usuario,
    nome: r[0].nome,
    papel: r[0].papel,
    dono: !!Number(r[0].dono),
    trocarSenha: !!Number(r[0].trocar_senha),
  };
}

// Registro de atividade (não pode ser apagado por nenhuma rota da API)
async function registrar(u, acao, secao, resumo, versaoId) {
  try {
    await db().query("INSERT INTO auditoria (usuario, papel, acao, secao, resumo, versao_id) VALUES (?, ?, ?, ?, ?, ?)", [u.user, u.dono ? "dono" : u.papel, acao, secao || null, String(resumo || "").slice(0, 400), versaoId || null]);
  } catch (e) { console.error("auditoria:", e); }
}

module.exports = { db, permitidas, permitidasDe, garantirEsquema, usuarioAtual, registrar };
