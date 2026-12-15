// ==================== LOGIN OPCIONAL (ADM / TÉCNICO) — via API + MySQL ====================
// Torcedor: não faz nada, usa o site normal. Login e permissões são checados no SERVIDOR (/api).
// O que cada papel pode editar (caminhos dentro de AMERICA_DATA)
const SECOES = {
  partidas: { rotulo: "Partidas (data, local, placar, escalação, lances)", papeis: ["adm", "tecnico"], get: () => AMERICA_DATA.partidas, set: (v) => (AMERICA_DATA.partidas = v) },
  elenco: { rotulo: "Elenco de futebol", papeis: ["adm", "tecnico"], get: () => AMERICA_DATA.modalidades.futebol.atletas, set: (v) => (AMERICA_DATA.modalidades.futebol.atletas = v) },
  noticias: { rotulo: "Notícias", papeis: ["adm"], get: () => AMERICA_DATA.noticias, set: (v) => (AMERICA_DATA.noticias = v) },
  gestao: { rotulo: "Gestão", papeis: ["adm"], get: () => AMERICA_DATA.gestao, set: (v) => (AMERICA_DATA.gestao = v) },
  historia: { rotulo: "História", papeis: ["adm"], get: () => AMERICA_DATA.historia, set: (v) => (AMERICA_DATA.historia = v) },
};
const NOMES_API = { elenco: "elenco" };
function rerender() { navigateTo(currentState.route, currentState.route === "modalidades" ? currentState.modalidadeAtiva : null, "inicial"); }

// Carrega os dados do MySQL (se a API falhar, o site continua com o data.js)
window.addEventListener("load", () => {
  fetch("/api/dados").then((r) => r.json()).then((d) => {
    Object.keys(SECOES).forEach((k) => Array.isArray(d[k]) && SECOES[k].set(d[k]));
    rerender();
  }).catch((e) => console.warn("API indisponível, usando data.js", e));
});

let sessao = null, token = null;
try { const x = JSON.parse(sessionStorage.getItem("america_sessao") || "null"); if (x) { sessao = x.sessao; token = x.token; } } catch (e) {}

function adminModal(html) {
  let m = document.getElementById("adm-modal");
  if (!m) {
    m = document.createElement("div");
    m.id = "adm-modal";
    m.className = "fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4";
    document.body.appendChild(m);
  }
  m.innerHTML = `<div class="bg-white rounded-lg shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-5 text-slate-800">${html}</div>`;
}
function fecharAdmin() { const m = document.getElementById("adm-modal"); if (m) m.remove(); }

function abrirLogin() {
  adminModal(`
    <h2 class="text-xl font-bold mb-1">Acesso restrito</h2>
    <p class="text-sm text-slate-500 mb-4">Só para ADM e comissão técnica. Torcedores não precisam entrar.</p>
    <input id="adm-user" placeholder="Usuário" class="w-full border rounded px-3 py-2 mb-2" />
    <input id="adm-pass" type="password" placeholder="Senha" class="w-full border rounded px-3 py-2 mb-2" />
    <p id="adm-erro" class="text-red-600 text-sm mb-2"></p>
    <div class="flex gap-2 justify-end">
      <button onclick="fecharAdmin()" class="px-4 py-2 rounded border">Cancelar</button>
      <button onclick="fazerLogin()" class="px-4 py-2 rounded bg-green-700 text-white font-semibold">Entrar</button>
    </div>`);
}
async function fazerLogin() {
  const err = document.getElementById("adm-erro");
  try {
    const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ usuario: document.getElementById("adm-user").value.trim(), senha: document.getElementById("adm-pass").value }) });
    const d = await r.json();
    if (!r.ok) { err.innerText = d.erro || "Erro ao entrar."; return; }
    token = d.token; sessao = { nome: d.nome, papel: d.papel };
    sessionStorage.setItem("america_sessao", JSON.stringify({ sessao, token }));
    fecharAdmin(); desenharBotao(); abrirPainel();
  } catch (e) { err.innerText = "Servidor indisponível."; }
}
function sair() { sessao = null; token = null; sessionStorage.removeItem("america_sessao"); fecharAdmin(); desenharBotao(); }

function abrirPainel() {
  if (!sessao) return abrirLogin();
  const itens = Object.keys(SECOES).filter((k) => SECOES[k].papeis.includes(sessao.papel));
  adminModal(`
    <div class="flex justify-between items-start mb-3">
      <div><h2 class="text-xl font-bold">Painel — ${sessao.nome}</h2>
      <p class="text-sm text-slate-500">${sessao.papel === "adm" ? "ADM: pode editar tudo." : "Técnico: elenco e partidas."}</p></div>
      <button onclick="sair()" class="text-sm underline text-red-600">Sair</button>
    </div>
    <div class="space-y-2">${itens.map((k) => `<button onclick="editarSecao('${k}')" class="block w-full text-left border rounded px-3 py-3 hover:bg-green-50"><b>${SECOES[k].rotulo}</b></button>`).join("")}</div>
    <div class="text-right mt-4"><button onclick="fecharAdmin()" class="px-4 py-2 rounded border">Fechar</button></div>`);
}

function editarSecao(k) {
  const s = SECOES[k];
  if (!sessao || !s.papeis.includes(sessao.papel)) return;
  adminModal(`
    <h2 class="text-lg font-bold mb-1">${s.rotulo}</h2>
    <p class="text-xs text-slate-500 mb-2">Edite o texto (formato JSON: aspas duplas, vírgula entre itens) e salve. Se houver erro, nada é gravado.</p>
    <textarea id="adm-json" spellcheck="false" class="w-full h-[55vh] border rounded p-2 font-mono text-xs">${JSON.stringify(s.get(), null, 2).replace(/&/g, "&amp;").replace(/</g, "&lt;")}</textarea>
    <p id="adm-erro" class="text-red-600 text-sm mt-1"></p>
    <div class="flex gap-2 justify-end mt-2">
      <button onclick="abrirPainel()" class="px-4 py-2 rounded border">Voltar</button>
      <button onclick="salvarSecao('${k}')" class="px-4 py-2 rounded bg-green-700 text-white font-semibold">Salvar</button>
    </div>`);
}
async function salvarSecao(k) {
  if (!sessao || !SECOES[k].papeis.includes(sessao.papel)) return;
  const err = document.getElementById("adm-erro");
  let v;
  try { v = JSON.parse(document.getElementById("adm-json").value); }
  catch (e) { err.innerText = "JSON inválido: " + e.message; return; }
  if (!Array.isArray(v)) { err.innerText = "Deve ser uma lista [ ... ]."; return; }
  try {
    const r = await fetch("/api/dados", { method: "PUT", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify({ secao: k, conteudo: v }) });
    const d = await r.json();
    if (r.status === 401) { sair(); abrirLogin(); return; }
    if (!r.ok) { err.innerText = d.erro || "Erro ao salvar."; return; }
  } catch (e) { err.innerText = "Servidor indisponível."; return; }
  SECOES[k].set(v);
  fecharAdmin(); rerender(); showToast("Salvo no banco de dados.");
}

function desenharBotao() {
  let b = document.getElementById("adm-botao");
  if (!b) {
    b = document.createElement("button");
    b.id = "adm-botao";
    b.className = "fixed bottom-3 left-3 z-[90] text-xs px-3 py-2 rounded-full bg-america-900 text-white/80 hover:text-white shadow-lg opacity-70 hover:opacity-100";
    document.body.appendChild(b);
  }
  b.innerText = sessao ? "⚙ Painel (" + sessao.nome + ")" : "🔒 Entrar";
  b.onclick = () => (sessao ? abrirPainel() : abrirLogin());
}
document.addEventListener("DOMContentLoaded", desenharBotao);
