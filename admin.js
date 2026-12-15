// ==================== PAINEL ADM / TÉCNICO — formulários interativos (sem JSON) ====================
// Torcedor: não vê nada. Login e permissões continuam sendo checados no SERVIDOR (/api).
// Tudo fica dentro de um IIFE: não conflita com app.js / partidas.js. Só `window.ADM` é público.
(() => {
  // ---------- Seções e permissões (o servidor confere de novo) ----------
  const SECOES = {
    partidas: { rotulo: "Partidas", desc: "Jogos, placar, escalação e lances", icone: "fa-futbol", papeis: ["adm", "tecnico"], get: () => AMERICA_DATA.partidas, set: (v) => (AMERICA_DATA.partidas = v) },
    elenco: { rotulo: "Elenco", desc: "Jogadores, fotos e posições", icone: "fa-shirt", papeis: ["adm", "tecnico"], get: () => AMERICA_DATA.modalidades.futebol.atletas, set: (v) => (AMERICA_DATA.modalidades.futebol.atletas = v) },
    noticias: { rotulo: "Notícias", desc: "Publicar e editar notícias", icone: "fa-newspaper", papeis: ["adm"], get: () => AMERICA_DATA.noticias, set: (v) => (AMERICA_DATA.noticias = v) },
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
  const rerender = () => navigateTo(currentState.route, currentState.route === "modalidades" ? currentState.modalidadeAtiva : null, "inicial");

  // Classes visuais
  const IN = "w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-america-500";
  const BP = "px-4 py-2 rounded-lg bg-america-700 hover:bg-america-800 text-white font-semibold text-sm disabled:opacity-50";
  const BS = "px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-sm font-semibold";
  const BD = "px-3 py-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-sm font-semibold";
  const campo = (rot, html, dica = "", cls = "") =>
    `<label class="block ${cls}"><span class="block text-xs font-bold text-slate-600 mb-1">${rot}</span>${html}${dica ? `<span class="block text-[11px] text-slate-400 mt-1">${dica}</span>` : ""}</label>`;
  const input = (id, valor, extra = "") => `<input id="${id}" value="${esc(valor)}" class="${IN}" ${extra} />`;

  // ---------- Sessão ----------
  let sessao = null, token = null;
  try { const x = JSON.parse(sessionStorage.getItem("america_sessao") || "null"); if (x) { sessao = x.sessao; token = x.token; } } catch (e) {}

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
    $("adm-box").scrollTop = 0;
  }
  function fechar() { const m = $("adm-modal"); if (m) m.remove(); }
  const titulo = (t, sub = "") => `<div class="min-w-0"><h2 class="text-lg font-bold leading-tight truncate">${t}</h2>${sub ? `<p class="text-xs text-slate-500 truncate">${sub}</p>` : ""}</div>`;
  const btnFechar = `<button onclick="ADM.fechar()" class="ml-auto text-slate-400 hover:text-slate-700 text-xl px-2" title="Fechar">✕</button>`;
  const erroForm = (msg) => { const e = $("adm-erro"); if (e) { e.textContent = msg; e.scrollIntoView({ block: "nearest" }); } };

  // ---------- Login ----------
  function abrirLogin() {
    modal(titulo("Acesso restrito", "Só para ADM e comissão técnica") + btnFechar, `
      <p class="text-sm text-slate-500 mb-4">Torcedores não precisam entrar.</p>
      <input id="adm-user" placeholder="Usuário" autocomplete="username" class="${IN} mb-2" />
      <input id="adm-pass" type="password" placeholder="Senha" autocomplete="current-password" class="${IN} mb-2" onkeydown="if(event.key==='Enter')ADM.login()" />
      <p id="adm-erro" class="text-red-600 text-sm"></p>`,
      `<button onclick="ADM.fechar()" class="${BS} ml-auto">Cancelar</button><button onclick="ADM.login()" class="${BP}">Entrar</button>`);
    setTimeout(() => $("adm-user") && $("adm-user").focus(), 50);
  }
  async function login() {
    const err = $("adm-erro");
    try {
      const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ usuario: val("adm-user"), senha: $("adm-pass").value }) });
      const d = await r.json();
      if (!r.ok) { err.textContent = d.erro || "Erro ao entrar."; return; }
      token = d.token; sessao = { nome: d.nome, papel: d.papel };
      sessionStorage.setItem("america_sessao", JSON.stringify({ sessao, token }));
      fechar(); desenharBotao(); abrirPainel();
    } catch (e) { err.textContent = "Servidor indisponível."; }
  }
  function sair() { sessao = null; token = null; sessionStorage.removeItem("america_sessao"); fechar(); desenharBotao(); }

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
      novo: () => ({ nac: "Brasil", jogos: 0, minutos: "", bio: "", destaque: "" }),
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
            <div id="ed-corpo" contenteditable="true" class="ed-rico min-h-[260px] max-h-[50vh] overflow-y-auto p-3 text-sm leading-relaxed outline-none" onpaste="ADM.colar(event)">${n.conteudo || ""}</div>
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
    const itens = permitidas();
    const rapidas = [["partidas", "Nova partida", "fa-futbol"], ["elenco", "Novo jogador", "fa-user-plus"], ["noticias", "Nova notícia", "fa-pen-to-square"]].filter(([k]) => itens.includes(k));
    modal(
      titulo(`Olá, ${esc(sessao.nome)}`, sessao.papel === "adm" ? "Administrador — pode editar tudo" : "Comissão técnica — elenco e partidas") + `<button onclick="ADM.sair()" class="ml-auto text-sm underline text-red-600">Sair</button><button onclick="ADM.fechar()" class="text-slate-400 hover:text-slate-700 text-xl px-2">✕</button>`,
      `<p class="text-xs font-bold uppercase text-slate-400 mb-2">Ações rápidas</p>
       <div class="flex flex-wrap gap-2 mb-6">${rapidas.map(([k, t, i]) => `<button onclick="ADM.abrirItem('${k}',-1)" class="${BP}"><i class="fa-solid ${i} mr-1"></i> ${t}</button>`).join("")}</div>
       <p class="text-xs font-bold uppercase text-slate-400 mb-2">Gerenciar</p>
       <div class="grid sm:grid-cols-2 gap-3">${itens.map((k) => `<button onclick="ADM.abrirLista('${k}')" class="text-left border rounded-xl p-4 hover:bg-america-100/60 hover:border-america-600 flex items-center gap-3">
          <span class="w-11 h-11 rounded-lg bg-america-700 text-white flex items-center justify-center"><i class="fa-solid ${SECOES[k].icone}"></i></span>
          <span><b class="block">${SECOES[k].rotulo}</b><span class="text-xs text-slate-500">${SECOES[k].desc} · ${SECOES[k].get().length} cadastrado(s)</span></span></button>`).join("")}</div>`,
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
    ST.k = k;
    const c = CFG[k], lista = SECOES[k].get();
    const ordem = lista.map((_, i) => i);
    if (c.ordenar) ordem.sort(c.ordenar(lista));
    modal(
      `<button onclick="ADM.abrirPainel()" class="${BS} !py-1.5" title="Voltar">←</button>` + titulo(SECOES[k].rotulo, `${lista.length} cadastrado(s)`) + `<button onclick="ADM.abrirItem('${k}',-1)" class="${BP} ml-auto">＋ ${c.novoRot}</button>` + `<button onclick="ADM.fechar()" class="text-slate-400 hover:text-slate-700 text-xl px-2">✕</button>`,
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
    const item = idx >= 0 ? clone(SECOES[k].get()[idx]) : c.novo();
    modal(
      `<button onclick="ADM.cancelar()" class="${BS} !py-1.5" title="Voltar">←</button>` + titulo(idx >= 0 ? `Editar ${c.singular}` : c.novoRot, idx >= 0 ? esc(c.titulo(item)) : SECOES[k].rotulo) + btnFechar,
      c.form(item, extra),
      `<p id="adm-erro" class="text-red-600 text-sm mr-auto"></p><button onclick="ADM.cancelar()" class="${BS}">Cancelar</button><button id="adm-salvar" onclick="ADM.salvar()" class="${BP}">💾 Salvar</button>`);
    if (c.depois) c.depois(item);
  }
  function cancelar() { abrirLista(ST.k); }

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
    showToast("Salvo no banco de dados.");
    abrirLista(k, `✅ ${idx >= 0 ? "Alterações salvas" : "Adicionado com sucesso"}!`);
  }

  async function excluir(k, i) {
    const c = CFG[k], lista = clone(SECOES[k].get());
    if (!confirm(`Excluir “${c.titulo(lista[i])}”?\n${c.avisoExcluir ? c.avisoExcluir + "\n" : ""}Isso não pode ser desfeito.`)) return;
    lista.splice(i, 1);
    const er = await gravar(k, lista);
    abrirLista(k, er ? `<span class="text-red-700">${esc(er)}</span>` : "🗑 Excluído.");
  }
  async function mover(k, i, d) {
    const lista = clone(SECOES[k].get()), j = i + d;
    if (j < 0 || j >= lista.length) return;
    [lista[i], lista[j]] = [lista[j], lista[i]];
    const er = await gravar(k, lista);
    abrirLista(k, er ? `<span class="text-red-700">${esc(er)}</span>` : "");
  }

  // ---------- Botão flutuante ----------
  function desenharBotao() {
    let b = $("adm-botao");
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

  // ---------- API pública (usada pelos onclick do HTML) ----------
  window.ADM = {
    fechar, login, sair, abrirPainel, abrirLista, abrirItem, cancelar, salvar, excluir, mover, filtrar,
    escolherFoto, removerFoto, fmt, guardarSel, inserirImagem, colar,
    abaPt, statusPt, penPt, contarEsc, evAdd, evDel, evTxt, evSel, evTipo, evTime, usarPlacarLances,
  };
})();
