// ==================== PAINEL ADM / TÉCNICO — formulários interativos (sem JSON) ====================
// Torcedor: não vê nada. Login e permissões continuam sendo checados no SERVIDOR (/api).
// Tudo fica dentro de um IIFE: não conflita com app.js / partidas.js. Só `window.ADM` é público.
(() => {
  // ---------- Seções e permissões (o servidor confere de novo) ----------
  const SECOES = {
    partidas: { rotulo: "Partidas", desc: "Jogos, placar, escalação e lances", icone: "fa-futbol", papeis: ["adm", "tecnico"], get: () => AMERICA_DATA.partidas, set: (v) => (AMERICA_DATA.partidas = v) },
    elenco: { rotulo: "Elenco", desc: "Jogadores, fotos e posições", icone: "fa-shirt", papeis: ["adm", "tecnico"], get: () => AMERICA_DATA.modalidades.futebol.atletas, set: (v) => (AMERICA_DATA.modalidades.futebol.atletas = v) },
    comissao: { rotulo: "Comissão técnica", desc: "Técnico, auxiliares e departamento", icone: "fa-clipboard-user", papeis: ["adm", "tecnico"], get: () => AMERICA_DATA.modalidades.futebol.comissao, set: (v) => (AMERICA_DATA.modalidades.futebol.comissao = v) },
    noticias: { rotulo: "Notícias", desc: "Publicar e editar notícias", icone: "fa-newspaper", papeis: ["adm"], get: () => AMERICA_DATA.noticias, set: (v) => (AMERICA_DATA.noticias = v) },
    parceiros: { rotulo: "Parceiros e patrocinadores", desc: "Faixa de patrocinadores do site", icone: "fa-handshake", papeis: ["adm"], get: () => AMERICA_DATA.parceiros || (AMERICA_DATA.parceiros = []), set: (v) => (AMERICA_DATA.parceiros = v) },
    gestao: { rotulo: "Gestão", desc: "Diretoria e cargos", icone: "fa-landmark", papeis: ["adm"], get: () => AMERICA_DATA.gestao, set: (v) => (AMERICA_DATA.gestao = v) },
    historia: { rotulo: "História", desc: "Linha do tempo do clube", icone: "fa-clock-rotate-left", papeis: ["adm"], get: () => AMERICA_DATA.historia, set: (v) => (AMERICA_DATA.historia = v) },
  };

  // ---------- Utilidades ----------
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const val = (id) => { const e = $(id); return e ? String(e.value).trim() : ""; };
  const num = (id) => { const t = val(id); return t === "" ? NaN : Number(t.replace(",", ".")); };
  const setDel = (o, k, v) => { if (v === "" || v == null || (typeof v === "number" && isNaN(v))) delete o[k]; else o[k] = v; };
  const MES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
  const isoParaBr = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); return m ? `${m[3]} ${MES[+m[2] - 1]} ${m[1]}` : ""; };
  const brParaIso = (s) => {
    const m = /^(\d{1,2})\s+([A-Za-zçÇ]{3})\w*\s+(\d{4})$/.exec(String(s || "").trim());
    if (!m) return "";
    const i = MES.findIndex((x) => x.toLowerCase() === m[2].toLowerCase());
    return i < 0 ? "" : `${m[3]}-${String(i + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  };
  const hojeIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const rerender = () => { navigateTo(currentState.route, currentState.route === "modalidades" ? currentState.modalidadeAtiva : null, "inicial"); if (window.desenharParceiros) window.desenharParceiros(); };

  // Classes visuais
  const IN = "w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-america-500";
  const BP = "px-4 py-2 rounded-lg bg-america-700 hover:bg-america-800 text-white font-semibold text-sm disabled:opacity-50";
  const BS = "px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-sm font-semibold";
  const BD = "px-3 py-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-sm font-semibold";
  const campo = (rot, html, dica = "", cls = "") =>
    `<label class="block ${cls}"><span class="block text-xs font-bold text-slate-600 mb-1">${rot}</span>${html}${dica ? `<span class="block text-[11px] text-slate-400 mt-1">${dica}</span>` : ""}</label>`;
  const input = (id, valor, extra = "") => `<input id="${id}" value="${esc(valor)}" class="${IN}" ${extra} />`;

  // ---------- Sessão ----------
  let sessao = null, token = null, edOff = false;
  try { const x = JSON.parse(sessionStorage.getItem("america_sessao") || "null"); if (x) { sessao = x.sessao; token = x.token; } } catch (e) {}
  try { edOff = sessionStorage.getItem("america_ed_off") === "1"; } catch (e) {}
  const guardarSessao = () => { try { sessionStorage.setItem("america_sessao", JSON.stringify({ sessao, token })); } catch (e) {} };
  const ehDono = () => !!(sessao && sessao.dono);
  const rotuloPapel = (p) => (p === "dono" ? "👑 Dono" : p === "adm" ? "ADM" : "Técnico");
  // Pergunta ao servidor quem eu sou (conferido no banco: se foi excluído ou rebaixado, perde o acesso na hora)
  async function atualizarEu() {
    if (!token) return false;
    try {
      const r = await fetch("/api/eu", { headers: { Authorization: "Bearer " + token } });
      if (r.status === 401) { sessao = null; token = null; try { sessionStorage.removeItem("america_sessao"); } catch (e) {} return false; }
      if (!r.ok) return !!sessao;
      const d = await r.json();
      sessao = { nome: d.nome, papel: d.papel, dono: !!d.dono, usuario: d.usuario, trocarSenha: !!d.trocarSenha };
      guardarSessao();
      return true;
    } catch (e) { return !!sessao; }
  }

  // Carrega os dados do banco (se a API falhar, o site continua com o data.js)
  window.addEventListener("load", () => {
    fetch("/api/dados").then((r) => r.json()).then((d) => {
      Object.keys(SECOES).forEach((k) => Array.isArray(d[k]) && SECOES[k].set(d[k]));
      rerender();
    }).catch((e) => console.warn("API indisponível, usando data.js", e));
  });

  // ---------- Janela (modal) ----------
  function modal(cabecalho, corpo, rodape) {
    let m = $("adm-modal");
    if (!m) {
      m = document.createElement("div");
      m.id = "adm-modal";
      m.className = "fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-2 sm:p-4";
      document.body.appendChild(m);
    }
    m.innerHTML = `
      <style>
        :where(.ed-rico) h2{font-size:1.4rem;font-weight:700;margin:1rem 0 .5rem}
        :where(.ed-rico) h3{font-size:1.15rem;font-weight:700;margin:.8rem 0 .4rem}
        :where(.ed-rico) p{margin-bottom:.8rem}
        :where(.ed-rico) ul{list-style:disc;padding-left:1.4rem;margin-bottom:.8rem}
        :where(.ed-rico) ol{list-style:decimal;padding-left:1.4rem;margin-bottom:.8rem}
        :where(.ed-rico) img{max-width:100%;border-radius:8px;margin:.6rem 0}
        :where(.ed-rico) a{color:#006b38;text-decoration:underline}
      </style>
      <div id="adm-box" class="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[94vh] overflow-y-auto text-slate-800">
        <div class="sticky top-0 z-10 bg-white border-b px-4 sm:px-5 py-3 flex items-center gap-3">${cabecalho}</div>
        <div class="p-4 sm:p-5">${corpo}</div>
        ${rodape ? `<div class="sticky bottom-0 z-10 bg-white border-t px-4 sm:px-5 py-3 flex items-center gap-2 flex-wrap">${rodape}</div>` : ""}
      </div>`;
    { const bx = $("adm-box"); bx.scrollTop = 0; if (bx.children[1]) bx.children[1].scrollTop = 0; }
  }
  function fechar() { const m = $("adm-modal"); if (m) m.remove(); }
  const titulo = (t, sub = "") => `<div class="min-w-0"><h2 class="text-lg font-bold leading-tight truncate">${t}</h2>${sub ? `<p class="text-xs text-slate-500 truncate">${sub}</p>` : ""}</div>`;
  const btnFechar = `<button onclick="ADM.fechar()" class="ml-auto text-slate-400 hover:text-slate-700 text-xl px-2" title="Fechar">✕</button>`;
  const erroForm = (msg) => { const e = $("adm-erro"); if (e) { e.textContent = msg; e.scrollIntoView({ block: "nearest" }); } };

  // ---------- Login (Enter em qualquer campo entra) ----------
  function abrirLogin() {
    modal(titulo("Acesso restrito", "Só para ADM e comissão técnica") + btnFechar, `
      <form id="adm-form" onsubmit="event.preventDefault();ADM.login()" class="max-w-sm mx-auto py-2" novalidate>
        <p class="text-sm text-slate-500 mb-4">Torcedores não precisam entrar.</p>
        ${campo("Usuário", `<input id="adm-user" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="next" class="${IN}" />`, "", "mb-3")}
        ${campo("Senha", `<span class="relative block"><input id="adm-pass" type="password" autocomplete="current-password" enterkeyhint="go" class="${IN} pr-12" /><button type="button" onclick="ADM.verSenha()" class="absolute right-1 top-1/2 -translate-y-1/2 px-3 py-1 text-slate-400 hover:text-slate-700" aria-label="Mostrar ou esconder a senha"><i id="adm-olho" class="fa-regular fa-eye"></i></button></span>`, "", "mb-2")}
        <p id="adm-erro" class="text-red-600 text-sm min-h-[1.25rem]" role="alert"></p>
        <button type="submit" id="adm-entrar" class="${BP} w-full !py-3 mt-1">Entrar</button>
        <button type="button" onclick="ADM.fechar()" class="${BS} w-full mt-2">Cancelar</button>
      </form>`, "");
    setTimeout(() => $("adm-user") && $("adm-user").focus(), 50);
  }
  function verSenha() {
    const i = $("adm-pass"), o = $("adm-olho");
    if (!i) return;
    const mostrar = i.type === "password";
    i.type = mostrar ? "text" : "password";
    if (o) o.className = mostrar ? "fa-regular fa-eye-slash" : "fa-regular fa-eye";
  }
  async function login() {
    const err = $("adm-erro"), btn = $("adm-entrar");
    const volta = () => { if (btn) { btn.disabled = false; btn.textContent = "Entrar"; } };
    if (!val("adm-user") || !$("adm-pass").value) { err.textContent = "Digite o usuário e a senha."; return; }
    btn.disabled = true; btn.textContent = "Entrando…"; err.textContent = "";
    try {
      const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ usuario: val("adm-user"), senha: $("adm-pass").value }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { err.textContent = d.erro || "Usuário ou senha incorretos."; volta(); return; }
      token = d.token; sessao = { nome: d.nome, papel: d.papel, dono: false, trocarSenha: !!d.trocarSenha };
      guardarSessao();
      await atualizarEu();
      if (!sessao) { err.textContent = "Não foi possível confirmar o acesso."; volta(); return; }
      fechar(); desenharConta();
      if (sessao.trocarSenha) { abrirSenhaTemporaria(); } else { showToast(`Bem-vindo, ${sessao.nome}! Use o + para adicionar e o lápis nos cards para editar.`); }
    } catch (e) { err.textContent = "Servidor indisponível."; volta(); }
  }
  function sair() {
    sessao = null; token = null;
    try { sessionStorage.removeItem("america_sessao"); } catch (e) {}
    fechar(); desenharConta();
  }

  // ---------- Foto: escolhe, reduz e guarda dentro do banco ----------
  const FOTOS = {};
  function lerImagem(file, max, png) {
    return new Promise((ok, no) => {
      const fr = new FileReader();
      fr.onerror = () => no(new Error("Não consegui ler o arquivo."));
      fr.onload = () => {
        const img = new Image();
        img.onerror = () => no(new Error("Esse arquivo não é uma imagem válida (use JPG ou PNG)."));
        img.onload = () => {
          const r = Math.min(1, max / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * r)), h = Math.max(1, Math.round(img.height * r));
          const c = document.createElement("canvas");
          c.width = w; c.height = h;
          const x = c.getContext("2d");
          if (!png) { x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); }
          x.drawImage(img, 0, 0, w, h);
          ok(png ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", 0.82));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  const kb = (s) => Math.round((s.length * 0.75) / 1024);
  function previa(id) {
    const f = FOTOS[id];
    return f.valor
      ? `<img src="${esc(f.valor)}" class="w-full h-full ${f.contain ? "object-contain" : "object-cover"}" onerror="this.remove()">`
      : `<i class="fa-solid ${f.icone} text-2xl text-slate-300"></i>`;
  }
  // o = { max, png, contain, icone, dica }
  function campoFoto(id, valor, rotulo, o = {}) {
    FOTOS[id] = { valor: valor || "", max: o.max || 600, png: !!o.png, contain: !!o.contain, icone: o.icone || "fa-image" };
    return `<div>
      <span class="block text-xs font-bold text-slate-600 mb-1">${rotulo}</span>
      <div class="flex items-center gap-3">
        <div id="fp-${id}" class="w-24 h-24 shrink-0 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center">${previa(id)}</div>
        <div class="space-y-2">
          <label class="${BS} inline-block cursor-pointer"><i class="fa-solid fa-camera mr-1"></i> Escolher imagem<input type="file" accept="image/*" class="hidden" onchange="ADM.escolherFoto('${id}', this)"></label>
          <button type="button" onclick="ADM.removerFoto('${id}')" class="block text-xs text-red-600 underline">Remover</button>
          <p id="fi-${id}" class="text-[11px] text-slate-400">${o.dica || "A imagem é reduzida automaticamente."}</p>
        </div>
      </div></div>`;
  }
  async function escolherFoto(id, inp) {
    const f = inp.files[0]; if (!f) return;
    const c = FOTOS[id];
    $("fi-" + id).textContent = "Processando…";
    try {
      c.valor = await lerImagem(f, c.max, c.png);
      $("fp-" + id).innerHTML = previa(id);
      $("fi-" + id).textContent = `Imagem pronta (${kb(c.valor)} KB). Clique em Salvar para publicar.`;
    } catch (e) { $("fi-" + id).textContent = e.message; }
    inp.value = "";
  }
  function removerFoto(id) { FOTOS[id].valor = ""; $("fp-" + id).innerHTML = previa(id); $("fi-" + id).textContent = "Imagem removida. Clique em Salvar para confirmar."; }

  // ---------- Gravar no banco ----------
  async function gravar(k, lista) {
    const corpo = JSON.stringify({ secao: k, conteudo: lista });
    if (corpo.length > 4200000) return "Ficou imagem demais (limite de ~4 MB no total). Use fotos menores ou remova algumas imagens antigas.";
    try {
      const r = await fetch("/api/dados", { method: "PUT", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: corpo });
      const d = await r.json().catch(() => ({}));
      if (r.status === 401) { sair(); abrirLogin(); return "Sessão expirada. Entre de novo."; }
      if (!r.ok) return d.erro || "Erro ao salvar.";
    } catch (e) { return "Servidor indisponível."; }
    SECOES[k].set(lista);
    rerender();
    return null;
  }

  // ==================== CONFIGURAÇÃO DE CADA SEÇÃO ====================
  const POSICOES = ["Goleiro", "Zagueiro", "Lateral Direito", "Lateral Esquerdo", "Lateral", "Volante", "Meio Campo", "Meia Atacante", "Ponta", "Atacante"];
  const ICONES_GESTAO = [["fa-landmark", "Presidência"], ["fa-user-tie", "Executivo"], ["fa-futbol", "Futebol"], ["fa-handshake", "Parcerias"], ["fa-coins", "Finanças"], ["fa-bullhorn", "Comunicação"], ["fa-people-group", "Pessoas"], ["fa-dumbbell", "Preparação"], ["fa-heart-pulse", "Saúde"], ["fa-camera", "Mídia"], ["fa-scale-balanced", "Jurídico"], ["fa-star", "Outros"]];
  const opt = (v, t, sel) => `<option value="${esc(v)}" ${String(sel) === String(v) ? "selected" : ""}>${esc(t)}</option>`;

  const CFG = {
    // ---------------- ELENCO ----------------
    elenco: {
      singular: "jogador", novoRot: "Novo jogador", inicio: false,
      ordenar: (l) => (a, b) => (l[a].num ?? 999) - (l[b].num ?? 999),
      titulo: (a) => `#${a.num ?? "?"} ${a.nome || "(sem nome)"}`,
      sub: (a) => [a.pos, a.idade ? a.idade + " anos" : "", a.nac].filter(Boolean).join(" · "),
      img: (a) => a.foto, icone: "fa-user",
      busca: (a) => `${a.num} ${a.nome} ${a.pos}`,
      avisoExcluir: "As partidas que usam esse número de camisa vão mostrar só “#número”.",
      novo: (prefill = {}) => ({ nac: "Brasil", jogos: 0, minutos: "", bio: "", destaque: "", pos: prefill.pos || "Atacante" }),
      form: (a) => `
        <div class="grid sm:grid-cols-[auto_1fr] gap-5">
          ${campoFoto("foto", a.foto, "Foto do jogador", { max: 520, icone: "fa-user", dica: "Pode ser foto do celular — é reduzida sozinha." })}
          <div class="grid grid-cols-2 gap-3 content-start">
            ${campo("Número da camisa *", input("f-num", a.num ?? "", 'type="number" min="0" inputmode="numeric"'))}
            ${campo("Idade", input("f-idade", a.idade ?? "", 'type="number" min="10" max="80" inputmode="numeric"'))}
            ${campo("Nome *", input("f-nome", a.nome || ""), "", "col-span-2")}
            ${campo("Posição *", `<select id="f-pos" class="${IN}">${[...new Set([...POSICOES, a.pos].filter(Boolean))].map((p) => opt(p, p, a.pos)).join("")}</select>`)}
            ${campo("Nacionalidade", input("f-nac", a.nac || "Brasil"))}
          </div>
        </div>
        <div class="grid gap-3 mt-4">
          ${campo("Destaque (frase curta, opcional)", input("f-dest", a.destaque || ""), "Ex.: Artilheiro da equipe")}
          ${campo("Biografia (opcional)", `<textarea id="f-bio" rows="3" class="${IN}">${esc(a.bio || "")}</textarea>`)}
        </div>
        ${a.num != null ? `<p class="text-[11px] text-amber-600 mt-3">Atenção: as partidas guardam o número da camisa. Se mudar o número de um jogador que já atuou, ajuste os jogos dele.</p>` : ""}`,
      ler: (orig, lista, idx) => {
        const n = parseInt(val("f-num"));
        if (isNaN(n) || n < 0) throw new Error("Informe o número da camisa.");
        if (lista.some((x, i) => i !== idx && x.num === n)) throw new Error(`Já existe um jogador com a camisa ${n}.`);
        if (!val("f-nome")) throw new Error("Informe o nome do jogador.");
        const o = { ...orig, num: n, nome: val("f-nome"), pos: val("f-pos"), nac: val("f-nac") || "Brasil" };
        const idade = parseInt(val("f-idade"));
        o.idade = isNaN(idade) ? "" : idade;
        o.foto = FOTOS.foto.valor; o.bio = val("f-bio"); o.destaque = val("f-dest");
        if (o.jogos == null) o.jogos = 0;
        if (o.minutos == null) o.minutos = "";
        return o;
      },
    },

    // ---------------- GESTÃO ----------------
    gestao: {
      singular: "cargo", novoRot: "Novo cargo", inicio: false, ordenavel: true,
      titulo: (g) => g.cargo || "(sem cargo)",
      sub: (g) => (g.ativo ? `${g.nome || ""}${g.subtitulo ? " · " + g.subtitulo : ""}` : "Vaga disponível"),
      img: (g) => g.foto, icone: "fa-user-tie",
      busca: (g) => `${g.cargo} ${g.nome}`,
      novo: () => ({ icone: "fa-user-tie", ativo: true }),
      form: (g) => `
        <div class="grid sm:grid-cols-[auto_1fr] gap-5">
          ${campoFoto("foto", g.foto, "Foto", { max: 520, icone: "fa-user-tie" })}
          <div class="grid gap-3 content-start">
            ${campo("Cargo *", input("g-cargo", g.cargo || ""), "Ex.: Presidência, Diretoria de Futebol")}
            <label class="flex items-center gap-2 text-sm"><input id="g-ativo" type="checkbox" ${g.ativo !== false ? "checked" : ""} class="w-4 h-4" /> Cargo preenchido <span class="text-xs text-slate-400">(desmarque para mostrar “vaga disponível”)</span></label>
            ${campo("Nome da pessoa", input("g-nome", g.ativo === false && /vaga/i.test(g.nome || "") ? "" : g.nome || ""))}
            ${campo("Subtítulo", input("g-sub", g.subtitulo || ""), "Ex.: Presidente Fundadora")}
          </div>
        </div>
        <div class="mt-4">${campo("Descrição / bio", `<textarea id="g-bio" rows="3" class="${IN}">${esc(g.bio || "")}</textarea>`)}</div>
        <div class="mt-4"><span class="block text-xs font-bold text-slate-600 mb-2">Ícone do cargo</span>
          <div class="grid grid-cols-3 sm:grid-cols-6 gap-2">${ICONES_GESTAO.map(([c, t]) => `<label class="border rounded-lg p-2 text-center cursor-pointer hover:bg-green-50 has-[:checked]:bg-america-100 has-[:checked]:border-america-600"><input type="radio" name="g-ico" value="${c}" ${(g.icone || "fa-user-tie") === c ? "checked" : ""} class="hidden"><i class="fa-solid ${c} text-lg text-america-700"></i><span class="block text-[10px] text-slate-500 mt-1">${t}</span></label>`).join("")}</div>
        </div>`,
      ler: (orig) => {
        if (!val("g-cargo")) throw new Error("Informe o nome do cargo.");
        const ativo = $("g-ativo").checked;
        const ico = document.querySelector("input[name=g-ico]:checked");
        const o = { ...orig, cargo: val("g-cargo"), icone: ico ? ico.value : "fa-user-tie", ativo, subtitulo: val("g-sub"), foto: FOTOS.foto.valor, bio: val("g-bio") };
        o.nome = val("g-nome") || (ativo ? "A definir" : "Vaga disponível");
        return o;
      },
    },

    // ---------------- HISTÓRIA ----------------
    historia: {
      singular: "marco", novoRot: "Novo marco", inicio: false, ordenavel: true,
      titulo: (h) => `${h.ano || ""} — ${h.titulo || ""}`,
      sub: (h) => (h.desc || "").slice(0, 110),
      img: () => "", icone: "fa-clock-rotate-left",
      busca: (h) => `${h.ano} ${h.titulo}`,
      novo: () => ({}),
      form: (h) => `
        <div class="grid sm:grid-cols-[120px_1fr] gap-3">
          ${campo("Ano *", input("h-ano", h.ano || "", 'maxlength="9" placeholder="2026"'))}
          ${campo("Título *", input("h-tit", h.titulo || ""))}
        </div>
        <div class="mt-3">${campo("O que aconteceu *", `<textarea id="h-desc" rows="5" class="${IN}">${esc(h.desc || "")}</textarea>`)}</div>`,
      ler: (orig) => {
        if (!val("h-ano") || !val("h-tit") || !val("h-desc")) throw new Error("Preencha ano, título e descrição.");
        return { ...orig, ano: val("h-ano"), titulo: val("h-tit"), desc: val("h-desc") };
      },
    },

    // ---------------- NOTÍCIAS ----------------
    noticias: {
      singular: "notícia", novoRot: "Nova notícia", inicio: true, ordenavel: true,
      titulo: (n) => n.titulo || "(sem título)",
      sub: (n) => [n.categoria, n.data].filter(Boolean).join(" · "),
      img: (n) => n.imagem, icone: "fa-newspaper",
      busca: (n) => `${n.titulo} ${n.categoria}`,
      novo: () => ({ autor: "Assessoria de Imprensa AC", data: isoParaBr(hojeIso()), categoria: "Institucional", conteudo: "<p class=\"mb-5\"></p>" }),
      form: (n) => `
        <div class="grid sm:grid-cols-2 gap-3">
          ${campo("Título *", input("n-tit", n.titulo || ""), "", "sm:col-span-2")}
          ${campo("Categoria", `${input("n-cat", n.categoria || "", 'list="dl-cat"')}<datalist id="dl-cat">${["Institucional", "Parcerias", "Jogos", "Elenco", "Comunicado", "Eventos"].map((c) => `<option value="${c}">`).join("")}</datalist>`)}
          ${campo("Data de publicação", input("n-data", brParaIso(n.data) || hojeIso(), 'type="date"'))}
          ${campo("Autor", input("n-autor", n.autor || ""))}
        </div>
        <div class="mt-3">${campo("Resumo (aparece na lista de notícias)", `<textarea id="n-res" rows="2" class="${IN}">${esc(n.resumo || "")}</textarea>`)}</div>
        <div class="mt-4">
          ${campoFoto("img", n.imagem, "Imagem de capa", { max: 1200, contain: !!n.imagemContain, icone: "fa-image", dica: "Foto do jogo, logo do parceiro, etc." })}
          <label class="flex items-center gap-2 text-sm mt-2"><input id="n-contain" type="checkbox" ${n.imagemContain ? "checked" : ""} class="w-4 h-4" /> Mostrar a imagem inteira, sem cortar <span class="text-xs text-slate-400">(ideal para logos e escudos)</span></label>
        </div>
        <div class="mt-4">
          <span class="block text-xs font-bold text-slate-600 mb-1">Texto da notícia *</span>
          <div class="border border-slate-300 rounded-lg overflow-hidden">
            <div class="flex flex-wrap gap-1 p-2 bg-slate-50 border-b" onmousedown="if(event.target.tagName!=='INPUT')event.preventDefault()">
              ${[["h2", "Título", "fa-heading"], ["h3", "Subtítulo", "fa-h"], ["p", "Parágrafo", "fa-paragraph"], ["bold", "Negrito", "fa-bold"], ["italic", "Itálico", "fa-italic"], ["ul", "Lista", "fa-list-ul"], ["ol", "Lista numerada", "fa-list-ol"], ["link", "Link", "fa-link"], ["unlink", "Tirar link", "fa-link-slash"]]
                .map(([c, t, i]) => `<button type="button" title="${t}" onclick="ADM.fmt('${c}')" class="px-2.5 py-1.5 rounded border bg-white hover:bg-green-50 text-xs font-semibold"><i class="fa-solid ${i}"></i> <span class="hidden sm:inline">${t}</span></button>`).join("")}
              <label title="Inserir imagem no texto" class="px-2.5 py-1.5 rounded border bg-white hover:bg-green-50 text-xs font-semibold cursor-pointer" onmousedown="ADM.guardarSel()"><i class="fa-solid fa-image"></i> <span class="hidden sm:inline">Imagem</span><input type="file" accept="image/*" class="hidden" onchange="ADM.inserirImagem(this)"></label>
            </div>
            <div id="ed-corpo" contenteditable="true" style="min-height:260px;max-height:50vh" class="ed-rico min-h-[260px] max-h-[50vh] overflow-y-auto p-3 text-sm leading-relaxed outline-none" onpaste="ADM.colar(event)">${n.conteudo || ""}</div>
          </div>
          <p class="text-[11px] text-slate-400 mt-1">Dica: use “Título” para separar partes da notícia. Texto colado de outros sites perde a formatação de propósito.</p>
        </div>`,
      depois: () => { try { document.execCommand("defaultParagraphSeparator", false, "p"); } catch (e) {} },
      ler: (orig, lista) => {
        if (!val("n-tit")) throw new Error("Informe o título da notícia.");
        const html = limparHtml($("ed-corpo").innerHTML);
        if (!html.replace(/<[^>]*>/g, "").trim() && !/<img/i.test(html)) throw new Error("Escreva o texto da notícia.");
        const o = { ...orig, titulo: val("n-tit"), categoria: val("n-cat") || "Institucional", resumo: val("n-res"), autor: val("n-autor"), conteudo: html, imagem: FOTOS.img.valor, imagemContain: $("n-contain").checked };
        o.data = isoParaBr(val("n-data")) || orig.data || isoParaBr(hojeIso());
        o.imagemIcone = orig.imagemIcone || "fa-newspaper";
        if (o.id == null) o.id = lista.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
        if (!o.imagem) delete o.imagem;
        return o;
      },
    },
  };

  // ---------------- COMISSÃO TÉCNICA ----------------
  CFG.comissao = {
    singular: "membro", novoRot: "Novo membro", inicio: false, ordenavel: true,
    titulo: (c) => c.cargo || "(sem cargo)",
    sub: (c) => (c.ativo === false ? "Vaga disponível" : [c.nome, c.cert].filter(Boolean).join(" · ")),
    img: (c) => c.foto, icone: "fa-user",
    busca: (c) => `${c.cargo} ${c.nome}`,
    novo: () => ({ ativo: true, cert: "" }),
    form: (c) => `
      <div class="grid sm:grid-cols-[auto_1fr] gap-5">
        ${campoFoto("foto", c.foto, "Foto", { max: 520, icone: "fa-user" })}
        <div class="grid gap-3 content-start">
          ${campo("Cargo *", `${input("c-cargo", c.cargo || "", 'list="dl-cargo"')}<datalist id="dl-cargo">${["Técnico", "Auxiliar Técnico", "Preparador Físico", "Preparador de Goleiros", "Executivo de Futebol", "Fisioterapeuta", "Médico", "Massagista", "Roupeiro", "Analista de Desempenho"].map((x) => `<option value="${x}">`).join("")}</datalist>`)}
          <label class="flex items-center gap-2 text-sm"><input id="c-ativo" type="checkbox" ${c.ativo !== false ? "checked" : ""} class="w-4 h-4" /> Cargo preenchido <span class="text-xs text-slate-400">(desmarque para mostrar “vaga disponível”)</span></label>
          ${campo("Nome", input("c-nome", c.ativo === false && /vaga/i.test(c.nome || "") ? "" : c.nome || ""))}
          ${campo("Formação / licença (opcional)", input("c-cert", c.cert || ""), "Ex.: Licença C CBF, CREF 12345")}
        </div>
      </div>`,
    ler: (orig) => {
      if (!val("c-cargo")) throw new Error("Informe o cargo.");
      const ativo = $("c-ativo").checked;
      if (ativo && !val("c-nome")) throw new Error("Informe o nome (ou desmarque “Cargo preenchido”).");
      return { ...orig, cargo: val("c-cargo"), ativo, nome: val("c-nome") || "Vaga disponível", cert: val("c-cert"), foto: FOTOS.foto.valor };
    },
  };

  // ---------------- PARCEIROS / PATROCINADORES ----------------
  CFG.parceiros = {
    singular: "parceiro", novoRot: "Novo parceiro", inicio: false, ordenavel: true,
    titulo: (p) => (p.ativo && p.nome ? p.nome : "Cota disponível"),
    sub: (p) => [p.categoria, p.master ? "faixa grande" : ""].filter(Boolean).join(" · "),
    img: (p) => p.logo, icone: "fa-handshake", contain: true,
    busca: (p) => `${p.nome} ${p.categoria}`,
    novo: () => ({ ativo: true, categoria: "Parceiro Oficial" }),
    form: (p) => `
      <div class="grid sm:grid-cols-[auto_1fr] gap-5">
        ${campoFoto("logo", p.logo, "Logo", { max: 500, png: true, contain: true, icone: "fa-handshake", dica: "PNG com fundo transparente fica melhor." })}
        <div class="grid gap-3 content-start">
          ${campo("Categoria *", `${input("p-cat", p.categoria || "", 'list="dl-pcat"')}<datalist id="dl-pcat">${["Patrocinador Master", "Patrocinador Ouro", "Patrocinador Prata", "Parceiro Oficial", "Material Esportivo", "Transporte Oficial", "Apoiador"].map((x) => `<option value="${x}">`).join("")}</datalist>`)}
          <label class="flex items-center gap-2 text-sm"><input id="p-ativo" type="checkbox" ${p.ativo ? "checked" : ""} class="w-4 h-4" /> Parceria fechada <span class="text-xs text-slate-400">(desmarque para mostrar “cota disponível”)</span></label>
          <label class="flex items-center gap-2 text-sm"><input id="p-master" type="checkbox" ${p.master ? "checked" : ""} class="w-4 h-4" /> Destaque em faixa grande (master)</label>
          ${campo("Nome da empresa", input("p-nome", p.nome || ""))}
          ${campo("Link (site ou Instagram)", input("p-link", p.link || "", 'placeholder="https://…"'))}
        </div>
      </div>`,
    ler: (orig) => {
      if (!val("p-cat")) throw new Error("Informe a categoria.");
      const ativo = $("p-ativo").checked;
      if (ativo && !val("p-nome")) throw new Error("Informe o nome da empresa (ou desmarque “Parceria fechada”).");
      let link = val("p-link");
      if (link && !/^https?:\/\//i.test(link)) link = "https://" + link;
      const o = { ...orig, categoria: val("p-cat"), ativo, nome: val("p-nome"), link, logo: FOTOS.logo.valor };
      if ($("p-master").checked) o.master = true; else delete o.master;
      return o;
    },
  };

  // ---------- Editor de texto rico (notícias) ----------
  let selSalva = null;
  function guardarSel() {
    const s = getSelection();
    selSalva = s.rangeCount && $("ed-corpo") && $("ed-corpo").contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null;
  }
  function restaurarSel() {
    $("ed-corpo").focus();
    if (selSalva) { const s = getSelection(); s.removeAllRanges(); s.addRange(selSalva); }
  }
  function fmt(c) {
    const ed = $("ed-corpo"); ed.focus();
    if (c === "h2" || c === "h3" || c === "p") document.execCommand("formatBlock", false, "<" + c + ">");
    else if (c === "ul") document.execCommand("insertUnorderedList");
    else if (c === "ol") document.execCommand("insertOrderedList");
    else if (c === "link") {
      guardarSel();
      const u = prompt("Endereço do link (comece com https://):", "https://");
      if (!u || u === "https://") return;
      restaurarSel();
      document.execCommand("createLink", false, /^(https?:|mailto:)/i.test(u) ? u : "https://" + u);
    } else document.execCommand(c);
  }
  async function inserirImagem(inp) {
    const f = inp.files[0]; if (!f) return;
    try { const d = await lerImagem(f, 1000, false); restaurarSel(); document.execCommand("insertImage", false, d); }
    catch (e) { alert(e.message); }
    inp.value = "";
  }
  function colar(ev) {
    ev.preventDefault();
    const t = (ev.clipboardData || window.clipboardData).getData("text/plain");
    document.execCommand("insertText", false, t);
  }
  // Limpa o HTML e aplica as classes que o site já usa nas notícias
  function limparHtml(html) {
    const b = new DOMParser().parseFromString("<body>" + html + "</body>", "text/html").body;
    b.querySelectorAll("script,style,iframe,object,embed,link,meta,form").forEach((n) => n.remove());
    b.querySelectorAll("*").forEach((n) => {
      [...n.attributes].forEach((a) => {
        if (/^on/i.test(a.name) || a.name === "style" || ((a.name === "href" || a.name === "src") && /^\s*javascript:/i.test(a.value))) n.removeAttribute(a.name);
      });
    });
    b.querySelectorAll("div").forEach((d) => {
      if (!d.querySelector("p,h1,h2,h3,ul,ol,div,img,blockquote")) { const p = document.createElement("p"); p.innerHTML = d.innerHTML; d.replaceWith(p); }
    });
    [...b.childNodes].forEach((n) => {
      if (n.nodeType === 3 && n.textContent.trim()) { const p = document.createElement("p"); n.replaceWith(p); p.textContent = n.textContent; }
    });
    b.querySelectorAll("h1").forEach((h) => { const n = document.createElement("h2"); n.innerHTML = h.innerHTML; h.replaceWith(n); });
    const add = (sel, cls) => b.querySelectorAll(sel).forEach((n) => { if (!n.getAttribute("class")) n.setAttribute("class", cls); });
    b.querySelectorAll("p").forEach((p) => { if (!p.textContent.trim() && !p.querySelector("img")) p.remove(); });
    add("p", "mb-5");
    add("h2", "text-3xl font-bold mt-10 mb-5");
    add("h3", "text-2xl font-bold mt-8 mb-4");
    add("ul", "list-disc pl-6 mb-5 space-y-2");
    add("ol", "list-decimal pl-6 mb-5 space-y-2");
    add("blockquote", "border-l-4 border-america-600 pl-4 italic my-6");
    add("img", "w-full rounded-2xl my-6");
    b.querySelectorAll("a").forEach((a) => { a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener"); add("a", "underline font-semibold"); });
    return b.innerHTML.trim();
  }

  // ==================== PARTIDAS (formulário com abas) ====================
  const TIPOS = [["gol", "⚽ Gol"], ["penalti", "⚽ Pênalti"], ["gol-contra", "⚽ Gol contra"], ["amarelo", "🟨 Cartão amarelo"], ["vermelho", "🟥 Cartão vermelho"], ["sub", "🔁 Substituição"]];
  const ESTAT = { posse: "Posse de bola (%)", finalizacoes: "Finalizações", finalizacoesAlvo: "Finalizações no alvo", escanteios: "Escanteios", faltas: "Faltas", impedimentos: "Impedimentos", defesas: "Defesas do goleiro" };
  const PT = { ev: [] };
  const elencoOrd = () => SECOES.elenco.get().slice().sort((a, b) => (a.num ?? 999) - (b.num ?? 999));
  const statusDe = (p) => p.status || (typeof p.golsAmerica === "number" ? "finalizada" : "agendada");
  const linhasAdv = (arr) => (arr || []).map((x) => (typeof x === "object" ? [x.num, x.nome, x.pos].filter((y) => y != null && y !== "").join(" - ") : String(x))).join("\n");
  const parseLinhasAdv = (t) => String(t || "").split("\n").map((s) => s.trim()).filter(Boolean).map((s) => {
    const p = s.split(" - ").map((x) => x.trim());
    return /^\d+$/.test(p[0]) && p[1] ? { num: Number(p[0]), nome: p[1], ...(p[2] ? { pos: p[2] } : {}) } : s;
  });
  const parseExtras = (t) => String(t || "").split(",").map((s) => s.trim()).filter(Boolean).map((s) => (/^\d+$/.test(s) ? Number(s) : s));
  const extrasTxt = (arr) => (arr || []).filter((x) => typeof x !== "number" || !SECOES.elenco.get().some((a) => a.num === x)).join(", ");

  function extrasAtuais() {
    return [...parseExtras(val("esc-xt")), ...parseExtras(val("esc-xr"))];
  }
  function opcoesAm(sel, rot) {
    const cod = (x) => (typeof x === "number" ? "n:" + x : "s:" + x);
    const itens = elencoOrd().map((a) => [cod(a.num), `#${a.num} ${a.nome}`]);
    const vistos = new Set(itens.map((i) => i[0]));
    [...extrasAtuais(), ...(sel != null && sel !== "" ? [sel] : [])].forEach((x) => {
      if (!vistos.has(cod(x))) { vistos.add(cod(x)); itens.push([cod(x), typeof x === "number" ? "#" + x : x]); }
    });
    const atual = sel == null || sel === "" ? "" : cod(sel);
    return `<option value="">${rot}</option>` + itens.map(([v, t]) => opt(v, t, atual)).join("");
  }
  function evLinha(e, i) {
    const am = e.time !== "adversario";
    const jog = (campoNome, rot) => am
      ? `<select class="${IN}" onchange="ADM.evSel(${i},'${campoNome}',this.value)">${opcoesAm(e[campoNome], rot)}</select>`
      : `<input list="dl-adv" class="${IN}" value="${esc(e[campoNome] ?? "")}" placeholder="${rot}" onchange="ADM.evTxt(${i},'${campoNome}',this.value)">`;
    const mini = (r, h, c) => `<div class="${c}"><span class="block text-[10px] font-bold text-slate-500 mb-0.5">${r}</span>${h}</div>`;
    const sub = e.tipo === "sub";
    return `<div class="border border-slate-200 rounded-lg p-3 bg-slate-50 grid grid-cols-6 sm:grid-cols-12 gap-2 items-end">
      ${mini("Minuto", `<input class="${IN}" value="${esc(e.min ?? "")}" placeholder="23 ou 45+2" onchange="ADM.evTxt(${i},'min',this.value)">`, "col-span-2 sm:col-span-2")}
      ${mini("O que aconteceu", `<select class="${IN}" onchange="ADM.evTipo(${i},this.value)">${TIPOS.map(([v, t]) => opt(v, t, e.tipo)).join("")}</select>`, "col-span-4 sm:col-span-4")}
      ${mini("Time", `<select class="${IN}" onchange="ADM.evTime(${i},this.value)">${opt("america", "América", e.time || "america")}${opt("adversario", "Adversário", e.time)}</select>`, "col-span-4 sm:col-span-4")}
      <div class="col-span-2 sm:col-span-2 text-right"><button type="button" onclick="ADM.evDel(${i})" class="${BD}" title="Remover lance">🗑</button></div>
      ${sub
        ? mini("Quem entra", jog("entra", "Escolha…"), "col-span-3 sm:col-span-6") + mini("Quem sai", jog("sai", "Escolha…"), "col-span-3 sm:col-span-6")
        : mini(e.tipo === "gol-contra" ? "Quem fez (contra)" : "Jogador", jog("jogador", "Escolha…"), "col-span-6 sm:col-span-" + (e.tipo === "gol" ? "6" : "12")) +
          (e.tipo === "gol" ? mini("Assistência (opcional)", jog("assistencia", "Sem assistência"), "col-span-6 sm:col-span-6") : "")}
      ${mini("Observação (opcional)", `<input class="${IN}" value="${esc(e.obs ?? "")}" onchange="ADM.evTxt(${i},'obs',this.value)">`, "col-span-6 sm:col-span-12")}
    </div>`;
  }
  function desenharEventos() {
    const box = $("pt-eventos"); if (!box) return;
    box.innerHTML = PT.ev.length ? PT.ev.map(evLinha).join("") : `<p class="text-sm text-slate-500 border border-dashed rounded-lg p-4 text-center">Nenhum lance ainda. Clique em “+ Adicionar lance”.</p>`;
    const dl = $("dl-adv");
    if (dl) dl.innerHTML = parseLinhasAdv(val("ae-t") + "\n" + val("ae-r")).map((x) => `<option value="${esc(typeof x === "object" ? x.nome : x)}">`).join("");
  }
  function evAdd() { PT.ev.push({ tipo: "gol", time: "america" }); desenharEventos(); }
  function evDel(i) { PT.ev.splice(i, 1); desenharEventos(); }
  function evSet(i, c, v) { if (v === "" || v == null) delete PT.ev[i][c]; else PT.ev[i][c] = v; }
  function evTxt(i, c, v) { evSet(i, c, String(v).trim()); }
  function evSel(i, c, v) { evSet(i, c, v.startsWith("n:") ? Number(v.slice(2)) : v.startsWith("s:") ? v.slice(2) : ""); }
  function evTipo(i, t) {
    const e = PT.ev[i]; e.tipo = t;
    if (t === "sub") { delete e.jogador; delete e.assistencia; } else { delete e.entra; delete e.sai; if (t !== "gol") delete e.assistencia; }
    desenharEventos();
  }
  function evTime(i, t) { const e = PT.ev[i]; e.time = t; ["jogador", "assistencia", "entra", "sai"].forEach((k) => delete e[k]); desenharEventos(); }
  function placarDosLances() {
    let a = 0, d = 0;
    PT.ev.forEach((e) => {
      const am = e.time !== "adversario";
      if (e.tipo === "gol" || e.tipo === "penalti") am ? a++ : d++;
      else if (e.tipo === "gol-contra") am ? d++ : a++;
    });
    return { a, d };
  }
  function usarPlacarLances() {
    const { a, d } = placarDosLances();
    $("pt-ga").value = a; $("pt-gd").value = d;
    $("pt-status").value = "finalizada"; statusPt();
    erroForm("Placar atualizado com os gols dos lances: " + a + " x " + d);
  }
  function statusPt() { $("pt-placar").classList.toggle("hidden", val("pt-status") !== "finalizada"); }
  function penPt() { $("pt-pen-box").classList.toggle("hidden", !$("pt-pen").checked); }
  function contarEsc() {
    let t = 0, r = 0;
    elencoOrd().forEach((a) => { const s = val("esc-" + a.num); if (s === "t") t++; else if (s === "r") r++; });
    t += parseExtras(val("esc-xt")).length; r += parseExtras(val("esc-xr")).length;
    const el = $("esc-cont"); if (el) { el.textContent = `Titulares: ${t} · Reservas: ${r}`; el.className = "text-sm font-bold " + (t > 11 ? "text-red-600" : "text-america-700"); }
  }
  function abaPt(n) {
    ["jogo", "esc", "lances", "est"].forEach((x) => {
      $("pt-aba-" + x).classList.toggle("hidden", x !== n);
      $("pt-tab-" + x).className = "px-3 py-2 rounded-lg text-sm font-semibold " + (x === n ? "bg-america-700 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200");
    });
    if (n === "lances") desenharEventos();
    if (n === "esc") contarEsc();
  }

  CFG.partidas = {
    singular: "partida", novoRot: "Nova partida", inicio: false,
    ordenar: (l) => (a, b) => ((l[b].data || "9999") + (l[b].horario || "")).localeCompare((l[a].data || "9999") + (l[a].horario || "")),
    titulo: (p) => {
      const fin = statusDe(p) === "finalizada";
      const pl = fin ? `${p.golsAmerica ?? 0} x ${p.golsAdversario ?? 0}` : "x";
      return p.mandante === false ? `${p.adversario || "?"} ${fin ? `${p.golsAdversario ?? 0} x ${p.golsAmerica ?? 0}` : "x"} América` : `América ${pl} ${p.adversario || "?"}`;
    },
    sub: (p) => [isoParaBr(p.data) || "Data a definir", p.horario, p.competicao, p.local].filter(Boolean).join(" · "),
    img: (p) => p.adversarioEscudo, icone: "fa-shield", contain: true,
    badge: (p) => (statusDe(p) === "finalizada" ? `<span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-green-100 text-green-800">Finalizada</span>` : `<span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-800">Agendada</span>`),
    extra: (p, i) => (statusDe(p) !== "finalizada" ? `<button onclick="ADM.abrirItem('partidas',${i},{finalizar:true})" class="${BP} !py-1.5">Lançar resultado</button>` : ""),
    busca: (p) => `${p.adversario} ${p.competicao} ${p.data}`,
    novo: () => ({ status: "agendada", competicao: "Amistoso" }),
    form: (p, extra = {}) => {
      PT.ev = clone(p.eventos || []);
      const e = p.escalacao || {}, ae = p.adversarioEscalacao || {}, est = p.estatisticas || {};
      const status = extra.finalizar ? "finalizada" : statusDe(p);
      const pen = p.penaltis;
      const tab = (id, t) => `<button type="button" id="pt-tab-${id}" onclick="ADM.abaPt('${id}')" class="px-3 py-2 rounded-lg text-sm font-semibold bg-slate-100 text-slate-600">${t}</button>`;
      const noticias = (AMERICA_DATA.noticias || []).map((n) => opt(n.id, n.titulo, p.noticiaId)).join("");
      return `
      <div class="flex gap-2 flex-wrap mb-4">${tab("jogo", "1 · Jogo")}${tab("esc", "2 · Escalação")}${tab("lances", "3 · Lances")}${tab("est", "4 · Estatísticas")}</div>

      <div id="pt-aba-jogo">
        <div class="grid sm:grid-cols-2 gap-3">
          ${campo("Adversário *", input("pt-adv", p.adversario || ""))}
          ${campo("Competição", `${input("pt-comp", p.competicao || "", 'list="dl-comp"')}<datalist id="dl-comp"><option value="Amistoso"><option value="Campeonato"><option value="Copa"><option value="Torneio"></datalist>`)}
          ${campo("Data", input("pt-data", p.data || "", 'type="date"'))}
          ${campo("Horário", input("pt-hora", p.horario || "", 'type="time"'))}
          ${campo("Local / estádio", input("pt-local", p.local || ""))}
          ${campo("Fase / rodada (opcional)", input("pt-fase", p.fase || ""))}
          ${campo("América joga", `<select id="pt-mand" class="${IN}">${opt("1", "Em casa (mandante)", p.mandante === false ? "0" : "1")}${opt("0", "Fora (visitante)", p.mandante === false ? "0" : "1")}</select>`)}
          ${campo("Situação do jogo", `<select id="pt-status" class="${IN}" onchange="ADM.statusPt()">${opt("agendada", "Agendada (ainda vai acontecer)", status)}${opt("finalizada", "Finalizada (já aconteceu)", status)}</select>`)}
        </div>
        <div id="pt-placar" class="${status === "finalizada" ? "" : "hidden"} mt-4 p-4 rounded-xl bg-america-100/60 border border-america-100">
          <p class="text-sm font-bold mb-2">Placar final</p>
          <div class="flex items-center gap-3 flex-wrap">
            <div class="w-28">${campo("América", input("pt-ga", p.golsAmerica ?? "", 'type="number" min="0" inputmode="numeric"'))}</div>
            <span class="font-bold text-xl pt-5">x</span>
            <div class="w-28">${campo("Adversário", input("pt-gd", p.golsAdversario ?? "", 'type="number" min="0" inputmode="numeric"'))}</div>
            <button type="button" onclick="ADM.usarPlacarLances()" class="${BS} mt-5 !py-1.5 text-xs">Calcular pelos lances</button>
          </div>
          <label class="flex items-center gap-2 text-sm mt-3"><input id="pt-pen" type="checkbox" ${pen ? "checked" : ""} onchange="ADM.penPt()" class="w-4 h-4"> Teve disputa de pênaltis</label>
          <div id="pt-pen-box" class="${pen ? "" : "hidden"} flex items-center gap-3 mt-2">
            <div class="w-28">${campo("América", input("pt-pa", pen?.america ?? "", 'type="number" min="0"'))}</div><span class="font-bold">x</span>
            <div class="w-28">${campo("Adversário", input("pt-pd", pen?.adversario ?? "", 'type="number" min="0"'))}</div>
          </div>
        </div>
        <div class="grid sm:grid-cols-[auto_1fr] gap-5 mt-4">
          ${campoFoto("pt-escudo", p.adversarioEscudo, "Escudo do adversário", { max: 300, png: true, contain: true, icone: "fa-shield", dica: "Opcional. PNG/JPG." })}
          <div class="grid gap-3 content-start">
            <div class="grid grid-cols-3 gap-3">
              ${campo("Árbitro", input("pt-arb", p.arbitro || ""), "", "col-span-3 sm:col-span-1")}
              ${campo("Público", input("pt-pub", p.publico || ""), "", "col-span-3 sm:col-span-1")}
              ${campo("Duração (min)", input("pt-dur", p.duracao ?? "", 'type="number" min="1" placeholder="90"'), "", "col-span-3 sm:col-span-1")}
            </div>
            ${campo("Notícia com a cobertura completa", `<select id="pt-noticia" class="${IN}"><option value="">Nenhuma</option>${noticias}</select>`)}
          </div>
        </div>
        <div class="mt-3">${campo("Resumo do jogo (opcional)", `<textarea id="pt-resumo" rows="3" class="${IN}">${esc(p.resumo || "")}</textarea>`)}</div>
      </div>

      <div id="pt-aba-esc" class="hidden">
        <div class="grid sm:grid-cols-2 gap-3 mb-3">
          ${campo("Formação", input("esc-form", e.formacao || "", 'list="dl-form" placeholder="4-4-2"') + `<datalist id="dl-form">${["4-4-2", "4-3-3", "4-2-3-1", "3-5-2", "3-4-3", "5-3-2", "4-5-1"].map((f) => `<option value="${f}">`).join("")}</datalist>`)}
          ${campo("Técnico neste jogo", input("esc-tec", e.tecnico || ""))}
        </div>
        <div class="flex items-center justify-between mb-2"><p class="text-sm font-bold">Elenco do América — marque quem jogou</p><span id="esc-cont"></span></div>
        <div class="grid sm:grid-cols-2 gap-2">
          ${elencoOrd().map((a) => {
            const s = (e.titulares || []).includes(a.num) ? "t" : (e.reservas || []).includes(a.num) ? "r" : "";
            return `<div class="flex items-center gap-2 border rounded-lg p-2"><span class="w-9 text-center font-bold text-america-700">${a.num}</span><span class="flex-1 text-sm truncate">${esc(a.nome)} <span class="text-xs text-slate-400">${esc(a.pos || "")}</span></span><select id="esc-${a.num}" onchange="ADM.contarEsc()" class="border rounded px-2 py-1 text-sm">${opt("", "—", s)}${opt("t", "Titular", s)}${opt("r", "Reserva", s)}</select></div>`;
          }).join("") || `<p class="text-sm text-slate-500">Cadastre jogadores no Elenco primeiro.</p>`}
        </div>
        <div class="grid sm:grid-cols-2 gap-3 mt-3">
          ${campo("Outros titulares (fora do elenco)", input("esc-xt", extrasTxt(e.titulares), 'oninput="ADM.contarEsc()"'), "Separe por vírgula. Ex.: Nei, Zé")}
          ${campo("Outros reservas (fora do elenco)", input("esc-xr", extrasTxt(e.reservas), 'oninput="ADM.contarEsc()"'), "Separe por vírgula")}
        </div>
        <details class="mt-5 border rounded-lg p-3" ${ae.titulares?.length || ae.reservas?.length ? "open" : ""}>
          <summary class="cursor-pointer text-sm font-bold">Escalação do adversário (opcional)</summary>
          <div class="grid sm:grid-cols-2 gap-3 mt-3">
            ${campo("Formação", input("ae-form", ae.formacao || ""))}
            ${campo("Técnico", input("ae-tec", ae.tecnico || ""))}
            ${campo("Titulares (um por linha)", `<textarea id="ae-t" rows="6" class="${IN}">${esc(linhasAdv(ae.titulares))}</textarea>`, "Pode ser só o nome, ou “10 - Nome - Posição”")}
            ${campo("Reservas (um por linha)", `<textarea id="ae-r" rows="6" class="${IN}">${esc(linhasAdv(ae.reservas))}</textarea>`)}
          </div>
        </details>
      </div>

      <div id="pt-aba-lances" class="hidden">
        <datalist id="dl-adv"></datalist>
        <div class="flex items-center justify-between mb-3 gap-2 flex-wrap">
          <p class="text-sm text-slate-500">Gols, cartões e substituições. Mesmo sem o minuto, pode registrar.</p>
          <button type="button" onclick="ADM.evAdd()" class="${BP}">+ Adicionar lance</button>
        </div>
        <div id="pt-eventos" class="space-y-2"></div>
      </div>

      <div id="pt-aba-est" class="hidden">
        <p class="text-sm text-slate-500 mb-3">Opcional. Preencha só o que tiver.</p>
        <div class="grid grid-cols-[1fr_90px_90px] gap-2 items-center max-w-lg">
          <span></span><span class="text-xs font-bold text-center text-america-700">América</span><span class="text-xs font-bold text-center text-slate-500">Adversário</span>
          ${Object.keys(ESTAT).map((k) => `<span class="text-sm">${ESTAT[k]}</span>${input(`es-${k}-0`, est[k]?.[0] ?? "", 'type="number" min="0"')}${input(`es-${k}-1`, est[k]?.[1] ?? "", 'type="number" min="0"')}`).join("")}
        </div>
      </div>`;
    },
    depois: () => { abaPt("jogo"); contarEsc(); },
    ler: (orig) => {
      const o = { ...orig };
      if (!val("pt-adv")) throw new Error("Informe o nome do adversário (aba Jogo).");
      o.adversario = val("pt-adv");
      setDel(o, "adversarioEscudo", FOTOS["pt-escudo"].valor);
      setDel(o, "data", val("pt-data")); setDel(o, "horario", val("pt-hora"));
      setDel(o, "competicao", val("pt-comp")); setDel(o, "fase", val("pt-fase")); setDel(o, "local", val("pt-local"));
      o.mandante = val("pt-mand") !== "0";
      setDel(o, "arbitro", val("pt-arb")); setDel(o, "publico", val("pt-pub")); setDel(o, "duracao", num("pt-dur"));
      setDel(o, "resumo", val("pt-resumo")); setDel(o, "noticiaId", val("pt-noticia") === "" ? "" : Number(val("pt-noticia")));

      const fin = val("pt-status") === "finalizada";
      if (fin) {
        const ga = num("pt-ga"), gd = num("pt-gd");
        if (isNaN(ga) || isNaN(gd)) throw new Error("Jogo finalizado: informe o placar (aba Jogo).");
        o.status = "finalizada"; o.golsAmerica = ga; o.golsAdversario = gd;
        if ($("pt-pen").checked) {
          const pa = num("pt-pa"), pd = num("pt-pd");
          if (isNaN(pa) || isNaN(pd)) throw new Error("Informe o placar dos pênaltis.");
          o.penaltis = { america: pa, adversario: pd };
        } else delete o.penaltis;
      } else { o.status = "agendada"; delete o.golsAmerica; delete o.golsAdversario; delete o.penaltis; }

      // Escalação do América
      const atl = elencoOrd(), prev = orig.escalacao || {}, T = new Set(), R = new Set();
      atl.forEach((a) => { const s = val("esc-" + a.num); if (s === "t") T.add(a.num); else if (s === "r") R.add(a.num); });
      const ordena = (antigo, set) => { const out = (antigo || []).filter((x) => typeof x === "number" && set.has(x)); atl.forEach((a) => { if (set.has(a.num) && !out.includes(a.num)) out.push(a.num); }); return out; };
      const E = { ...prev };
      E.titulares = [...ordena(prev.titulares, T), ...parseExtras(val("esc-xt"))];
      E.reservas = [...ordena(prev.reservas, R), ...parseExtras(val("esc-xr"))];
      setDel(E, "formacao", val("esc-form")); setDel(E, "tecnico", val("esc-tec"));
      if (!E.titulares.length && !E.reservas.length && !E.formacao && !E.tecnico) delete o.escalacao; else o.escalacao = E;

      const AE = { ...(orig.adversarioEscalacao || {}) };
      AE.titulares = parseLinhasAdv(val("ae-t")); AE.reservas = parseLinhasAdv(val("ae-r"));
      setDel(AE, "formacao", val("ae-form")); setDel(AE, "tecnico", val("ae-tec"));
      if (!AE.titulares.length && !AE.reservas.length && !AE.formacao && !AE.tecnico) delete o.adversarioEscalacao; else o.adversarioEscalacao = AE;

      // Lances
      const evs = PT.ev.map((e, i) => {
        const x = { ...e }, m = String(x.min ?? "").trim();
        if (m === "") delete x.min; else x.min = /^\d+$/.test(m) ? Number(m) : m;
        if (x.tipo === "sub") {
          if (x.entra == null || x.sai == null) throw new Error(`Lance ${i + 1} (aba Lances): informe quem entra e quem sai.`);
          delete x.jogador; delete x.assistencia;
        } else {
          if (x.jogador == null) throw new Error(`Lance ${i + 1} (aba Lances): escolha o jogador.`);
          delete x.entra; delete x.sai;
          if (x.tipo !== "gol") delete x.assistencia;
        }
        if (!x.obs) delete x.obs;
        return x;
      });
      const cm = (m) => { const [a, b] = String(m).split("+"); return (parseInt(a) || 0) + (parseInt(b) || 0) / 100; };
      if (evs.length && evs.every((x) => x.min != null)) evs.sort((a, b) => cm(a.min) - cm(b.min));
      if (evs.length) o.eventos = evs; else delete o.eventos;

      if (fin && evs.some((x) => /gol|penalti/.test(x.tipo))) {
        const { a, d } = placarDosLances();
        if ((a !== o.golsAmerica || d !== o.golsAdversario) && !confirm(`O placar (${o.golsAmerica} x ${o.golsAdversario}) é diferente dos gols registrados nos lances (${a} x ${d}). Salvar assim mesmo?`)) return false;
      }

      // Estatísticas
      const S = { ...(orig.estatisticas || {}) };
      Object.keys(ESTAT).forEach((k) => {
        const a = num(`es-${k}-0`), d = num(`es-${k}-1`);
        delete S[k];
        if (!isNaN(a) || !isNaN(d)) S[k] = [isNaN(a) ? 0 : a, isNaN(d) ? 0 : d];
      });
      if (Object.keys(S).length) o.estatisticas = S; else delete o.estatisticas;
      return o;
    },
  };

  // ==================== TELAS GENÉRICAS: painel, lista, formulário ====================
  const ST = { k: null, idx: -1 };
  const permitidas = () => Object.keys(SECOES).filter((k) => SECOES[k].papeis.includes(sessao.papel));

  function abrirPainel() {
    if (!sessao) return abrirLogin();
    ST.inline = false;
    const itens = permitidas();
    const rapidas = [["partidas", "Nova partida", "fa-futbol"], ["elenco", "Novo jogador", "fa-user-plus"], ["noticias", "Nova notícia", "fa-pen-to-square"]].filter(([k]) => itens.includes(k));
    const sub = ehDono() ? "👑 Dono do site — controle total" : sessao.papel === "adm" ? "Administrador — edita o site e gerencia a comissão técnica" : "Comissão técnica — elenco, partidas e comissão";
    modal(
      titulo(`Olá, ${esc(sessao.nome)}`, sub) + `<button onclick="ADM.sair()" class="ml-auto text-sm underline text-red-600">Sair</button><button onclick="ADM.fechar()" class="text-slate-400 hover:text-slate-700 text-xl px-2">✕</button>`,
      `<div class="mb-5 px-3 py-2.5 rounded-lg bg-america-100/70 border border-america-600/20 text-sm text-america-900"><i class="fa-solid fa-circle-info mr-1"></i> Com o login feito, os botões <b>＋</b> e <b>✏️</b> aparecem direto nas páginas do site. Este painel é a visão completa.</div>
       <p class="text-xs font-bold uppercase text-slate-400 mb-2">Ações rápidas</p>
       <div class="flex flex-wrap gap-2 mb-6">${rapidas.map(([k, t, i]) => `<button onclick="ADM.abrirItem('${k}',-1)" class="${BP}"><i class="fa-solid ${i} mr-1"></i> ${t}</button>`).join("")}</div>
       <p class="text-xs font-bold uppercase text-slate-400 mb-2">Gerenciar</p>
       <div class="grid sm:grid-cols-2 gap-3">${itens.map((k) => `<button onclick="ADM.abrirLista('${k}')" class="text-left border rounded-xl p-4 hover:bg-america-100/60 hover:border-america-600 flex items-center gap-3">
          <span class="w-11 h-11 rounded-lg bg-america-700 text-white flex items-center justify-center shrink-0"><i class="fa-solid ${SECOES[k].icone}"></i></span>
          <span class="min-w-0"><b class="block">${SECOES[k].rotulo}</b><span class="text-xs text-slate-500">${SECOES[k].desc} · ${SECOES[k].get().length} cadastrado(s)</span></span></button>`).join("")}</div>
       <p class="text-xs font-bold uppercase text-slate-400 mt-6 mb-2">Segurança e conta</p>
       <div class="flex flex-wrap gap-2"><button onclick="ADM.abrirAtividade()" class="${BS}">🕘 Atividade e desfazer</button><button onclick="ADM.abrirSenha()" class="${BS}">🔑 Trocar minha senha</button>${sessao.papel === "adm" ? `<button onclick="ADM.abrirUsuarios()" class="${BS}">👥 Usuários e senhas</button>` : ""}</div>`,
      "");
  }

  function cartao(k, it, i, pos, total) {
    const c = CFG[k];
    const img = c.img(it);
    const mover = c.ordenavel ? `<div class="flex flex-col"><button ${pos === 0 ? "disabled" : ""} onclick="ADM.mover('${k}',${i},-1)" class="px-2 text-slate-500 hover:text-america-700 disabled:opacity-20" title="Subir">▲</button><button ${pos === total - 1 ? "disabled" : ""} onclick="ADM.mover('${k}',${i},1)" class="px-2 text-slate-500 hover:text-america-700 disabled:opacity-20" title="Descer">▼</button></div>` : "";
    return `<div class="adm-card border rounded-xl p-3 flex items-center gap-3 bg-white" data-busca="${esc(c.busca(it).toLowerCase())}">
      ${mover}
      <div class="w-14 h-14 shrink-0 rounded-lg bg-slate-100 overflow-hidden flex items-center justify-center">${img ? `<img src="${esc(img)}" class="w-full h-full ${c.contain ? "object-contain" : "object-cover"}" onerror="this.remove()">` : `<i class="fa-solid ${c.icone} text-slate-300 text-xl"></i>`}</div>
      <div class="min-w-0 flex-1"><div class="font-semibold text-sm truncate">${esc(c.titulo(it))}</div><div class="text-xs text-slate-500 truncate">${esc(c.sub(it))}</div>${c.badge ? `<div class="mt-1">${c.badge(it)}</div>` : ""}</div>
      <div class="flex items-center gap-2 shrink-0 flex-wrap justify-end">${c.extra ? c.extra(it, i) : ""}<button onclick="ADM.abrirItem('${k}',${i})" class="${BS} !py-1.5">✏️ Editar</button><button onclick="ADM.excluir('${k}',${i})" class="${BD} !py-1.5" title="Excluir">🗑</button></div>
    </div>`;
  }

  function abrirLista(k, aviso) {
    if (!sessao || !SECOES[k].papeis.includes(sessao.papel)) return;
    ST.k = k; ST.inline = false;
    const c = CFG[k], lista = SECOES[k].get();
    const ordem = lista.map((_, i) => i);
    if (c.ordenar) ordem.sort(c.ordenar(lista));
    modal(
      `<button onclick="ADM.abrirPainel()" class="${BS} !py-1.5" title="Voltar">←</button>` + titulo(SECOES[k].rotulo, `${lista.length} cadastrado(s)`) + `<button onclick="ADM.abrirHistorico('${k}')" class="${BS} ml-auto !py-1.5" title="Versões anteriores">🕘 <span class="hidden sm:inline">Histórico</span></button><button onclick="ADM.abrirItem('${k}',-1)" class="${BP}">＋ ${c.novoRot}</button>` + `<button onclick="ADM.fechar()" class="text-slate-400 hover:text-slate-700 text-xl px-2">✕</button>`,
      `${aviso ? `<div class="mb-3 px-3 py-2 rounded-lg bg-green-50 border border-green-200 text-green-800 text-sm">${aviso}</div>` : ""}
       ${lista.length > 5 ? `<input id="adm-busca" oninput="ADM.filtrar()" placeholder="🔍 Buscar…" class="${IN} mb-3">` : ""}
       <div id="adm-lista" class="space-y-2">${ordem.map((i, pos) => cartao(k, lista[i], i, pos, ordem.length)).join("") || `<div class="text-center text-slate-500 py-10 border border-dashed rounded-xl">Nada cadastrado ainda.<br><button onclick="ADM.abrirItem('${k}',-1)" class="${BP} mt-3">＋ ${c.novoRot}</button></div>`}</div>`,
      "");
  }
  function filtrar() {
    const q = val("adm-busca").toLowerCase();
    document.querySelectorAll(".adm-card").forEach((el) => (el.style.display = el.dataset.busca.includes(q) ? "" : "none"));
  }

  function abrirItem(k, idx, extra = {}) {
    if (!sessao || !SECOES[k].papeis.includes(sessao.papel)) return;
    ST.k = k; ST.idx = idx;
    const c = CFG[k];
    const item = idx >= 0 ? clone(SECOES[k].get()[idx]) : c.novo(extra);
    modal(
      `<button onclick="ADM.cancelar()" class="${BS} !py-1.5" title="Voltar">←</button>` + titulo(idx >= 0 ? `Editar ${c.singular}` : c.novoRot, idx >= 0 ? esc(c.titulo(item)) : SECOES[k].rotulo) + btnFechar,
      c.form(item, extra),
      `<p id="adm-erro" class="text-red-600 text-sm mr-auto"></p><button onclick="ADM.cancelar()" class="${BS}">Cancelar</button><button id="adm-salvar" onclick="ADM.salvar()" class="${BP}">💾 Salvar</button>`);
    if (c.depois) c.depois(item);
  }
  function cancelar() { if (ST.inline) fechar(); else abrirLista(ST.k); }

  async function salvar() {
    const { k, idx } = ST, c = CFG[k];
    const lista = clone(SECOES[k].get());
    let item;
    try { item = c.ler(idx >= 0 ? lista[idx] : {}, lista, idx); } catch (e) { erroForm(e.message); return; }
    if (item === false) return;
    if (idx >= 0) lista[idx] = item; else if (c.inicio) lista.unshift(item); else lista.push(item);
    const b = $("adm-salvar"); b.disabled = true; b.textContent = "Salvando…";
    const er = await gravar(k, lista);
    if (er) { if ($("adm-salvar")) { b.disabled = false; b.textContent = "💾 Salvar"; erroForm(er); } return; }
    showToast("Salvo! Já está no ar.");
    if (ST.inline) { fechar(); return; }
    abrirLista(k, `✅ ${idx >= 0 ? "Alterações salvas" : "Adicionado com sucesso"}!`);
  }

  async function excluir(k, i, doSite) {
    const c = CFG[k], lista = clone(SECOES[k].get());
    if (!confirm(`Excluir “${c.titulo(lista[i])}”?\n${c.avisoExcluir ? c.avisoExcluir + "\n" : ""}Dá para desfazer depois em Atividade.`)) return;
    lista.splice(i, 1);
    const er = await gravar(k, lista);
    if (doSite) { showToast(er || "Excluído. Dá para desfazer em Atividade."); return; }
    abrirLista(k, er ? `<span class="text-red-700">${esc(er)}</span>` : "🗑 Excluído.");
  }
  async function mover(k, i, d) {
    const lista = clone(SECOES[k].get()), j = i + d;
    if (j < 0 || j >= lista.length) return;
    [lista[i], lista[j]] = [lista[j], lista[i]];
    const er = await gravar(k, lista);
    abrirLista(k, er ? `<span class="text-red-700">${esc(er)}</span>` : "");
  }

  // ---------- Histórico de versões ----------
  const fmtData = (d) => { const x = new Date(d); return isNaN(x) ? "data desconhecida" : x.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }); };
  async function api(metodo, url, corpo) {
    try {
      const r = await fetch(url, { method: metodo, headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: corpo ? JSON.stringify(corpo) : undefined });
      const d = await r.json().catch(() => ({}));
      if (r.status === 401) { sair(); abrirLogin(); return { erro: "Sessão expirada. Entre de novo." }; }
      return r.ok ? d : { erro: d.erro || "Erro." };
    } catch (e) { return { erro: "Servidor indisponível." }; }
  }
  async function abrirHistorico(k, aviso) {
    const cab = `<button onclick="ADM.abrirLista('${k}')" class="${BS} !py-1.5">←</button>` + titulo("Histórico — " + SECOES[k].rotulo, "Versões anteriores que podem ser restauradas") + btnFechar;
    modal(cab, `<p class="text-sm text-slate-500">Carregando…</p>`, "");
    const d = await api("GET", "/api/dados?historico=" + k);
    if (d.erro) return modal(cab, `<p class="text-red-600 text-sm">${esc(d.erro)}</p>`, "");
    modal(cab, `
      ${aviso ? `<div class="mb-3 px-3 py-2 rounded-lg bg-green-50 border border-green-200 text-green-800 text-sm">${aviso}</div>` : ""}
      <div class="border rounded-xl p-3 mb-3 bg-america-100/50 text-sm"><b>Versão atual</b>${d.atual ? ` — salva em ${fmtData(d.atual.atualizado_em)}${d.atual.atualizado_por ? " por <b>" + esc(d.atual.atualizado_por) + "</b>" : ""}` : " — ainda não foi editada pelo painel"}</div>
      ${d.versoes.length ? `<div class="space-y-2">${d.versoes.map((v) => `<div class="border rounded-xl p-3 flex items-center gap-3 flex-wrap"><div class="flex-1 min-w-0 text-sm">Versão de <b>${fmtData(v.salvo_em)}</b>${v.por ? " — por " + esc(v.por) : ""}<span class="block text-xs text-slate-400">${Math.round(v.tam / 1024)} KB</span></div><button onclick="ADM.restaurar('${k}',${v.id})" class="${BS} !py-1.5">↩ Restaurar</button></div>`).join("")}</div>` : `<p class="text-sm text-slate-500 border border-dashed rounded-xl p-6 text-center">Nenhuma versão antiga ainda. Elas aparecem depois da próxima alteração.</p>`}
      <p class="text-[11px] text-slate-400 mt-3">São guardadas as 10 últimas versões. Restaurar também fica no histórico, então dá para voltar atrás.</p>`, "");
  }
  async function restaurar(k, id) {
    if (!confirm("Restaurar esta versão? O conteúdo atual será substituído (mas fica guardado no histórico).")) return;
    const d = await api("PUT", "/api/dados", { secao: k, restaurar: id });
    if (d.erro) return abrirHistorico(k, `<span class="text-red-700">${esc(d.erro)}</span>`);
    SECOES[k].set(d.conteudo); rerender(); showToast("Versão restaurada.");
    abrirHistorico(k, "✅ Versão restaurada!");
  }

  // ---------- Trocar a própria senha ----------
  function abrirSenha(aviso) {
    modal(`<button onclick="ADM.abrirPainel()" class="${BS} !py-1.5">←</button>` + titulo("Trocar minha senha", esc(sessao.nome)) + btnFechar, `
      ${aviso ? `<div class="mb-3 px-3 py-2 rounded-lg bg-green-50 border border-green-200 text-green-800 text-sm">${aviso}</div>` : ""}
      <div data-enter class="max-w-sm grid gap-3">
        ${campo("Senha atual", `<input id="sn-atual" type="password" autocomplete="current-password" class="${IN}">`)}
        ${campo("Nova senha", `<input id="sn-nova" type="password" autocomplete="new-password" class="${IN}">`, "Mínimo de 6 caracteres")}
        ${campo("Repita a nova senha", `<input id="sn-rep" type="password" autocomplete="new-password" class="${IN}">`)}
      </div>`,
      `<p id="adm-erro" class="text-red-600 text-sm mr-auto"></p><button onclick="ADM.abrirPainel()" class="${BS}">Cancelar</button><button id="adm-salvar" onclick="ADM.salvarSenha()" class="${BP}">Trocar senha</button>`);
  }
  async function salvarSenha() {
    const nova = $("sn-nova").value;
    if (nova.length < 6) return erroForm("A nova senha precisa ter pelo menos 6 caracteres.");
    if (nova !== $("sn-rep").value) return erroForm("As senhas novas não são iguais.");
    const d = await api("POST", "/api/senha", { atual: $("sn-atual").value, nova });
    if (d.erro) return erroForm(d.erro);
    showToast("Senha alterada."); abrirSenha("✅ Senha alterada com sucesso!");
  }

  function abrirSenhaTemporaria(aviso) {
    modal(
      titulo("Defina sua senha definitiva", "Você entrou com uma senha temporária"),
      `${aviso ? `<div class="mb-3 px-3 py-2 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-sm">${aviso}</div>` : `<p class="text-sm text-slate-600 mb-3">Por segurança, informe a senha temporária atual e cadastre sua senha definitiva (mínimo de 6 caracteres).</p>`}
      <div data-enter class="max-w-sm grid gap-3">
        ${campo("Senha temporária atual", `<input id="sn-atual" type="password" autocomplete="current-password" class="${IN}">`)}
        ${campo("Nova senha definitiva", `<input id="sn-nova" type="password" autocomplete="new-password" class="${IN}">`, "Mínimo de 6 caracteres")}
        ${campo("Repita a nova senha definitiva", `<input id="sn-rep" type="password" autocomplete="new-password" class="${IN}">`)}
      </div>`,
      `<p id="adm-erro" class="text-red-600 text-sm mr-auto"></p><button id="adm-salvar" onclick="ADM.salvarSenhaDefinitiva()" class="${BP}">Salvar senha definitiva</button>`
    );
    setTimeout(() => $("sn-atual") && $("sn-atual").focus(), 50);
  }
  async function salvarSenhaDefinitiva() {
    const nova = $("sn-nova").value;
    if (nova.length < 6) return erroForm("A nova senha precisa ter pelo menos 6 caracteres.");
    if (nova !== $("sn-rep").value) return erroForm("As senhas novas não são iguais.");
    const d = await api("POST", "/api/senha", { atual: $("sn-atual").value, nova });
    if (d.erro) return erroForm(d.erro);
    if (sessao) { sessao.trocarSenha = false; guardarSessao(); }
    fechar(); desenharConta();
    showToast("Senha definitiva salva com sucesso!");
  }

  // ---------- Atividade (quem fez o quê) + desfazer ----------
  const ACAO = {
    editar: ["fa-pen", "alterou"], restaurar: ["fa-rotate-left", "restaurou uma versão em"],
    usuario_criar: ["fa-user-plus", "criou um usuário"], usuario_editar: ["fa-user-pen", "alterou um usuário"],
    usuario_excluir: ["fa-user-minus", "excluiu um usuário"], usuario_posse: ["fa-crown", "passou a posse do site"],
    senha_propria: ["fa-key", "trocou a própria senha"],
    login: ["fa-right-to-bracket", "entrou no painel"], login_bloqueio: ["fa-shield-halved", "teve o login bloqueado por muitas senhas erradas"],
  };
  let ATV = [];
  async function abrirAtividade(secao, aviso) {
    ST.atvSecao = secao || "";
    const cab = `<button onclick="ADM.abrirPainel()" class="${BS} !py-1.5">←</button>` + titulo("Atividade", "Tudo o que foi feito no painel, e como desfazer") + btnFechar;
    modal(cab, `<p class="text-sm text-slate-500">Carregando…</p>`, "");
    const d = await api("GET", "/api/atividade" + (secao ? "?secao=" + encodeURIComponent(secao) : ""));
    if (d.erro) return modal(cab, `<p class="text-red-600 text-sm">${esc(d.erro)}</p>`, "");
    ATV = d.itens;
    const filtro = `<select onchange="ADM.abrirAtividade(this.value)" class="${IN} mb-3 sm:w-auto"><option value="">Todas as seções</option>${permitidas().map((k) => opt(k, SECOES[k].rotulo, secao)).join("")}</select>`;
    const linha = (x, i) => {
      const [ic, verbo] = ACAO[x.acao] || ["fa-circle", esc(x.acao)];
      const rot = x.secao && SECOES[x.secao] ? SECOES[x.secao].rotulo : "";
      const pode = x.disponivel && x.versao_id && x.secao && SECOES[x.secao];
      return `<div class="border rounded-xl p-3 flex items-start gap-3 flex-wrap">
        <span class="w-9 h-9 shrink-0 rounded-full bg-america-100 text-america-700 flex items-center justify-center"><i class="fa-solid ${ic}"></i></span>
        <div class="flex-1 min-w-0 text-sm">
          <div><b>${esc(x.usuario)}</b> ${x.papel ? `<span class="text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">${rotuloPapel(x.papel)}</span>` : ""} ${verbo}${rot ? ` <b>${esc(rot)}</b>` : ""}</div>
          <div class="text-slate-600 break-words">${esc(x.resumo || "")}</div>
          <div class="text-xs text-slate-400">${fmtData(x.em)}</div>
        </div>
        ${pode ? `<button onclick="ADM.desfazer(${i})" class="${BS} !py-1.5">↩ Desfazer</button>` : ""}
      </div>`;
    };
    modal(cab, `${aviso ? `<div class="mb-3 px-3 py-2 rounded-lg bg-green-50 border border-green-200 text-green-800 text-sm">${aviso}</div>` : ""}${filtro}
      <div class="space-y-2">${d.itens.map(linha).join("") || `<p class="text-sm text-slate-500 border border-dashed rounded-xl p-6 text-center">Nada registrado ainda. As próximas alterações aparecem aqui.</p>`}</div>
      <p class="text-[11px] text-slate-400 mt-3">Este registro não pode ser apagado por ninguém. “Desfazer” devolve a seção ao estado em que ela estava antes daquela ação. O que está no site agora também fica guardado, então dá para voltar atrás de novo.</p>`, "");
  }
  async function desfazer(i) {
    const x = ATV[i];
    if (!x || !SECOES[x.secao]) return;
    if (!confirm(`Desfazer a ação de ${x.usuario}?\n\n“${x.resumo}”\n\nA seção ${SECOES[x.secao].rotulo} volta ao estado de antes dela. Alterações feitas depois dessa ação também voltam atrás (mas ficam guardadas e podem ser restauradas).`)) return;
    const d = await api("PUT", "/api/dados", { secao: x.secao, restaurar: x.versao_id });
    if (d.erro) return abrirAtividade(ST.atvSecao, `<span class="text-red-700">${esc(d.erro)}</span>`);
    SECOES[x.secao].set(d.conteudo); rerender(); showToast("Ação desfeita.");
    abrirAtividade(ST.atvSecao, "✅ Ação desfeita! O site já voltou ao estado anterior.");
  }

  // ---------- Usuários (ADM e dono) ----------
  async function abrirUsuarios(aviso) {
    const cab = `<button onclick="ADM.abrirPainel()" class="${BS} !py-1.5">←</button>` + titulo("Usuários e senhas", ehDono() ? "Você é o dono: gerencia todos" : "Você gerencia a comissão técnica") + `<button onclick="ADM.novoUsuario()" class="${BP} ml-auto">＋ <span class="hidden sm:inline">Novo usuário</span></button><button onclick="ADM.fechar()" class="text-slate-400 hover:text-slate-700 text-xl px-2">✕</button>`;
    modal(cab, `<p class="text-sm text-slate-500">Carregando…</p>`, "");
    const d = await api("GET", "/api/usuarios");
    if (d.erro) return modal(cab, `<p class="text-red-600 text-sm">${esc(d.erro)}</p>`, "");
    USUARIOS = d;
    const linha = (x, i) => {
      const papelTxt = x.dono ? "👑 Dono do site" : x.papel === "adm" ? "Administrador" : "Comissão técnica";
      const icone = x.dono ? "fa-crown" : x.papel === "adm" ? "fa-user-shield" : "fa-user-tie";
      let acoes;
      if (x.dono) acoes = `<span class="text-xs text-slate-500"><i class="fa-solid fa-lock"></i> Protegido${x.eu ? " (você)" : ""}</span>`;
      else if (x.eu) acoes = `<span class="text-xs text-slate-500">(você)</span>`;
      else if (x.gerenciavel) acoes = `<button onclick="ADM.redefinirSenha(${i})" class="${BS} !py-1.5">🔑 Nova senha</button>${ehDono() ? `<button onclick="ADM.mudarPapel(${i})" class="${BS} !py-1.5">${x.papel === "adm" ? "Tornar técnico" : "Tornar ADM"}</button>` : ""}${ehDono() && x.papel === "adm" ? `<button onclick="ADM.abrirPosse(${i})" class="${BS} !py-1.5" title="Passar a posse do site">👑 Passar posse</button>` : ""}<button onclick="ADM.excluirUsuario(${i})" class="${BD} !py-1.5" title="Excluir">🗑</button>`;
      else acoes = `<span class="text-xs text-slate-400"><i class="fa-solid fa-lock"></i> Só o dono gerencia</span>`;
      return `<div class="border rounded-xl p-3 flex items-center gap-3 flex-wrap ${x.dono ? "bg-gold-400/10 border-gold-500/40" : ""}"><span class="w-10 h-10 rounded-full ${x.dono ? "bg-gold-500" : "bg-america-700"} text-white flex items-center justify-center shrink-0"><i class="fa-solid ${icone}"></i></span><div class="flex-1 min-w-0"><div class="font-semibold text-sm">${esc(x.nome)} <span class="text-xs font-normal text-slate-400">@${esc(x.usuario)}</span></div><div class="text-xs text-slate-500">${papelTxt}</div></div><div class="flex items-center gap-2 flex-wrap justify-end">${acoes}</div></div>`;
    };
    modal(cab, `${aviso ? `<div class="mb-3 px-3 py-2 rounded-lg bg-green-50 border border-green-200 text-green-800 text-sm">${aviso}</div>` : ""}
      <div class="space-y-2">${d.map(linha).join("")}</div>
      <p class="text-[11px] text-slate-400 mt-3">O dono não pode ser excluído, rebaixado nem ter a senha trocada por outra pessoa. ADMs ajudantes editam o site e gerenciam só a comissão técnica.</p>`, "");
  }
  let USUARIOS = [];
  function novoUsuario() {
    modal(`<button onclick="ADM.abrirUsuarios()" class="${BS} !py-1.5">←</button>` + titulo("Novo usuário") + btnFechar, `
      <div data-enter class="grid sm:grid-cols-2 gap-3 max-w-xl">
        ${campo("Nome *", input("u-nome", "", 'enterkeyhint="next"'))}
        ${campo("Usuário (para entrar) *", input("u-user", "", 'autocapitalize="none" autocorrect="off" placeholder="ex.: joao" enterkeyhint="next"'), "Letras e números, sem espaços")}
        ${campo("Papel", `<select id="u-papel" class="${IN}">${opt("tecnico", "Comissão técnica (elenco, partidas e comissão)", "tecnico")}${ehDono() ? opt("adm", "Administrador ajudante (edita o site e gerencia a comissão)", "tecnico") : ""}</select>`, ehDono() ? "" : "Só o dono cria outros ADMs.")}
        ${campo("Senha inicial *", `<input id="u-senha" type="text" enterkeyhint="done" class="${IN}">`, "Mínimo de 6 caracteres. Passe para a pessoa, que pode trocar depois.")}
      </div>`,
      `<p id="adm-erro" class="text-red-600 text-sm mr-auto"></p><button onclick="ADM.abrirUsuarios()" class="${BS}">Cancelar</button><button id="adm-salvar" onclick="ADM.criarUsuario()" class="${BP}">Criar usuário</button>`);
    setTimeout(() => $("u-nome") && $("u-nome").focus(), 50);
  }
  async function criarUsuario() {
    const d = await api("POST", "/api/usuarios", { nome: val("u-nome"), usuario: val("u-user"), papel: val("u-papel"), senha: $("u-senha").value });
    if (d.erro) return erroForm(d.erro);
    abrirUsuarios("✅ Usuário criado!");
  }
  async function redefinirSenha(i) {
    const x = USUARIOS[i];
    const s = prompt(`Nova senha para ${x.nome} (mínimo 6 caracteres):`);
    if (s == null) return;
    const d = await api("PUT", "/api/usuarios", { id: x.id, senha: s });
    abrirUsuarios(d.erro ? `<span class="text-red-700">${esc(d.erro)}</span>` : "✅ Senha redefinida!");
  }
  async function mudarPapel(i) {
    const x = USUARIOS[i], novo = x.papel === "adm" ? "tecnico" : "adm";
    if (!confirm(`${novo === "adm" ? "Tornar" : "Rebaixar"} ${x.nome} (@${x.usuario}) a ${novo === "adm" ? "ADM" : "comissão técnica"}?`)) return;
    const d = await api("PUT", "/api/usuarios", { id: x.id, papel: novo });
    abrirUsuarios(d.erro ? `<span class="text-red-700">${esc(d.erro)}</span>` : "✅ Papel alterado!");
  }
  async function excluirUsuario(i) {
    const x = USUARIOS[i];
    if (!confirm(`Excluir o usuário “${x.nome}” (@${x.usuario})? Ele perde o acesso na hora.`)) return;
    const d = await api("DELETE", "/api/usuarios?id=" + x.id);
    abrirUsuarios(d.erro ? `<span class="text-red-700">${esc(d.erro)}</span>` : "🗑 Usuário excluído.");
  }
  // Passar a posse: confirma com a própria senha do dono
  function abrirPosse(i) {
    const x = USUARIOS[i];
    ST.posse = i;
    modal(`<button onclick="ADM.abrirUsuarios()" class="${BS} !py-1.5">←</button>` + titulo("Passar a posse do site", `Para ${esc(x.nome)} (@${esc(x.usuario)})`) + btnFechar, `
      <div data-enter class="max-w-sm grid gap-3">
        <div class="px-3 py-2 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-sm">Depois disso <b>${esc(x.nome)}</b> será o dono e você passa a ser um ADM comum. Só o novo dono poderá desfazer.</div>
        ${campo("Sua senha, para confirmar", `<input id="po-senha" type="password" autocomplete="current-password" enterkeyhint="done" class="${IN}">`)}
      </div>`,
      `<p id="adm-erro" class="text-red-600 text-sm mr-auto"></p><button onclick="ADM.abrirUsuarios()" class="${BS}">Cancelar</button><button id="adm-salvar" onclick="ADM.confirmarPosse()" class="${BP}">Passar a posse</button>`);
    setTimeout(() => $("po-senha") && $("po-senha").focus(), 50);
  }
  async function confirmarPosse() {
    const x = USUARIOS[ST.posse];
    if (!x) return;
    const d = await api("PUT", "/api/usuarios", { id: x.id, tornarDono: true, minhaSenha: $("po-senha").value });
    if (d.erro) return erroForm(d.erro);
    await atualizarEu(); desenharConta();
    abrirUsuarios(`✅ ${esc(x.nome)} agora é o dono do site.`);
  }

  // ---------- Conta, botão + e botões de editar no próprio site ----------
  const MB = "flex items-center gap-3 w-full text-left px-4 py-3.5 rounded-xl text-sm font-semibold text-slate-200 hover:bg-america-800 hover:text-white transition";
  const ACOES_ROTA = { inicio: ["noticias", "partidas", "parceiros"], historia: ["historia"], gestao: ["gestao"], modalidades: ["elenco", "comissao"], partidas: ["partidas"], noticias: ["noticias"], negocios: ["parceiros"], contatos: ["parceiros"] };

  // Abertos a partir do site: ao salvar/cancelar a janela fecha e você volta para a página
  function editar(k, idx, prefill = {}) {
    if (!sessao || !SECOES[k] || !SECOES[k].papeis.includes(sessao.papel)) return;
    ST.inline = true; abrirItem(k, idx, prefill);
  }
  const novo = (k) => editar(k, -1);

  // Abre direto de uma seção sem abrir o menu flutuante
  function novoSecao(k, prefill = {}) {
    if (!SECOES[k]) return;
    if (!sessao) {
      abrirLogin();
      return;
    }
    if (!SECOES[k].papeis.includes(sessao.papel)) {
      showToast("Você não tem permissão para adicionar itens nesta seção.");
      return;
    }
    fabFechar();
    editar(k, -1, prefill || {});
  }

  const apagar = (k, i) => excluir(k, i, true);
  const abrirConta = () => (sessao ? abrirPainel() : abrirLogin());

  function injetarBarras() {
    document.querySelectorAll(".ed-bar").forEach((e) => e.remove());
    if (!sessao) return;
    document.querySelectorAll("[data-ed]").forEach((el) => {
      const [k, i] = el.dataset.ed.split(":");
      if (!SECOES[k] || !SECOES[k].papeis.includes(sessao.papel)) return;
      const bar = document.createElement("div");
      bar.className = "ed-bar";
      bar.innerHTML = `<button type="button" title="Editar" aria-label="Editar"><i class="fa-solid fa-pen"></i></button><button type="button" class="ed-del" title="Excluir" aria-label="Excluir"><i class="fa-solid fa-trash"></i></button>`;
      const parar = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
      bar.onclick = (ev) => ev.stopPropagation();
      bar.children[0].onclick = (ev) => { parar(ev); editar(k, Number(i)); };
      bar.children[1].onclick = (ev) => { parar(ev); apagar(k, Number(i)); };
      el.appendChild(bar);
    });
  }
  let agendado = false;
  const agendar = () => { if (agendado) return; agendado = true; requestAnimationFrame(() => { agendado = false; injetarBarras(); }); };

  function fabMontar() {
    let f = $("ed-fab");
    if (!sessao) { if (f) f.remove(); return; }
    if (f) return;
    f = document.createElement("div");
    f.id = "ed-fab";
    f.innerHTML = `<div id="ed-fab-menu" class="hidden"></div><button id="ed-fab-btn" type="button" aria-expanded="false" aria-label="Adicionar ou editar" onclick="event.stopPropagation();ADM.fabToggle()"><i class="fa-solid fa-plus"></i></button>`;
    document.body.appendChild(f);
  }
  function fabItens() {
    const rota = (typeof currentState !== "undefined" && currentState.route) || "inicio";
    const b = (txt, fn, cls = "") => `<button type="button" class="${cls}" onclick="${fn}">${txt}</button>`;
    return (ACOES_ROTA[rota] || []).filter((k) => SECOES[k].papeis.includes(sessao.papel)).map((k) => b(`＋ ${CFG[k].novoRot}`, `ADM.fabFechar();ADM.novo('${k}')`)).join("")
      + b("🕘 Atividade e desfazer", "ADM.fabFechar();ADM.abrirAtividade()")
      + b(edOff ? "✏️ Mostrar botões de edição" : "🙈 Esconder botões de edição", "ADM.alternarEdicao()")
      + b("⚙ Painel completo", "ADM.fabFechar();ADM.abrirPainel()", "ed-sep");
  }
  function fabSincronizarIcone(aberto) {
    const btn = $("ed-fab-btn");
    if (!btn) return;
    btn.setAttribute("aria-expanded", aberto ? "true" : "false");
    const ic = btn.querySelector("i");
    if (ic) {
      ic.classList.toggle("fa-plus", !aberto);
      ic.classList.toggle("fa-xmark", aberto);
    }
  }
  function fabToggle() {
    const m = $("ed-fab-menu"), btn = $("ed-fab-btn");
    if (!m || !btn) return;
    const estaAberto = !m.classList.contains("hidden") || btn.getAttribute("aria-expanded") === "true";
    if (estaAberto) {
      fabFechar();
      return;
    }
    m.innerHTML = fabItens();
    m.classList.remove("hidden");
    m.style.removeProperty("display");
    fabSincronizarIcone(true);
  }
  function fabFechar() {
    const m = $("ed-fab-menu");
    if (m) {
      m.classList.add("hidden");
      m.style.display = "none";
    }
    fabSincronizarIcone(false);
  }

  function alternarEdicao() {
    edOff = !edOff;
    try { sessionStorage.setItem("america_ed_off", edOff ? "1" : "0"); } catch (e) {}
    fabFechar(); desenharConta();
    showToast(edOff ? "Botões de edição escondidos. Veja o site como o torcedor." : "Botões de edição visíveis.");
  }

  // Botão da conta no cabeçalho + itens da conta dentro do menu de 3 tracinhos
  function desenharConta() {
    const b = $("conta-btn");
    if (b) {
      b.innerHTML = sessao
        ? `<i class="fa-solid ${ehDono() ? "fa-crown text-gold-400" : "fa-user-shield"}"></i><span class="hidden sm:inline max-w-[8rem] truncate">${esc(String(sessao.nome || "").split(" ")[0])}</span>`
        : `<i class="fa-solid fa-lock"></i><span class="hidden sm:inline">Entrar</span>`;
      b.setAttribute("aria-label", sessao ? "Meu painel" : "Entrar");
    }
    const mc = $("menu-conta");
    if (mc) {
      const item = (ic, t, fn) => `<button type="button" onclick="toggleMobileMenu(false);${fn}" class="${MB}"><i class="fa-solid ${ic} w-5 text-center text-emerald-400"></i><span>${t}</span></button>`;
      mc.innerHTML = sessao
        ? `<p class="px-4 pt-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">${ehDono() ? "👑 Dono" : sessao.papel === "adm" ? "Administrador" : "Comissão técnica"} · ${esc(sessao.nome)}</p>`
          + item("fa-gauge", "Meu painel", "ADM.abrirPainel()") + item("fa-clock-rotate-left", "Atividade e desfazer", "ADM.abrirAtividade()")
          + item(edOff ? "fa-pen" : "fa-eye-slash", edOff ? "Mostrar botões de edição" : "Esconder botões de edição", "ADM.alternarEdicao()")
          + item("fa-right-from-bracket", "Sair", "ADM.sair()")
        : item("fa-lock", "Entrar (ADM e comissão técnica)", "ADM.abrirLogin()");
    }
    document.body.classList.toggle("ed-on", !!sessao);
    document.body.classList.toggle("ed-off", !!sessao && edOff);
    fabMontar(); injetarBarras();
  }

  document.addEventListener("DOMContentLoaded", () => {
    ["app-content", "parceiros-faixa"].forEach((id) => { const el = $(id); if (el) new MutationObserver(agendar).observe(el, { childList: true }); });
    desenharConta();
  });
  window.addEventListener("load", () => { if (token) atualizarEu().then(() => { desenharConta(); if (sessao && sessao.trocarSenha) abrirSenhaTemporaria(); }); });
  document.addEventListener("click", (e) => { if (!e.target.closest("#ed-fab")) fabFechar(); });
  // Enter envia os formulários simples (nova senha, novo usuário…), como no login
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
    const t = e.target;
    if (!t.closest || !t.closest("[data-enter]") || t.tagName === "TEXTAREA" || t.tagName === "BUTTON" || t.isContentEditable) return;
    e.preventDefault();
    const b = $("adm-salvar");
    if (b && !b.disabled) b.click();
  });

  // ---------- API pública (usada pelos onclick do HTML) ----------
  window.ADM = {
    fechar, login, sair, abrirPainel, abrirLista, abrirItem, cancelar, salvar, excluir, mover, filtrar,
    escolherFoto, removerFoto, fmt, guardarSel, inserirImagem, colar,
    abrirHistorico, restaurar, abrirSenha, salvarSenha, abrirSenhaTemporaria, salvarSenhaDefinitiva, abrirUsuarios, novoUsuario, criarUsuario, redefinirSenha, excluirUsuario,
    abrirLogin, verSenha, abrirConta, editar, novo, novoSecao, apagar, abrirAtividade, desfazer, mudarPapel, abrirPosse, confirmarPosse,
    fabToggle, fabFechar, alternarEdicao,
    abaPt, statusPt, penPt, contarEsc, evAdd, evDel, evTxt, evSel, evTipo, evTime, usarPlacarLances,
  };
})();
