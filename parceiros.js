// ==================== FAIXA DE PARCEIROS / PATROCINADORES ====================
// Os dados ficam em AMERICA_DATA.parceiros (data.js, ou o banco via painel ADM).
(() => {
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const urlOk = (u) => (/^https?:\/\//i.test(u || "") ? u : "");

  const ed = (p) => { const i = (AMERICA_DATA.parceiros || []).indexOf(p); return i >= 0 ? `data-ed="parceiros:${i}"` : ""; };

  function cartao(p) {
    const base = "bg-gelo border border-slate-200 rounded-xl p-5 flex flex-col items-center justify-center gap-2 hover:border-america-700 transition";
    const rot = `<span class="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">${esc(p.categoria)}</span>`;
    if (!p.ativo || !p.nome) {
      return `<div ${ed(p)} class="${base}">${rot}<span class="font-display font-extrabold text-base text-america-900">COTA DISPONÍVEL</span></div>`;
    }
    const miolo = `${rot}${p.logo ? `<img src="${esc(p.logo)}" alt="${esc(p.nome)}" class="h-20 w-auto max-w-full object-contain rounded-lg" loading="lazy" onerror="this.remove()" />` : ""}<span class="font-display font-extrabold text-sm text-america-900 text-center">${esc(p.nome)}</span>`;
    const link = urlOk(p.link);
    return link
      ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer" aria-label="Abrir o site de ${esc(p.nome)}" ${ed(p)} class="${base}">${miolo}</a>`
      : `<div ${ed(p)} class="${base}">${miolo}</div>`;
  }

  function master(p) {
    const base = "max-w-lg mx-auto w-full bg-america-900 text-white rounded-2xl p-6 flex flex-col items-center justify-center shadow-md border border-america-700";
    const rot = `<span class="text-[10px] font-bold uppercase tracking-[0.3em] text-emerald-400 mb-2">${esc(p.categoria)}</span>`;
    if (!p.ativo || !p.nome) {
      return `<div ${ed(p)} class="${base}">${rot}<span class="font-display font-black text-2xl sm:text-3xl tracking-tight">COTA <span class="text-emerald-400">DISPONÍVEL</span></span></div>`;
    }
    const miolo = `${rot}${p.logo ? `<img src="${esc(p.logo)}" alt="${esc(p.nome)}" class="h-24 w-auto max-w-full object-contain rounded-lg bg-white p-2 mb-2" loading="lazy" onerror="this.remove()" />` : ""}<span class="font-display font-black text-2xl tracking-tight text-center">${esc(p.nome)}</span>`;
    const link = urlOk(p.link);
    return link ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer" ${ed(p)} class="${base}">${miolo}</a>` : `<div ${ed(p)} class="${base}">${miolo}</div>`;
  }

  function desenharParceiros() {
    const box = document.getElementById("parceiros-faixa");
    if (!box) return;
    const lista = Array.isArray(AMERICA_DATA.parceiros) ? AMERICA_DATA.parceiros : [];
    const m = lista.filter((p) => p.master), o = lista.filter((p) => !p.master);
    box.innerHTML =
      (m.length ? `<div class="grid grid-cols-1 gap-4 mb-6">${m.map(master).join("")}</div>` : "") +
      (o.length ? `<div class="grid grid-cols-2 md:grid-cols-4 gap-4">${o.map(cartao).join("")}</div>` : "");
  }

  window.desenharParceiros = desenharParceiros;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", desenharParceiros);
  else desenharParceiros();
})();
