const { db, PERMISSOES, usuarioDoPedido } = require("./_lib");

module.exports = async (req, res) => {
  try {
    // Público: qualquer visitante lê
    if (req.method === "GET") {
      const [rows] = await db().query("SELECT chave, conteudo FROM secoes");
      const out = {};
      rows.forEach((r) => (out[r.chave] = JSON.parse(r.conteudo)));
      res.setHeader("Cache-Control", "no-store");
      return res.json(out);
    }
    // Só logado, e só as seções permitidas ao papel
    if (req.method === "PUT") {
      const u = usuarioDoPedido(req);
      if (!u) return res.status(401).json({ erro: "Faça login." });
      const { secao, conteudo } = req.body || {};
      if (!(PERMISSOES[u.papel] || []).includes(secao)) return res.status(403).json({ erro: "Sem permissão para esta seção." });
      if (!Array.isArray(conteudo)) return res.status(400).json({ erro: "Conteúdo inválido." });
      await db().query(
        "INSERT INTO secoes (chave, conteudo, atualizado_por) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE conteudo = VALUES(conteudo), atualizado_por = VALUES(atualizado_por)",
        [secao, JSON.stringify(conteudo), u.user]
      );
      return res.json({ ok: true });
    }
    res.status(405).json({ erro: "Método não permitido" });
  } catch (e) { console.error(e); res.status(500).json({ erro: "Erro no servidor." }); }
};
