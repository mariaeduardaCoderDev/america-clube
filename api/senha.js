// Cada usuário troca a PRÓPRIA senha (precisa saber a atual)
const bcrypt = require("bcryptjs");
const { db, usuarioAtual, registrar } = require("./_util");

module.exports = async (req, res) => {
  try {
    if (req.method !== "POST") return res.status(405).json({ erro: "Método não permitido" });
    const u = await usuarioAtual(req);
    if (!u) return res.status(401).json({ erro: "Faça login." });
    const { atual, nova } = req.body || {};
    if (typeof nova !== "string" || nova.length < 6) return res.status(400).json({ erro: "A nova senha precisa ter pelo menos 6 caracteres." });
    const [rows] = await db().query("SELECT senha_hash FROM usuarios WHERE usuario = ?", [u.user]);
    if (!rows.length || !(await bcrypt.compare(String(atual || ""), rows[0].senha_hash))) return res.status(403).json({ erro: "Senha atual incorreta." });
    await db().query("UPDATE usuarios SET senha_hash = ?, trocar_senha = 0 WHERE usuario = ?", [await bcrypt.hash(nova, 10), u.user]);
    await registrar(u, "senha_propria", null, "Trocou a própria senha");
    res.json({ ok: true });
  } catch (e) { console.error(e); res.status(500).json({ erro: "Erro no servidor." }); }
};
