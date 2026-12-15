// Quem sou eu? (confere o login no banco e diz se é o dono)
const { usuarioAtual, permitidasDe } = require("./_util");
module.exports = async (req, res) => {
  try {
    const u = await usuarioAtual(req);
    if (!u) return res.status(401).json({ erro: "Faça login." });
    res.setHeader("Cache-Control", "no-store");
    res.json({ usuario: u.user, nome: u.nome, papel: u.papel, dono: u.dono, secoes: permitidasDe(u) });
  } catch (e) { console.error(e); res.status(500).json({ erro: "Erro no servidor." }); }
};
