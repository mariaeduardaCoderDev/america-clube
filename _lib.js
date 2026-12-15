const mysql = require("mysql2/promise");
const crypto = require("crypto");

let pool;
function db() {
  if (!pool) pool = mysql.createPool({ uri: process.env.DATABASE_URL, connectionLimit: 1, ssl: { minVersion: "TLSv1.2", rejectUnauthorized: true } });
  return pool;
}

// Permissões: quais seções cada papel pode alterar
const PERMISSOES = {
  adm: ["partidas", "elenco", "noticias", "gestao", "historia"],
  tecnico: ["partidas", "elenco"],
};

// Token assinado (HMAC) com validade de 8h
function assinar(dados) {
  const corpo = Buffer.from(JSON.stringify({ ...dados, exp: Date.now() + 8 * 3600 * 1000 })).toString("base64url");
  const sig = crypto.createHmac("sha256", process.env.SESSION_SECRET).update(corpo).digest("base64url");
  return corpo + "." + sig;
}
function verificar(token) {
  if (!token || !process.env.SESSION_SECRET) return null;
  const [corpo, sig] = token.split(".");
  const esperado = crypto.createHmac("sha256", process.env.SESSION_SECRET).update(corpo || "").digest("base64url");
  if (!sig || sig.length !== esperado.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(esperado))) return null;
  const d = JSON.parse(Buffer.from(corpo, "base64url").toString());
  return d.exp > Date.now() ? d : null;
}
function usuarioDoPedido(req) {
  return verificar((req.headers.authorization || "").replace("Bearer ", ""));
}
module.exports = { db, PERMISSOES, assinar, usuarioDoPedido };
