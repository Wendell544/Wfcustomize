/* ==========================================================================
   WFCUSTOM · app v20
   Configurador com camisa 3D, carrinho, checkout e pedido pelo WhatsApp.
   O que você edita fica em js/config.js. Este arquivo é a lógica.
   ========================================================================== */
"use strict";
document.documentElement.classList.add("js");

/* ===== HELPERS ===== */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const brl = (n) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const P = PRODUTO, pers = (id) => P.personalizacoes.find((x) => x.id === id), cor = (n) => P.cores.find((c) => c.nome === n);
const lum = (h) => { const n = parseInt(h.slice(1), 16), f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); };
const wa = (t) => `https://wa.me/${CONFIG.whats}${t ? "?text=" + encodeURIComponent(t) : ""}`;
const nq = (c) => c.reduce((a, i) => a + i.q, 0), unit = (i) => pers(i.pers).preco, sub = (i) => i.q * unit(i), total = (c) => c.reduce((a, i) => a + sub(i), 0), faltam = (c) => Math.max(0, P.min - nq(c));
const fmtFrete = () => (CONFIG.frete == null ? "A combinar" : brl(CONFIG.frete));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const plural = (n, w, ws) => `${n} ${n === 1 ? w : ws || w + "s"}`;
const isMescla = (c) => !!c && (/mescla/i.test(c.nome) || c.textura === "mescla");
const RM = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const FINE = matchMedia("(hover: hover) and (pointer: fine)");
const smooth = () => (RM() ? "auto" : "smooth");
const idle = (f, t = 300) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: t }) : setTimeout(f, 30));
const MAXQ = 9999;

const I = {
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  box: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H17a4 4 0 0 0 4-4C21 6.8 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
  ruler: '<path d="M3 16 16 3l5 5L8 21z"/><path d="M7.5 12.5l2 2M10.5 9.5l2 2M13.5 6.5l2 2"/>',
  truck: '<path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12m0-1.5v-2a1.5 1.5 0 0 1 3 0V12m0-1a1.5 1.5 0 0 1 3 0v1.5m0 0a1.5 1.5 0 0 1 3 0V16a6 6 0 0 1-6 6h-1.6a6 6 0 0 1-4.7-2.3L5 15.6a1.6 1.6 0 0 1 2.5-2z"/>',
  front: '<path d="M8 3 3 6l2 4 3-1v12h8V9l3 1 2-4-5-3c-1 2-2 3-4 3S9 5 8 3z"/><path d="M10 4.2c.6 1.2 1.2 1.8 2 1.8s1.4-.6 2-1.8"/>',
  back: '<path d="M8 3 3 6l2 4 3-1v12h8V9l3 1 2-4-5-3c-1 1.2-2 1.6-4 1.6S9 4.2 8 3z"/><path d="M10 11h4"/>',
  rotate: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  zoom: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3M11 8v6M8 11h6"/>',
  photo: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-8 8"/>',
  upload: '<path d="M12 16V4m0 0L7 9m5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  bag: '<path d="M5 7h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  check: '<path d="M5 12.5 10 17.5 19 7"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  ig: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6"/>',
  shirt: '<path d="M8 3 3 6l2 4 3-1v12h8V9l3 1 2-4-5-3c-1 2-2 3-4 3S9 5 8 3z"/>',
  tag: '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>'
};
const ic = (k, cls) => `<svg viewBox="0 0 24 24"${cls ? ` class="${cls}"` : ""} aria-hidden="true">${I[k]}</svg>`;
const WA_SVG = '<svg viewBox="0 0 32 32" aria-hidden="true" style="fill:currentColor;stroke:none"><path d="M16.04 3C9.4 3 4 8.36 4 14.97c0 2.11.56 4.17 1.62 5.99L4 27l6.2-1.6a12.1 12.1 0 0 0 5.83 1.48h.01c6.63 0 12.03-5.36 12.03-11.97C28.07 8.36 22.67 3 16.04 3zm5.49 14.45c-.3-.15-1.78-.87-2.06-.97-.28-.1-.48-.15-.68.15-.2.3-.78.97-.96 1.17-.18.2-.35.22-.65.07-.3-.15-1.27-.46-2.42-1.48-.89-.79-1.5-1.77-1.67-2.07-.18-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.68-1.62-.93-2.22-.24-.58-.49-.5-.68-.51h-.58c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.1 4.48.71.31 1.27.49 1.7.63.72.23 1.37.2 1.88.12.57-.09 1.78-.72 2.03-1.42.25-.7.25-1.3.18-1.42-.08-.13-.28-.2-.58-.35z"/></svg>';

/* ===== CONTEÚDO EDITÁVEL (com padrões, caso não exista no config.js) ===== */
const DESCONTOS = (P.descontos && P.descontos.length ? P.descontos : [{ min: P.min, pct: 0 }]).slice().sort((a, b) => a.min - b.min);
const MAXPCT = Math.max(0, ...DESCONTOS.map((d) => d.pct));
const FAIXA_T = typeof FAIXA !== "undefined" && FAIXA.length ? FAIXA : ["100% Algodão", "Atacado", "Logo Personalizada", "Frete Brasil", P.cores.length + " Cores", "Mínimo " + P.min + " peças"];
const NUMS = typeof NUMEROS !== "undefined" && NUMEROS.length ? NUMEROS : [
  { n: P.cores.length, s: "", l: "cores no catálogo" },
  { n: P.min, s: "", l: "peças de pedido mínimo" },
  { n: 100, s: "%", l: "algodão" },
  { n: MAXPCT, s: "%", l: "de desconto no volume" }
];
const HERO_CORES = ["Preta", "Branca", "Vermelha", "Azul royal", "Off-white", "Verde bandeira", "Amarela", "Rosa", "Azul marinho", "Lilás", "Caramelo", "Cinza mescla"].map(cor).filter(Boolean);
if (!HERO_CORES.length) HERO_CORES.push(...P.cores);

/* ===== ESTADO ===== */
const MIGRA = { costas: "frente_costas", frentecostas: "frente_costas", frente: "peito" };
let cart = [];
try {
  cart = (JSON.parse(localStorage.getItem("wf_cart") || "[]") || []).map((i) => { const p = i.pers || MIGRA[i.p] || i.p; return { cor: i.cor, tam: i.tam, gen: i.gen, pers: MIGRA[p] || p, q: clamp(+i.q || 1, 1, MAXQ) }; }).filter((i) => pers(i.pers) && cor(i.cor));
} catch (e) { cart = []; }
const sel = { cor: P.cores[0].nome, gen: P.generos[0], pers: P.personalizacoes[0].id, q: Object.fromEntries(P.tamanhos.map((t) => [t, 0])), scale: 1 };
try { const s = JSON.parse(localStorage.getItem("wf_sel") || "{}"); if (cor(s.cor)) sel.cor = s.cor; if (P.generos.includes(s.gen)) sel.gen = s.gen; if (pers(s.pers)) sel.pers = s.pers; } catch (e) {}
const saveSel = () => { try { localStorage.setItem("wf_sel", JSON.stringify({ cor: sel.cor, gen: sel.gen, pers: sel.pers })); } catch (e) {} };
const persist = () => { try { localStorage.setItem("wf_cart", JSON.stringify(cart)); } catch (e) {} };
function save(bump) { persist(); paintBadge(bump); barPaint(); }
const PAGES = ["carrinho", "checkout", "entregas", "privacidade"];
const CURRENT = () => decodeURIComponent(location.hash.slice(1)) || "inicio", IS_HOME = () => !PAGES.includes(CURRENT());

/* ===== DESCONTO E INCENTIVO ===== */
const pctDesconto = (q) => { const t = DESCONTOS.filter((d) => q >= d.min).pop(); return t ? t.pct : 0; };
const proximoTier = (q) => DESCONTOS.find((d) => d.min > q && d.pct > pctDesconto(q));
const resumo = (c) => { const q = nq(c), s = total(c), p = pctDesconto(q), d = (s * p) / 100; return { q, subtotal: s, pct: p, desconto: d, total: s - d }; };
const incentivo = (c) => {
  const q = nq(c), f = faltam(c), t = proximoTier(q);
  if (!q) return "Comece escolhendo cor, personalização e as quantidades de cada tamanho.";
  if (f) return `Faltam <b>${plural(f, "peça")}</b> para o mínimo de ${P.min}.`;
  if (t) return `Faltam <b>${plural(t.min - q, "peça")}</b> para <b>${t.pct}% de desconto</b> no pedido todo.`;
  return MAXPCT ? `Você está no maior desconto: <b>${MAXPCT}%</b> no pedido todo.` : "Mínimo atingido. É só finalizar!";
};
const TH = [0, P.min, ...DESCONTOS.filter((d) => d.min > P.min && d.pct > 0).map((d) => d.min)];
const meterPos = (q) => { for (let i = 1; i < TH.length; i++) if (q <= TH[i]) return (i - 1 + (q - TH[i - 1]) / (TH[i] - TH[i - 1])) / (TH.length - 1); return 1; };
function meterHtml(q) {
  const ticks = TH.slice(1).map((t, i) => `<span class="tk${q >= t ? " on" : ""}" style="left:${((i + 1) / (TH.length - 1)) * 100}%" title="${t} peças"></span>`).join("");
  return `<div class="meter" role="progressbar" aria-label="Progresso do pedido" aria-valuemin="0" aria-valuemax="${TH[TH.length - 1]}" aria-valuenow="${q}"><i style="--v:${meterPos(q).toFixed(4)}"></i>${ticks}</div>`;
}
const groups = (c) => {
  const m = new Map();
  c.forEach((i) => {
    const k = i.cor + "|" + i.gen + "|" + i.pers;
    if (!m.has(k)) m.set(k, { k, cor: i.cor, gen: i.gen, pers: i.pers, sizes: {}, q: 0, sub: 0 });
    const g = m.get(k); g.sizes[i.tam] = (g.sizes[i.tam] || 0) + i.q; g.q += i.q; g.sub += sub(i);
  });
  return [...m.values()];
};
const sizesTxt = (g) => P.tamanhos.concat(Object.keys(g.sizes).filter((t) => !P.tamanhos.includes(t))).filter((t) => g.sizes[t]).map((t) => `${t}: ${g.sizes[t]}`).join(" · ");

/* ===== CAMISA 2D (reserva quando o aparelho não tem WebGL) ===== */
const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16), c = (v) => Math.max(0, Math.min(255, Math.round(v * f))).toString(16).padStart(2, "0"); return "#" + c(n >> 16) + c((n >> 8) & 255) + c(n & 255); };
const lighten = (hex, a) => { const n = parseInt(hex.slice(1), 16), ch = (v) => Math.round(v + (255 - v) * a).toString(16).padStart(2, "0"); return "#" + ch(n >> 16) + ch((n >> 8) & 255) + ch(n & 255); };
const SVG_CACHE = new Map();
function shirtSVG(hex, side = "f", logo = false) {
  const key = hex + side + (logo ? 1 : 0);
  if (SVG_CACHE.has(key)) return SVG_CACHE.get(key);
  const f = side === "f", light = lum(hex) > 0.42, out = light ? shade(hex, 0.62) : lighten(hex, 0.32);
  const body = "M148 44C165 54 235 54 252 44L326 70C340 74 348 80 354 90L392 160C394 166 392 170 387 172L338 196C333 198 329 196 327 192L310 164V372C310 384 302 392 290 392H110C98 392 90 384 90 372V164L73 192C71 196 67 198 62 196L13 172C8 170 6 166 8 160L46 90C52 80 60 74 74 70Z";
  const a = P.ancoras[f ? "peito" : "costas"], bx = { x: 8 + (a.cx - a.w / 2) * 384, y: 44 + (a.cy - a.h / 2) * 348, w: a.w * 384, h: a.h * 348 };
  const em = logo ? `<rect x="${bx.x}" y="${bx.y}" width="${bx.w}" height="${bx.h}" rx="${f ? 7 : 14}" fill="url(#g)"/><text x="${bx.x + bx.w / 2}" y="${bx.y + bx.h / 2 + (f ? 4.5 : 10)}" font-size="${f ? 12.5 : 28}" font-weight="800" text-anchor="middle" fill="#fff" font-family="Inter,Arial,sans-serif">LOGO</text>` : "";
  const col = f ? "M150 45C168 108 232 108 250 45" : "M150 45C172 74 228 74 250 45";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 420"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a855f7"/><stop offset="1" stop-color="#ec4899"/></linearGradient><linearGradient id="s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient></defs><path d="${body}" fill="${hex}"/><path d="${body}" fill="url(#s)"/><path d="${body}" fill="none" stroke="${out}" stroke-opacity=".7" stroke-width="1.6"/>${f ? `<path d="M150 45C172 66 228 66 250 45C232 108 168 108 150 45Z" fill="${shade(hex, 0.5)}"/>` : ""}<path d="${col}" fill="none" stroke="${out}" stroke-width="16" stroke-linecap="round"/><path d="${col}" fill="none" stroke="${hex}" stroke-width="12" stroke-linecap="round"/>${em}</svg>`;
  const uri = "data:image/svg+xml," + encodeURIComponent(svg);
  SVG_CACHE.set(key, uri);
  return uri;
}

/* ===== 3D ===== */
const HAS3D = !!(window.Shirt3D && Shirt3D.supported());
let hero3d = null, cfg3d = null, cfgDead = !HAS3D, LOGO = null, LOGO_IMG = null, LOGO_ID = 0, fbSide = "f";
const fbPaint = () => { const c = cor(sel.cor), f = $("#cfgFb"); if (f) f.src = shirtSVG(c.hex, fbSide, fbSide === "f" ? sel.pers !== "nenhuma" : sel.pers === "frente_costas"); };
const EMB = (k) => ({ anchor: P.ancoras[k], key: "emb" });
const scaled = (k) => { const a = P.ancoras[k], s = sel.scale; return { ...a, w: a.w * s, h: a.h * s }; };
const logoSpec = (k) => ({ img: LOGO_IMG, anchor: scaled(k), key: LOGO_IMG ? "logo" + LOGO_ID : "emb" });

/* fotos 3D estáticas (catálogo, valores, destaques, carrinho) */
const SNAP = new Map(), SNAPQ = [], SNAPWAIT = new Set();
let snapBusy = false;
function snapSpec(k) {
  const [type, val = ""] = k.split(/:(.*)/s), C = (n) => cor(n) || P.cores[0], light = C("Branca");
  if (type === "cor") { const c = C(val); return { color: c.hex, heather: isMescla(c), yaw: 0.42, w: 300, h: 324, prints: false, noShadow: true, fb: shirtSVG(c.hex) }; }
  if (type === "p") {
    const base = { color: light.hex, w: 360, h: 380, noShadow: true };
    if (val === "nenhuma") return { ...base, yaw: 0.36, prints: false, fb: shirtSVG(light.hex) };
    if (val === "peito") return { ...base, yaw: 0.3, prints: [EMB("peito"), null], fb: shirtSVG(light.hex, "f", true) };
    return { ...base, yaw: Math.PI + 0.42, prints: [EMB("peito"), EMB("costas")], fb: shirtSVG(light.hex, "b", true) };
  }
  if (type === "d") {
    const i = +val, base = { w: 440, h: 460, noShadow: true };
    if (i === 0) { const c = C("Off-white"); return { ...base, color: c.hex, yaw: 0.58, zoom: 0.58, ty: 15, prints: false, fb: shirtSVG(c.hex) }; }
    if (i === 2) { const c = C("Preta"); return { ...base, color: c.hex, yaw: -0.18, zoom: 0.74, ty: 7, prints: [EMB("peito"), null], fb: shirtSVG(c.hex, "f", true) }; }
    if (i === 3) { const c = C("Azul marinho"); return { ...base, color: c.hex, yaw: Math.PI - 0.34, prints: [EMB("peito"), EMB("costas")], fb: shirtSVG(c.hex, "b", true) }; }
    const c = P.cores[(i * 5) % P.cores.length]; return { ...base, color: c.hex, yaw: 0.4, prints: false, fb: shirtSVG(c.hex) };
  }
  if (type === "line") {
    const [cn, pid, gen] = val.split("|"), c = C(cn), lg = pid !== "nenhuma";
    return { color: c.hex, heather: isMescla(c), yaw: 0.34, w: 200, h: 210, noShadow: true, fem: gen === "Feminina" ? 1 : 0, prints: lg ? [logoSpec("peito"), pid === "frente_costas" ? logoSpec("costas") : null] : false, fb: shirtSVG(c.hex, "f", lg) };
  }
  return null;
}
function snapPut(el, k) {
  const url = SNAP.get(k); if (!url) return;
  el.classList.remove("skel"); el.dataset.done = k;
  el.innerHTML = `<img src="${url}" alt="" decoding="async">`;
}
function snapFill(root = document) {
  $$("[data-snap]", root).forEach((el) => {
    const k = el.dataset.snap; if (el.dataset.done === k) return;
    if (SNAP.has(k)) return snapPut(el, k);
    if (!SNAPWAIT.has(k)) { SNAPWAIT.add(k); SNAPQ.push(k); }
  });
  snapRun();
}
function snapRun() {
  if (snapBusy || !SNAPQ.length) return;
  if (cfgDead) { while (SNAPQ.length) { const k = SNAPQ.shift(), s = snapSpec(k); SNAPWAIT.delete(k); if (s) { SNAP.set(k, s.fb); $$(`[data-snap="${CSS.escape(k)}"]`).forEach((el) => snapPut(el, k)); } } return; }
  if (!cfg3d || !cfg3d.ready) return;
  snapBusy = true;
  const step = () => {
    const k = SNAPQ.shift();
    if (!k) { snapBusy = false; return; }
    const s = snapSpec(k);
    try {
      const cv = s && cfg3d.snapshot({ ...s, canvas: true });
      if (!cv) throw new Error("snap");
      cv.toBlob((b) => {
        SNAP.set(k, b ? URL.createObjectURL(b) : s.fb); SNAPWAIT.delete(k); cv.width = cv.height = 0;
        $$(`[data-snap="${CSS.escape(k)}"]`).forEach((el) => snapPut(el, k));
      }, "image/png");
    } catch (e) { if (s) { SNAP.set(k, s.fb); SNAPWAIT.delete(k); $$(`[data-snap="${CSS.escape(k)}"]`).forEach((el) => snapPut(el, k)); } }
    idle(step, 250);
  };
  idle(step, 250);
}
function snapshotNow(w = 168) {
  if (!cfg3d || !cfg3d.ready) return null;
  try { const c = cor(sel.cor); return cfg3d.snapshot({ color: c.hex, heather: isMescla(c), yaw: 0.3, w, h: w, noShadow: true, fem: sel.gen === "Feminina" ? 1 : 0 }); } catch (e) { return null; }
}

/* ===== TELAS ===== */
const splitWords = (t, d0 = 0) => t.split(" ").map((w, i) => `<span class="wd"><span style="transition-delay:${d0 + i * 55}ms">${w}</span></span>`).join(" ");
function heroHtml() {
  const mn = Math.min(...P.personalizacoes.map((x) => x.preco)), n = P.cores.length, h0 = HERO_CORES[0];
  const words = "Camiseta boa, em quantidade. Do jeito da sua".split(" ").length;
  return `<section class="hero" id="inicio">
 <div class="hero-bg" aria-hidden="true"><i class="aur a1"></i><i class="aur a2"></i><i class="aur a3"></i><i class="hgrid"></i></div>
 <div class="w hero-grid">
  <div class="hero-copy">
   <p class="eyebrow fade-up"><i class="live"></i>Atacado de camisetas · 100% algodão</p>
   <h1 class="split">${splitWords("Camiseta boa,", 120)}<br> ${splitWords("em quantidade.", 230)}<br> ${splitWords("Do jeito da sua", 340)} <span class="wd"><span style="transition-delay:${120 + words * 55}ms"><em class="s grad-t">marca</em>.</span></span></h1>
   <p class="lead fade-up" style="transition-delay:.55s">Algodão 100% em ${n} cores, com ou sem a sua logo. Gire a camisa em 3D, monte o pedido em minutos e finalize no WhatsApp.</p>
   <div class="cta fade-up" style="transition-delay:.65s"><button class="btn mag" type="button" data-act="goto" data-t="monte">Montar meu pedido ${ic("arrow", "arr")}</button><button class="btn ghost mag" type="button" data-act="goto" data-t="valores">Ver valores</button></div>
   <ul class="trust fade-up" style="transition-delay:.75s"><li>${ic("box")}Mínimo ${P.min} peças</li><li>${ic("palette")}${n} cores</li><li>${ic("ruler")}${P.tamanhos.map(esc).join(" · ")} · ${P.generos.length > 1 ? "masc. e fem." : esc(P.generos[0])}</li><li>${ic("truck")}Frete combinado no WhatsApp</li></ul>
  </div>
  <div class="hero-art fade-up" style="transition-delay:.25s">
   <div class="stage3d hero-stage${HAS3D ? " loading" : " no3d"}" id="heroStage">
    <i class="halo"></i><i class="ring"></i>
    ${P.heroFoto ? `<img class="hf" alt="${esc(P.nome)}" src="${esc(P.heroFoto)}" style="position:absolute;inset:6%;width:88%;height:88%;object-fit:cover;border-radius:28px">` : `<canvas id="heroCv" tabindex="0" role="img" aria-label="Camiseta em 3D girando. Arraste ou use as setas para girar."></canvas><div class="fallback"><img id="heroFb" alt="" src="${shirtSVG(h0.hex, "f", true)}"></div>`}
    <span class="chip c1"><i>R$</i><span>${brl(mn)}<small>por peça, a partir de</small></span></span>
    <span class="chip c2"><i>${ic("sparkle")}</i><span>Prévia com a sua logo</span></span>
    <span class="chip c3"><i>${n}</i><span>cores<small>todas em 3D</small></span></span>
    ${P.heroFoto ? "" : `<span class="hint" id="heroHint">${ic("hand")}Arraste para girar</span>`}
   </div>
   <div class="rail"><div class="rail-name"><span>Cor</span><b id="heroCor">${esc(h0.nome)}</b></div><div class="rail-dots" role="group" aria-label="Trocar a cor da camisa">${P.cores.map((c) => `<button type="button" class="dot" style="--c:${c.hex}" data-act="herocor" data-v="${esc(c.nome)}" aria-pressed="${c === h0}" aria-label="${esc(c.nome)}" title="${esc(c.nome)}"></button>`).join("")}</div></div>
  </div>
 </div>
 <button class="scroll-cue" type="button" data-act="goto" data-t="cores" aria-label="Ver as cores"><i></i></button>
</section>`;
}
function faixaHtml() {
  const li = FAIXA_T.map((t) => `<li>${esc(t)}</li>`).join(""), ul = (h) => `<ul${h ? ' aria-hidden="true"' : ""}>${li}</ul>`;
  return `<div class="marq-wrap"><div class="marq b" aria-hidden="true"><div class="marq-in">${ul(1)}${ul(1)}${ul(1)}${ul(1)}</div></div><div class="marq" role="region" aria-label="Destaques"><div class="marq-in">${ul(0)}${ul(1)}${ul(1)}${ul(1)}</div></div></div>`;
}
function coresHtml() {
  return `<section id="cores"><div class="w"><div class="sh rv"><span class="kicker">Catálogo</span><h2>${P.cores.length} cores. <em class="s grad-t">Todas</em> em 3D.</h2><p>Toque em uma cor para vestir a camisa nela e montar o pedido.</p></div>
 <div class="cores-grid">${P.cores.map((c, i) => `<button type="button" class="ccard rv" style="--d:${i % 6};--c:${c.hex}" data-act="pickcor" data-v="${esc(c.nome)}" aria-pressed="${c.nome === sel.cor}"><i class="sw-i"></i><span class="ph skel" data-snap="cor:${esc(c.nome)}"></span><b>${esc(c.nome)}</b>${isMescla(c) ? "<span>efeito mescla</span>" : ""}</button>`).join("")}</div></div></section>`;
}
function destaquesHtml() {
  const d = P.destaques || [];
  if (!d.length) return "";
  const fan = ["Vermelha", "Branca", "Azul royal"].map(cor).filter(Boolean);
  const im = (x, i) => {
    if (x.foto) return `<div class="im"><img loading="lazy" decoding="async" src="${esc(x.foto)}" alt="${esc(x.titulo)}"></div>`;
    if (i === 1 && fan.length === 3) return `<div class="im"><div class="swatch-fan">${fan.map((c, k) => `<span class="ph" data-snap="cor:${esc(c.nome)}" style="position:absolute;width:64%;aspect-ratio:1/1.08;transform:translateX(${(k - 1) * 40}%) rotate(${(k - 1) * 9}deg) translateY(${k === 1 ? -4 : 6}%);z-index:${k === 1 ? 2 : 1}"></span>`).join("")}</div></div>`;
    return `<div class="im skel" data-snap="d:${i}"></div>`;
  };
  return `<section id="destaques"><div class="w"><div class="sh rv"><span class="kicker">Por que WFCUSTOM</span><h2>Feita para vestir a sua <em class="s grad-t">marca</em>.</h2></div><div class="dst-grid">${d.map((x, i) => `<article class="dc tilt rv" style="--d:${i}">${im(x, i)}<div class="bd"><span class="n">${String(i + 1).padStart(2, "0")}</span><h3>${esc(x.titulo)}</h3><p>${esc(x.texto)}</p></div></article>`).join("")}</div></div></section>`;
}
function numerosHtml() {
  return `<section id="numeros" style="padding-top:0"><div class="w"><div class="nums glass rv">${NUMS.map((x) => `<div class="num"><b class="grad-t" data-count="${+x.n || 0}" data-suffix="${esc(x.s || "")}" aria-hidden="true">${+x.n || 0}${esc(x.s || "")}</b><span class="sr">${+x.n || 0}${esc(x.s || "")} </span><span>${esc(x.l)}</span></div>`).join("")}</div></div></section>`;
}
function fotosHtml() {
  if (!P.fotos || !P.fotos.length) return "";
  return `<section id="fotos"><div class="w"><div class="sh rv"><span class="kicker">Fotos reais</span><h2>Veja a camiseta de perto</h2><p>Toque em uma foto para ampliar.</p></div><div class="dst-grid">${P.fotos.map((f, i) => `<button type="button" class="dc rv" style="--d:${i % 4};padding:0" data-act="thumb" data-i="${i}" aria-label="Ampliar foto ${i + 1}"><div class="im"><img loading="lazy" decoding="async" src="${esc(f)}" alt="${esc(P.nome)}, foto ${i + 1}"></div></button>`).join("")}</div></div></section>`;
}
function comoHtml() {
  const st = [["sliders", "Monte o pedido", "Escolha cor, modelo, personalização e as quantidades de cada tamanho. Gire a camisa em 3D para conferir."], ["upload", "Envie sua logo", "Veja a prévia na camisa aqui no site e mande o arquivo original pelo WhatsApp junto do pedido."], ["chat", "Feche pelo WhatsApp", "A mensagem sai pronta, com código do pedido. Frete e pagamento são combinados na conversa."]];
  return `<section id="como"><div class="w"><div class="sh c rv"><span class="kicker">Como funciona</span><h2>Três passos e <em class="s grad-t">pronto</em>.</h2></div><ol class="steps">${st.map(([k, t, p], i) => `<li class="step rv" style="--d:${i + 1}"><span class="ic">${ic(k)}<span>${i + 1}</span></span><h3>${t}</h3><p>${p}</p></li>`).join("")}</ol></div></section>`;
}
function valoresHtml() {
  const D = DESCONTOS.filter((d) => d.min >= P.min);
  return `<section id="valores"><div class="w"><div class="sh c rv"><span class="kicker">Valores</span><h2>Preço por peça, <em class="s grad-t">sem surpresa</em>.</h2><p>Mínimo de ${P.min} peças por pedido, somando todas as cores, tamanhos e modelos.</p></div>
 <div class="prices">${P.personalizacoes.map((x, i) => `<article class="pc spot rv${i === 1 ? " hl" : ""}" style="--d:${i}">${i === 1 ? '<span class="tag">Recomendado</span>' : ""}<div class="pim skel" data-snap="p:${esc(x.id)}"></div><h3>${esc(x.nome)}</h3><p class="pd">${esc(x.desc)}</p><div class="pr">${brl(x.preco)}<small>por peça</small></div><button class="btn${i === 1 ? "" : " ghost"} full" type="button" data-act="pickpers" data-v="${esc(x.id)}">Escolher</button></article>`).join("")}</div>
 ${D.length > 1 ? `<div class="tiers glass rv"><div class="tiers-h"><h3>Desconto progressivo</h3><p>Sobre o valor total do pedido, somando tudo.</p></div><div class="ladder" style="--n:${D.length}">${D.map((t, k) => `<div class="rung" style="--h:${(k / (D.length - 1)).toFixed(3)};--k:${k}"><i></i><b>${t.pct ? "-" + t.pct + "%" : "Preço cheio"}</b><span>${t.min}+ peças</span></div>`).join("")}</div></div>` : ""}
</div></section>`;
}
const persIcon = (id) => {
  const tee = '<path d="M11 4c1 2 2.6 2.8 4.5 2.8S19 6 20 4l6 3 2 5-4 1.7V27H7V13.7L3 12l2-5z" fill="rgba(255,255,255,.08)" stroke="rgba(255,255,255,.55)" stroke-width="1.2" stroke-linejoin="round"/>';
  const dot = id === "nenhuma" ? "" : id === "peito" ? '<rect x="17.4" y="10" width="4.6" height="4.6" rx="1.2" fill="url(#pg)"/>' : '<rect x="17.4" y="10" width="4.6" height="4.6" rx="1.2" fill="url(#pg)"/><rect x="10.5" y="15" width="10" height="7.5" rx="1.6" fill="url(#pg)" opacity=".45" stroke="#fff" stroke-dasharray="1.4 1.2" stroke-width=".7"/>';
  return `<svg viewBox="0 0 31 31" aria-hidden="true"><defs><linearGradient id="pg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a855f7"/><stop offset="1" stop-color="#ec4899"/></linearGradient></defs>${tee}${dot}</svg>`;
};
function monteHtml() {
  const hasPhoto = P.cores.some((c) => c.foto || c.fotoCostas);
  const mn = (t) => { const r = MEDIDAS.linhas.find((x) => x.tam === t); return r ? `${esc(MEDIDAS.colunas[0])} ${esc(r.v[0])} · ${esc(MEDIDAS.colunas[1])} ${esc(r.v[1])} cm` : ""; };
  return `<section id="monte"><div class="w">
 <div class="sh rv"><span class="kicker">Monte o seu</span><h2>Veja <em class="s grad-t">exatamente</em> o que vai pedir.</h2><p>Escolha, gire, aproxime. A prévia muda na hora — inclusive com a sua logo.</p></div>
 <div class="cfg">
  <div class="cfg-l"><div class="stage" id="stage">
   <div class="stage3d${HAS3D ? " loading" : " no3d"}" id="cfgStage"><canvas id="cfgCv" tabindex="0" role="img" aria-label="Prévia 3D da camiseta. Arraste ou use as setas para girar."></canvas><div class="fallback"><img id="cfgFb" alt=""></div><span class="hint" id="cfgHint">${ic("hand")}Arraste para girar</span></div>
   <div class="photo-view" id="photoView"></div>
   <div class="st-top"><span class="pill" id="stCor"><i class="sw-i"></i><span></span></span><span class="pill live-p"><i></i>Ao vivo</span></div>
   <div class="st-tools" role="toolbar" aria-label="Controles da prévia">
    <button type="button" data-act="view" data-v="front" aria-pressed="true">${ic("front")}<span class="lbl">Frente</span></button>
    <button type="button" data-act="view" data-v="back" aria-pressed="false">${ic("back")}<span class="lbl">Costas</span></button>
    <i class="sep"></i>
    <button type="button" data-act="spin" aria-pressed="false" aria-label="Girar 360 graus">${ic("rotate")}<span class="lbl">360°</span></button>
    <button type="button" data-act="zoom" aria-pressed="false" aria-label="Aproximar">${ic("zoom")}</button>
    ${hasPhoto ? `<button type="button" data-act="photo" aria-pressed="false" id="photoBtn" hidden>${ic("photo")}<span class="lbl">Foto</span></button>` : ""}
   </div>
  </div></div>
  <div class="cfg-r"><div class="panel">
   <div class="panel-h"><div><h2>${esc(P.nome)}</h2><p>Mínimo ${P.min} peças no pedido · ${P.tamanhos.map(esc).join(", ")}</p></div><div class="from"><small>Por peça</small><b id="unitP"></b></div></div>
   <fieldset><legend><span class="n">1</span>Cor<em id="cn"></em></legend><div class="sw" role="group" aria-label="Cor">${P.cores.map((c) => `<button type="button" style="--c:${c.hex};--k:${lum(c.hex) > 0.42 ? "#111" : "#fff"}" data-act="cor" data-v="${esc(c.nome)}" aria-pressed="${c.nome === sel.cor}" aria-label="${esc(c.nome)}" title="${esc(c.nome)}"></button>`).join("")}</div></fieldset>
   <fieldset><legend><span class="n">2</span>Modelo<em id="gn"></em></legend><div class="seg" id="segGen" role="group" aria-label="Modelo" style="--n:${P.generos.length}">${P.generos.map((g) => `<button type="button" data-act="gen" data-v="${esc(g)}" aria-pressed="${g === sel.gen}">${esc(g)}</button>`).join("")}</div></fieldset>
   <fieldset><legend><span class="n">3</span>Personalização</legend><div class="opts">${P.personalizacoes.map((x) => `<div class="opt"><input type="radio" name="pers" id="p_${esc(x.id)}" value="${esc(x.id)}" ${x.id === sel.pers ? "checked" : ""}><label for="p_${esc(x.id)}"><span class="oi">${persIcon(x.id)}</span><span><b>${esc(x.nome)}</b><span class="d">${esc(x.desc)}</span></span><span class="pp">${brl(x.preco)}</span></label></div>`).join("")}</div>
    <div class="drop" id="drop" hidden>
     <div class="drop-row"><div class="drop-th" id="dropTh">${ic("upload")}</div><div class="drop-tx"><b id="dropT">Sua logo na prévia (opcional)</b><span id="dropS">Arraste o arquivo aqui ou escolha · PNG, SVG ou JPG até 2 MB</span></div></div>
     <div class="drop-act"><button type="button" class="btn sm" data-act="pickfile">${ic("upload")}Escolher arquivo</button><button type="button" class="btn ghost sm" id="lx" data-act="logox" hidden>Remover</button><input id="logo-file" type="file" accept="image/png,image/svg+xml,image/jpeg,image/webp" tabindex="-1" aria-hidden="true"></div>
     <div class="range" id="lsz" hidden><span>Tamanho</span><input type="range" min="60" max="140" step="5" value="100" id="logoScale" aria-label="Tamanho da logo na prévia"><output id="logoScaleO">100%</output></div>
     <p class="sm mut">Prévia aproximada. Envie o arquivo original pelo WhatsApp junto com o pedido.</p>
    </div></fieldset>
   <fieldset><legend><span class="n">4</span>Tamanhos e quantidades<em id="qtot"></em></legend>
    <div class="sizes">${P.tamanhos.map((t) => `<div class="sz" data-t="${esc(t)}"><span class="t">${esc(t)}</span><div class="m"><b>Tamanho ${esc(t)}</b>${mn(t)}</div><div class="qty"><button type="button" data-act="sq" data-t="${esc(t)}" data-d="-1" aria-label="Menos uma no ${esc(t)}">−</button><input type="number" min="0" max="${MAXQ}" inputmode="numeric" value="0" data-sz="${esc(t)}" aria-label="Quantidade no tamanho ${esc(t)}"><button type="button" data-act="sq" data-t="${esc(t)}" data-d="1" aria-label="Mais uma no ${esc(t)}">+</button></div></div>`).join("")}</div>
    <div class="quick"><button type="button" data-act="fill" data-n="5">+5 em cada</button><button type="button" data-act="fill" data-n="10">+10 em cada</button><button type="button" data-act="fillmin">Completar o mínimo</button><button type="button" data-act="zero">Zerar</button></div>
   </fieldset>
   <div class="buy"><div class="buy-row"><div><small id="buyL"></small><div class="tt" id="buyT"></div></div><div class="pcs"><b id="buyQ">0</b>peças</div></div><button class="btn full" id="add" type="button" data-act="add" disabled>${ic("bag")}<span>Adicionar ao pedido</span></button></div>
   <div class="res" id="rs" aria-live="polite"></div>
  </div></div>
 </div>
</div></section>`;
}
function medidasHtml() {
  const cols = MEDIDAS.colunas;
  const diag = `<svg viewBox="0 0 400 420" role="img" aria-label="Onde cada medida é tirada"><path class="sil" d="M148 44C165 54 235 54 252 44L326 70C340 74 348 80 354 90L392 160C394 166 392 170 387 172L338 196C333 198 329 196 327 192L310 164V372C310 384 302 392 290 392H110C98 392 90 384 90 372V164L73 192C71 196 67 198 62 196L13 172C8 170 6 166 8 160L46 90C52 80 60 74 74 70Z"/><path class="sil" d="M150 45C172 66 228 66 250 45" fill="none"/>
 <g class="ms" data-m="0"><line x1="94" y1="182" x2="306" y2="182"/><path d="M102 176l-8 6 8 6M298 176l8 6-8 6"/><text x="200" y="174" text-anchor="middle">${esc(cols[0] || "")}</text></g>
 <g class="ms" data-m="1"><line x1="270" y1="56" x2="270" y2="388"/><path d="M264 64l6-8 6 8M264 380l6 8 6-8"/><text x="282" y="228" transform="rotate(90 282 228)" text-anchor="middle">${esc(cols[1] || "")}</text></g>
 <g class="ms" data-m="2"><line x1="76" y1="58" x2="324" y2="58"/><path d="M84 52l-8 6 8 6M316 52l8 6-8 6"/><text x="200" y="30" text-anchor="middle">${esc(cols[2] || "")}</text></g>
 <g class="ms" data-m="3"><line x1="330" y1="66" x2="392" y2="154"/><path d="M324 76l6-10 9 4M384 150l8 4 1-10"/><text x="378" y="98" text-anchor="middle">${esc(cols[3] || "")}</text></g></svg>`;
  return `<section id="medidas"><div class="w"><div class="sh rv"><span class="kicker">Tamanhos</span><h2>Tabela de <em class="s grad-t">medidas</em></h2><p>Medidas da peça em centímetros (${P.tamanhos.map(esc).join(" · ")}). Passe o dedo ou o mouse em uma medida para ver onde ela é tirada.</p></div>
 <div class="med"><div class="diagram glass rv">${diag}</div><div class="rv" style="--d:1"><div class="tbl-wrap" role="region" aria-label="Tabela de medidas em centímetros" tabindex="0"><table class="tbl"><thead><tr><th scope="col">Tam.</th>${cols.map((c, i) => `<th scope="col" data-m="${i}" tabindex="0">${esc(c)}</th>`).join("")}</tr></thead><tbody>${MEDIDAS.linhas.map((r) => `<tr data-tam="${esc(r.tam)}"><th scope="row">${esc(r.tam)}</th>${r.v.map((v, i) => `<td data-m="${i}">${esc(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div><p class="sm mut" style="margin-top:12px">*${esc(MEDIDAS.nota)}</p></div></div></div></section>`;
}
function faqHtml() {
  const lista = DESCONTOS.filter((d) => d.pct > 0).map((d) => `${d.min} peças (${d.pct}%)`).join(", ");
  const it = [
    ["Qual o pedido mínimo?", `${P.min} peças, somando todas as cores, tamanhos e modelos.`],
    ["Posso misturar cores, tamanhos e modelos?", "Sim. No passo 4 você coloca a quantidade de cada tamanho de uma vez e pode repetir para outras cores, modelos e personalizações."],
    ["Como funciona o desconto por volume?", lista ? `Vale sobre o total do pedido: ${lista}.` : "Fale com a loja pelo WhatsApp."],
    ["Quanto custa a personalização?", P.personalizacoes.map((x) => `${x.nome}: ${brl(x.preco)} por peça`).join(". ") + "."],
    ["A camisa em 3D é igual à real?", "É uma prévia de cor, caimento e posição da logo para ajudar na escolha. O tom pode variar um pouco conforme a tela do aparelho."],
    ["Como envio a logo?", "Veja a prévia nesta página e envie o arquivo original (PNG, SVG ou JPG) pelo WhatsApp junto do pedido."],
    ["Quem define frete e pagamento?", "Os dois são combinados pelo WhatsApp depois do envio do pedido. No checkout você pode indicar a forma de pagamento que prefere."],
    ["Meu pedido já foi enviado ao finalizar?", "Só depois que você confirmar o envio da mensagem no WhatsApp."]
  ];
  return `<section id="faq"><div class="w"><div class="sh c rv"><span class="kicker">Dúvidas</span><h2>Perguntas <em class="s grad-t">frequentes</em></h2></div><div class="faq">${it.map(([q, a], i) => `<details class="rv" style="--d:${i % 4}"><summary>${esc(q)}<i aria-hidden="true"></i></summary><p class="a">${esc(a)}</p></details>`).join("")}</div></div></section>`;
}
const depoHtml = () => (typeof DEPOIMENTOS !== "undefined" && DEPOIMENTOS.length ? `<section id="depoimentos"><div class="w"><div class="sh rv"><span class="kicker">Quem compra</span><h2>O que dizem</h2></div><div class="depo">${DEPOIMENTOS.map((d, i) => `<article class="rv" style="--d:${i}"><b>${esc(d.nome)}</b><div class="mut sm">${esc([d.empresa, d.cidade].filter(Boolean).join(" · "))}</div><p>${esc(d.texto)}</p></article>`).join("")}</div></div></section>` : "");
const finalHtml = () => `<section class="final"><div class="w"><div class="final-in rv"><span class="kicker">Vamos produzir?</span><h2>Sua marca merece uma camiseta <em class="s grad-t">à altura</em>.</h2><p>Monte o pedido em minutos ou chame no WhatsApp para tirar qualquer dúvida antes.</p><div class="cta"><button class="btn mag" type="button" data-act="goto" data-t="monte">Montar meu pedido ${ic("arrow", "arr")}</button><a class="btn wa mag" href="${wa("Olá! Vim pelo site e quero fazer um orçamento de camisetas.")}" target="_blank" rel="noopener">${WA_SVG}Chamar no WhatsApp</a></div></div></div></section>`;
const viewHome = () => heroHtml() + faixaHtml() + coresHtml() + destaquesHtml() + numerosHtml() + fotosHtml() + comoHtml() + valoresHtml() + monteHtml() + medidasHtml() + faqHtml() + depoHtml() + finalHtml();

/* ----- carrinho ----- */
const crumbs = (n) => `<div class="crumbs">${["Pedido", "Dados", "WhatsApp"].map((t, i) => (i + 1 === n ? `<b>${i + 1}. ${t}</b>` : `<span>${i + 1}. ${t}</span>`)).join("<i></i>")}</div>`;
const emptyHtml = (t, p, cta) => `<div class="w"><div class="card empty"><svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="eg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a855f7"/><stop offset="1" stop-color="#ec4899"/></linearGradient></defs><path d="M42 20c3 7 10 10 18 10s15-3 18-10l24 12 8 20-15 6v50H25V58l-15-6 8-20z" fill="url(#eg)" opacity=".9"/><path d="M48 21c4 7 7 9 12 9s8-2 12-9" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2"/></svg><h1>${t}</h1><p>${p}</p>${cta}</div></div>`;
const gkey = (g) => g.cor + "|" + g.gen + "|" + g.pers;
function cartGroupHtml(g) {
  const p = pers(g.pers), c = cor(g.cor), tams = P.tamanhos.concat(Object.keys(g.sizes).filter((t) => !P.tamanhos.includes(t)));
  return `<article class="line" data-g="${esc(gkey(g))}"><div class="th skel" data-snap="line:${esc(g.cor)}|${esc(g.pers)}|${esc(g.gen)}|${LOGO_ID}"></div>
 <div class="i"><b><i class="dotc" style="--c:${c.hex}"></i>${esc(g.cor)}</b><p>${esc(g.gen)} · ${esc(p.nome)} · ${brl(p.preco)} por peça</p>
 <div class="gsz">${tams.map((t) => `<div class="gq${g.sizes[t] ? " has" : ""}"><span>${esc(t)}</span><div class="qty sm"><button type="button" data-act="gq" data-t="${esc(t)}" data-d="-1" aria-label="Menos uma ${esc(t)}">−</button><input type="number" min="0" max="${MAXQ}" inputmode="numeric" value="${g.sizes[t] || 0}" data-gq="${esc(t)}" aria-label="${esc(g.cor)}, tamanho ${esc(t)}"><button type="button" data-act="gq" data-t="${esc(t)}" data-d="1" aria-label="Mais uma ${esc(t)}">+</button></div></div>`).join("")}</div></div>
 <div class="ctl"><span class="sub" data-sub>${brl(g.sub)}</span><button type="button" class="rm" data-act="rmg">${ic("trash")}Remover</button></div></article>`;
}
function cartSumHtml() {
  const r = resumo(cart), f = faltam(cart);
  return `<h3>Resumo</h3><div class="tot"><span>Peças</span><b>${r.q}</b></div><div class="tot"><span>Subtotal</span><b>${brl(r.subtotal)}</b></div>${r.pct ? `<div class="tot ok"><span>Desconto (${r.pct}%)</span><b>-${brl(r.desconto)}</b></div>` : ""}<div class="tot"><span>Frete</span><b>${fmtFrete()}</b></div><div class="tot g"><span>Total${CONFIG.frete == null ? "<small>produtos, sem o frete</small>" : ""}</span><span>${brl(r.total + (CONFIG.frete || 0))}</span></div>
 ${meterHtml(r.q)}<div class="meter-l"><span class="${f ? "pend-t" : "ok-t"}">${f ? `${r.q}/${P.min} · faltam ${f}` : "Mínimo atingido"}</span><span>${r.pct ? r.pct + "% off" : ""}</span></div>
 <p class="inc">${incentivo(cart)}</p>${f ? `<p class="warn">Pedido mínimo de ${P.min} peças. Faltam ${plural(f, "peça")}.</p>` : ""}
 <button class="btn full" type="button" data-act="gocheck" ${f ? 'disabled aria-disabled="true"' : ""}>Finalizar pedido ${ic("arrow", "arr")}</button>`;
}
function viewCart() {
  if (!cart.length) return emptyHtml("Seu carrinho está vazio", "Escolha a cor, a personalização e as quantidades — a camisa aparece em 3D enquanto você monta.", `<button class="btn" type="button" data-act="goto" data-t="monte">Montar pedido ${ic("arrow", "arr")}</button>`);
  const G = groups(cart);
  return `<div class="w">${crumbs(1)}<div class="pg-h"><div><h1>Seu pedido</h1><p id="cartSub">${plural(nq(cart), "peça")} em ${plural(G.length, "combinação", "combinações")}</p></div><div class="cta"><button class="btn ghost sm" type="button" data-act="goto" data-t="monte">${ic("shirt")}Adicionar mais peças</button><button class="btn ghost sm" type="button" data-act="clearcart">${ic("trash")}Esvaziar</button></div></div>
 <div class="two"><div class="lines" id="lines">${G.map(cartGroupHtml).join("")}</div><aside class="side card" id="sumCard" aria-live="polite">${cartSumHtml()}</aside></div></div>`;
}

/* ----- checkout ----- */
const FIELDS = [
  ["nome", "Nome completo", "text", "name", "", "h4"], ["tel", "WhatsApp / telefone com DDD", "tel", "tel", "numeric", "h2"],
  ["cep", "CEP", "text", "postal-code", "numeric", "h2"], ["uf", "Estado (UF)", "text", "address-level1", "", "h2 k"], ["cidade", "Cidade", "text", "address-level2", "", "h2"],
  ["bairro", "Bairro", "text", "address-level3", "", "h3"], ["rua", "Rua ou avenida", "text", "address-line1", "", "h3"],
  ["num", "Número", "text", "off", "", "h2 k"], ["comp", "Complemento", "text", "address-line2", "", "h2", 1], ["ref", "Ponto de referência", "text", "off", "", "h2", 1]
];
const PAGTOS = ["Pix", "Cartão de crédito", "Cartão de débito", "Boleto", "Dinheiro", "A combinar"];
function ckDraft() { try { return JSON.parse(sessionStorage.getItem("wf_ck") || "{}"); } catch (e) { return {}; } }
function viewCheckout() {
  if (!cart.length || faltam(cart)) return emptyHtml("Pedido incompleto", cart.length ? `Faltam ${plural(faltam(cart), "peça")} para o mínimo de ${P.min}.` : "Seu carrinho está vazio.", `<a class="btn" href="#carrinho">Voltar ao pedido</a>`);
  const d = ckDraft(), r = resumo(cart);
  const fld = ([k, l, t, a, im, cls, opt]) => `<div class="fld ${cls}"${k === "cep" ? ' id="cepFld"' : ""}><label for="f_${k}">${l}${opt ? " <small>(opcional)</small>" : ""}</label>${k === "cep" ? '<div class="cep-row">' : ""}<input id="f_${k}" name="${k}" type="${t}" autocomplete="${a}"${im ? ` inputmode="${im}"` : ""} value="${esc(d[k] || "")}" aria-describedby="e_${k}"${opt ? "" : " required"}>${k === "cep" ? '<i class="spin" aria-hidden="true"></i></div>' : ""}<div class="err" id="e_${k}" role="alert"></div></div>`;
  return `<div class="w">${crumbs(2)}<div class="pg-h"><div><h1>Finalizar pedido</h1><p>Seus dados vão só na mensagem do WhatsApp. Nada fica salvo em servidor.</p></div></div>
 <div class="two"><form id="ck" class="card form" novalidate>
  <div class="fs"><h3><i>1</i>Seus dados</h3><div class="fg">${FIELDS.slice(0, 2).map(fld).join("")}</div></div>
  <div class="fs"><h3><i>2</i>Endereço de entrega</h3><div class="fg">${FIELDS.slice(2).map(fld).join("")}</div></div>
  <div class="fs"><h3><i>3</i>Detalhes <small class="mut" style="font:400 13px var(--f-t)">(opcionais)</small></h3><div class="fg">
   <div class="fld h3"><label for="f_pag">Pagamento preferido</label><select id="f_pag" name="pag"><option value="">Escolher depois</option>${PAGTOS.map((x) => `<option${d.pag === x ? " selected" : ""}>${x}</option>`).join("")}</select></div>
   <div class="fld h3"><label for="f_prazo">Precisa receber até</label><input id="f_prazo" name="prazo" type="date" min="${new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)}" value="${esc(d.prazo || "")}"></div>
   <div class="fld"><label for="f_obs">Observações</label><textarea id="f_obs" name="obs" placeholder="Ex.: logo em branco nas camisas pretas, nome da equipe nas costas…">${esc(d.obs || "")}</textarea></div>
  </div></div>
  <button class="btn wa full" type="submit">${WA_SVG}Enviar pedido pelo WhatsApp</button>
  <p class="sm mut" style="text-align:center">O WhatsApp abre com a mensagem pronta. O pedido só é enviado quando você confirmar lá.</p>
 </form>
 <aside class="side card"><h3>Resumo</h3>${groups(cart).map((g) => `<div class="tot"><span>${g.q}× ${esc(g.cor)} · ${esc(g.gen)} · ${esc(pers(g.pers).nome)}<br><small class="mut">${esc(sizesTxt(g))}</small></span><b>${brl(g.sub)}</b></div>`).join("")}<div class="tot"><span>Peças</span><b>${r.q}</b></div><div class="tot"><span>Subtotal</span><b>${brl(r.subtotal)}</b></div>${r.pct ? `<div class="tot ok"><span>Desconto (${r.pct}%)</span><b>-${brl(r.desconto)}</b></div>` : ""}<div class="tot"><span>Frete</span><b>${fmtFrete()}</b></div><div class="tot g"><span>Total${CONFIG.frete == null ? "<small>produtos, sem o frete</small>" : ""}</span><span>${brl(r.total + (CONFIG.frete || 0))}</span></div><a class="btn ghost full sm" href="#carrinho">Editar pedido</a></aside></div></div>`;
}
let LAST = null;
const viewDone = () => `<div class="w">${crumbs(3)}<div class="card done"><div class="ck">${ic("check")}</div><h1 style="font-size:clamp(30px,4vw,48px)">Pedido pronto no WhatsApp!</h1><p class="mut" style="max-width:50ch">Confira a mensagem e toque em <b>enviar</b>. O pedido só chega para a loja depois que você enviar por lá.</p><div class="code" aria-label="Código do pedido">${esc(LAST.code)}</div><div class="cta" style="justify-content:center"><a class="btn wa" href="${esc(LAST.url)}" target="_blank" rel="noopener">${WA_SVG}Abrir WhatsApp de novo</a><button class="btn ghost" type="button" data-act="copy">${ic("copy")}Copiar mensagem</button></div><button class="lnk" type="button" data-act="neworder">Começar um novo pedido (esvazia o carrinho)</button></div></div>`;
const viewInfo = () => `<div class="w page-tx"><span class="kicker">Entregas</span><h1 style="margin-top:14px">Entregas e pagamento</h1><p>O frete é combinado com a loja pelo WhatsApp, depois do envio do pedido. Enviamos para todo o Brasil.</p><p>A forma de pagamento também é combinada na conversa. O site não processa pagamentos.</p><p>Para personalizar, envie a logo pelo WhatsApp junto do pedido (PNG, SVG ou JPG, de preferência em boa resolução).</p><p><a class="btn wa" href="${wa("Olá! Tenho uma dúvida sobre entrega.")}" target="_blank" rel="noopener">${WA_SVG}Tirar dúvida no WhatsApp</a></p></div>`;
const viewPriv = () => `<div class="w page-tx"><span class="kicker">Privacidade</span><h1 style="margin-top:14px">Privacidade (LGPD)</h1><p>Coletamos apenas nome, telefone e endereço de entrega, para montar a mensagem do pedido.</p><p>Os dados do formulário não são enviados a nenhum servidor nosso: ficam só no seu navegador enquanto a aba está aberta e seguem para o WhatsApp quando você envia. O carrinho fica salvo apenas no seu navegador.</p><p>Para preencher o endereço automaticamente, o CEP digitado é consultado no serviço público ViaCEP.</p><p>A logo enviada para a prévia é processada no seu aparelho e não é salva nem enviada pelo site.</p><p>Depois do envio, a conversa segue as regras do WhatsApp. Para pedir exclusão de dados, fale com a loja.</p></div>`;

/* ===== PINTURA (atualizações parciais) ===== */
function paintBadge(bump) {
  const n = nq(cart), b = $("#cnt"); if (!b) return;
  b.textContent = n; $("#cartBtn").setAttribute("aria-label", `Carrinho, ${plural(n, "peça")}`);
  if (bump && !RM()) { b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); }
}
function barPaint() {
  const b = $("#mbar"), on = cart.length > 0 && IS_HOME();
  b.classList.toggle("on", on); document.body.classList.toggle("hasbar", on);
  if (!on) return;
  const q = nq(cart), f = faltam(cart);
  $("#mb1").textContent = f ? `${q}/${P.min} peças` : `${q} peças · ${brl(resumo(cart).total)}`;
  $("#mb2").innerHTML = incentivo(cart).replace(/<[^>]+>/g, "");
  $("#mb3").style.setProperty("--v", meterPos(q).toFixed(4));
}
const qSel = () => P.tamanhos.reduce((a, t) => a + (sel.q[t] || 0), 0);
function paintCfg() {
  const c = cor(sel.cor);
  $$('[data-act="cor"]').forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === sel.cor));
  $$(".ccard").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === sel.cor));
  $("#cn").textContent = c.nome;
  const pill = $("#stCor"); pill.style.setProperty("--c", c.hex); pill.lastChild.textContent = c.nome;
  $$('[data-act="gen"]').forEach((b, i) => { const on = b.dataset.v === sel.gen; b.setAttribute("aria-pressed", on); if (on) $("#segGen").style.setProperty("--i", i); });
  $("#gn").textContent = sel.gen;
  if (cfg3d) { cfg3d.setColor(c.hex, isMescla(c)); cfg3d.setFem(sel.gen === "Feminina"); }
  else fbPaint();
  const pb = $("#photoBtn"); if (pb) { pb.hidden = !(c.foto || c.fotoCostas); if (pb.hidden && $("#stage").classList.contains("show-photo")) togglePhoto(false); else if (!pb.hidden && $("#stage").classList.contains("show-photo")) paintPhoto(); }
  paintPers(); paintSizes();
}
function paintPers() {
  const r = $("#p_" + CSS.escape(sel.pers)); if (r) r.checked = true;
  const drop = $("#drop"); if (drop) drop.hidden = sel.pers === "nenhuma";
  $("#lx").hidden = !LOGO; $("#lsz").hidden = !LOGO;
  $("#dropT").textContent = LOGO ? "Sua logo está na prévia" : "Sua logo na prévia (opcional)";
  $("#dropTh").innerHTML = LOGO ? `<img src="${esc(LOGO)}" alt="Sua logo">` : ic("upload");
  paintPrints(); paintBuy();
  if ($("#stage").classList.contains("show-photo")) paintPhoto();
}
function paintPrints() {
  if (cfg3d) cfg3d.setPrints(sel.pers === "nenhuma" ? null : logoSpec("peito"), sel.pers === "frente_costas" ? logoSpec("costas") : null);
  else fbPaint();
}
function paintSizes() {
  P.tamanhos.forEach((t) => {
    const inp = $(`input[data-sz="${CSS.escape(t)}"]`); if (!inp) return;
    if (document.activeElement !== inp) inp.value = sel.q[t] || 0;
    inp.closest(".sz").classList.toggle("has", (sel.q[t] || 0) > 0);
  });
  const n = qSel(); $("#qtot").textContent = n ? plural(n, "peça") : "";
  $$("#medidas tbody tr").forEach((tr) => tr.classList.toggle("sel", (sel.q[tr.dataset.tam] || 0) > 0));
  paintBuy();
}
function paintBuy() {
  const p = pers(sel.pers), n = qSel();
  $("#unitP").textContent = brl(p.preco);
  $("#buyT").textContent = brl(n * p.preco); $("#buyQ").textContent = n;
  $("#buyL").textContent = n ? `${n} × ${brl(p.preco)} · ${p.nome}` : "Escolha as quantidades por tamanho";
  const b = $("#add"); b.disabled = !n; b.querySelector("span").textContent = n ? `Adicionar ${plural(n, "peça")} ao pedido` : "Adicionar ao pedido";
}
function paintSummary() {
  const e = $("#rs"); if (!e) return;
  const r = resumo(cart), f = faltam(cart), G = groups(cart);
  e.innerHTML = `<h3>Seu pedido <span class="sm mut" style="font-family:var(--f-t)">${plural(r.q, "peça")}</span></h3>${G.length ? `<ul>${G.map((g) => `<li><span>${g.q}× ${esc(g.cor)} · ${esc(g.gen)} · ${esc(pers(g.pers).nome)}<br><small>${esc(sizesTxt(g))}</small></span><b>${brl(g.sub)}</b></li>`).join("")}</ul>` : ""}${meterHtml(r.q)}<div class="meter-l"><span class="${f ? "pend-t" : "ok-t"}">${f ? `${r.q}/${P.min} — faltam ${f}` : "Mínimo atingido"}</span><span>${brl(r.total)}${r.pct ? ` (−${r.pct}%)` : ""}</span></div><p class="inc">${incentivo(cart)}</p>${G.length ? `<a class="btn full ghost" href="#carrinho">Ver pedido e finalizar ${ic("arrow", "arr")}</a>` : ""}`;
}
let measOn = -1;
function paintMeas(m) {
  if (m !== undefined) measOn = m;
  $$("#medidas .ms").forEach((g) => g.classList.toggle("on", +g.dataset.m === measOn));
  $$("#medidas [data-m]").forEach((el) => { if (el.tagName !== "g") el.classList.toggle("on", +el.dataset.m === measOn); });
}

/* ----- foto real (quando a cor tem foto no config) ----- */
const BBOX = new Map();
function bboxFor(src) {
  if (BBOX.has(src)) return BBOX.get(src);
  const p = new Promise((res) => {
    const im = new Image(); im.crossOrigin = "anonymous";
    im.onload = () => {
      let r = null;
      try {
        const S = 200, c = document.createElement("canvas"); c.width = c.height = S; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, S, S);
        const d = x.getImageData(0, 0, S, S).data; let a = S, b = S, e = -1, g = -1;
        for (let y = 0; y < S; y++) for (let w = 0; w < S; w++) { const i = (y * S + w) * 4; if (Math.abs(d[i] - d[0]) + Math.abs(d[i + 1] - d[1]) + Math.abs(d[i + 2] - d[2]) > 25) { if (w < a) a = w; if (w > e) e = w; if (y < b) b = y; if (y > g) g = y; } }
        if (e > a && g > b && (e - a) * (g - b) > S * S * 0.05) r = { u0: a / S, v0: b / S, u1: (e + 1) / S, v1: (g + 1) / S };
        c.width = c.height = 0;
      } catch (_) { r = null; }
      res(r);
    };
    im.onerror = () => res(null); im.src = src;
  });
  BBOX.set(src, p); return p;
}
function posOverlay(el, k, bb, ar) {
  const a = scaled(k), b = bb || { u0: 0, v0: 0, u1: 1, v1: 1 }, cw = b.u1 - b.u0, ch = b.v1 - b.v0;
  const kx = ar > 1 ? ar : 1, ky = ar < 1 ? 1 / ar : 1, ox = ar > 1 ? (ar - 1) / 2 : 0, oy = ar < 1 ? (1 / ar - 1) / 2 : 0, w = a.w * cw * kx, h = a.h * ch * ky;
  const x = (b.u0 + a.cx * cw) * kx - ox - w / 2, y = (b.v0 + a.cy * ch) * ky - oy - h / 2, pc = (v) => (v * 100).toFixed(2) + "%";
  Object.assign(el.style, { left: pc(x), top: pc(y), width: pc(w), height: pc(h), transform: `rotate(${a.rot || 0}deg)` });
}
async function paintPhoto() {
  const c = cor(sel.cor), w = $("#photoView"), back = (cfg3d ? Math.cos(cfg3d.st.yaw) < 0 : false) && c.fotoCostas;
  const src = back ? c.fotoCostas : c.foto || c.fotoCostas, k = src === c.fotoCostas && src !== c.foto ? "costas" : "peito";
  const showLogo = LOGO && (k === "peito" ? sel.pers !== "nenhuma" : sel.pers === "frente_costas");
  w.innerHTML = `<div class="ph"><img class="real" decoding="async" src="${esc(src)}" alt="Camiseta ${esc(c.nome)}, foto real">${showLogo ? `<img class="logo-overlay" alt="" src="${esc(LOGO)}" style="mix-blend-mode:${lum(c.hex) > 0.45 ? "multiply" : "normal"}">` : ""}</div>`;
  const im = $("img.real", w), ov = $(".logo-overlay", w);
  if (!ov) return;
  try { await im.decode(); } catch (e) {}
  const ar = im.naturalWidth && im.naturalHeight ? im.naturalWidth / im.naturalHeight : 1, bb = await bboxFor(im.currentSrc || im.src);
  if (!ov.isConnected) return; posOverlay(ov, k, bb, ar); ov.style.visibility = "visible";
}
function togglePhoto(on) {
  const st = $("#stage"), b = $("#photoBtn"); if (!b) return;
  st.classList.toggle("show-photo", on); b.setAttribute("aria-pressed", on);
  if (on) paintPhoto();
}

/* ===== ROTAS ===== */
let pend = null, homeY = 0, wasHome = true;
const TITLES = { carrinho: "Carrinho", checkout: "Finalizar pedido", entregas: "Entregas", privacidade: "Privacidade" };
function renderPage(h) {
  const pg = $("#page");
  pg.innerHTML = h === "carrinho" ? viewCart() : h === "checkout" ? (LAST && LAST.done ? viewDone() : viewCheckout()) : h === "entregas" ? viewInfo() : viewPriv();
  snapFill(pg);
}
function route() {
  const h = CURRENT(), home = !PAGES.includes(h);
  document.title = (TITLES[h] || "Camisetas no atacado com a sua logo") + " · WFCUSTOM";
  const go = () => {
    if (home) {
      $("#page").hidden = true; $("#page").innerHTML = ""; $("#home").hidden = false; paintSummary();
      if (pend) { const id = pend; pend = null; const e = document.getElementById(id); requestAnimationFrame(() => (id === "inicio" ? scrollTo(0, 0) : e && e.scrollIntoView({ behavior: "auto" }))); }
      else if (!wasHome) requestAnimationFrame(() => scrollTo(0, homeY));
      else if (h !== "inicio" && document.getElementById(h)) requestAnimationFrame(() => document.getElementById(h).scrollIntoView({ behavior: "auto" }));
    } else {
      if (wasHome) homeY = scrollY;
      $("#home").hidden = true; $("#page").hidden = false; renderPage(h); scrollTo(0, 0);
    }
    wasHome = home;
    $("#cartBtn").toggleAttribute("aria-current", h === "carrinho" || h === "checkout");
    barPaint(); closeMenu();
  };
  if (document.startViewTransition && !RM() && document.visibilityState === "visible" && route.ready) {
    try { const vt = document.startViewTransition(go); [vt.ready, vt.finished, vt.updateCallbackDone].forEach((p) => p && p.catch(() => {})); } catch (e) { go(); }
  } else go();
  route.ready = true;
}
function gotoSec(id) {
  if (IS_HOME()) { const e = document.getElementById(id); if (e) e.scrollIntoView({ behavior: smooth() }); }
  else { pend = id; location.hash = "inicio"; }
}

/* ===== CARRINHO: ações sem recarregar a tela ===== */
function addSel(fromEl) {
  const n = qSel(); if (!n) return;
  const before = faltam(cart), q0 = nq(cart);
  P.tamanhos.forEach((t) => {
    const q = sel.q[t] || 0; if (!q) return;
    const k = cart.find((x) => x.cor === sel.cor && x.tam === t && x.gen === sel.gen && x.pers === sel.pers);
    if (k) k.q = Math.min(MAXQ, k.q + q); else cart.push({ cor: sel.cor, tam: t, gen: sel.gen, pers: sel.pers, q });
  });
  const img = snapshotNow();
  sel.q = Object.fromEntries(P.tamanhos.map((t) => [t, 0]));
  paintSizes(); paintSummary();
  persist();
  flyToCart(fromEl, img).then(() => { paintBadge(true); barPaint(); });
  toast(`${plural(n, "peça")} ${cor(sel.cor).nome} ${n > 1 ? "adicionadas" : "adicionada"} ao pedido`, { label: "Ver pedido", fn: () => (location.hash = "carrinho") });
  if (before > 0 && !faltam(cart)) setTimeout(() => { const b = $("#cartBtn").getBoundingClientRect(); burst(b.left + b.width / 2, b.top + b.height / 2); toast("Mínimo atingido! Já dá para finalizar.", { label: "Finalizar", fn: () => (location.hash = "carrinho") }); }, 900);
  else if (pctDesconto(nq(cart)) > pctDesconto(q0)) setTimeout(() => toast(`Desconto de ${pctDesconto(nq(cart))}% liberado no pedido todo!`), 900);
}
function cartSet(g, tam, q) {
  q = clamp(Math.round(+q || 0), 0, MAXQ);
  const i = cart.findIndex((x) => x.cor === g.cor && x.gen === g.gen && x.pers === g.pers && x.tam === tam);
  if (i >= 0) { if (q) cart[i].q = q; else cart.splice(i, 1); } else if (q) cart.push({ cor: g.cor, tam, gen: g.gen, pers: g.pers, q });
  save();
}
function repaintCart() {
  if (!$("#lines")) return;
  if (!cart.length) { renderPage("carrinho"); return; }
  const G = new Map(groups(cart).map((g) => [g.k, g]));
  $$("#lines .line").forEach((el) => {
    const g = G.get(el.dataset.g);
    if (!g) { el.classList.add("out"); setTimeout(() => el.remove(), RM() ? 0 : 320); return; }
    $("[data-sub]", el).textContent = brl(g.sub);
    $$("[data-gq]", el).forEach((inp) => { const v = g.sizes[inp.dataset.gq] || 0; if (document.activeElement !== inp) inp.value = v; inp.closest(".gq").classList.toggle("has", v > 0); });
  });
  $("#sumCard").innerHTML = cartSumHtml();
  $("#cartSub").textContent = `${plural(nq(cart), "peça")} em ${plural(G.size, "combinação", "combinações")}`;
}
const groupOf = (el) => { const [c, g, p] = el.closest(".line").dataset.g.split("|"); return { cor: c, gen: g, pers: p }; };
function removeGroup(el) {
  const line = el.closest(".line"), g = groupOf(el), removed = cart.map((x, i) => [x, i]).filter(([x]) => x.cor === g.cor && x.gen === g.gen && x.pers === g.pers);
  cart = cart.filter((x) => !(x.cor === g.cor && x.gen === g.gen && x.pers === g.pers)); save();
  line.classList.add("out");
  setTimeout(() => { line.remove(); repaintCart(); }, RM() ? 0 : 320);
  toast(`${g.cor} removida do pedido`, { label: "Desfazer", fn: () => { removed.forEach(([x, i]) => cart.splice(Math.min(i, cart.length), 0, x)); save(); if (CURRENT() === "carrinho") renderPage("carrinho"); } });
}

/* ===== VALIDAÇÃO / WHATSAPP ===== */
const maskTel = (v) => { v = v.replace(/\D/g, "").slice(0, 11); return v.length > 10 ? `(${v.slice(0, 2)}) ${v.slice(2, 7)}-${v.slice(7)}` : v.length > 6 ? `(${v.slice(0, 2)}) ${v.slice(2, 6)}-${v.slice(6)}` : v.length > 2 ? `(${v.slice(0, 2)}) ${v.slice(2)}` : v; };
const maskCep = (v) => { v = v.replace(/\D/g, "").slice(0, 8); return v.length > 5 ? v.slice(0, 5) + "-" + v.slice(5) : v; };
function check(k) {
  const el = $("#f_" + k); if (!el) return true;
  const v = el.value.trim(), f = FIELDS.find((x) => x[0] === k), opt = f && f[6]; let m = "";
  if (!opt && !v) m = "Campo obrigatório.";
  else if (k === "tel" && !/^\d{10,11}$/.test(v.replace(/\D/g, ""))) m = "Informe DDD e número.";
  else if (k === "cep" && v.replace(/\D/g, "").length !== 8) m = "CEP com 8 dígitos.";
  else if (k === "uf" && !/^[A-Za-z]{2}$/.test(v)) m = "Use a sigla, ex.: PB.";
  $("#e_" + k).textContent = m; m ? el.setAttribute("aria-invalid", "true") : el.removeAttribute("aria-invalid");
  return !m;
}
const dataBR = (s) => { const [y, m, d] = String(s).split("-"); return d ? `${d}/${m}/${y}` : s; };
function msg(v, code) {
  const r = resumo(cart), G = groups(cart);
  const L = ["*NOVO PEDIDO – " + CONFIG.nome + "*", "Código: " + code, "", "*DADOS DO CLIENTE*", "Nome: " + v.nome, "Telefone: " + v.tel, "", "*ENDEREÇO DE ENTREGA*", "CEP: " + v.cep, "Estado: " + v.uf, "Cidade: " + v.cidade, "Bairro: " + v.bairro, "Rua: " + v.rua, "Número: " + v.num, "Complemento: " + (v.comp || "-"), "Referência: " + (v.ref || "-"), "", "*ITENS* (" + P.nome + " – " + P.id + ")"];
  G.forEach((g, n) => { const p = pers(g.pers); L.push(`${n + 1}) ${g.cor} · ${g.gen} · ${p.nome}`, `   Tamanhos: ${sizesTxt(g).replace(/ · /g, " | ")}`, `   ${g.q} un. × ${brl(p.preco)} = ${brl(g.sub)}`); });
  L.push("", "*RESUMO*", "Total de peças: " + r.q, "Subtotal: " + brl(r.subtotal));
  if (r.pct) L.push(`Desconto (${r.pct}%): -${brl(r.desconto)}`);
  L.push("Frete: " + (CONFIG.frete == null ? "A combinar" : brl(CONFIG.frete)));
  L.push(CONFIG.frete == null ? "Total dos produtos: " + brl(r.total) : "Valor total: " + brl(r.total + CONFIG.frete));
  if (v.pag) L.push("Pagamento preferido: " + v.pag);
  if (v.prazo) L.push("Preciso receber até: " + dataBR(v.prazo));
  if (cart.some((i) => i.pers !== "nenhuma")) L.push("", "*LOGO*", "Vou enviar a logo por aqui.");
  L.push("", "*OBSERVAÇÕES*", v.obs || "-", "", "Olá! Gostaria de confirmar a disponibilidade dos produtos, o valor do frete e as condições de pagamento deste pedido.");
  return L.join("\n");
}
function openWa(u) { const a = document.createElement("a"); a.href = u; a.target = "_blank"; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove(); }
let cepCtl = null;
async function buscaCep(c) {
  const row = $(".cep-row"), e = $("#e_cep"); if (!row) return;
  if (cepCtl) cepCtl.abort(); cepCtl = window.AbortController ? new AbortController() : null;
  row.classList.add("busy");
  try {
    const r = await fetch(`https://viacep.com.br/ws/${c}/json/`, cepCtl ? { signal: cepCtl.signal } : {}), j = await r.json();
    if (j.erro) { e.textContent = "CEP não encontrado. Preencha o endereço."; return; }
    const fill = (k, v) => { const el = $("#f_" + k); if (el && v && (!el.value.trim() || el.dataset.auto)) { el.value = v; el.dataset.auto = "1"; check(k); } };
    fill("uf", j.uf); fill("cidade", j.localidade); fill("bairro", j.bairro); fill("rua", j.logradouro);
    e.textContent = ""; e.insertAdjacentHTML("beforeend", '<span class="ok-hint">Endereço encontrado ✓</span>');
    const n = $("#f_num"); if (n && !n.value) n.focus({ preventScroll: true });
    draftSave();
  } catch (err) { if (err.name !== "AbortError") e.textContent = "Não consegui buscar o CEP agora. Preencha o endereço."; }
  finally { row.classList.remove("busy"); }
}
let dsT;
function draftSave() { clearTimeout(dsT); dsT = setTimeout(() => { const f = $("#ck"); if (!f) return; const d = {}; [...FIELDS.map((x) => x[0]), "pag", "prazo", "obs"].forEach((k) => { const el = $("#f_" + k); if (el) d[k] = el.value; }); try { sessionStorage.setItem("wf_ck", JSON.stringify(d)); } catch (e) {} }, 250); }

/* ===== MENU, RODAPÉ, AVISOS ===== */
const IG = () => String(CONFIG.instagram).replace(/^@/, ""), IGURL = () => `https://www.instagram.com/${IG()}/`;
const fmtTel = (n) => { const d = String(n).replace(/\D/g, "").replace(/^55/, ""); return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d; };
const BRAND = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M11 3c1 2.3 3 3.2 5 3.2S20 5.3 21 3l7 3.5 2.5 6-4.5 2V29H7V14.5l-4.5-2 2.5-6z" fill="url(#lg)"/></svg><span><b>WF</b>CUSTOM</span>`;
function buildDrawer() {
  const go = (k, t, l) => `<button type="button" data-act="goto" data-t="${t}">${ic(k)}${l}</button>`;
  const items = [
    `<a href="${IGURL()}" target="_blank" rel="noopener">${ic("ig")}Instagram<small>@${esc(IG())}</small></a>`,
    go("palette", "cores", "Cores"), go("sliders", "monte", "Montar pedido"), go("tag", "valores", "Valores e descontos"), go("ruler", "medidas", "Tabela de medidas"), go("chat", "faq", "Dúvidas"),
    `<a href="#carrinho">${ic("bag")}Carrinho<small id="dCnt">${plural(nq(cart), "peça")}</small></a>`,
    `<a href="#entregas">${ic("truck")}Entregas</a>`, `<a href="#privacidade">${ic("shield")}Privacidade</a>`,
    `<a href="${wa("Quero fazer um orçamento de camisetas.")}" target="_blank" rel="noopener">${ic("chat")}Pedir orçamento</a>`
  ];
  $("#drawer").innerHTML = `<div class="dh"><a class="brand" href="#inicio" data-act="home">${BRAND}</a><button class="icon-btn x" type="button" data-act="menux" aria-label="Fechar menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div><ul class="dl">${items.map((x, i) => `<li style="--k:${i}">${x}</li>`).join("")}</ul><div class="di"><b>${esc(CONFIG.nome)}</b><br>Camisetas no atacado · mínimo ${P.min} peças<br>WhatsApp ${fmtTel(CONFIG.whats)}</div>`;
}
function buildFooter() {
  const go = (t, l) => `<li><button class="l" type="button" data-act="goto" data-t="${t}">${l}</button></li>`;
  $("#ft").innerHTML = `<div class="w"><div class="ft-g"><div class="ft-b"><a class="brand" href="#inicio" data-act="home">${BRAND}</a><p>Camisetas 100% algodão no atacado, com a sua logo. Pedido mínimo de ${P.min} peças; frete e pagamento combinados no WhatsApp.</p></div><div><h4>Navegar</h4><ul>${go("cores", "Cores")}${go("valores", "Valores")}${go("monte", "Montar pedido")}${go("medidas", "Medidas")}${go("faq", "Dúvidas")}</ul></div><div><h4>Contato</h4><ul><li><a href="${wa("Olá! Vim pelo site.")}" target="_blank" rel="noopener">WhatsApp ${fmtTel(CONFIG.whats)}</a></li><li><a href="${IGURL()}" target="_blank" rel="noopener">Instagram @${esc(IG())}</a></li><li><a href="#entregas">Entregas</a></li><li><a href="#privacidade">Privacidade</a></li></ul></div></div><div class="ft-big" aria-hidden="true">${esc(CONFIG.nome)}</div><div class="ft-s"><span>© ${new Date().getFullYear()} ${esc(CONFIG.nome)} · Camisetas no atacado</span><span>Pedidos finalizados pelo WhatsApp</span></div></div>`;
}
let tt, toastFn = null;
function toast(m, act) {
  const t = $("#toast"); toastFn = act ? act.fn : null;
  t.innerHTML = `<span class="ti">${ic("check")}</span><span>${esc(m)}</span>${act ? `<button type="button" data-act="toastact">${esc(act.label)}</button>` : ""}`;
  t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), act ? 5200 : 2800);
}
let lastF = null;
function openMenu() { lastF = document.activeElement; const d = $("#drawer"); d.classList.add("on"); $("#scrim").classList.add("on"); d.setAttribute("aria-hidden", "false"); $("#menuBtn").setAttribute("aria-expanded", "true"); document.documentElement.classList.add("lock"); $("#app").inert = true; const dc = $("#dCnt"); if (dc) dc.textContent = plural(nq(cart), "peça"); setTimeout(() => $("#drawer .x").focus(), 50); }
function closeMenu() { const d = $("#drawer"); if (!d || !d.classList.contains("on")) return; d.classList.remove("on"); $("#scrim").classList.remove("on"); d.setAttribute("aria-hidden", "true"); $("#menuBtn").setAttribute("aria-expanded", "false"); document.documentElement.classList.remove("lock"); $("#app").inert = false; lastF && lastF.focus && lastF.focus({ preventScroll: true }); }
function openLb(i) { const lb = $("#lb"); $("#lbi").src = P.fotos[i]; $("#lbi").alt = P.nome + ", foto " + (i + 1); lb.classList.add("on"); lb.setAttribute("aria-hidden", "false"); lastF = document.activeElement; $("#lb button").focus(); }
function closeLb() { const lb = $("#lb"); if (!lb.classList.contains("on")) return; lb.classList.remove("on"); lb.setAttribute("aria-hidden", "true"); lastF && lastF.focus && lastF.focus({ preventScroll: true }); }

/* ===== EFEITOS ===== */
function flyToCart(fromEl, img) {
  const btn = $("#cartBtn");
  if (RM() || !fromEl || !btn || !Element.prototype.animate) return Promise.resolve();
  const src = ($("#cfgStage") || fromEl).getBoundingClientRect(), a = src.width ? src : fromEl.getBoundingClientRect(), b = btn.getBoundingClientRect();
  const el = document.createElement("div"); el.className = "flyer" + (img ? "" : " dot");
  if (img) el.innerHTML = `<img src="${img}" alt="">`; else el.style.setProperty("--c", cor(sel.cor).hex);
  el.style.left = "0"; el.style.top = "0"; document.body.appendChild(el);
  const x0 = a.left + a.width / 2, y0 = a.top + a.height / 2, x1 = b.left + b.width / 2, y1 = b.top + b.height / 2, mx = (x0 + x1) / 2, my = Math.min(y0, y1) - 160, kf = [];
  for (let i = 0; i <= 14; i++) { const t = i / 14, u = 1 - t; kf.push({ transform: `translate(${u * u * x0 + 2 * u * t * mx + t * t * x1}px,${u * u * y0 + 2 * u * t * my + t * t * y1}px) scale(${(img ? 1.6 : 1) * (1 - t * 0.78)}) rotate(${-t * 28}deg)`, opacity: t > 0.88 ? (1 - t) * 8 : 1 }); }
  return el.animate(kf, { duration: 900, easing: "cubic-bezier(.45,0,.2,1)" }).finished.then(() => el.remove(), () => el.remove());
}
function burst(x, y) {
  if (RM() || !Element.prototype.animate) return;
  const cols = ["#a855f7", "#ec4899", "#f472b6", "#fbbf24", "#34d399", "#ffffff"];
  for (let i = 0; i < 30; i++) {
    const s = document.createElement("i"); s.className = "spark"; s.style.background = cols[i % cols.length]; s.style.left = x + "px"; s.style.top = y + "px"; document.body.appendChild(s);
    const an = Math.random() * Math.PI * 2, d = 50 + Math.random() * 120, dx = Math.cos(an) * d, dy = Math.sin(an) * d;
    s.animate([{ transform: "translate(0,0) rotate(0)", opacity: 1 }, { transform: `translate(${dx}px,${dy + 90}px) rotate(${Math.random() * 540}deg)`, opacity: 0 }], { duration: 900 + Math.random() * 600, easing: "cubic-bezier(.2,.7,.3,1)" }).finished.then(() => s.remove(), () => s.remove());
  }
}
function countUp(el) {
  const to = +el.dataset.count, sfx = el.dataset.suffix || "";
  if (RM()) { el.textContent = to + sfx; return; }
  const t0 = performance.now(), D = 1700, f = (t) => { const p = Math.min(1, (t - t0) / D); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 4))) + sfx; if (p < 1) requestAnimationFrame(f); };
  el.textContent = "0" + sfx; requestAnimationFrame(f);
}
let io = null;
function observe(root = document) {
  const els = $$(".rv:not(.in),.steps:not(.in),.tiers:not(.in),[data-count]:not([data-counted])", root);
  if (!("IntersectionObserver" in window)) { els.forEach((e) => { e.classList.add("in"); if (e.dataset.count) e.textContent = e.dataset.count + (e.dataset.suffix || ""); }); return; }
  if (!io) io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    const t = e.target; io.unobserve(t);
    if (t.dataset.count) { t.dataset.counted = "1"; countUp(t); } else t.classList.add("in");
  }), { threshold: 0.12, rootMargin: "0px 0px -5% 0px" });
  els.forEach((e) => io.observe(e));
}
function bindPointerFx(root) {
  if (!FINE.matches) return;
  $$(".mag", root).forEach((b) => {
    b.addEventListener("pointermove", (e) => { const r = b.getBoundingClientRect(); b.style.setProperty("--tx", ((e.clientX - r.left - r.width / 2) * 0.22).toFixed(1) + "px"); b.style.setProperty("--ty", ((e.clientY - r.top - r.height / 2) * 0.32).toFixed(1) + "px"); });
    b.addEventListener("pointerleave", () => { b.style.setProperty("--tx", "0px"); b.style.setProperty("--ty", "0px"); });
  });
  $$(".tilt", root).forEach((c) => {
    c.addEventListener("pointermove", (e) => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; c.style.setProperty("--ry", ((x - 0.5) * 10).toFixed(2) + "deg"); c.style.setProperty("--rx", ((0.5 - y) * 8).toFixed(2) + "deg"); c.style.setProperty("--mx", x * 100 + "%"); c.style.setProperty("--my", y * 100 + "%"); });
    c.addEventListener("pointerleave", () => { c.style.setProperty("--rx", "0deg"); c.style.setProperty("--ry", "0deg"); });
  });
  $$(".spot", root).forEach((c) => c.addEventListener("pointermove", (e) => { const r = c.getBoundingClientRect(); c.style.setProperty("--mx", e.clientX - r.left + "px"); c.style.setProperty("--my", e.clientY - r.top + "px"); }));
}

/* ===== 3D: topo e configurador ===== */
let heroI = 0, heroAuto = true, heroTimer = 0, heroVis = true;
function heroSet(c) {
  $$('[data-act="herocor"]').forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === c.nome));
  const n = $("#heroCor"); if (n) n.textContent = c.nome;
  if (hero3d) hero3d.setColor(c.hex, isMescla(c)); else { const f = $("#heroFb"); if (f) f.src = shirtSVG(c.hex, "f", true); }
}
function init3D() {
  const cfgStage = $("#cfgStage"), heroStage = $("#heroStage");
  if (!HAS3D) { cfgDead = true; fbPaint(); snapRun(); return; }
  const hideHint = (id) => { const h = $(id); if (h) h.classList.add("off"); };
  const fail = (stage, which) => (e) => {
    console.warn("3D indisponível:", e);
    stage.classList.remove("loading"); stage.classList.add("no3d");
    if (which === "cfg") { cfgDead = true; cfg3d = null; paintCfg(); snapRun(); } else { hero3d = null; heroSet(HERO_CORES[heroI]); }
  };
  try {
    cfg3d = new Shirt3D($("#cfgCv"), {
      color: cor(sel.cor).hex, heather: isMescla(cor(sel.cor)), motion: "show", lights: "studio", fill: 0.74, elev: 0.14, lift: 3,
      onReady: () => { cfgStage.classList.remove("loading"); paintCfg(); snapRun(); }, onError: fail(cfgStage, "cfg"), onInteract: () => hideHint("#cfgHint")
    });
  } catch (e) { fail(cfgStage, "cfg")(e); }
  if (!$("#heroCv")) return;
  try {
    const h0 = HERO_CORES[0];
    hero3d = new Shirt3D($("#heroCv"), {
      color: h0.hex, heather: isMescla(h0), motion: "spin", lights: "neon", fill: 0.86, elev: 0.1, maxDpr: 2,
      onReady: () => heroStage.classList.remove("loading"), onError: fail(heroStage, "hero"),
      onInteract: () => { hideHint("#heroHint"); heroAuto = false; }
    });
    hero3d.setPrints(EMB("peito"), EMB("costas"));
  } catch (e) { fail(heroStage, "hero")(e); }
  if ("IntersectionObserver" in window) new IntersectionObserver((es) => { heroVis = es[0].isIntersecting; }).observe(heroStage);
  heroTimer = setInterval(() => {
    if (!heroAuto || !heroVis || document.hidden || RM()) return;
    heroI = (heroI + 1) % HERO_CORES.length; heroSet(HERO_CORES[heroI]);
  }, 3800);
  [$("#cfgCv"), $("#heroCv")].forEach((cv) => cv && cv.addEventListener("keydown", (e) => {
    const s = cv.id === "cfgCv" ? cfg3d : hero3d; if (!s) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); s.st.v += e.key === "ArrowLeft" ? -2.4 : 2.4; s.st.idle = 0; s._kick(); if (cv.id === "heroCv") heroAuto = false; }
  }));
}

/* ===== LOGO (só prévia; não é salva nem enviada) ===== */
let logoBusy = false;
const LOGO_MAX = 2 * 1024 * 1024, LOGO_TIPOS = ["image/png", "image/svg+xml", "image/jpeg", "image/webp"];
const readUrl = (f) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
/* recorte de fundo: lê a cor das bordas, remove o fundo uniforme e suaviza a borda sem halo */
function cutCore(d, W, H) {
  const N = W * H, MIN_BG = 0.02, MIN_ILHA = 0.0008;
  const f = (v) => { v /= 255; return v > 0.04045 ? Math.pow((v + 0.055) / 1.055, 2.4) : v / 12.92; }, q = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const lab = (i) => { const R = f(d[i]), G = f(d[i + 1]), B = f(d[i + 2]), X = q((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047), Y = q(0.2126 * R + 0.7152 * G + 0.0722 * B), Z = q((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883); return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)]; };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const S = [], add = (x, y) => { const i = (y * W + x) * 4; S.push({ l: lab(i), r: d[i], g: d[i + 1], b: d[i + 2] }); };
  for (let x = 0; x < W; x += 8) { add(x, 0); add(x, H - 1); } for (let y = 0; y < H; y += 8) { add(0, y); add(W - 1, y); }
  const C = [];
  for (const s of S) { let c = C.find((k) => dist(k.l, s.l) < 12); if (!c) { c = { l: s.l.slice(), sl: [0, 0, 0], n: 0, r: 0, g: 0, b: 0, m: [] }; C.push(c); } c.m.push(s); c.n++; c.r += s.r; c.g += s.g; c.b += s.b; for (let j = 0; j < 3; j++) c.sl[j] += s.l[j]; c.l = c.sl.map((v) => v / c.n); }
  C.sort((x, y) => y.n - x.n); const top = C[0], tot = S.length;
  if (top.n / tot < 0.55 || (C[1] && C[1].n / tot > 0.25)) return null;
  const sd = Math.sqrt(top.m.reduce((s, t) => s + dist(t.l, top.l) ** 2, 0) / top.n), sdL = Math.sqrt(top.m.reduce((s, t) => s + (t.l[0] - top.l[0]) ** 2, 0) / top.n);
  if (sdL > 18) return null;
  const bgRGB = [top.r / top.n, top.g / top.n, top.b / top.n], E = new Float32Array(N);
  for (let p = 0; p < N; p++) E[p] = dist(lab(p * 4), top.l);
  let tol = 2.2 * sd + 20, A = null, rem = 0;
  for (let pass = 0; pass < 3; pass++) {
    A = new Uint8Array(N).fill(255); const st = new Int32Array(N); let sp = 0; rem = 0;
    const push = (p) => { if (A[p] && E[p] <= tol) { A[p] = 0; st[sp++] = p; rem++; } };
    for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); } for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
    while (sp) { const p = st[--sp], x = p % W; if (x > 0) push(p - 1); if (x < W - 1) push(p + 1); if (p >= W) push(p - W); if (p < N - W) push(p + W); }
    if (rem / N >= MIN_BG) break; tol *= 1.25;
  }
  if (rem / N < MIN_BG) return null;
  const qa = new Int32Array(N), min = Math.max(4, Math.round(N * MIN_ILHA));
  const lbl = (m, v) => { const L = new Int32Array(N), ar = [0]; let id = 0;
    for (let s = 0; s < N; s++) { if (L[s] || m[s] !== v) continue; id++; let h = 0, t = 0; qa[t++] = s; L[s] = id;
      while (h < t) { const p = qa[h++], x = p % W;
        if (x > 0 && !L[p - 1] && m[p - 1] === v) { L[p - 1] = id; qa[t++] = p - 1; }
        if (x < W - 1 && !L[p + 1] && m[p + 1] === v) { L[p + 1] = id; qa[t++] = p + 1; }
        if (p >= W && !L[p - W] && m[p - W] === v) { L[p - W] = id; qa[t++] = p - W; }
        if (p < N - W && !L[p + W] && m[p + W] === v) { L[p + W] = id; qa[t++] = p + W; } }
      ar.push(t); } return { L, ar }; };
  const cc = (val, nv) => { const { L, ar } = lbl(A, val); for (let p = 0; p < N; p++) if (L[p] && ar[L[p]] < min) A[p] = nv; };
  cc(255, 0); cc(0, 255);
  const K = new Uint8Array(N), F = new Uint8Array(N); for (let p = 0; p < N; p++) if (A[p]) { if (E[p] <= tol) K[p] = 1; else F[p] = 1; }
  const hk = lbl(K, 1), hf = lbl(F, 1), own = new Int32Array(hk.ar.length);
  for (let p = 0; p < N; p++) { const i = hk.L[p]; if (!i || own[i]) continue; const x = p % W; own[i] = (x > 0 && hf.L[p - 1]) || (x < W - 1 && hf.L[p + 1]) || (p >= W && hf.L[p - W]) || (p < N - W && hf.L[p + W]) || 0; }
  for (let p = 0; p < N; p++) { const i = hk.L[p]; if (i && own[i] && hk.ar[i] >= 0.2 * hf.ar[own[i]]) A[p] = 0; }
  const A0 = A.slice(), maxD = Math.max(tol * 1.6, 30), D = new Uint8Array(N), nb = (p, fn) => { const x = p % W; return (x > 0 && fn(p - 1)) || (x < W - 1 && fn(p + 1)) || (p >= W && fn(p - W)) || (p < N - W && fn(p + W)); };
  for (let p = 0; p < N; p++) if (A0[p] && nb(p, (k) => !A0[k])) D[p] = 1;
  for (let p = 0; p < N; p++) if (A0[p] && !D[p] && nb(p, (k) => D[k] === 1)) D[p] = 2;
  for (let p = 0; p < N; p++) if (A0[p] && !D[p] && nb(p, (k) => D[k] === 2)) D[p] = 3;
  const thr = Math.max(maxD * 2, 50);
  for (let p = 0; p < N; p++) { if (!D[p]) continue; const x = p % W, y = (p - x) / W, i = p * 4; let bi = -1, bd = 99, al = Math.min(1, E[p] / maxD);
    for (let dy = -4; dy <= 4; dy++) { const yy = y + dy; if (yy < 0 || yy >= H) continue; for (let dx = -4; dx <= 4; dx++) { const xx = x + dx; if (xx < 0 || xx >= W) continue; const qq = yy * W + xx, e = dx * dx + dy * dy; if (A0[qq] && E[qq] >= thr && e < bd) { bd = e; bi = qq * 4; } } }
    if (bi >= 0) { const vr = d[bi] - bgRGB[0], vg = d[bi + 1] - bgRGB[1], vb = d[bi + 2] - bgRGB[2], n2 = vr * vr + vg * vg + vb * vb;
      if (n2 > 400) { al = Math.max(0, Math.min(1, ((d[i] - bgRGB[0]) * vr + (d[i + 1] - bgRGB[1]) * vg + (d[i + 2] - bgRGB[2]) * vb) / n2)); d[i] = d[bi]; d[i + 1] = d[bi + 1]; d[i + 2] = d[bi + 2]; } }
    else if (al < 1) { const a = Math.max(al, 0.02); d[i] = (d[i] - (1 - a) * bgRGB[0]) / a; d[i + 1] = (d[i + 1] - (1 - a) * bgRGB[1]) / a; d[i + 2] = (d[i + 2] - (1 - a) * bgRGB[2]) / a; }
    A[p] = Math.round(255 * al); }
  const T = new Float32Array(N), U = new Float32Array(N); for (let p = 0; p < N; p++) T[p] = A[p];
  for (let y = 0; y < H; y++) { const o = y * W; for (let x = 0; x < W; x++) { const p = o + x; U[p] = (T[x > 0 ? p - 1 : p] + 2 * T[p] + T[x < W - 1 ? p + 1 : p]) / 4; } }
  for (let y = 0; y < H; y++) { const o = y * W; for (let x = 0; x < W; x++) { const p = o + x; T[p] = (U[y > 0 ? p - W : p] + 2 * U[p] + U[y < H - 1 ? p + W : p]) / 4; } }
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let p = 0; p < N; p++) { const al = A0[p] ? (D[p] ? Math.round(T[p]) : 255) : 0; d[p * 4 + 3] = al; if (al > 0) { const x = p % W, y = (p - x) / W; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  if (x1 < 0) return null;
  x0 = Math.max(0, x0 - 4); y0 = Math.max(0, y0 - 4); x1 = Math.min(W - 1, x1 + 4); y1 = Math.min(H - 1, y1 + 4);
  return { x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1, pct: rem / N };
}
function cutWorker(buf, W, H) {
  return new Promise((ok, no) => {
    if (!window.Worker) { try { const r = cutCore(new Uint8ClampedArray(buf), W, H); ok(r && { ...r, buf }); } catch (e) { no(e); } return; }
    const url = URL.createObjectURL(new Blob([`const cutCore=${cutCore};onmessage=e=>{const{buf,W,H}=e.data,r=cutCore(new Uint8ClampedArray(buf),W,H);postMessage({r,buf},[buf])}`], { type: "text/javascript" }));
    let w;
    try { w = new Worker(url); } catch (e) { URL.revokeObjectURL(url); try { const r = cutCore(new Uint8ClampedArray(buf), W, H); ok(r && { ...r, buf }); } catch (e2) { no(e2); } return; }
    const fim = () => { clearTimeout(tm); w.terminate(); URL.revokeObjectURL(url); }, tm = setTimeout(() => { fim(); no(new Error("tempo esgotado")); }, 15000);
    w.onmessage = (e) => { fim(); ok(e.data.r && { ...e.data.r, buf: e.data.buf }); }; w.onerror = (e) => { fim(); no(e); };
    w.postMessage({ buf, W, H }, [buf]);
  });
}
async function prepararLogo(f) {
  const url = await readUrl(f);
  if (f.type === "image/svg+xml") return { url, msg: "Logo carregada" };
  const im = new Image(); im.src = url; await im.decode(); let c = null;
  try {
    const k = Math.min(1, 1000 / Math.max(im.naturalWidth, im.naturalHeight)), W = Math.max(1, Math.round(im.naturalWidth * k)), H = Math.max(1, Math.round(im.naturalHeight * k));
    c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H).data, pts = [0, W - 1, (H - 1) * W, W * H - 1]; for (let i = 0; i < 100; i++) pts.push(Math.floor(Math.random() * W * H));
    if (pts.filter((p) => d[p * 4 + 3] < 200).length > pts.length * 0.05) return { url, msg: "Logo carregada" };
    const r = await cutWorker(d.buffer, W, H);
    if (!r) return { url, msg: "Fundo complexo. Use PNG ou SVG com fundo transparente." };
    const id = x.createImageData(W, H); id.data.set(new Uint8ClampedArray(r.buf)); x.putImageData(id, 0, 0);
    const o = document.createElement("canvas"); o.width = r.w; o.height = r.h; o.getContext("2d").drawImage(c, r.x0, r.y0, r.w, r.h, 0, 0, r.w, r.h);
    const blob = await new Promise((ok) => o.toBlob(ok, "image/png")); o.width = o.height = 0;
    return { url: await readUrl(blob), msg: "Fundo removido" };
  } finally { if (c) c.width = c.height = 0; }
}
async function handleLogoFile(f) {
  const inp = $("#logo-file");
  if (!f || logoBusy) return;
  const bad = (m) => { toast(m); if (inp) inp.value = ""; };
  if (!LOGO_TIPOS.includes(f.type)) return bad("Use PNG, SVG ou JPG.");
  if (f.size > LOGO_MAX) return bad("Imagem muito grande. Máximo 2 MB.");
  logoBusy = true; const drop = $("#drop"); drop.classList.add("busy"); $("#dropT").textContent = "Processando sua logo…";
  try {
    let r;
    try { r = await prepararLogo(f); } catch (e) { r = { url: await readUrl(f), msg: "Não consegui separar o fundo. Use PNG ou SVG com fundo transparente." }; }
    const im = new Image(); im.src = r.url; await im.decode().catch(() => {});
    LOGO = r.url; LOGO_IMG = im; LOGO_ID++;
    if (sel.pers === "nenhuma") { sel.pers = P.personalizacoes.find((x) => x.id !== "nenhuma").id; saveSel(); }
    paintPers(); toast(r.msg);
    if (cfg3d) cfg3d.view("front");
  } catch (e) { bad("Não foi possível processar a imagem."); }
  finally { logoBusy = false; drop.classList.remove("busy"); paintPers(); if (inp) inp.value = ""; }
}
function logoRemove() { LOGO = null; LOGO_IMG = null; LOGO_ID++; sel.scale = 1; const r = $("#logoScale"); if (r) { r.value = 100; $("#logoScaleO").textContent = "100%"; } paintPers(); toast("Logo removida da prévia"); }

/* ===== EVENTOS ===== */
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-act]"); if (!t) return;
  const a = t.dataset.act, v = t.dataset.v;
  switch (a) {
    case "goto": closeMenu(); gotoSec(t.dataset.t); break;
    case "home": e.preventDefault(); closeMenu(); if (IS_HOME()) scrollTo({ top: 0, behavior: smooth() }); else { pend = "inicio"; location.hash = "inicio"; } break;
    case "menu": openMenu(); break;
    case "menux": closeMenu(); break;
    case "cor": sel.cor = v; saveSel(); paintCfg(); break;
    case "pickcor": sel.cor = v; saveSel(); paintCfg(); gotoSec("monte"); break;
    case "herocor": { const c = cor(v); heroAuto = false; heroI = Math.max(0, HERO_CORES.indexOf(c)); heroSet(c); sel.cor = v; saveSel(); paintCfg(); break; }
    case "gen": sel.gen = v; saveSel(); paintCfg(); break;
    case "pickpers": sel.pers = v; saveSel(); paintPers(); gotoSec("monte"); if (v === "frente_costas" && cfg3d) { cfg3d.view("back"); setTimeout(() => cfg3d && cfg3d.view("front"), 2600); } break;
    case "sq": { const k = t.dataset.t; sel.q[k] = clamp((sel.q[k] || 0) + +t.dataset.d, 0, MAXQ); paintSizes(); break; }
    case "fill": P.tamanhos.forEach((k) => (sel.q[k] = clamp((sel.q[k] || 0) + +t.dataset.n, 0, MAXQ))); paintSizes(); break;
    case "fillmin": {
      const need = Math.max(0, P.min - nq(cart) - qSel());
      if (!need) { toast(nq(cart) + qSel() >= P.min ? "Com essas quantidades o mínimo já está garantido." : ""); break; }
      const order = P.tamanhos.slice().sort((x, y) => Math.abs(P.tamanhos.indexOf(x) - (P.tamanhos.length - 1) / 2) - Math.abs(P.tamanhos.indexOf(y) - (P.tamanhos.length - 1) / 2));
      for (let i = 0; i < need; i++) { const k = order[i % order.length]; sel.q[k] = (sel.q[k] || 0) + 1; }
      paintSizes(); toast(`${plural(need, "peça")} ${need > 1 ? "distribuídas" : "adicionada"} entre os tamanhos`); break;
    }
    case "zero": P.tamanhos.forEach((k) => (sel.q[k] = 0)); paintSizes(); break;
    case "add": addSel(t); break;
    case "view": $$('[data-act="view"]').forEach((b) => b.setAttribute("aria-pressed", b === t)); fbSide = v === "back" ? "b" : "f"; if (!cfg3d) fbPaint(); if (cfg3d) { cfg3d.setMotion("show"); $('[data-act="spin"]').setAttribute("aria-pressed", "false"); cfg3d.view(v); } if ($("#stage").classList.contains("show-photo")) setTimeout(paintPhoto, 400); break;
    case "spin": { const on = t.getAttribute("aria-pressed") !== "true"; t.setAttribute("aria-pressed", on); if (cfg3d) { cfg3d.setMotion(on ? "spin" : "show"); cfg3d.st.idle = 9; } break; }
    case "zoom": { const on = t.getAttribute("aria-pressed") !== "true"; t.setAttribute("aria-pressed", on); t.setAttribute("aria-label", on ? "Afastar" : "Aproximar"); if (cfg3d) cfg3d.setZoom(on ? 0.56 : 1); break; }
    case "photo": togglePhoto(t.getAttribute("aria-pressed") !== "true"); break;
    case "pickfile": $("#logo-file").click(); break;
    case "logox": logoRemove(); break;
    case "gq": { const inp = t.parentElement.querySelector("input"), g = groupOf(t); cartSet(g, t.dataset.t, (+inp.value || 0) + +t.dataset.d); repaintCart(); break; }
    case "rmg": removeGroup(t); break;
    case "clearcart": { const bk = cart.slice(); cart = []; save(); renderPage(CURRENT()); toast("Carrinho esvaziado", { label: "Desfazer", fn: () => { cart = bk; save(); if (CURRENT() === "carrinho") renderPage("carrinho"); } }); break; }
    case "gocheck": if (!faltam(cart)) { LAST = null; location.hash = "checkout"; } break;
    case "copy": if (LAST) (navigator.clipboard ? navigator.clipboard.writeText(LAST.text) : Promise.reject()).then(() => toast("Mensagem copiada"), () => { const ta = document.createElement("textarea"); ta.value = LAST.text; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); toast("Mensagem copiada"); } catch (_) { toast("Não consegui copiar"); } ta.remove(); }); break;
    case "neworder": cart = []; LAST = null; save(); try { sessionStorage.removeItem("wf_ck"); } catch (_) {} pend = "inicio"; location.hash = "inicio"; toast("Pronto para um novo pedido"); break;
    case "toastact": $("#toast").classList.remove("on"); if (toastFn) toastFn(); break;
    case "thumb": openLb(+t.dataset.i); break;
    case "lbx": closeLb(); break;
  }
});
document.addEventListener("click", (e) => { if (e.target.id === "lb") closeLb(); if (e.target.closest("#drawer a[href^='#']")) closeMenu(); });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { closeLb(); closeMenu(); }
  if (e.key === "Tab" && $("#drawer").classList.contains("on")) { const f = $$("#drawer a,#drawer button"), x = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === x) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); x.focus(); } }
});
document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.name === "pers") { sel.pers = t.value; saveSel(); paintPers(); if (t.value === "frente_costas" && cfg3d) { cfg3d.view("back"); setTimeout(() => cfg3d && cfg3d.view("front"), 2600); } else if (cfg3d) cfg3d.view("front"); }
  else if (t.id === "logo-file") handleLogoFile(t.files[0]);
  else if (t.dataset.gq !== undefined) { cartSet(groupOf(t), t.dataset.gq, t.value); repaintCart(); }
  else if (t.dataset.sz !== undefined) { sel.q[t.dataset.sz] = clamp(parseInt(t.value) || 0, 0, MAXQ); t.value = sel.q[t.dataset.sz]; paintSizes(); }
  else if (t.id === "f_pag" || t.id === "f_prazo") draftSave();
});
document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.dataset.sz !== undefined) { sel.q[t.dataset.sz] = clamp(parseInt(t.value) || 0, 0, MAXQ); paintSizes(); }
  else if (t.id === "logoScale") { sel.scale = +t.value / 100; $("#logoScaleO").textContent = t.value + "%"; paintPrints(); if ($("#stage").classList.contains("show-photo")) paintPhoto(); }
  else if (t.id === "f_tel") t.value = maskTel(t.value);
  else if (t.id === "f_cep") { t.value = maskCep(t.value); const c = t.value.replace(/\D/g, ""); if (c.length === 8 && t.dataset.last !== c) { t.dataset.last = c; buscaCep(c); } }
  else if (t.id === "f_uf") t.value = t.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 2);
  if (t.id && t.id.startsWith("f_")) { delete t.dataset.auto; draftSave(); }
});
document.addEventListener("focusout", (e) => { const t = e.target; if (t.id && t.id.startsWith("f_") && FIELDS.some((f) => "f_" + f[0] === t.id)) check(t.id.slice(2)); });
document.addEventListener("submit", (e) => {
  if (e.target.id !== "ck") return;
  e.preventDefault();
  const v = {}; let ok = true, first = null;
  FIELDS.forEach(([k]) => { v[k] = $("#f_" + k).value.trim(); if (!check(k)) { ok = false; first = first || $("#f_" + k); } });
  ["pag", "prazo", "obs"].forEach((k) => (v[k] = ($("#f_" + k) || {}).value ? $("#f_" + k).value.trim() : ""));
  if (!ok) { first.focus(); first.scrollIntoView({ behavior: smooth(), block: "center" }); toast("Confira os campos destacados"); return; }
  if (!cart.length || faltam(cart)) { location.hash = "carrinho"; return; }
  const code = "WF-" + Date.now().toString(36).toUpperCase().slice(-6), text = msg(v, code), url = wa(text);
  LAST = { code, text, url, done: true };
  openWa(url); renderPage("checkout"); scrollTo(0, 0); toast("Abrindo o WhatsApp…");
});
/* arrastar a logo para a área de upload ou para a prévia */
["dragenter", "dragover"].forEach((ev) => document.addEventListener(ev, (e) => {
  const z = e.target.closest && e.target.closest("#drop,#stage");
  if (!z || !e.dataTransfer || ![...e.dataTransfer.types].includes("Files")) return;
  e.preventDefault(); e.dataTransfer.dropEffect = "copy"; $("#drop").classList.add("over");
}));
document.addEventListener("dragleave", (e) => { if (e.target.closest && e.target.closest("#drop")) $("#drop").classList.remove("over"); });
document.addEventListener("drop", (e) => {
  const z = e.target.closest && e.target.closest("#drop,#stage"); $("#drop") && $("#drop").classList.remove("over");
  if (!z || !e.dataTransfer || !e.dataTransfer.files.length) return;
  e.preventDefault(); handleLogoFile(e.dataTransfer.files[0]);
});
/* medidas: realça a linha da medida no desenho */
document.addEventListener("pointerover", (e) => { const m = e.target.closest && e.target.closest("#medidas [data-m]"); if (m) paintMeas(+m.dataset.m); });
document.addEventListener("focusin", (e) => { const m = e.target.closest && e.target.closest("#medidas [data-m]"); if (m) paintMeas(+m.dataset.m); });
/* cabeçalho: fica sólido ao rolar + barra de progresso + seção ativa */
let rq = 0;
addEventListener("scroll", () => {
  if (rq) return;
  rq = requestAnimationFrame(() => {
    rq = 0; const h = document.documentElement, p = h.scrollHeight - innerHeight;
    $("#hdr").classList.toggle("solid", scrollY > 12);
    $("#progBar").style.setProperty("--p", p > 0 ? (scrollY / p).toFixed(4) : 0);
  });
}, { passive: true });

/* ===== INÍCIO ===== */
function init() {
  $("#app").innerHTML = `<div id="home">${viewHome()}</div><div id="page" hidden></div>`;
  buildDrawer(); buildFooter();
  $("#fab").href = wa("Olá! Vim pelo site e gostaria de falar sobre as camisetas no atacado.");
  P.cores.slice(0, 2).forEach((c) => { if (c.foto) { const l = document.createElement("link"); l.rel = "preload"; l.as = "image"; l.href = c.foto; document.head.appendChild(l); } });
  paintCfg(); paintSummary(); paintMeas(); paintBadge(); barPaint();
  observe(); bindPointerFx(document);
  if ("IntersectionObserver" in window) {
    const navIo = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) $$(".nav button").forEach((b) => b.classList.toggle("on", b.dataset.t === e.target.id)); }), { rootMargin: "-45% 0px -50% 0px" });
    ["cores", "valores", "monte", "faq"].forEach((id) => { const s = document.getElementById(id); if (s) navIo.observe(s); });
  }
  route();
  requestAnimationFrame(() => requestAnimationFrame(() => { $(".hero").classList.add("in"); $(".hero .split").classList.add("in"); $$(".hero .fade-up").forEach((e) => e.classList.add("in")); }));
  init3D();
  snapFill();
  window.addEventListener("hashchange", route);
  window.addEventListener("pageshow", (e) => { if (e.persisted) { paintBadge(); barPaint(); } });
}
init();
