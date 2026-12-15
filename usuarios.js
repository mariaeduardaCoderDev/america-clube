// Gerenciar usuários, com hierarquia:
//  • DONO  — não pode ser excluído, rebaixado nem ter a senha trocada por ninguém. Gerencia todos e pode passar a posse.
//  • ADM   — ajuda no site e gerencia só a comissão técnica. Não mexe no dono nem em outros ADMs.
//  • TÉCNICO — não acessa esta rota.
const bcrypt = require("bcryptjs");
const { db, usuarioAtual, registrar } = require("./_util");

const PAPEIS = ["adm", "tecnico"];
const NOME_PAPEL = { adm: "ADM", tecnico: "comissão técnica" };

module.exports = async (req, res) => {
  try {
    const u = await usuarioAtual(req);
    if (!u) return res.status(401).json({ erro: "Faça login." });
    if (u.papel !== "adm") return res.status(403).json({ erro: "Só o ADM gerencia usuários." });
    const q = (sql, p) => db().query(sql, p);
    res.setHeader("Cache-Control", "no-store");
    const proibido = (m) => res.status(403).json({ erro: m });
    // Regra central: quem pode mexer em quem
    const podeGerenciar = (alvo) => {
      if (alvo.usuario === u.user) return false; // em si mesmo, só nome/senha pelas telas próprias
      if (Number(alvo.dono)) return false;       // ninguém mexe no dono
      if (u.dono) return true;                   // o dono mexe em todos os outros
      return alvo.papel === "tecnico";           // ADM comum só mexe em técnicos
    };

    if (req.method === "GET") {
      const [rows] = await q("SELECT id, usuario, nome, papel, dono FROM usuarios ORDER BY dono DESC, id");
      return res.json(rows.map((r) => ({ ...r, dono: !!Number(r.dono), gerenciavel: podeGerenciar(r), eu: r.usuario === u.user })));
    }

    if (req.method === "POST") {
      const { usuario, nome, papel, senha } = req.body || {};
      if (!/^[a-z0-9._-]{3,30}$/i.test(usuario || "")) return res.status(400).json({ erro: "Usuário: 3 a 30 letras/números (sem espaços)." });
      if (!nome || nome.trim().length < 2) return res.status(400).json({ erro: "Informe o nome." });
      if (!PAPEIS.includes(papel)) return res.status(400).json({ erro: "Papel inválido." });
      if (papel === "adm" && !u.dono) return proibido("Só o dono pode criar outros ADMs.");
      if (typeof senha !== "string" || senha.length < 6) return res.status(400).json({ erro: "A senha precisa ter pelo menos 6 caracteres." });
      try {
        await q("INSERT INTO usuarios (usuario, nome, papel, senha_hash) VALUES (?, ?, ?, ?)", [usuario.toLowerCase(), nome.trim(), papel, await bcrypt.hash(senha, 10)]);
      } catch (e) {
        if (e && e.code === "ER_DUP_ENTRY") return res.status(409).json({ erro: "Esse nome de usuário já existe." });
        throw e;
      }
      await registrar(u, "usuario_criar", null, `Criou @${usuario.toLowerCase()} (${NOME_PAPEL[papel]})`);
      return res.json({ ok: true });
    }

    if (req.method === "PUT") {
      const { id, senha, nome, papel, tornarDono, minhaSenha } = req.body || {};
      const [rows] = await q("SELECT id, usuario, nome, papel, dono FROM usuarios WHERE id = ?", [Number(id)]);
      if (!rows.length) return res.status(404).json({ erro: "Usuário não encontrado." });
      const alvo = rows[0];

      // Passar a posse do site para outro ADM (só o dono, confirmando a própria senha)
      if (tornarDono) {
        if (!u.dono) return proibido("Só o dono pode passar a posse.");
        if (alvo.usuario === u.user) return res.status(400).json({ erro: "Você já é o dono." });
        if (alvo.papel !== "adm") return res.status(400).json({ erro: "A posse só pode ir para um ADM." });
        const [eu] = await q("SELECT senha_hash FROM usuarios WHERE usuario = ?", [u.user]);
        if (!eu.length || !(await bcrypt.compare(String(minhaSenha || ""), eu[0].senha_hash))) return proibido("Sua senha está incorreta.");
        await q("UPDATE usuarios SET dono = (id = ?)", [alvo.id]);
        await registrar(u, "usuario_posse", null, `Passou a posse do site para @${alvo.usuario}`);
        return res.json({ ok: true });
      }

      if (!podeGerenciar(alvo)) {
        if (Number(alvo.dono)) return proibido("O dono não pode ser alterado por ninguém.");
        if (alvo.usuario === u.user) return proibido("Para a sua própria conta, use “Trocar minha senha”.");
        return proibido("Só o dono pode gerenciar outros ADMs.");
      }
      const feito = [];
      if (senha != null) {
        if (typeof senha !== "string" || senha.length < 6) return res.status(400).json({ erro: "A senha precisa ter pelo menos 6 caracteres." });
        await q("UPDATE usuarios SET senha_hash = ? WHERE id = ?", [await bcrypt.hash(senha, 10), alvo.id]);
        feito.push("redefiniu a senha");
      }
      if (nome != null) {
        if (nome.trim().length < 2) return res.status(400).json({ erro: "Informe o nome." });
        await q("UPDATE usuarios SET nome = ? WHERE id = ?", [nome.trim(), alvo.id]);
        feito.push("mudou o nome");
      }
      if (papel != null && papel !== alvo.papel) {
        if (!PAPEIS.includes(papel)) return res.status(400).json({ erro: "Papel inválido." });
        if (!u.dono) return proibido("Só o dono muda o papel de alguém.");
        await q("UPDATE usuarios SET papel = ? WHERE id = ?", [papel, alvo.id]);
        feito.push(`mudou o papel para ${NOME_PAPEL[papel]}`);
      }
      if (feito.length) await registrar(u, "usuario_editar", null, `@${alvo.usuario}: ${feito.join(", ")}`);
      return res.json({ ok: true });
    }

    if (req.method === "DELETE") {
      const id = Number((req.query && req.query.id) || (req.body && req.body.id));
      const [rows] = await q("SELECT id, usuario, papel, dono FROM usuarios WHERE id = ?", [id]);
      if (!rows.length) return res.status(404).json({ erro: "Usuário não encontrado." });
      const alvo = rows[0];
      if (Number(alvo.dono)) return proibido("O dono não pode ser excluído.");
      if (alvo.usuario === u.user) return res.status(400).json({ erro: "Você não pode excluir o próprio usuário." });
      if (!podeGerenciar(alvo)) return proibido("Só o dono pode excluir outros ADMs.");
      await q("DELETE FROM usuarios WHERE id = ?", [id]);
      await registrar(u, "usuario_excluir", null, `Excluiu @${alvo.usuario} (${NOME_PAPEL[alvo.papel]})`);
      return res.json({ ok: true });
    }

    res.status(405).json({ erro: "Método não permitido" });
  } catch (e) { console.error(e); res.status(500).json({ erro: "Erro no servidor." }); }
};
