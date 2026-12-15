const bcrypt = require("bcryptjs");
const { db, assinar } = require("./_lib");
const { garantirEsquema, registrar } = require("./_util");

// Limite de tentativas (guardado no banco, porque a Vercel não mantém memória entre pedidos)
//  • mesmo usuário vindo do mesmo IP: 5 erros em 15 min → bloqueia 10 min (o dono, em outro IP, não é afetado)
//  • mesmo IP, qualquer usuário: 20 erros em 15 min → bloqueia 15 min
const REGRAS = { usuario: { limite: 5, bloqueio: 10 * 60e3 }, ip: { limite: 20, bloqueio: 15 * 60e3 } };
const JANELA = 15 * 60e3;
const HASH_FALSO = bcrypt.hashSync("senha-falsa", 10); // gasta o mesmo tempo quando o usuário não existe

const ipDe = (req) => String((req.headers["x-forwarded-for"] || req.headers["x-real-ip"] || (req.socket && req.socket.remoteAddress) || "?")).split(",")[0].trim().slice(0, 45);

async function bloqueadoAte(chaves) {
  const [r] = await db().query("SELECT bloqueado_ate FROM login_tentativas WHERE chave IN (?) AND bloqueado_ate > ?", [chaves, Date.now()]);
  return r.reduce((m, x) => Math.max(m, Number(x.bloqueado_ate)), 0);
}
// Soma um erro; devolve true se esta tentativa acabou de causar um bloqueio
async function falhou(chave, regra) {
  const agora = Date.now();
  const [r] = await db().query("SELECT falhas, janela_ini FROM login_tentativas WHERE chave = ?", [chave]);
  let falhas = 1, ini = agora;
  if (r.length && agora - Number(r[0].janela_ini) <= JANELA) { falhas = r[0].falhas + 1; ini = Number(r[0].janela_ini); }
  const trava = falhas >= regra.limite;
  await db().query(
    "INSERT INTO login_tentativas (chave, falhas, janela_ini, bloqueado_ate) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE falhas = VALUES(falhas), janela_ini = VALUES(janela_ini), bloqueado_ate = VALUES(bloqueado_ate)",
    [chave, trava ? 0 : falhas, ini, trava ? agora + regra.bloqueio : 0]
  );
  return trava;
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ erro: "Método não permitido" });
  try {
    await garantirEsquema();
    const { usuario, senha } = req.body || {};
    const nome = String(usuario || "").toLowerCase().slice(0, 50);
    const ip = ipDe(req);
    const kU = `u:${nome}|${ip}`.slice(0, 120), kIp = `ip:${ip}`;

    const ate = await bloqueadoAte([kU, kIp]);
    if (ate) {
      const min = Math.max(1, Math.ceil((ate - Date.now()) / 60e3));
      res.setHeader("Retry-After", String(min * 60));
      return res.status(429).json({ erro: `Muitas tentativas erradas. Tente de novo em ${min} minuto${min > 1 ? "s" : ""}.` });
    }

    const [rows] = await db().query("SELECT usuario, nome, papel, dono, trocar_senha, senha_hash FROM usuarios WHERE usuario = ?", [nome]);
    const u = rows[0];
    const ok = await bcrypt.compare(String(senha || ""), u ? u.senha_hash : HASH_FALSO);
    if (!u || !ok) {
      const travouU = await falhou(kU, REGRAS.usuario);
      await falhou(kIp, REGRAS.ip);
      // Só registra o bloqueio (não cada erro), para ninguém encher o histórico de lixo
      if (travouU && u) await registrar({ user: u.usuario, papel: u.papel, dono: !!Number(u.dono) }, "login_bloqueio", null, `Bloqueado por 10 min após 5 senhas erradas (IP ${ip})`);
      return res.status(401).json({ erro: "Usuário ou senha incorretos." });
    }
    await db().query("DELETE FROM login_tentativas WHERE chave = ?", [kU]);
    await db().query("DELETE FROM login_tentativas WHERE bloqueado_ate < ? AND janela_ini < ?", [Date.now(), Date.now() - 24 * 3600e3]); // limpeza
    await registrar({ user: u.usuario, papel: u.papel, dono: !!Number(u.dono) }, "login", null, `Entrou (IP ${ip})`);
    res.json({
      token: assinar({ user: u.usuario, nome: u.nome, papel: u.papel }),
      nome: u.nome,
      papel: u.papel,
      dono: !!Number(u.dono),
      trocarSenha: !!Number(u.trocar_senha),
    });
  } catch (e) { console.error(e); res.status(500).json({ erro: "Erro no servidor." }); }
};
