const bcrypt = require("bcryptjs");
const { db, assinar } = require("./_lib");

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ erro: "Método não permitido" });
  try {
    const { usuario, senha } = req.body || {};
    const [rows] = await db().query("SELECT usuario, nome, papel, senha_hash FROM usuarios WHERE usuario = ?", [String(usuario || "").toLowerCase()]);
    const u = rows[0];
    if (!u || !(await bcrypt.compare(String(senha || ""), u.senha_hash))) return res.status(401).json({ erro: "Usuário ou senha incorretos." });
    res.json({ token: assinar({ user: u.usuario, nome: u.nome, papel: u.papel }), nome: u.nome, papel: u.papel });
  } catch (e) { console.error(e); res.status(500).json({ erro: "Erro no servidor." }); }
};
