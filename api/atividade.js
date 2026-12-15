// Registro de tudo que foi feito no painel (quem, quando, o quê) + base para "desfazer"
const { db, permitidas, usuarioAtual } = require("./_util");

module.exports = async (req, res) => {
  try {
    if (req.method !== "GET") return res.status(405).json({ erro: "Método não permitido" });
    const u = await usuarioAtual(req);
    if (!u) return res.status(401).json({ erro: "Faça login." });
    const perm = permitidas(u.papel);
    const secao = req.query && req.query.secao ? String(req.query.secao) : null;
    if (secao && !perm.includes(secao)) return res.status(403).json({ erro: "Sem permissão para esta seção." });

    let onde = "1 = 1", p = [];
    if (secao) { onde = "a.secao = ?"; p = [secao]; }
    else if (u.papel !== "adm") { onde = `a.secao IN (${perm.map(() => "?").join(",")})`; p = perm; }

    const [itens] = await db().query(
      `SELECT a.id, a.em, a.usuario, a.papel, a.acao, a.secao, a.resumo, a.versao_id, (h.id IS NOT NULL) AS disponivel
         FROM auditoria a LEFT JOIN secoes_historico h ON h.id = a.versao_id
        WHERE ${onde} ORDER BY a.id DESC LIMIT 150`, p);
    let atual = null;
    if (secao) { const [r] = await db().query("SELECT atualizado_em, atualizado_por FROM secoes WHERE chave = ?", [secao]); atual = r[0] || null; }
    res.setHeader("Cache-Control", "no-store");
    res.json({ atual, itens: itens.map((i) => ({ ...i, disponivel: !!Number(i.disponivel) })) });
  } catch (e) { console.error(e); res.status(500).json({ erro: "Erro no servidor." }); }
};
