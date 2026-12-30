// ==================== PARTIDAS: REGISTRO DE JOGOS ====================
// Os jogos ficam em AMERICA_DATA.partidas (arquivo data.js).
// Este arquivo só lê esses dados e desenha a página "Jogos & Resultados",
// a súmula de cada partida e as estatísticas dos atletas.

const MESES_ABREV = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const ROTULOS_ESTATISTICAS = {
  posse: "Posse de bola (%)",
  finalizacoes: "Finalizações",
  finalizacoesAlvo: "Finalizações no alvo",
  escanteios: "Escanteios",
  faltas: "Faltas",
  impedimentos: "Impedimentos",
  defesas: "Defesas do goleiro",
};

let filtroPartidas = "Todas";

if (!Array.isArray(AMERICA_DATA.partidas)) AMERICA_DATA.partidas = [];

// ---------- Utilidades ----------
function elencoFutebol() {
  return AMERICA_DATA.modalidades.futebol.atletas;
}

function atletaPorNum(num) {
  return elencoFutebol().find((a) => a.num === num) || null;
}

// ref pode ser: número da camisa (atleta do América), texto (nome) ou {num, nome, pos}
function nomeJogador(ref, america = true) {
  if (typeof ref === "number") {
    if (!america) return `#${ref}`;
    const a = atletaPorNum(ref);
    return a ? a.nome : `#${ref}`;
  }
  if (ref && typeof ref === "object") return ref.nome || "";
  return ref || "";
}

function numJogador(ref) {
  if (typeof ref === "number") return ref;
  if (ref && typeof ref === "object" && ref.num != null) return ref.num;
  return null;
}

function posJogador(ref, america = true) {
  if (typeof ref === "number" && america) {
    const a = atletaPorNum(ref);
    return a ? a.pos : "";
  }
  if (ref && typeof ref === "object") return ref.pos || "";
  return "";
}

function chaveJogador(ref, america = true) {
  if (ref && typeof ref === "object") return ref.nome;
  return ref;
}

// Minuto não informado aparece como "–"
function minTxt(m) {
  return m == null || m === "" ? "–" : `${m}'`;
}

// Minuto pode ser 23 ou "45+2"
function minutoJogo(m) {
  const [a, b] = String(m).split("+");
  return (parseInt(a) || 0) + (parseInt(b) || 0);
}
function chaveMinuto(m) {
  const [a, b] = String(m).split("+");
  return (parseInt(a) || 0) + (parseInt(b) || 0) / 100;
}

function partesData(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return m ? { y: +m[1], mo: +m[2], d: +m[3] } : null;
}
function dataCurta(iso) {
  const p = partesData(iso);
  return p ? `${String(p.d).padStart(2, "0")} ${MESES_ABREV[p.mo - 1]} ${p.y}` : "Data a definir";
}
function diaSemana(iso) {
  const p = partesData(iso);
  return p ? DIAS_SEMANA[new Date(p.y, p.mo - 1, p.d).getDay()] : "";
}
function chaveOrdem(p) {
  return (p.data || "9999-99-99") + " " + (p.horario || "00:00");
}

// ---------- Resultado da partida ----------
function partidaFinalizada(p) {
  const status = p.status || (typeof p.golsAmerica === "number" ? "finalizada" : "agendada");
  return status === "finalizada";
}

function placarPartida(p) {
  if (typeof p.golsAmerica === "number" && typeof p.golsAdversario === "number") {
    return { a: p.golsAmerica, d: p.golsAdversario };
  }
  let a = 0;
  let d = 0;
  (p.eventos || []).forEach((e) => {
    const am = e.time === "america";
    if (e.tipo === "gol" || e.tipo === "penalti") am ? a++ : d++;
    else if (e.tipo === "gol-contra") am ? d++ : a++;
  });
  return { a, d };
}

function resultadoPartida(p) {
  const { a, d } = placarPartida(p);
  return a > d ? "V" : a < d ? "D" : "E";
}

// ---------- Campanha e estatísticas ----------
function calcularCampanha() {
  const fin = AMERICA_DATA.partidas.filter(partidaFinalizada);
  const c = { jogos: fin.length, v: 0, e: 0, d: 0, gp: 0, gc: 0 };
  fin.forEach((p) => {
    const { a, d } = placarPartida(p);
    c.gp += a;
    c.gc += d;
    const r = resultadoPartida(p);
    if (r === "V") c.v++;
    else if (r === "E") c.e++;
    else c.d++;
  });
  c.sg = c.gp - c.gc;
  c.aproveitamento = c.jogos ? Math.round(((c.v * 3 + c.e) / (c.jogos * 3)) * 100) : 0;
  return c;
}

function calcularEstatisticasAtletas() {
  const stats = {};
  const get = (n) =>
    stats[n] || (stats[n] = { jogos: 0, minutos: 0, gols: 0, assistencias: 0, amarelos: 0, vermelhos: 0 });

  AMERICA_DATA.partidas.filter(partidaFinalizada).forEach((p) => {
    const dur = p.duracao || 90;
    const eventos = p.eventos || [];
    const entrada = {};
    const saida = {};
    ((p.escalacao || {}).titulares || []).forEach((n) => (entrada[n] = 0));

    eventos.forEach((e) => {
      if (e.time !== "america") return;
      if (e.tipo === "sub") {
        // Substituição sem minuto informado: estima no intervalo (metade do jogo)
        const mSub = e.min == null ? Math.round(dur / 2) : minutoJogo(e.min);
        if (typeof e.entra === "number") entrada[e.entra] = mSub;
        if (typeof e.sai === "number") saida[e.sai] = mSub;
      } else if (e.tipo === "vermelho" && typeof e.jogador === "number") {
        saida[e.jogador] = minutoJogo(e.min);
      }
      if ((e.tipo === "gol" || e.tipo === "penalti") && typeof e.jogador === "number") get(e.jogador).gols++;
      if (typeof e.assistencia === "number") get(e.assistencia).assistencias++;
      if (e.tipo === "amarelo" && typeof e.jogador === "number") get(e.jogador).amarelos++;
      if (e.tipo === "vermelho" && typeof e.jogador === "number") get(e.jogador).vermelhos++;
    });

    Object.keys(entrada).forEach((k) => {
      const n = Number(k);
      const s = get(n);
      s.jogos++;
      const fim = saida[n] != null ? saida[n] : dur;
      s.minutos += Math.max(0, fim - entrada[n]);
    });
  });
  return stats;
}

// Grava jogos, minutos, gols etc. dentro de cada atleta (as fichas já existentes passam a mostrar os números reais)
function sincronizarEstatisticasAtletas() {
  const st = calcularEstatisticasAtletas();
  elencoFutebol().forEach((a) => {
    const s = st[a.num] || { jogos: 0, minutos: 0, gols: 0, assistencias: 0, amarelos: 0, vermelhos: 0 };
    a.jogos = s.jogos;
    a.minutos = `${s.minutos}'`;
    a.gols = s.gols;
    a.assistencias = s.assistencias;
    a.amarelos = s.amarelos;
    a.vermelhos = s.vermelhos;
  });
}
sincronizarEstatisticasAtletas();

// ---------- Pedaços de interface ----------
function escudoAdversario(p, cls) {
  return `
    <div class="${cls} relative rounded-full bg-slate-100 border-2 border-slate-300 flex items-center justify-center overflow-hidden flex-shrink-0">
      <i class="fa-solid fa-shield text-2xl text-slate-400"></i>
      ${p.adversarioEscudo ? `<img src="${p.adversarioEscudo}" alt="${p.adversario || ""}" class="absolute inset-0 w-full h-full object-contain bg-white" onerror="this.remove()">` : ""}
    </div>`;
}

function selo(resultado) {
  const mapa = {
    V: ["Vitória", "bg-emerald-100 text-emerald-800"],
    E: ["Empate", "bg-amber-100 text-amber-800"],
    D: ["Derrota", "bg-red-100 text-red-700"],
  };
  const [txt, cls] = mapa[resultado] || ["Agendada", "bg-america-100 text-america-800"];
  return `<span class="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${cls}">${txt}</span>`;
}

function textoPenaltis(p, casa) {
  if (!p.penaltis) return "";
  const esq = casa ? p.penaltis.america : p.penaltis.adversario;
  const dir = casa ? p.penaltis.adversario : p.penaltis.america;
  return `<span class="text-xs font-semibold text-slate-500 mt-1">(${esq} x ${dir} pên.)</span>`;
}

function placarCentral(p, tamanho = "text-4xl", corTexto = "text-america-900", corX = "text-slate-300") {
  const fin = partidaFinalizada(p);
  const casa = p.mandante !== false;
  const pl = placarPartida(p);
  if (!fin) {
    return `<span class="font-sport ${tamanho} font-bold text-slate-400">X</span>
            <span class="text-xs font-semibold text-slate-500 mt-1">${p.horario || "Horário a definir"}</span>`;
  }
  return `<span class="font-sport ${tamanho} font-bold ${corTexto} tracking-wider">${casa ? pl.a : pl.d} <span class="${corX}">x</span> ${casa ? pl.d : pl.a}</span>
          ${textoPenaltis(p, casa)}`;
}

function ladosDaPartida(p, tamanhoEscudo, classeNome) {
  const casa = p.mandante !== false;
  const america = `
    <div class="flex flex-col items-center text-center w-[36%]">
      <div class="${tamanhoEscudo} mb-2">${getAmericaCrestSVG()}</div>
      <span class="${classeNome}">América Clube</span>
    </div>`;
  const adv = `
    <div class="flex flex-col items-center text-center w-[36%]">
      ${escudoAdversario(p, tamanhoEscudo + " mb-2")}
      <span class="${classeNome}">${p.adversario || "Adversário a definir"}</span>
    </div>`;
  return casa ? [america, adv] : [adv, america];
}

function cartaoPartida(p) {
  const idx = AMERICA_DATA.partidas.indexOf(p);
  const fin = partidaFinalizada(p);
  const [esq, dir] = ladosDaPartida(
    p,
    "w-14 h-14 sm:w-16 sm:h-16",
    "font-display font-extrabold text-xs sm:text-sm uppercase text-america-900 leading-tight",
  );
  return `
    <article ${edAttr("partidas", idx)} onclick="openPartidaModal(${idx})" class="cursor-pointer bg-white rounded-2xl border border-slate-200 hover:border-america-700 shadow-sm hover:shadow-xl transition overflow-hidden">
      <div class="flex items-center justify-between gap-3 px-5 py-3 bg-gelo border-b border-slate-100">
        <div class="min-w-0">
          <span class="block text-xs font-bold uppercase tracking-wider text-america-700 truncate">${p.competicao || "Competição a definir"}${p.fase ? ` • ${p.fase}` : ""}</span>
          <span class="block text-xs text-slate-500">${diaSemana(p.data)} ${dataCurta(p.data)}${p.horario && fin ? ` • ${p.horario}` : ""}</span>
        </div>
        ${selo(fin ? resultadoPartida(p) : null)}
      </div>
      <div class="flex items-center justify-between gap-2 px-4 py-6">
        ${esq}
        <div class="flex flex-col items-center justify-center w-[28%]">${placarCentral(p)}</div>
        ${dir}
      </div>
      <div class="flex items-center justify-between px-5 py-3 border-t border-slate-100 text-xs">
        <span class="text-slate-500 truncate"><i class="fa-solid fa-location-dot text-america-700 mr-1"></i>${p.local || "Local a definir"}</span>
        <span class="font-extrabold uppercase tracking-wider text-america-700 flex items-center gap-1.5 flex-shrink-0 ml-3">
          ${fin ? "Ver súmula" : "Detalhes"} <i class="fa-solid fa-arrow-right"></i>
        </span>
      </div>
    </article>`;
}

// Próximo jogo (usado no card da página inicial): o agendado mais próximo; sem data vai para o fim
function proximaPartida() {
  return (
    AMERICA_DATA.partidas
      .filter((p) => !partidaFinalizada(p))
      .sort((a, b) => chaveOrdem(a).localeCompare(chaveOrdem(b)))[0] || null
  );
}

// ---------- AGENDA DE JOGOS (calendário + lista) ----------
// Usa as mesmas partidas de AMERICA_DATA.partidas: "agendada" = jogo futuro, "finalizada" = já jogado.
let agendaMes = null; // { y, m } mês exibido no calendário (m = 1..12)

function isoHoje() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function mudarMesAgenda(delta) {
  if (!agendaMes) return;
  let m = agendaMes.m + delta, y = agendaMes.y;
  if (m < 1) { m = 12; y--; } else if (m > 12) { m = 1; y++; }
  agendaMes = { y, m };
  document.getElementById("app-content").innerHTML = renderPartidas();
}
function irParaHojeAgenda() {
  agendaMes = null;
  document.getElementById("app-content").innerHTML = renderPartidas();
}

function calendarioAgenda(todas, proximas) {
  // Mês inicial: o do próximo jogo com data; se não houver, o mês atual
  if (!agendaMes) {
    const ref = partesData((proximas.find((p) => partesData(p.data)) || {}).data) || partesData(isoHoje());
    agendaMes = { y: ref.y, m: ref.mo };
  }
  const { y, m } = agendaMes;
  const hoje = isoHoje();
  const diasNoMes = new Date(y, m, 0).getDate();
  const offset = new Date(y, m - 1, 1).getDay(); // 0 = domingo
  const nomeMes = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"][m - 1];

  let celulas = "";
  for (let i = 0; i < offset; i++) celulas += `<div class="min-h-[64px] sm:min-h-[84px]"></div>`;
  for (let d = 1; d <= diasNoMes; d++) {
    const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const jogos = todas.filter((p) => p.data === iso);
    const chips = jogos.map((p) => {
      const fin = partidaFinalizada(p);
      const pl = fin ? placarPartida(p) : null;
      const rotulo = fin && pl ? `${pl.a}x${pl.d}` : (p.horario || "Jogo");
      const cor = fin ? "bg-slate-700" : "bg-america-700";
      return `<button type="button" onclick="openPartidaModal(${AMERICA_DATA.partidas.indexOf(p)})" title="América x ${p.adversario || "A definir"}"
        class="block w-full mt-1 px-1 py-0.5 rounded ${cor} text-white text-[10px] sm:text-[11px] font-bold leading-tight truncate hover:opacity-90">
        <span class="hidden sm:inline">${rotulo} </span>${p.adversario || "A definir"}</button>`;
    }).join("");
    const ehHoje = iso === hoje;
    celulas += `
      <div class="min-h-[64px] sm:min-h-[84px] rounded-lg border ${jogos.length ? "border-america-700/40 bg-america-50" : "border-slate-100 bg-white"} p-1">
        <span class="inline-flex items-center justify-center text-[11px] font-bold ${ehHoje ? "bg-america-700 text-white rounded-full w-5 h-5" : "text-slate-500"}">${d}</span>
        ${chips}
      </div>`;
  }

  return `
    <div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5">
      <div class="flex items-center justify-between mb-3">
        <button type="button" onclick="mudarMesAgenda(-1)" aria-label="Mês anterior" class="w-9 h-9 rounded-lg border border-slate-200 hover:bg-gelo text-america-900"><i class="fa-solid fa-chevron-left"></i></button>
        <div class="text-center">
          <span class="block font-display font-extrabold text-america-900 uppercase tracking-wider">${nomeMes} ${y}</span>
          <button type="button" onclick="irParaHojeAgenda()" class="text-[11px] font-bold text-america-700 hover:underline">Ir para hoje</button>
        </div>
        <button type="button" onclick="mudarMesAgenda(1)" aria-label="Próximo mês" class="w-9 h-9 rounded-lg border border-slate-200 hover:bg-gelo text-america-900"><i class="fa-solid fa-chevron-right"></i></button>
      </div>
      <div class="grid grid-cols-7 gap-1 text-center text-[10px] sm:text-xs font-bold uppercase text-slate-400 mb-1">
        ${DIAS_SEMANA.map((s) => `<span>${s}</span>`).join("")}
      </div>
      <div class="grid grid-cols-7 gap-1">${celulas}</div>
    </div>`;
}

function listaAgenda(proximas) {
  if (!proximas.length) {
    return `<div class="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">Nenhum jogo agendado no momento.</div>`;
  }
  return `<div class="space-y-3">${proximas.map((p) => {
    const idx = AMERICA_DATA.partidas.indexOf(p);
    const pd = partesData(p.data);
    return `
      <article ${edAttr("partidas", idx)} onclick="openPartidaModal(${idx})" class="cursor-pointer flex items-stretch bg-white rounded-2xl border border-slate-200 hover:border-america-700 shadow-sm hover:shadow-lg transition overflow-hidden">
        <div class="flex flex-col items-center justify-center w-20 flex-shrink-0 bg-america-900 text-white py-3">
          <span class="font-sport text-3xl font-bold leading-none">${pd ? String(pd.d).padStart(2, "0") : "--"}</span>
          <span class="text-[11px] font-bold uppercase tracking-wider text-emerald-300">${pd ? MESES_ABREV[pd.mo - 1] : "A definir"}</span>
        </div>
        <div class="flex-1 min-w-0 px-4 py-3">
          <span class="block text-[11px] font-bold uppercase tracking-wider text-america-700 truncate">${p.competicao || "Competição a definir"}${p.fase ? ` • ${p.fase}` : ""}</span>
          <span class="block font-display font-extrabold text-america-900 truncate">América Clube x ${p.adversario || "A definir"}</span>
          <span class="block text-xs text-slate-500 truncate">
            ${pd ? diaSemana(p.data) + " • " : ""}${p.horario || "Horário a definir"} • <i class="fa-solid fa-location-dot text-america-700"></i> ${p.local || "Local a definir"}
          </span>
        </div>
        <div class="hidden sm:flex items-center pr-4 text-america-700"><i class="fa-solid fa-arrow-right"></i></div>
      </article>`;
  }).join("")}</div>`;
}

function agendaJogos(todas, agendadas) {
  const botao = typeof btnMaisSecao === "function" ? btnMaisSecao("partidas", "+ Agendar jogo", { status: "agendada" }) : "";
  return `
    <div class="mb-12">
      <div class="flex items-center justify-between gap-3 mb-4">
        <h2 class="font-display text-lg font-extrabold text-america-900 uppercase tracking-wider flex items-center gap-2.5">
          <i class="fa-solid fa-calendar-days text-america-700"></i>Agenda de Jogos
        </h2>
        ${botao}
      </div>
      <div class="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div class="lg:col-span-3">${calendarioAgenda(todas, agendadas)}</div>
        <div class="lg:col-span-2">
          <h3 class="font-display text-sm font-extrabold text-america-900 uppercase tracking-wider mb-3">Próximos jogos</h3>
          ${listaAgenda(agendadas)}
        </div>
      </div>
    </div>`;
}

// ---------- PÁGINA: JOGOS & RESULTADOS ----------
function renderPartidas() {
  const todas = AMERICA_DATA.partidas.slice();
  const agendadas = todas.filter((p) => !partidaFinalizada(p)).sort((a, b) => chaveOrdem(a).localeCompare(chaveOrdem(b)));
  const realizadas = todas.filter(partidaFinalizada).sort((a, b) => chaveOrdem(b).localeCompare(chaveOrdem(a)));

  const f = filtroPartidas;
  const letra = { "Vitórias": "V", "Empates": "E", "Derrotas": "D" };
  const mostrarAgendadas = f === "Todas" || f === "Agendadas" ? agendadas : [];
  const mostrarRealizadas =
    f === "Agendadas" ? [] : f === "Todas" ? realizadas : realizadas.filter((p) => resultadoPartida(p) === letra[f]);

  const c = calcularCampanha();
  const kpi = (rotulo, valor, cor = "text-america-900") => `
    <div class="bg-white rounded-2xl border border-slate-200 p-4 text-center shadow-sm">
      <span class="block font-sport text-3xl font-bold ${cor}">${valor}</span>
      <span class="text-[11px] font-bold uppercase tracking-wider text-slate-500">${rotulo}</span>
    </div>`;

  const filtros = ["Todas", "Vitórias", "Empates", "Derrotas", "Agendadas"];

  const grade = (lista) => `<div class="grid grid-cols-1 lg:grid-cols-2 gap-6">${lista.map(cartaoPartida).join("")}</div>`;
  const titulo = (txt, icone) => `
    <h2 class="font-display text-lg font-extrabold text-america-900 uppercase tracking-wider mb-4 flex items-center gap-2.5">
      <i class="fa-solid ${icone} text-america-700"></i>${txt}
    </h2>`;

  let corpo = "";
  if (!todas.length) {
    corpo = `
      <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-10 sm:p-14 text-center">
        <div class="w-16 h-16 mx-auto rounded-2xl bg-america-100 text-america-700 flex items-center justify-center text-2xl mb-5">
          <i class="fa-solid fa-clipboard-list"></i>
        </div>
        <h3 class="font-display text-xl font-extrabold text-america-900 mb-2">Nenhuma partida registrada ainda</h3>
        <p class="text-sm text-slate-600 max-w-lg mx-auto">
          O América Clube foi fundado em 23 de novembro de 2026. Assim que os jogos acontecerem, os resultados,
          escalações, substituições e estatísticas serão publicados aqui.
        </p>
      </div>`;
  } else {
    if (f === "Todas" || f === "Agendadas") corpo += agendaJogos(todas, agendadas);
    if (mostrarRealizadas.length) corpo += `<div class="mb-12">${titulo("Resultados", "fa-flag-checkered")}${grade(mostrarRealizadas)}</div>`;
    if (!mostrarAgendadas.length && !mostrarRealizadas.length && f !== "Todas" && f !== "Agendadas") {
      corpo = `<div class="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">Nenhuma partida encontrada neste filtro.</div>`;
    }
  }

  return `
    <div class="fade-in">
      <section class="bg-america-900 text-white py-14 border-b border-america-700">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <span class="text-xs font-bold uppercase tracking-[0.25em] text-emerald-400">Registro Oficial</span>
          <h1 class="font-display text-3xl sm:text-5xl font-black uppercase mt-2">Jogos & Resultados</h1>
          <p class="text-slate-300 max-w-2xl mt-3 text-sm sm:text-base">
            Histórico completo de todas as partidas do América Clube: placares, escalações, gols, cartões, substituições e estatísticas.
          </p>
        </div>
      </section>

      <section class="py-12 bg-gelo">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 mb-10">
            ${kpi("Jogos", c.jogos)}
            ${kpi("Vitórias", c.v, "text-emerald-700")}
            ${kpi("Empates", c.e, "text-amber-600")}
            ${kpi("Derrotas", c.d, "text-red-600")}
            ${kpi("Gols pró", c.gp)}
            ${kpi("Gols contra", c.gc)}
            ${kpi("Saldo", c.sg > 0 ? `+${c.sg}` : c.sg)}
            ${kpi("Aproveit.", `${c.aproveitamento}%`)}
          </div>

          <div class="flex flex-wrap gap-2 mb-8">
            ${filtros
              .map(
                (nome) => `
              <button onclick="filterPartidas('${nome}')" class="px-4 py-2 rounded-xl text-xs font-display font-bold uppercase tracking-wider transition ${f === nome ? "bg-america-700 text-white shadow" : "bg-white text-slate-600 border border-slate-200 hover:border-america-700"}">
                ${nome}
              </button>`,
              )
              .join("")}
          </div>

          ${corpo}
          ${tabelaEstatisticasAtletas()}
        </div>
      </section>
    </div>`;
}

function filterPartidas(nome) {
  filtroPartidas = nome;
  document.getElementById("app-content").innerHTML = renderPartidas();
}

function tabelaEstatisticasAtletas() {
  const lista = elencoFutebol()
    .filter((a) => a.jogos > 0)
    .sort((x, y) => y.gols - x.gols || y.assistencias - x.assistencias || y.jogos - x.jogos || parseInt(y.minutos) - parseInt(x.minutos));
  if (!lista.length) return "";
  return `
    <div>
      <h2 class="font-display text-lg font-extrabold text-america-900 uppercase tracking-wider mb-4 flex items-center gap-2.5">
        <i class="fa-solid fa-ranking-star text-america-700"></i>Estatísticas dos atletas
      </h2>
      <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
        <table class="w-full text-sm min-w-[560px]">
          <thead class="bg-america-900 text-white text-[11px] uppercase tracking-wider">
            <tr>
              <th class="text-left px-4 py-3">Atleta</th>
              <th class="px-3 py-3">Jogos</th>
              <th class="px-3 py-3">Minutos</th>
              <th class="px-3 py-3">Gols</th>
              <th class="px-3 py-3">Assist.</th>
              <th class="px-3 py-3"><i class="fa-solid fa-square text-yellow-400"></i></th>
              <th class="px-3 py-3"><i class="fa-solid fa-square text-red-500"></i></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${lista
              .map(
                (a) => `
              <tr class="hover:bg-gelo">
                <td class="px-4 py-3">
                  <span class="font-sport font-bold text-america-700 mr-2">#${a.num}</span>
                  <span class="font-semibold text-slate-800">${a.nome}</span>
                  <span class="text-xs text-slate-400 ml-1">${a.pos}</span>
                </td>
                <td class="text-center px-3 py-3">${a.jogos}</td>
                <td class="text-center px-3 py-3">${a.minutos}</td>
                <td class="text-center px-3 py-3 font-bold text-america-900">${a.gols}</td>
                <td class="text-center px-3 py-3">${a.assistencias}</td>
                <td class="text-center px-3 py-3">${a.amarelos}</td>
                <td class="text-center px-3 py-3">${a.vermelhos}</td>
              </tr>`,
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

// ---------- SÚMULA (modal) ----------
function secaoSumula(icone, texto, conteudo) {
  return `
    <section>
      <h3 class="font-display text-sm font-extrabold text-america-900 uppercase tracking-wider mb-4 pb-2 border-b border-slate-200 flex items-center gap-2.5">
        <i class="fa-solid ${icone} text-america-700"></i>${texto}
      </h3>
      ${conteudo}
    </section>`;
}

function rotuloTime(p, time) {
  return time === "america" ? "América Clube" : p.adversario || "Adversário";
}

function linhaDoTempo(p) {
  const eventos = (p.eventos || [])
    .filter((e) => e.tipo !== "sub")
    .slice()
    .sort((a, b) => chaveMinuto(a.min) - chaveMinuto(b.min));
  if (!eventos.length) return "";

  const tipos = {
    gol: ["fa-futbol", "text-america-700", "Gol"],
    penalti: ["fa-futbol", "text-america-700", "Gol de pênalti"],
    "gol-contra": ["fa-futbol", "text-red-500", "Gol contra"],
    "penalti-perdido": ["fa-ban", "text-red-500", "Pênalti perdido"],
    amarelo: ["fa-square", "text-yellow-400", "Cartão amarelo"],
    vermelho: ["fa-square", "text-red-600", "Cartão vermelho"],
  };

  const linhas = eventos
    .map((e) => {
      const am = e.time === "america";
      const [icone, cor, rotulo] = tipos[e.tipo] || ["fa-circle", "text-slate-400", e.tipo];
      const assist = e.assistencia != null ? ` <span class="text-slate-500">• Assistência: ${nomeJogador(e.assistencia, am)}</span>` : "";
      const obs = e.obs ? ` <span class="text-slate-500">(${e.obs})</span>` : "";
      return `
        <li class="flex items-start gap-3 p-3 rounded-xl border ${am ? "bg-emerald-50/60 border-emerald-200" : "bg-white border-slate-200"}">
          <span class="font-sport text-sm font-bold w-12 text-america-900 flex-shrink-0">${minTxt(e.min)}</span>
          <i class="fa-solid ${icone} ${cor} mt-0.5 w-5 text-center"></i>
          <div class="flex-grow text-sm">
            <span class="font-semibold text-slate-800">${rotulo}</span> — ${nomeJogador(e.jogador, am)}${assist}${obs}
            <span class="block text-[11px] text-slate-500">${rotuloTime(p, e.time)}</span>
          </div>
        </li>`;
    })
    .join("");
  return secaoSumula("fa-stopwatch", "Lances da partida", `<ul class="space-y-2">${linhas}</ul>`);
}

function blocoSubstituicoes(p) {
  const subs = (p.eventos || [])
    .filter((e) => e.tipo === "sub")
    .slice()
    .sort((a, b) => chaveMinuto(a.min) - chaveMinuto(b.min));
  if (!subs.length) return "";
  const linhas = subs
    .map((e) => {
      const am = e.time === "america";
      return `
        <li class="flex items-start gap-3 p-3 rounded-xl border ${am ? "bg-emerald-50/60 border-emerald-200" : "bg-white border-slate-200"}">
          <span class="font-sport text-sm font-bold w-12 text-america-900 flex-shrink-0">${minTxt(e.min)}</span>
          <div class="flex-grow text-sm space-y-1">
            <p><i class="fa-solid fa-arrow-up text-emerald-600 w-5"></i><span class="text-[11px] font-bold uppercase text-emerald-700 mr-1.5">Entrou</span><span class="font-semibold text-slate-800">${nomeJogador(e.entra, am)}</span></p>
            <p><i class="fa-solid fa-arrow-down text-red-500 w-5"></i><span class="text-[11px] font-bold uppercase text-red-600 mr-1.5">Saiu</span><span class="font-semibold text-slate-800">${nomeJogador(e.sai, am)}</span>${e.obs ? ` <span class="text-slate-500">(${e.obs})</span>` : ""}</p>
            <span class="block text-[11px] text-slate-500">${rotuloTime(p, e.time)}</span>
          </div>
        </li>`;
    })
    .join("");
  return secaoSumula("fa-right-left", "Substituições", `<ul class="space-y-2">${linhas}</ul>`);
}

function marcadoresJogador(chave, time, eventos) {
  const am = time === "america";
  const chip = (icone, cor, titulo, txt = "") =>
    `<span title="${titulo}" class="inline-flex items-center gap-1 text-[10px] font-bold ${cor}"><i class="fa-solid ${icone}"></i>${txt}</span>`;
  const m = [];
  eventos
    .filter((e) => e.time === time)
    .forEach((e) => {
      if ((e.tipo === "gol" || e.tipo === "penalti") && chaveJogador(e.jogador, am) === chave)
        m.push(chip("fa-futbol", "text-america-700", `Gol aos ${minTxt(e.min)}`, `${minTxt(e.min)}`));
      if (e.tipo === "gol-contra" && chaveJogador(e.jogador, am) === chave)
        m.push(chip("fa-futbol", "text-red-500", `Gol contra aos ${minTxt(e.min)}`, `${minTxt(e.min)}`));
      if (e.assistencia != null && chaveJogador(e.assistencia, am) === chave)
        m.push(chip("fa-shoe-prints", "text-slate-500", `Assistência aos ${minTxt(e.min)}`, `${minTxt(e.min)}`));
      if (e.tipo === "amarelo" && chaveJogador(e.jogador, am) === chave)
        m.push(chip("fa-square", "text-yellow-500", `Cartão amarelo aos ${minTxt(e.min)}`, `${minTxt(e.min)}`));
      if (e.tipo === "vermelho" && chaveJogador(e.jogador, am) === chave)
        m.push(chip("fa-square", "text-red-600", `Cartão vermelho aos ${minTxt(e.min)}`, `${minTxt(e.min)}`));
      if (e.tipo === "sub" && chaveJogador(e.entra, am) === chave)
        m.push(chip("fa-arrow-up", "text-emerald-600", `Entrou aos ${minTxt(e.min)}`, `${minTxt(e.min)}`));
      if (e.tipo === "sub" && chaveJogador(e.sai, am) === chave)
        m.push(chip("fa-arrow-down", "text-red-500", `Saiu aos ${minTxt(e.min)}`, `${minTxt(e.min)}`));
    });
  return m.join(" ");
}

function colunaEscalacao(p, time) {
  const am = time === "america";
  const esc = am ? p.escalacao : p.adversarioEscalacao;
  const titulo = rotuloTime(p, time);
  const cab = `<h4 class="font-display font-extrabold text-america-900 text-base mb-1">${titulo}</h4>`;
  if (!esc || !(esc.titulares || []).length) {
    return `<div class="bg-gelo rounded-2xl border border-slate-200 p-5">${cab}<p class="text-sm text-slate-500">Escalação não registrada.</p></div>`;
  }
  const eventos = p.eventos || [];
  const item = (ref) => {
    const num = numJogador(ref);
    const pos = posJogador(ref, am);
    const chave = chaveJogador(ref, am);
    return `
      <li class="flex items-center gap-2.5 py-2 border-b border-slate-100 last:border-0">
        <span class="w-8 h-8 rounded-lg ${am ? "bg-america-900 text-white" : "bg-slate-200 text-slate-700"} font-sport text-sm font-bold flex items-center justify-center flex-shrink-0">${num != null ? num : "–"}</span>
        <div class="flex-grow min-w-0">
          <span class="block text-sm font-semibold text-slate-800 truncate">${nomeJogador(ref, am)}</span>
          ${pos ? `<span class="block text-[11px] text-slate-400">${pos}</span>` : ""}
        </div>
        <div class="flex flex-wrap justify-end gap-x-2 gap-y-0.5">${marcadoresJogador(chave, time, eventos)}</div>
      </li>`;
  };
  return `
    <div class="bg-white rounded-2xl border border-slate-200 p-5">
      ${cab}
      <p class="text-xs text-slate-500 mb-3">
        ${esc.formacao ? `<span class="mr-3"><i class="fa-solid fa-diagram-project text-america-700 mr-1"></i>${esc.formacao}</span>` : ""}
        ${esc.tecnico ? `<span><i class="fa-solid fa-clipboard-user text-america-700 mr-1"></i>Técnico: ${esc.tecnico}</span>` : ""}
      </p>
      <span class="block text-[10px] font-bold uppercase tracking-widest text-emerald-700 mb-1">Titulares</span>
      <ul class="mb-4">${(esc.titulares || []).map(item).join("")}</ul>
      ${
        (esc.reservas || []).length
          ? `<span class="block text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1">Reservas</span>
             <ul>${esc.reservas.map(item).join("")}</ul>`
          : ""
      }
    </div>`;
}

function blocoEstatisticasPartida(p) {
  const st = p.estatisticas;
  if (!st) return "";
  const linhas = Object.entries(st)
    .map(([chave, par]) => {
      const [a, d] = par;
      const total = (a || 0) + (d || 0);
      const pa = total ? Math.round((a / total) * 100) : 50;
      return `
        <div>
          <div class="flex items-center justify-between text-sm mb-1">
            <span class="font-sport font-bold text-america-900">${a}</span>
            <span class="text-xs font-bold uppercase tracking-wider text-slate-500">${ROTULOS_ESTATISTICAS[chave] || chave}</span>
            <span class="font-sport font-bold text-slate-600">${d}</span>
          </div>
          <div class="flex h-2 rounded-full overflow-hidden bg-slate-200">
            <div class="bg-america-600" style="width:${pa}%"></div>
            <div class="bg-slate-400" style="width:${100 - pa}%"></div>
          </div>
        </div>`;
    })
    .join("");
  return secaoSumula(
    "fa-chart-simple",
    "Estatísticas da partida",
    `<div class="space-y-4">
       <div class="flex justify-between text-[11px] font-bold uppercase tracking-wider">
         <span class="text-america-700">América Clube</span><span class="text-slate-500">${p.adversario || "Adversário"}</span>
       </div>
       ${linhas}
     </div>`,
  );
}

function openPartidaModal(idx) {
  const p = AMERICA_DATA.partidas[idx];
  if (!p) return;
  const fin = partidaFinalizada(p);
  const [esq, dir] = ladosDaPartida(
    p,
    "w-16 h-16 sm:w-24 sm:h-24",
    "font-display font-extrabold text-sm sm:text-base uppercase text-white leading-tight",
  );
  const chip = (icone, txt) =>
    txt ? `<span class="inline-flex items-center gap-1.5 bg-america-800/80 border border-america-700 rounded-full px-3 py-1 text-xs text-slate-200"><i class="fa-solid ${icone} text-emerald-400"></i>${txt}</span>` : "";

  const temEscalacao = (p.escalacao && (p.escalacao.titulares || []).length) || (p.adversarioEscalacao && (p.adversarioEscalacao.titulares || []).length);

  document.getElementById("modal-tag").innerText = `Súmula • ${p.competicao || "Partida"}`;
  document.getElementById("modal-body").innerHTML = `
    <div class="space-y-8 max-w-4xl mx-auto">
      <div class="bg-america-900 text-white rounded-2xl p-6 sm:p-8">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-6">
          <span class="text-xs font-bold uppercase tracking-widest text-emerald-400">${p.competicao || "Competição a definir"}${p.fase ? ` • ${p.fase}` : ""}</span>
          <span class="text-xs text-slate-300">${diaSemana(p.data)} ${dataCurta(p.data)}${p.horario ? ` • ${p.horario}` : ""}</span>
        </div>
        <div class="flex items-center justify-between gap-2">
          ${esq}
          <div class="flex flex-col items-center justify-center w-[28%] text-white">
            ${placarCentral(p, "text-4xl sm:text-6xl", "text-white", "text-emerald-400")}
            <span class="mt-2">${selo(fin ? resultadoPartida(p) : null)}</span>
          </div>
          ${dir}
        </div>
        <div class="flex flex-wrap justify-center gap-2 mt-6">
          ${chip("fa-location-dot", p.local)}
          ${chip("fa-house-flag", p.mandante === false ? "América visitante" : "América mandante")}
          ${chip("fa-user-tie", p.arbitro ? `Árbitro: ${p.arbitro}` : "")}
          ${chip("fa-users", p.publico ? `Público: ${p.publico}` : "")}
        </div>
      </div>

      ${p.resumo ? secaoSumula("fa-align-left", "Resumo", `<p class="text-sm text-slate-700 leading-relaxed">${p.resumo}</p>${p.noticiaId ? `<button onclick="openNewsModal(${p.noticiaId})" class="mt-3 text-xs font-extrabold uppercase tracking-wider text-america-700 hover:text-america-900 flex items-center gap-2"><span>Ler cobertura completa</span><i class="fa-solid fa-arrow-right"></i></button>` : ""}`) : ""}

      ${fin ? linhaDoTempo(p) : ""}
      ${fin ? blocoSubstituicoes(p) : ""}

      ${
        temEscalacao
          ? secaoSumula(
              "fa-people-group",
              fin ? "Escalações" : "Escalações prováveis",
              `<div class="grid grid-cols-1 md:grid-cols-2 gap-5">${colunaEscalacao(p, "america")}${colunaEscalacao(p, "adversario")}</div>`,
            )
          : ""
      }

      ${fin ? blocoEstatisticasPartida(p) : ""}

      ${
        !fin && !temEscalacao && !p.resumo
          ? `<p class="text-sm text-slate-500 text-center">Partida ainda não realizada. A súmula será publicada após o jogo.</p>`
          : ""
      }

      <div class="pt-4 border-t border-slate-100 flex justify-end">
        <button onclick="closeModal()" class="px-6 py-3 bg-america-900 text-white font-display font-bold text-xs uppercase tracking-wider rounded-xl hover:bg-america-800 transition">
          Fechar Súmula
        </button>
      </div>
    </div>`;
  setModalFullscreen(true);
  document.getElementById("universal-modal").classList.remove("hidden");
  document.getElementById("modal-body").scrollTop = 0;
}
