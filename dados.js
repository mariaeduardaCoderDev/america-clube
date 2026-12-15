// Lê e grava as seções do site. Toda gravação guarda a versão anterior (para desfazer) e entra no registro de atividade.
const { db, permitidas, garantirEsquema, usuarioAtual, registrar } = require("./_util");
const MAX_VERSOES = 40; // quantas versões antigas guardar por seção

// Nome curto de um item, para o registro de atividade
const rotuloItem = (i) => String((i && (i.nome || i.titulo || i.adversario || i.cargo || i.categoria || i.ano)) || "item").slice(0, 40);
// Itens de "a" que não existem em "b" (comparando o conteúdo inteiro)
function diferenca(a, b) {
  const resto = new Map();
  b.forEach((s) => resto.set(s, (resto.get(s) || 0) + 1));
  return a.filter((s) => { const c = resto.get(s) || 0; if (c > 0) { resto.set(s, c - 1); return false; } return true; });
}
// Descreve o que mudou, calculado no SERVIDOR (o cliente não consegue falsificar)
function resumir(antigo, novo, restaurou) {
  if (restaurou) return "Restaurou uma versão anterior";
  const a = (antigo || []).map((x) => JSON.stringify(x)), n = novo.map((x) => JSON.stringify(x));
  const nomes = (arr) => arr.slice(0, 3).map((s) => rotuloItem(JSON.parse(s))).join(", ") + (arr.length > 3 ? ` e mais ${arr.length - 3}` : "");
  const add = diferenca(n, a), rem = diferenca(a, n);
  if (!add.length && !rem.length) return a.join() === n.join() ? "Salvou sem mudanças" : "Reordenou os itens";
  if (add.length && !rem.length) return `Adicionou: ${nomes(add)}`;
  if (rem.length && !add.length) return `Excluiu: ${nomes(rem)}`;
  if (add.length === rem.length) return `Editou: ${nomes(add)}`;
  return `Adicionou ${add.length} e removeu ${rem.length} item(ns)`;
}

module.exports = async (req, res) => {
  try {
    if (req.method === "GET") {
      // Histórico de versões de uma seção (só logado, só seções do papel)
      if (req.query && req.query.historico) {
        const u = await usuarioAtual(req);
        if (!u) return res.status(401).json({ erro: "Faça login." });
        const chave = String(req.query.historico);
        if (!permitidas(u.papel).includes(chave)) return res.status(403).json({ erro: "Sem permissão para esta seção." });
        const [at] = await db().query("SELECT atualizado_em, atualizado_por FROM secoes WHERE chave = ?", [chave]);
        const [vs] = await db().query("SELECT id, salvo_em, por, CHAR_LENGTH(conteudo) AS tam FROM secoes_historico WHERE chave = ? ORDER BY id DESC", [chave]);
        res.setHeader("Cache-Control", "no-store");
        return res.json({ atual: at[0] || null, versoes: vs });
      }
      // Público: qualquer visitante lê
      const [rows] = await db().query("SELECT chave, conteudo FROM secoes");
      const out = {};
      rows.forEach((r) => (out[r.chave] = JSON.parse(r.conteudo)));
      res.setHeader("Cache-Control", "no-store");
      return res.json(out);
    }

    // Só logado, e só as seções permitidas ao papel
    if (req.method === "PUT") {
      const u = await usuarioAtual(req);
      if (!u) return res.status(401).json({ erro: "Faça login." });
      const { secao, conteudo, restaurar } = req.body || {};
      if (!permitidas(u.papel).includes(secao)) return res.status(403).json({ erro: "Sem permissão para esta seção." });
      await garantirEsquema();

      let novo = conteudo;
      if (restaurar) {
        const [h] = await db().query("SELECT conteudo FROM secoes_historico WHERE id = ? AND chave = ?", [Number(restaurar), secao]);
        if (!h.length) return res.status(404).json({ erro: "Versão não encontrada." });
        novo = JSON.parse(h[0].conteudo);
      }
      if (!Array.isArray(novo)) return res.status(400).json({ erro: "Conteúdo inválido." });
      const texto = JSON.stringify(novo);

      // Guarda a versão que está sendo substituída (para poder desfazer)
      const [atual] = await db().query("SELECT conteudo, atualizado_em, atualizado_por FROM secoes WHERE chave = ?", [secao]);
      let versaoId = null, antigo = [];
      if (atual.length) { try { antigo = JSON.parse(atual[0].conteudo); } catch (e) {} }
      if (atual.length && atual[0].conteudo !== texto) {
        const [ins] = await db().query("INSERT INTO secoes_historico (chave, conteudo, salvo_em, por) VALUES (?, ?, ?, ?)", [secao, atual[0].conteudo, atual[0].atualizado_em, atual[0].atualizado_por]);
        versaoId = ins.insertId;
        await db().query(
          "DELETE FROM secoes_historico WHERE chave = ? AND id NOT IN (SELECT id FROM (SELECT id FROM secoes_historico WHERE chave = ? ORDER BY id DESC LIMIT " + MAX_VERSOES + ") t)",
          [secao, secao]
        );
      }
      await db().query(
        "INSERT INTO secoes (chave, conteudo, atualizado_por) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE conteudo = VALUES(conteudo), atualizado_por = VALUES(atualizado_por)",
        [secao, texto, u.user]
      );
      if (versaoId || !atual.length) await registrar(u, restaurar ? "restaurar" : "editar", secao, resumir(antigo, novo, !!restaurar), versaoId);
      return res.json({ ok: true, conteudo: novo });
    }
    res.status(405).json({ erro: "Método não permitido" });
  } catch (e) { console.error(e); res.status(500).json({ erro: "Erro no servidor." }); }
};
