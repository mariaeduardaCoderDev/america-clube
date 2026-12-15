const { db, PERMISSOES, usuarioDoPedido } = require("./_lib");

const CHAVES_VALIDAS = ["partidas", "elenco", "noticias", "gestao", "historia"];

module.exports = async (req, res) => {
  if (req.method === "GET") {
    try {
      const [rows] = await db().query("SELECT chave, conteudo FROM secoes");
      const resultado = {};
      for (const row of rows) {
        if (!CHAVES_VALIDAS.includes(row.chave)) continue;
        try {
          resultado[row.chave] = JSON.parse(row.conteudo);
        } catch (_) {
          resultado[row.chave] = [];
        }
      }
      return res.json(resultado);
    } catch (e) {
      console.error(e);
      return res.status(500).json({ erro: "Erro ao carregar dados do banco." });
    }
  }

  if (req.method === "PUT") {
    const user = usuarioDoPedido(req);
    if (!user) {
      return res.status(401).json({ erro: "Sessão expirada ou inválida." });
    }

    const { secao, conteudo } = req.body || {};
    if (!CHAVES_VALIDAS.includes(secao) || !Array.isArray(conteudo)) {
      return res.status(400).json({ erro: "Seção ou conteúdo inválido." });
    }

    const permitidas = PERMISSOES[user.papel] || [];
    if (!permitidas.includes(secao)) {
      return res.status(403).json({ erro: "Sem permissão para alterar esta seção." });
    }

    try {
      await db().query(
        `INSERT INTO secoes (chave, conteudo, atualizado_por)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE conteudo = VALUES(conteudo), atualizado_por = VALUES(atualizado_por)`,
        [secao, JSON.stringify(conteudo), user.user]
      );
      return res.json({ ok: true });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ erro: "Erro ao salvar no banco de dados." });
    }
  }

  return res.status(405).json({ erro: "Método não permitido" });
};
