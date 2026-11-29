/* ==========================================================================
   WFCUSTOM · Camisa 3D realista (WebGL2)
   --------------------------------------------------------------------------
   Nenhum modelo pronto: a camisa nasce do MOLDE (frente e costas, em cm),
   é "inflada" como uma membrana sob pressão (equação de Poisson resolvida
   por elementos finitos), ganha dobras de caimento, ribana na gola e barras
   dobradas. O shader imita algodão: luz difusa suave, brilho aveludado
   (sheen), malha em relevo, costuras pespontadas e estampa que acompanha
   o tecido. Requer js/vendor/delaunator.min.js (triangulação).
   Uso: const s = new Shirt3D(canvas,{color:"#161616"}); s.setColor(...)
   ========================================================================== */
(function (global) {
"use strict";

/* ---------------------------------------------------------------- utilidades */
const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const norm2 = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
function mulberry(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function makeNoise(seed) {
  const r = mulberry(seed), g = new Float32Array(256), p = new Uint8Array(512);
  for (let i = 0; i < 256; i++) { g[i] = r() * 2 - 1; p[i] = i; }
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; const t = p[i]; p[i] = p[j]; p[j] = t; }
  for (let i = 0; i < 256; i++) p[i + 256] = p[i];
  const h = (i, j) => g[p[p[i & 255] + (j & 255)]];
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
  };
}

/* ------------------------------------------------------- molde (centímetros) */
/* Silhueta vista de frente de uma camiseta em manequim invisível (tam. M).
   y = 0 na barra, y = L no ponto mais alto do ombro (junto da gola).        */
const SHAPE = {
  L: 71, hem: 24.5, ua: [23.9, 50.3], neckW: 8.2, frontDrop: 8.8, backDrop: 2.4,
  sp: [20.3, 66.1], sleeveAng: 31, sleeveLen: 18.4, cuff: 12.5
};
const STEP = 0.46;                                     /* espaçamento na borda */
const RING_SEWN = [0.045, 0.18, 0.405, 0.72, 1.125, 1.62, 2.205, 2.88];
const RING_OPEN = [0.32, 0.78, 1.32, 1.96];
const R_FRONT = 12.7, R_BACK = 11.5, NECK_ZF = 6.8, NECK_ZB = 6.0;
const TEX_U0 = -38, TEX_U1 = 38, TEX_V0 = 74, TEX_V1 = -2;   /* área das texturas */

function linePts(a, b, n = 24) { const o = []; for (let i = 0; i <= n; i++) { const t = i / n; o.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); } return o; }
function quadPts(a, c, b, n = 16) { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; o.push([s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]); } return o; }
function cubicPts(a, c1, c2, b, n = 48) { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; o.push([0, 1].map(k => s * s * s * a[k] + 3 * s * s * t * c1[k] + 3 * s * t * t * c2[k] + t * t * t * b[k])); } return o; }
function catmullPts(P, n = 20) {
  const o = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    for (let k = i ? 1 : 0; k <= n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      o.push([0, 1].map(j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  return o;
}
const mirrorRev = (pts) => pts.slice().reverse().map(p => [-p[0], p[1]]);

/* reamostra por comprimento de arco; bordas abertas ganham pontos graduados
   nas pontas (onde a barra encontra a costura e a curva fica íngreme em 3D) */
function resample(pts, step, graded) {
  const L = [0];
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = L[L.length - 1], s = [];
  if (graded) {
    const g = [];
    for (let k = 0; ; k++) { const d = 0.03 * k * k; if (d > Math.min(1.1, total * 0.3)) break; g.push(d); }
    const gEnd = g[g.length - 1], mid = total - 2 * gEnd, n = Math.max(1, Math.round(mid / step));
    s.push(...g);
    for (let i = 1; i < n; i++) s.push(gEnd + (mid * i) / n);
    for (let i = g.length - 1; i >= 1; i--) s.push(total - g[i]);
  } else {
    const n = Math.max(1, Math.round(total / step));
    for (let i = 0; i < n; i++) s.push((total * i) / n);
  }
  const out = []; let j = 0;
  for (const si of s) {
    while (j < L.length - 2 && L[j + 1] < si) j++;
    const t = (si - L[j]) / Math.max(1e-9, L[j + 1] - L[j]);
    out.push([lerp(pts[j][0], pts[j + 1][0], t), lerp(pts[j][1], pts[j + 1][1], t)]);
  }
  return out;
}

function keyPoints() {
  const S = SHAPE, a = (S.sleeveAng * PI) / 180;
  const d = [Math.cos(a), -Math.sin(a)], n = [-Math.sin(a), -Math.cos(a)];
  const SP = S.sp, ST = [SP[0] + S.sleeveLen * d[0], SP[1] + S.sleeveLen * d[1]];
  const CB = [ST[0] + S.cuff * n[0], ST[1] + S.cuff * n[1]];
  return { SP, ST, CB, UA: S.ua, NSP: [S.neckW, S.L], d, n };
}

/* contorno anti-horário (interior à esquerda), lista de arestas */
function outline(back) {
  const S = SHAPE, K = keyPoints(), { SP, ST, CB, UA, NSP } = K, f = 1.25;
  const uu = norm2([CB[0] - UA[0], CB[1] - UA[1]]);
  const push = (p, q, k) => { const t = norm2([q[0] - p[0], q[1] - p[1]]); return [(p[0] + q[0]) / 2 + t[1] * k, (p[1] + q[1]) / 2 - t[0] * k]; };
  const sideR = cubicPts([S.hem, 0], [S.hem - 0.25, 17], [UA[0] - 0.4, 34], [UA[0], UA[1] - f]);
  const armR = quadPts([UA[0], UA[1] - f], UA, [UA[0] + uu[0] * f, UA[1] + uu[1] * f], 12).concat(linePts([UA[0] + uu[0] * f, UA[1] + uu[1] * f], CB, 16).slice(1));
  const cuffR = linePts(CB, ST);
  const topR = catmullPts([ST, push(ST, SP, 0.5), SP, push(SP, NSP, 0.28), NSP], 20);
  const drop = back ? S.backDrop : S.frontDrop, neck = [];
  for (let i = 0; i <= 72; i++) { const th = (PI * i) / 72; neck.push([S.neckW * Math.cos(th), S.L - drop * Math.pow(Math.sin(th), back ? 1.3 : 0.8)]); }
  return [
    { k: "hem", open: true, pts: linePts([-S.hem, 0], [S.hem, 0], 40) },
    { k: "sideR", pts: sideR }, { k: "armR", pts: armR },
    { k: "cuffR", open: true, pts: cuffR }, { k: "topR", pts: topR },
    { k: "neck", open: true, pts: neck },
    { k: "topL", pts: mirrorRev(topR) }, { k: "cuffL", open: true, pts: mirrorRev(cuffR) },
    { k: "armL", pts: mirrorRev(armR) }, { k: "sideL", pts: mirrorRev(sideR) }
  ];
}

/* ----------------------------------------------------- ponto dentro do polígono */
function makeInside(poly) {
  const n = poly.length, bands = new Map(), BH = 1;
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    const y0 = Math.floor(Math.min(a[1], b[1]) / BH), y1 = Math.floor(Math.max(a[1], b[1]) / BH);
    for (let y = y0; y <= y1; y++) { if (!bands.has(y)) bands.set(y, []); bands.get(y).push(i); }
  }
  return (x, y) => {
    const list = bands.get(Math.floor(y / BH)); if (!list) return false;
    let c = false;
    for (const i of list) {
      const a = poly[i], b = poly[(i + 1) % n];
      if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  };
}

/* ------------------------------------------- dobras de caimento (cm, normal) */
function ridge(x, y, ax, ay, bx, by, w, amp, pw = 1.4) {
  const vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy;
  const t = ((x - ax) * vx + (y - ay) * vy) / L2;
  if (t < -0.2 || t > 1.2) return 0;
  const tc = clamp(t, 0, 1), dx = x - (ax + vx * tc), dy = y - (ay + vy * tc);
  const taper = Math.pow(1 - sstep(0, 1, t), pw) * sstep(-0.2, 0.1, t);
  return amp * Math.exp(-(dx * dx + dy * dy) / (w * w)) * taper;
}
const gauss = (x, y, cx, cy, r, amp) => amp * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (r * r));

function foldField(back) {
  const nA = makeNoise(back ? 11 : 7), nB = makeNoise(back ? 23 : 19);
  return (x, y) => {
    const ax = Math.abs(x), sgn = x < 0 ? -1 : 1, v = sgn < 0 ? 0.82 : 1;  /* leve assimetria */
    let f = 0.26 * nA(x / 7.5, y / 7.5) + 0.08 * nB(x / 2.7 + 9, y / 2.7);
    /* vincos de embalagem (camisa nova, dobrada em três) */
    const cr = (d, w) => Math.exp(-(d * d) / (w * w));
    f += 0.075 * cr(ax - 11.2, 0.62) * sstep(4, 9, y) * sstep(64, 58, y) * (back ? 0.6 : 1);
    f -= 0.04 * cr(ax - 10.4, 1.1) * sstep(4, 9, y) * sstep(64, 58, y);
    f += 0.06 * cr(y - 31.5, 0.55) * sstep(22.5, 18, ax) * (back ? 0.5 : 1);
    f += (0.3 * Math.sin(x * 0.52 + (back ? 2.1 : 0.9)) + 0.16 * Math.sin(x * 1.13 - 0.4)) * sstep(8, 0, y);
    /* quedas verticais: o tecido pende do peito até a barra */
    const dr = (cx, amp, w) => amp * Math.exp(-((x - cx) ** 2) / (w * w)) * sstep(40, 12, y);
    f += back ? dr(-13, 0.3, 2.4) + dr(-2.5, -0.2, 3) + dr(8.5, 0.32, 2.2) + dr(17.5, -0.2, 2)
              : dr(-15.5, 0.4, 2.2) + dr(-6, -0.24, 2.6) + dr(4, 0.32, 2.4) + dr(13.5, -0.26, 2.0) + dr(19, 0.3, 1.6);
    if (!back) {
      f += gauss(ax, y, 9.5, 52, 7.5, 0.55);                                   /* volume do peito */
      f += ridge(ax, y, 22.6, 47.4, 10.5, 27.0, 1.4, 0.85 * v);               /* caimento da axila */
      f += ridge(ax, y, 22.9, 45.0, 12.0, 26.5, 0.9, -0.42 * v);
      f += ridge(ax, y, 23.3, 42.4, 14.2, 25.0, 1.15, 0.55 * v);
      f += ridge(ax, y, 26.4, 48.6, 23.9, 55.8, 0.82, 0.42 * v, 1);            /* manga */
      f += ridge(ax, y, 28.7, 47.8, 26.6, 53.6, 0.74, 0.3 * v, 1);
      f += ridge(ax, y, 23.6, 21.5, 16.5, 18.5, 1.0, 0.24 * v);                /* cintura */
    } else {
      f += gauss(ax, y, 10.5, 56, 6.5, 0.5);                                   /* omoplatas */
      f += ridge(0, y, 0, 66, 0, 46, 2.2, -0.32);
      f += ridge(ax, y, 22.8, 47.3, 12.0, 31.0, 1.4, 0.62 * v);
      f += ridge(ax, y, 23.3, 42.6, 15.5, 27.5, 1.1, 0.4 * v);
      f += ridge(ax, y, 26.6, 48.4, 24.2, 55.2, 0.8, 0.34 * v, 1);
    }
    return f;
  };
}

/* --------------------------------------------- Poisson por elementos finitos */
function solvePoisson(X, Y, tris, fixed, fval) {
  const n = X.length, MD = 24, nb = new Int32Array(n * MD).fill(-1), nw = new Float64Array(n * MD), deg = new Uint8Array(n), area = new Float64Array(n);
  const addW = (i, j, w) => {
    const o = i * MD;
    for (let k = 0; k < deg[i]; k++) if (nb[o + k] === j) { nw[o + k] += w; return; }
    if (deg[i] < MD) { nb[o + deg[i]] = j; nw[o + deg[i]] = w; deg[i]++; }
  };
  for (let t = 0; t < tris.length; t += 3) {
    const a = tris[t], b = tris[t + 1], c = tris[t + 2];
    const A = 0.5 * Math.abs((X[b] - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (Y[b] - Y[a]));
    if (A < 1e-10) continue;
    for (let k = 0; k < 3; k++) {
      const i = k === 0 ? a : k === 1 ? b : c, j = k === 0 ? b : k === 1 ? c : a, o = k === 0 ? c : k === 1 ? a : b;
      const ux = X[i] - X[o], uy = Y[i] - Y[o], vx = X[j] - X[o], vy = Y[j] - Y[o];
      const w = (0.5 * (ux * vx + uy * vy)) / Math.max(1e-12, Math.abs(ux * vy - uy * vx));
      addW(i, j, w); addW(j, i, w); area[i] += A / 3;
    }
  }
  const diag = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < deg[i]; k++) s += nw[i * MD + k]; diag[i] = s || 1; }
  const x = new Float64Array(n), r = new Float64Array(n), z = new Float64Array(n), p = new Float64Array(n), q = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    if (fixed[i]) { x[i] = fval[i]; continue; }
    let s = 2 * area[i];
    for (let k = 0; k < deg[i]; k++) { const j = nb[i * MD + k]; if (fixed[j]) s += nw[i * MD + k] * fval[j]; }
    r[i] = s;
  }
  let bb = 0, rz = 0;
  for (let i = 0; i < n; i++) { bb += r[i] * r[i]; z[i] = fixed[i] ? 0 : r[i] / diag[i]; p[i] = z[i]; rz += r[i] * z[i]; }
  let it = 0;
  for (; it < 2500; it++) {
    let pq = 0;
    for (let i = 0; i < n; i++) {
      if (fixed[i]) { q[i] = 0; continue; }
      let s = diag[i] * p[i];
      const o = i * MD;
      for (let k = 0; k < deg[i]; k++) { const j = nb[o + k]; if (!fixed[j]) s -= nw[o + k] * p[j]; }
      q[i] = s; pq += p[i] * s;
    }
    const al = rz / pq; let rr = 0;
    for (let i = 0; i < n; i++) { if (fixed[i]) continue; x[i] += al * p[i]; r[i] -= al * q[i]; rr += r[i] * r[i]; }
    if (rr < 1e-10 * bb) break;
    let rz2 = 0;
    for (let i = 0; i < n; i++) { z[i] = fixed[i] ? 0 : r[i] / diag[i]; rz2 += r[i] * z[i]; }
    const be = rz2 / rz; rz = rz2;
    for (let i = 0; i < n; i++) p[i] = z[i] + be * p[i];
  }
  solvePoisson.iters = it;
  return x;
}

/* ---------------------------------------------------------- painel (frente/costas) */
function buildPanel(back) {
  const edges = outline(back), rnd = mulberry(back ? 99 : 42);
  const B = [];
  edges.forEach((e) => {
    const pts = resample(e.pts, STEP, !!e.open);
    pts.forEach((p, i) => {
      const corner = i === 0;
      B.push({ x: p[0], y: p[1], open: !!e.open && !corner, edge: e.k, key: corner ? "c:" + e.k : e.open ? null : e.k + ":" + i, loop: e.open ? e.k : null });
    });
  });
  const nb = B.length, poly = B.map(b => [b.x, b.y]), inside = makeInside(poly);
  for (let i = 0; i < nb; i++) { const p = B[(i - 1 + nb) % nb], q = B[(i + 1) % nb], t = norm2([q.x - p.x, q.y - p.y]); B[i].nx = -t[1]; B[i].ny = t[0]; }

  /* pontos: borda + anéis graduados + grade hexagonal no miolo */
  const X = [], Y = [], hash = new Map(), HC = 0.5;
  const hk = (x, y) => (Math.floor(x / HC) + 200) * 1000 + Math.floor(y / HC) + 200;
  const add = (x, y) => { const k = hk(x, y); if (!hash.has(k)) hash.set(k, []); hash.get(k).push(X.length); X.push(x); Y.push(y); };
  const free = (x, y, r) => {
    const cx = Math.floor(x / HC), cy = Math.floor(y / HC), R = Math.ceil(r / HC);
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) {
      const l = hash.get((cx + i + 200) * 1000 + cy + j + 200); if (!l) continue;
      for (const id of l) if ((X[id] - x) ** 2 + (Y[id] - y) ** 2 < r * r) return false;
    }
    return true;
  };
  B.forEach(b => add(b.x, b.y));
  B.forEach((b) => {
    const rings = b.open ? RING_OPEN : RING_SEWN;
    rings.forEach((d, k) => {
      const x = b.x + b.nx * d, y = b.y + b.ny * d, gap = k ? d - rings[k - 1] : d;
      if (inside(x, y) && free(x, y, 0.42 * gap)) add(x, y);
    });
  });
  const bh = new Map(), BC = 3.5;
  B.forEach((b) => { const k = (Math.floor(b.x / BC) + 50) * 100 + Math.floor(b.y / BC) + 50; if (!bh.has(k)) bh.set(k, []); bh.get(k).push(b); });
  const near = (x, y) => {
    const cx = Math.floor(x / BC), cy = Math.floor(y / BC);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const l = bh.get((cx + i + 50) * 100 + cy + j + 50); if (!l) continue;
      for (const b of l) { const r = b.open ? 2.4 : 3.3, dx = b.x - x, dy = b.y - y; if (dx * dx + dy * dy < r * r) return true; }
    }
    return false;
  };
  const H = 0.92, DY = (H * Math.sqrt(3)) / 2;
  for (let j = 0; ; j++) {
    const y = 0.5 + j * DY; if (y > SHAPE.L) break;
    for (let x = -40 + (j & 1) * H * 0.5; x < 40; x += H) {
      const xx = x + (rnd() - 0.5) * 0.1, yy = y + (rnd() - 0.5) * 0.1;
      if (!inside(xx, yy) || near(xx, yy)) continue;
      if (free(xx, yy, 0.5)) add(xx, yy);
    }
  }

  /* Delaunay + recorte pelo contorno */
  const n = X.length, co = new Float64Array(n * 2);
  for (let i = 0; i < n; i++) { co[2 * i] = X[i]; co[2 * i + 1] = Y[i]; }
  const T = new global.Delaunator(co).triangles, tris = [];
  for (let t = 0; t < T.length; t += 3) {
    const a = T[t], b = T[t + 1], c = T[t + 2];
    if (!inside((X[a] + X[b] + X[c]) / 3, (Y[a] + Y[b] + Y[c]) / 3)) continue;
    const ar = (X[b] - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (Y[b] - Y[a]);
    if (Math.abs(ar) < 1e-9) continue;
    if (ar > 0) tris.push(a, b, c); else tris.push(a, c, b);        /* anti-horário */
  }

  /* inflar: -Δu = 2; u = 0 nas costuras; gola presa num anel em volta do
     pescoço; barra e mangas ficam livres (Neumann) */
  const fixed = new Uint8Array(n), fval = new Float64Array(n), R = back ? R_BACK : R_FRONT;
  B.forEach((b, i) => {
    if (!b.open) { fixed[i] = 1; return; }
    if (b.loop === "neck") {
      const th = Math.acos(clamp(b.x / SHAPE.neckW, -1, 1)), z = (back ? NECK_ZB : NECK_ZF) * Math.pow(Math.sin(th), 0.85);
      fixed[i] = 1; fval[i] = (R * Math.atanh(Math.min(0.995, z / R))) ** 2;
    }
  });
  const u = solvePoisson(X, Y, tris, fixed, fval);
  return { back, B, X, Y, tris, u, n };
}

/* -------------------------------------------------------- geometria completa */
function buildGeometry() {
  const t0 = performance.now();
  const K = keyPoints(), F = buildPanel(false), Bk = buildPanel(true);
  const panels = [F, Bk];
  const UA = SHAPE.ua;
  const neckF = F.B.filter(b => b.loop === "neck"), neckB = Bk.B.filter(b => b.loop === "neck");
  const openAll = (P) => P.B.filter(b => b.loop);

  panels.forEach((P) => {
    const s = P.back ? -1 : 1, R = P.back ? R_BACK : R_FRONT, fold = foldField(P.back);
    const neck = P.back ? neckB : neckF, op = openAll(P).filter((b, i) => i % 3 === 0);
    const pos = new Float32Array(P.n * 3), aux = new Float32Array(P.n * 4);
    for (let i = 0; i < P.n; i++) {
      const x = P.X[i], y = P.Y[i], su = Math.sqrt(Math.max(0, P.u[i]));
      let z = R * Math.tanh(su / R);
      z *= 1 - 0.13 * sstep(47, 16, y) + 0.02 * sstep(10, 0, y);                /* cintura */
      const w = sstep(0.5, 4.2, su);
      z += fold(x, y) * w;
      const shift = -1.7 * sstep(48, 71, y) + 0.35 * sstep(30, 0, y);           /* postura */
      pos[3 * i] = x; pos[3 * i + 1] = y; pos[3 * i + 2] = s * z + shift;
      /* oclusão ambiente aproximada */
      const ax = Math.abs(x);
      let ao = 1 - 0.55 * Math.exp(-((ax - UA[0]) ** 2 + (y - UA[1]) ** 2) / 7.5);
      ao *= 1 - 0.2 * sstep(18.5, 24.5, ax) * sstep(36, 48.5, y) * (1 - sstep(48.5, 52, y));
      let dn = 9801; if (y > 54) for (const b of neck) { const dx = b.x - x, dy = b.y - y, d = dx * dx + dy * dy; if (d < dn) dn = d; }
      dn = Math.sqrt(dn);
      ao *= 1 - 0.22 * Math.exp(-Math.max(0, dn - 1.7) / 0.8) * (dn > 1.6 ? 1 : 0.4);
      ao *= 1 - 0.12 * sstep(3, 0, su);
      let dop = 9801; for (const b of op) { const dx = b.x - x, dy = b.y - y, d = dx * dx + dy * dy; if (d < dop) dop = d; }
      dop = Math.sqrt(dop);
      /* balanço do tecido: barra e ponta da manga mexem, ombro fica parado */
      let sw = Math.pow(sstep(56, 0, y), 1.35);
      if (ax > 19 && y > 42) {
        const px = ax - SHAPE.sp[0], py = y - SHAPE.sp[1], along = px * K.d[0] + py * K.d[1];
        sw = Math.max(sw, 0.75 * sstep(2, SHAPE.sleeveLen, along));
      }
      aux[4 * i] = clamp(ao, 0.25, 1); aux[4 * i + 1] = sw; aux[4 * i + 2] = Math.exp(-dop / 7); aux[4 * i + 3] = 0;
    }
    P.pos = pos; P.aux = aux;
  });

  /* normais com solda nas costuras (frente+costas somam) */
  const weld = new Map();
  panels.forEach((P) => {
    const nor = new Float32Array(P.n * 3), p = P.pos, t = P.tris, sg = P.back ? -1 : 1;
    for (let k = 0; k < t.length; k += 3) {
      const a = t[k] * 3, b = t[k + 1] * 3, c = t[k + 2] * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
      const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const nx = (uy * vz - uz * vy) * sg, ny = (uz * vx - ux * vz) * sg, nz = (ux * vy - uy * vx) * sg;
      for (const q of [a, b, c]) { nor[q] += nx; nor[q + 1] += ny; nor[q + 2] += nz; }
    }
    P.nor = nor;
    P.B.forEach((b, i) => { if (b.key && !b.open) { const w = weld.get(b.key) || [0, 0, 0]; w[0] += nor[3 * i]; w[1] += nor[3 * i + 1]; w[2] += nor[3 * i + 2]; weld.set(b.key, w); } });
  });
  panels.forEach((P) => {
    P.B.forEach((b, i) => { if (b.key && !b.open && weld.has(b.key)) { const w = weld.get(b.key); P.nor[3 * i] = w[0]; P.nor[3 * i + 1] = w[1]; P.nor[3 * i + 2] = w[2]; } });
    for (let i = 0; i < P.n; i++) { const l = Math.hypot(P.nor[3 * i], P.nor[3 * i + 1], P.nor[3 * i + 2]) || 1; P.nor[3 * i] /= l; P.nor[3 * i + 1] /= l; P.nor[3 * i + 2] /= l; }
  });

  /* barras dobradas e ribana: tubos achatados ao longo das aberturas */
  const tubes = { pos: [], nor: [], uv: [], aux: [], idx: [] };
  const v3 = (P, i) => [P.pos[3 * i], P.pos[3 * i + 1], P.pos[3 * i + 2]];
  const n3 = (P, i) => [P.nor[3 * i], P.nor[3 * i + 1], P.nor[3 * i + 2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const NEXT = { hem: "sideR", cuffR: "topR", neck: "topL", cuffL: "armL" };
  const PROF = { hem: [0.2, 0.52, 0.44, 2], cuffR: [0.19, 0.5, 0.42, 2], cuffL: [0.19, 0.5, 0.42, 2], neck: [0.3, 0.92, 0.86, 1] };
  for (const name of ["hem", "cuffR", "cuffL", "neck"]) {
    const fi = [], bi = [];
    F.B.forEach((b, i) => { if (b.loop === name) fi.push(i); });
    Bk.B.forEach((b, i) => { if (b.loop === name) bi.push(i); });
    const nx = F.B.findIndex(b => b.key === "c:" + NEXT[name]);
    const loop = fi.map(i => ({ p: v3(F, i), n: n3(F, i), a: F.aux.slice(4 * i, 4 * i + 4) }));
    loop.push({ p: v3(F, nx), n: n3(F, nx), a: F.aux.slice(4 * nx, 4 * nx + 4) });
    for (let k = bi.length - 1; k >= 1; k--) { const i = bi[k]; loop.push({ p: v3(Bk, i), n: n3(Bk, i), a: Bk.aux.slice(4 * i, 4 * i + 4) }); }
    const [rn, rb, cb, flag] = PROF[name], SEG = 12, m = loop.length, base = tubes.pos.length / 3;
    let arc = 0;
    for (let k = 0; k < m; k++) {
      const P0 = loop[(k - 1 + m) % m].p, P1 = loop[k].p, P2 = loop[(k + 1) % m].p;
      if (k) arc += Math.hypot(...sub(P1, P0));
      const T = nrm(sub(P2, P0));
      let N = loop[k].n; N = nrm(sub(N, T.map(v => v * dot(N, T))));
      const Bv = nrm(crs(N, T));
      const C = P1.map((v, j) => v + Bv[j] * cb);
      for (let sgi = 0; sgi <= SEG; sgi++) {
        const ph = -PI / 2 + (TAU * sgi) / SEG, c = Math.cos(ph), s = Math.sin(ph);
        tubes.pos.push(C[0] + N[0] * rn * c + Bv[0] * rb * s, C[1] + N[1] * rn * c + Bv[1] * rb * s, C[2] + N[2] * rn * c + Bv[2] * rb * s);
        const nn = nrm([N[0] * c / rn + Bv[0] * s / rb, N[1] * c / rn + Bv[1] * s / rb, N[2] * c / rn + Bv[2] * s / rb]);
        tubes.nor.push(...nn);
        tubes.uv.push(arc, (sgi / SEG) * 2 * PI * (rn + rb) * 0.5);
        const a = loop[k].a, inner = c < -0.2 ? 0.45 : c < 0.25 ? 0.75 : 1;
        tubes.aux.push(a[0] * inner, a[1], a[2], flag);
      }
    }
    for (let k = 0; k < m; k++) {
      const k2 = (k + 1) % m;
      for (let sgi = 0; sgi < SEG; sgi++) {
        const a = base + k * (SEG + 1) + sgi, b = base + k2 * (SEG + 1) + sgi;
        tubes.idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  /* orienta tubos para fora (testa um triângulo) */
  {
    const p = tubes.pos, i = tubes.idx, a = i[0] * 3, b = i[1] * 3, c = i[2] * 3;
    const fn = crs(sub([p[b], p[b + 1], p[b + 2]], [p[a], p[a + 1], p[a + 2]]), sub([p[c], p[c + 1], p[c + 2]], [p[a], p[a + 1], p[a + 2]]));
    if (dot(fn, [tubes.nor[a], tubes.nor[a + 1], tubes.nor[a + 2]]) < 0) for (let k = 0; k < i.length; k += 3) { const t = i[k + 1]; i[k + 1] = i[k + 2]; i[k + 2] = t; }
  }

  /* empacota: [pos3 nor3 uv2 aux4] */
  const nv = F.n + Bk.n + tubes.pos.length / 3, data = new Float32Array(nv * 12);
  let o = 0;
  const put = (px, py, pz, nx, ny, nz, u, v, a0, a1, a2, a3) => { data[o++] = px; data[o++] = py; data[o++] = pz; data[o++] = nx; data[o++] = ny; data[o++] = nz; data[o++] = u; data[o++] = v; data[o++] = a0; data[o++] = a1; data[o++] = a2; data[o++] = a3; };
  panels.forEach((P) => {
    const s = P.back ? -1 : 1;
    for (let i = 0; i < P.n; i++) put(P.pos[3 * i], P.pos[3 * i + 1], P.pos[3 * i + 2], P.nor[3 * i], P.nor[3 * i + 1], P.nor[3 * i + 2], s * P.X[i], P.Y[i], P.aux[4 * i], P.aux[4 * i + 1], P.aux[4 * i + 2], P.aux[4 * i + 3]);
  });
  const nt = tubes.pos.length / 3;
  for (let i = 0; i < nt; i++) put(tubes.pos[3 * i], tubes.pos[3 * i + 1], tubes.pos[3 * i + 2], tubes.nor[3 * i], tubes.nor[3 * i + 1], tubes.nor[3 * i + 2], tubes.uv[2 * i], tubes.uv[2 * i + 1], tubes.aux[4 * i], tubes.aux[4 * i + 1], tubes.aux[4 * i + 2], tubes.aux[4 * i + 3]);
  const idx = new Uint32Array(F.tris.length + Bk.tris.length + tubes.idx.length);
  idx.set(F.tris, 0);
  for (let k = 0; k < Bk.tris.length; k += 3) { idx[F.tris.length + k] = Bk.tris[k] + F.n; idx[F.tris.length + k + 1] = Bk.tris[k + 2] + F.n; idx[F.tris.length + k + 2] = Bk.tris[k + 1] + F.n; }
  for (let k = 0; k < tubes.idx.length; k++) idx[F.tris.length + Bk.tris.length + k] = tubes.idx[k] + F.n + Bk.n;
  const groups = { front: [0, F.tris.length], back: [F.tris.length, Bk.tris.length], tubes: [F.tris.length + Bk.tris.length, tubes.idx.length] };
  const geo = { data, idx, groups, verts: nv, ms: performance.now() - t0, F, Bk, K };
  return geo;
}
let GEO = null;
const geometry = () => GEO || (GEO = buildGeometry());

/* referência das âncoras de logo (frações da camisa, iguais às do config) */
function anchorRect(a) {
  const K = keyPoints(), x0 = -K.ST[0], x1 = K.ST[0], W = x1 - x0, L = SHAPE.L;
  const cx = x0 + a.cx * W, cy = L - a.cy * L, w = a.w * W, h = a.h * L;
  return { u0: cx - w / 2, u1: cx + w / 2, v0: cy + h / 2, v1: cy - h / 2, rot: a.rot || 0 };
}

/* ======================================================= texturas procedurais */
/* malha de algodão (jersey): colunas de laçadas em "V"; alfa = mescla */
function knitData(N) {
  const H = new Float32Array(N * N), rnd = mulberry(5), cols = 16, rows = 20, cw = N / cols, rh = N / rows;
  const splat = (cx, cy, ax, ay, ang, amp) => {
    const ca = Math.cos(ang), sa = Math.sin(ang), R = Math.ceil(Math.max(ax, ay) * 2.1);
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const x = Math.round(cx) + dx, y = Math.round(cy) + dy, px = x - cx, py = y - cy;
      const u = (px * ca + py * sa) / ax, v = (-px * sa + py * ca) / ay, d = u * u + v * v;
      if (d > 4) continue;
      const i = (((y % N) + N) % N) * N + (((x % N) + N) % N), h = amp * Math.exp(-d * 1.5);
      if (h > H[i]) H[i] = h;
    }
  };
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const cx = (i + 0.5) * cw + (rnd() - 0.5) * 0.7, cy = (j + 0.5) * rh, a = 1 + (rnd() - 0.5) * 0.22;
    splat(cx - cw * 0.21, cy, cw * 0.2, rh * 0.64, -0.42, a);
    splat(cx + cw * 0.21, cy, cw * 0.2, rh * 0.64, 0.42, a);
  }
  for (let i = 0; i < N * N; i++) H[i] += (rnd() - 0.5) * 0.06;
  const A = new Float32Array(N * N).fill(0.5);
  for (let k = 0; k < 1100; k++) {
    const x0 = rnd() * N, y0 = rnd() * N, len = 4 + rnd() * 16, val = (rnd() < 0.5 ? -1 : 1) * (0.18 + rnd() * 0.32), wd = rnd() < 0.7 ? 0 : 1;
    for (let t = 0; t < len; t++) for (let w = 0; w <= wd; w++) {
      const x = Math.floor(x0 + t) % N, y = Math.floor(y0 + w + t * 0.08) % N, f = Math.sin((PI * t) / len);
      A[y * N + x] = clamp(A[y * N + x] + val * f, 0, 1);
    }
  }
  const out = new Uint8Array(N * N * 4), k = 2.4, at = (x, y) => H[(((y % N) + N) % N) * N + (((x % N) + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * 0.5, dy = (at(x, y + 1) - at(x, y - 1)) * 0.5;
    let nx = -dx * k, ny = dy * k, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const o = (y * N + x) * 4;
    out[o] = (nx * 0.5 + 0.5) * 255; out[o + 1] = (ny * 0.5 + 0.5) * 255; out[o + 2] = (nz * 0.5 + 0.5) * 255; out[o + 3] = A[y * N + x] * 255;
  }
  return out;
}

/* costuras e pespontos (mapa de altura em tons de cinza; 128 = neutro) */
function detailData(back, S) {
  const c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d"), sx = S / (TEX_U1 - TEX_U0), sy = S / (TEX_V0 - TEX_V1);
  const X = (u) => (u - TEX_U0) * sx, Y = (v) => (TEX_V0 - v) * sy;
  g.fillStyle = "rgb(128,128,128)"; g.fillRect(0, 0, S, S); g.lineCap = "round"; g.lineJoin = "round";
  const path = (pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])))); };
  const groove = (pts, depth = 1) => {
    [[0.62, 0.14], [0.32, 0.26], [0.13, 0.42]].forEach(([w, a]) => { path(pts); g.strokeStyle = `rgba(40,40,40,${a * depth})`; g.lineWidth = w * sx; g.stroke(); });
  };
  const stitch = (pts) => {
    g.setLineDash([0.3 * sx, 0.15 * sx]);
    path(pts); g.strokeStyle = "rgba(70,70,70,.55)"; g.lineWidth = 0.16 * sx; g.stroke();
    g.setLineDash([0.24 * sx, 0.21 * sx]); g.lineDashOffset = -0.03 * sx;
    path(pts); g.strokeStyle = "rgba(205,205,205,.9)"; g.lineWidth = 0.09 * sx; g.stroke();
    g.setLineDash([]); g.lineDashOffset = 0;
  };
  const offset = (pts, d) => pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], t = norm2([b[0] - a[0], b[1] - a[1]]);
    return [p[0] - t[1] * d, p[1] + t[0] * d];
  });
  const E = outline(back), get = (k) => E.find(e => e.k === k).pts;
  const hem = get("hem").map(p => [clamp(p[0], -SHAPE.hem + 0.5, SHAPE.hem - 0.5), p[1]]);
  stitch(offset(hem, 1.12)); stitch(offset(hem, 1.72)); groove(offset(hem, 2.3), 0.55);
  for (const k of ["cuffR", "cuffL"]) { const cu = get(k); const tr = cu.slice(2, -2); stitch(offset(tr, 1.05)); stitch(offset(tr, 1.62)); groove(offset(tr, 2.2), 0.5); }
  const nk = get("neck"); groove(offset(nk, 1.86), 0.9); stitch(offset(nk, 2.12));
  for (const sg of [1, -1]) {
    const sp = SHAPE.sp, ua = SHAPE.ua;
    const arm = catmullPts([[sp[0], sp[1] - 0.3], [sp[0] - 1.1, sp[1] - 5.5], [sp[0] - 0.6, sp[1] - 10.7], [ua[0] - 2.2, ua[1] + 1.5], [ua[0] - 0.2, ua[1]]].map(p => [p[0] * sg, p[1]]), 12);
    groove(arm, 0.85); stitch(offset(arm, -0.38 * sg));
    const top = get(sg > 0 ? "topR" : "topL").filter(p => Math.abs(p[0]) < sp[0] - 0.5 && Math.abs(p[0]) > SHAPE.neckW + 0.6);
    stitch(offset(top, 0.42));
  }
  const d = g.getImageData(0, 0, S, S).data, o = new Uint8Array(S * S);
  for (let i = 0; i < S * S; i++) o[i] = d[i * 4];
  c.width = c.height = 0;
  return o;
}

/* emblema "LOGO" de exemplo (mesmo estilo da versão anterior do site) */
function emblem(big) {
  const S = 512, c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d"), r = big ? 70 : 92, m = 22;
  const gr = g.createLinearGradient(0, 0, S, S); gr.addColorStop(0, "#9333ea"); gr.addColorStop(1, "#ec4899");
  const rr = (x, y, w, h, rad) => { g.beginPath(); g.moveTo(x + rad, y); g.arcTo(x + w, y, x + w, y + h, rad); g.arcTo(x + w, y + h, x, y + h, rad); g.arcTo(x, y + h, x, y, rad); g.arcTo(x, y, x + w, y, rad); g.closePath(); };
  rr(m, m, S - 2 * m, S - 2 * m, r); g.fillStyle = gr; g.fill();
  rr(m + 26, m + 26, S - 2 * m - 52, S - 2 * m - 52, r * 0.72); g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 9; g.stroke();
  g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "800 128px Sora, Inter, Arial, sans-serif"; g.fillText("LOGO", S / 2, S / 2 + 6);
  return c;
}

/* ============================================================== shaders */
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in vec2 aUV;
layout(location=3) in vec4 aAux;
uniform mat4 uModel, uVP;
uniform float uTime, uWind, uTwist, uFlare, uFem;
out vec3 vPos; out vec3 vNor; out vec2 vUV; out vec4 vAux;
void main(){
  vec3 p = aPos, n = aNor;
  float w = aAux.y;
  if (uFem > 0.001) {
    float body = 1.0 - smoothstep(42.0, 48.5, p.y), waist = exp(-pow((p.y - 27.0) / 12.0, 2.0));
    p.x *= 1.0 - uFem * body * (0.035 + 0.075 * waist) + uFem * body * 0.035 * smoothstep(14.0, 0.0, p.y);
    p.z *= 1.0 - uFem * body * 0.05 * waist;
    p.y = mix(p.y, 71.0 - (71.0 - p.y) * 0.94, uFem);
    p.x *= 1.0 - uFem * 0.03 * smoothstep(44.0, 60.0, p.y);
  }
  float ph = uTime * 1.9 + p.x * 0.15 + p.y * 0.05;
  float ph2 = uTime * 1.27 - p.x * 0.11 + p.y * 0.08 + 1.7;
  p += vec3(0.22 * sin(ph2), 0.0, 0.5 * sin(ph) + 0.22 * sin(ph * 1.9 + 0.6)) * (uWind * w);
  float a = uTwist * w, c = cos(a), s = sin(a);
  p.xz = vec2(c * p.x - s * p.z, s * p.x + c * p.z);
  n.xz = vec2(c * n.x - s * n.z, s * n.x + c * n.z);
  p.xz *= 1.0 + uFlare * w * w;
  p.y += uFlare * 9.0 * w * w;
  vec4 wp = uModel * vec4(p, 1.0);
  vPos = wp.xyz; vNor = mat3(uModel) * n; vUV = aUV; vAux = aAux;
  gl_Position = uVP * wp;
}`;
const FS = `#version 300 es
precision highp float;
in vec3 vPos; in vec3 vNor; in vec2 vUV; in vec4 vAux;
uniform vec3 uCam, uColor, uSky, uGround;
uniform vec3 uLd[3]; uniform vec3 uLc[3];
uniform float uHeather, uHasPrint, uKnitScale, uKnitAmt, uExposure, uSheen;
uniform int uMode;
uniform sampler2D uKnit, uDetail, uPrint;
uniform vec4 uPrintRect, uTex;
out vec4 oColor;
#define PI 3.14159265
mat3 cotFrame(vec3 N, vec3 p, vec2 uv){
  vec3 dp1 = dFdx(p), dp2 = dFdy(p); vec2 du1 = dFdx(uv), du2 = dFdy(uv);
  vec3 a = cross(dp2, N), b = cross(N, dp1);
  vec3 T = a * du1.x + b * du2.x, B = a * du1.y + b * du2.y;
  float im = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-24));
  return mat3(T * im, B * im, N);
}
float Dch(float r, float NoH){ float ir = 1.0 / r; float s2 = max(1.0 - NoH * NoH, 0.0078125); return (2.0 + ir) * pow(s2, ir * 0.5) / (2.0 * PI); }
float Vne(float NoV, float NoL){ return clamp(1.0 / (4.0 * (NoL + NoV - NoL * NoV)), 0.0, 1.0); }
vec3 neutral(vec3 c){
  float x = min(c.r, min(c.g, c.b)); float off = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= off;
  float pk = max(c.r, max(c.g, c.b)); if (pk < 0.76) return c;
  float d = 0.24, np = 1.0 - d * d / (pk + d - 0.76); c *= np / pk;
  float g = 1.0 - 1.0 / (0.15 * (pk - np) + 1.0); return mix(c, vec3(np), g);
}
void main(){
  vec3 N = normalize(vNor);
  bool inside = !gl_FrontFacing;
  if (inside) N = -N;
  vec3 V = normalize(uCam - vPos);
  vec2 uv = vUV;
  float flag = vAux.w;
  mat3 TBN = cotFrame(N, vPos, uv);
  vec4 kn = texture(uKnit, vec2(uv.x, -uv.y) / uKnitScale);
  vec3 nt = kn.xyz * 2.0 - 1.0; nt.xy *= uKnitAmt;
  float cav = 1.0;
  vec2 dtc = vec2((uv.x - uTex.x) / (uTex.z - uTex.x), (uTex.y - uv.y) / (uTex.y - uTex.w));
  float e = 1.0 / 1024.0;
  float h0 = texture(uDetail, dtc).r;
  float hx = texture(uDetail, dtc + vec2(e, 0.0)).r - texture(uDetail, dtc - vec2(e, 0.0)).r;
  float hy = texture(uDetail, dtc - vec2(0.0, e)).r - texture(uDetail, dtc + vec2(0.0, e)).r;
  float pan = uMode < 2 ? 1.0 : 0.0;
  nt.xy += vec2(-hx, -hy) * 2.2 * pan;
  cav -= clamp((0.5 - h0) * 1.3, 0.0, 0.4) * pan;
  float rib = uv.x / 0.33 * 2.0 * PI, fw = fwidth(uv.x / 0.33), ra = clamp(1.0 - fw * 1.6, 0.0, 1.0) * step(0.5, flag) * step(flag, 1.5);
  nt.x += -sin(rib) * 0.75 * ra; cav -= 0.09 * ra * (0.5 - 0.5 * cos(rib));
  vec2 ps = vec2((uv.x - uPrintRect.x) / (uPrintRect.z - uPrintRect.x), (uPrintRect.y - uv.y) / (uPrintRect.y - uPrintRect.w));
  vec4 pr = texture(uPrint, ps);
  float inR = step(0.0, ps.x) * step(ps.x, 1.0) * step(0.0, ps.y) * step(ps.y, 1.0);
  float pa = pr.a * inR * uHasPrint * pan * (inside ? 0.0 : 1.0);
  vec3 prc = pr.rgb / max(pr.a, 1e-4);
  nt.xy *= 1.0 - 0.6 * pa;
  vec3 Nn = normalize(TBN * normalize(nt));
  vec3 base = max(uColor, vec3(0.017)) * mix(1.0, 0.64 + 0.72 * kn.a, uHeather);
  base = mix(base * cav, prc, pa);
  float ao = vAux.x;
  if (inside) { base *= 0.9; ao *= 0.14 + 0.6 * vAux.z; }
  vec3 sheen = mix(vec3(0.17), base * 0.55 + 0.06, 0.4) * uSheen * (1.0 - 0.5 * pa);
  vec3 amb = mix(uGround, uSky, Nn.y * 0.5 + 0.5);
  vec3 col = base * amb * ao;
  vec3 Ns = normalize(mix(N, Nn, 0.35));
  float NoV = max(dot(Nn, V), 1e-3), NsV = max(dot(Ns, V), 1e-3);
  for (int i = 0; i < 3; i++) {
    vec3 L = uLd[i]; float NoL = dot(Nn, L);
    vec3 Lc = uLc[i] * mix(1.0, ao, 0.65);
    col += base * Lc * max(NoL + 0.42, 0.0) / 2.0164;
    vec3 H = normalize(L + V);
    float NsL = max(dot(Ns, L), 0.0), NsH = max(dot(Ns, H), 0.0);
    col += sheen * Dch(0.58, NsH) * Vne(NsV, NsL) * NsL * Lc * PI;
    col += pa * pow(max(dot(Nn, H), 0.0), 70.0) * 0.16 * Lc * max(NoL, 0.0);
  }
  col += sheen * pow(1.0 - NsV, 4.0) * 0.4 * amb * ao;
  col = neutral(col * uExposure);
  oColor = vec4(pow(col, vec3(1.0 / 2.2)), 1.0);
}`;
const VS_SH = `#version 300 es
layout(location=0) in vec2 aQ;
uniform mat4 uVP, uM;
out vec2 vQ;
void main(){ vQ = aQ; gl_Position = uVP * uM * vec4(aQ.x, 0.0, aQ.y, 1.0); }`;
const FS_SH = `#version 300 es
precision mediump float;
in vec2 vQ; uniform float uAlpha; out vec4 o;
void main(){ float r = dot(vQ, vQ); float a = uAlpha * (exp(-r * 3.4) * 0.8 + exp(-r * 14.0) * 0.35) * (1.0 - smoothstep(0.7, 1.0, r)); o = vec4(0.0, 0.0, 0.0, a); }`;

/* ============================================================== matrizes */
const m4 = {
  persp(fy, asp, n, f) { const t = 1 / Math.tan(fy / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = (2 * f * n) / (n - f); return o; },
  look(e, c) {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2], l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
    let xx = zz, xy = 0, xz = -zx; l = Math.hypot(xx, xy, xz); xx /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
  },
  mul(a, b) { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; },
  model(yaw, pitch, roll, tx, ty, tz, sx = 1, sz = 1) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
    const R = [cr * cy + sr * sp * sy, sr * cp, -cr * sy + sr * sp * cy, -sr * cy + cr * sp * sy, cr * cp, sr * sy + cr * sp * cy, cp * sy, -sp, cp * cy];
    return new Float32Array([R[0] * sx, R[1] * sx, R[2] * sx, 0, R[3], R[4], R[5], 0, R[6] * sz, R[7] * sz, R[8] * sz, 0, tx, ty, tz, 1]);
  }
};
const hexLin = (h) => { const n = parseInt(String(h).replace("#", ""), 16); return [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); };
const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/* ============================================ preparo da geometria (Worker) */
const SCRIPT_URL = typeof document !== "undefined" && document.currentScript ? document.currentScript.src : "";
let GEO_P = null;
function prepare() {
  if (GEO_P) return GEO_P;
  GEO_P = new Promise((res) => {
    const local = () => setTimeout(() => res(geometry()), 0);
    try {
      if (!SCRIPT_URL || !/^https?:/.test(location.protocol) || !global.Worker || !global.Blob) return local();
      const base = SCRIPT_URL.replace(/[^/]*$/, "");
      const src = "importScripts(" + JSON.stringify(base + "vendor/delaunator.min.js") + "," + JSON.stringify(SCRIPT_URL) + ");var g=self.Shirt3DGeo.geometry();postMessage({data:g.data,idx:g.idx,groups:g.groups,verts:g.verts,ms:g.ms},[g.data.buffer,g.idx.buffer]);";
      const url = URL.createObjectURL(new Blob([src], { type: "text/javascript" })), w = new Worker(url);
      const end = () => { clearTimeout(tm); w.terminate(); URL.revokeObjectURL(url); };
      const tm = setTimeout(() => { end(); local(); }, 9000);
      w.onmessage = (e) => { end(); GEO = e.data; res(GEO); };
      w.onerror = (e) => { e.preventDefault && e.preventDefault(); end(); local(); };
    } catch (e) { local(); }
  });
  return GEO_P;
}

/* ================================================================ Shirt3D */
const SHARED = { knit: null, detail: [null, null], emblems: {} };
const LIGHTS = {
  studio: { d: [[-0.62, 0.6, 0.5], [0.84, 0.16, 0.52], [0.3, 0.5, -0.82]], c: [[1.22, 1.17, 1.1], [0.3, 0.33, 0.4], [0.95, 0.9, 1.0]], sky: [0.3, 0.31, 0.35], ground: [0.1, 0.09, 0.11] },
  neon: { d: [[-0.62, 0.6, 0.5], [0.86, 0.12, 0.5], [0.2, 0.5, -0.84]], c: [[1.22, 1.17, 1.12], [0.34, 0.3, 0.42], [1.1, 0.72, 1.0]], sky: [0.3, 0.3, 0.34], ground: [0.11, 0.1, 0.12] }
};

class Shirt3D {
  static supported() {
    if (Shirt3D._sup !== undefined) return Shirt3D._sup;
    try { const c = document.createElement("canvas"), g = c.getContext("webgl2"); Shirt3D._sup = !!g; g && g.getExtension("WEBGL_lose_context") && g.getExtension("WEBGL_lose_context").loseContext(); }
    catch (e) { Shirt3D._sup = false; }
    return Shirt3D._sup;
  }
  constructor(canvas, opt = {}) {
    this.c = canvas;
    this.o = Object.assign({ color: "#161616", heather: false, motion: "show", lights: "studio", maxDpr: 2, elev: 0.15, wind: 1, onReady: null, onError: null, fov: 24, fill: 0.8 }, opt);
    this.reduced = !!(global.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    this.st = { yaw: opt.yaw || 0, v: 0, drag: false, twist: 0, twistV: 0, hx: 0, hy: 0, tx: 0, ty: 0, t: Math.random() * 10, idle: 9, target: opt.yaw || 0, zoom: 1, zoomT: 1, lastYaw: opt.yaw || 0, w: 0 };
    this.col = hexLin(this.o.color); this.c0 = this.col.slice(); this.c1 = this.col.slice(); this.ct = 1;
    this.heather = this.o.heather ? 1 : 0;
    this.prints = [null, null]; this.printSpec = [null, null]; this.fem = 0; this.femT = 0;
    this.visible = true; this.ready = false; this.dead = false;
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL2 indisponível");
    this.gl = gl;
    this._onLost = (e) => { e.preventDefault(); this.lost = true; };
    this._onRestore = () => { this.lost = false; this._gpu(); };
    canvas.addEventListener("webglcontextlost", this._onLost);
    canvas.addEventListener("webglcontextrestored", this._onRestore);
    this._bind();
    prepare().then((g) => { if (this.dead) return; this.geo = g; try { this._gpu(); this.ready = true; this._kick(); this.o.onReady && this.o.onReady(this); } catch (e) { this.o.onError && this.o.onError(e); } });
  }
  /* ------------------------------------------------------------- GPU */
  _prog(vs, fs) {
    const gl = this.gl, mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); return sh; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), nm = a.name.replace(/\[0\]$/, ""); u[nm] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  _tex(data, w, h, fmt, mip, srgb) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    if (fmt === "R8") gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, data);
    else if (data instanceof Uint8Array) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    else { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, data); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, fmt === "repeat" ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, fmt === "repeat" ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(this.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return t;
  }
  _gpu() {
    const gl = this.gl, g = this.geo;
    this.aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    this.P = this._prog(VS, FS); this.PS = this._prog(VS_SH, FS_SH);
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, g.data, gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 4, 32]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 48, o); });
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.idx, gl.STATIC_DRAW);
    this.vaoS = gl.createVertexArray(); gl.bindVertexArray(this.vaoS);
    const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    gl.bindVertexArray(null);
    if (!SHARED.knit) SHARED.knit = knitData(256);
    if (!SHARED.detail[0]) SHARED.detail = [detailData(false, 1024), detailData(true, 1024)];
    this.tKnit = this._tex(SHARED.knit, 256, 256, "repeat", true);
    this.tDet = SHARED.detail.map(d => this._tex(d, 1024, 1024, "R8", true));
    this.tNone = this._tex(new Uint8Array(4), 1, 1, "clamp", false);
    this.pcache = new Map();
    this.prints = this.printSpec.map((sp, i) => this._printObj(sp, i));
  }
  /* estampa: canvas do tamanho da área da âncora -> textura (cache por chave) */
  _printObj(spec, i) {
    if (!spec || !this.P) return null;
    const key = (spec.key || "x") + "|" + i + "|" + JSON.stringify(spec.anchor);
    const hit = this.pcache.get(key);
    if (hit) { this.pcache.delete(key); this.pcache.set(key, hit); return hit; }
    const r = anchorRect(spec.anchor), W = r.u1 - r.u0, H = r.v0 - r.v1, S = 1024;
    const cw = W >= H ? S : Math.round((S * W) / H), ch = H >= W ? S : Math.round((S * H) / W);
    const c = document.createElement("canvas"); c.width = cw; c.height = ch;
    const g = c.getContext("2d"), img = spec.img || emblem(i === 1), iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const k = Math.min((cw * 0.98) / iw, (ch * 0.98) / ih), dw = iw * k, dh = ih * k;
    g.translate(cw / 2, ch / 2); g.rotate((r.rot * PI) / 180); g.imageSmoothingQuality = "high";
    g.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    const obj = { tex: this._tex(c, cw, ch, "clamp", true, true), rect: [r.u0, r.v0, r.u1, r.v1] };
    c.width = c.height = 0;
    this.pcache.set(key, obj);
    while (this.pcache.size > 14) {
      const [k0, o0] = this.pcache.entries().next().value;
      if (this.prints.includes(o0)) { this.pcache.delete(k0); this.pcache.set(k0, o0); if (this.pcache.size <= 16) break; continue; }
      this.gl.deleteTexture(o0.tex); this.pcache.delete(k0);
    }
    return obj;
  }
  /* ------------------------------------------------------------- API */
  setColor(hex, heather) {
    this.c0 = this._curColor(); this.c1 = hexLin(hex); this.ct = this.reduced ? 1 : 0;
    this.heather = heather ? 1 : 0; this._kick();
  }
  _curColor() { const t = sstep(0, 1, this.ct); return this.c0.map((v, i) => lerp(v, this.c1[i], t)); }
  /* estampas [frente, costas]: {img, anchor:{cx,cy,w,h,rot}, key} ou null; img null = emblema "LOGO" */
  setPrints(front, back) {
    this.printSpec = [front || null, back || null];
    if (this.P) this.prints = this.printSpec.map((sp, i) => this._printObj(sp, i));
    this._kick();
  }
  setFem(on) { this.femT = on ? 1 : 0; this._kick(); }
  view(side, now) { this.st.target = side === "back" ? PI : 0; this.st.idle = 99; if (now) { this.st.yaw = this.st.target; this.st.v = 0; } this._kick(); }
  setMotion(m) { this.o.motion = m; this._kick(); }
  setZoom(z) { this.st.zoomT = z; this._kick(); }
  /* ------------------------------------------------------- interação */
  _bind() {
    const c = this.c, st = this.st;
    let lx = 0, lt = 0, pid = null;
    this._pd = (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      pid = e.pointerId; st.drag = true; lx = e.clientX; lt = performance.now(); st.v = 0;
      try { c.setPointerCapture(pid); } catch (_) {}
      c.classList.add("grabbing"); this._kick();
    };
    this._pm = (e) => {
      const r = c.getBoundingClientRect();
      if (e.pointerType === "mouse") { st.tx = clamp(((e.clientX - r.left) / r.width - 0.5) * 2, -1, 1); st.ty = clamp(((e.clientY - r.top) / r.height - 0.5) * 2, -1, 1); this._kick(); }
      if (!st.drag || e.pointerId !== pid) return;
      const now = performance.now(), dx = e.clientX - lx, dt = Math.max(1, now - lt) / 1000, k = 5.2 / Math.max(260, r.width);
      st.yaw += dx * k; st.v = lerp(st.v, (dx * k) / dt, 0.45); lx = e.clientX; lt = now; st.idle = 0;
      if (this.o.onInteract) this.o.onInteract();
    };
    this._pu = (e) => {
      if (e.pointerId !== pid) return;
      st.drag = false; pid = null; c.classList.remove("grabbing");
      if (performance.now() - lt > 90) st.v *= 0.2;
      st.v = clamp(st.v, -14, 14);
    };
    this._pl = () => { st.tx = 0; st.ty = 0; };
    this._dbl = () => { this.view(Math.cos(st.yaw) > 0 ? "back" : "front"); };
    c.addEventListener("pointerdown", this._pd); c.addEventListener("pointermove", this._pm);
    c.addEventListener("pointerup", this._pu); c.addEventListener("pointercancel", this._pu);
    c.addEventListener("pointerleave", this._pl); c.addEventListener("dblclick", this._dbl);
    if (global.IntersectionObserver) { this.io = new IntersectionObserver((es) => { this.visible = es[0].isIntersecting; this._kick(); }, { rootMargin: "80px" }); this.io.observe(c); }
    this._vis = () => this._kick(); document.addEventListener("visibilitychange", this._vis);
    if (global.ResizeObserver) { this.ro = new ResizeObserver(() => { this.dirty = true; this._kick(); }); this.ro.observe(c); }
  }
  _kick() { if (this.raf || this.dead || !this.ready) return; this.prev = performance.now(); this.raf = requestAnimationFrame((t) => this._tick(t)); }
  _tick(now) {
    this.raf = 0;
    if (this.dead || this.lost || !this.visible || document.hidden) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.prev) / 1000)); this.prev = now;
    const busy = this._step(dt); this._draw();
    if (busy) this.raf = requestAnimationFrame((t) => this._tick(t));
  }
  /* física: inércia do giro, balanço do tecido (mola), flutuação */
  _step(dt) {
    const st = this.st, o = this.o, red = this.reduced;
    st.t += dt; st.idle += dt;
    if (this.ct < 1) this.ct = Math.min(1, this.ct + dt / 0.55);
    if (this.fem !== this.femT) { const d = this.femT - this.fem, k = red ? 1 : dt / 0.7; this.fem = Math.abs(d) <= k ? this.femT : this.fem + Math.sign(d) * k; }
    if (!st.drag) {
      if (Math.abs(st.v) > 0.02) { st.yaw += st.v * dt; st.v *= Math.exp(-dt * 2.6); }
      else if (!red && o.motion === "spin" && st.idle > 1.2) st.yaw += dt * 0.42;
      else if (o.motion === "show" && st.idle > 2.2) {
        if (st.idle > 50) { st.idle = 2.3; st.fast = 1; }
        const base = st.target + Math.round((st.yaw - st.target) / TAU) * TAU, goal = base + (red ? 0 : 0.3 * Math.sin(st.t * 0.5));
        if (st.fast && Math.abs(goal - st.yaw) < 0.05) st.fast = 0;
        st.yaw += (goal - st.yaw) * (1 - Math.exp(-dt * (st.fast ? 4.2 : 1.6)));
      }
    }
    const w = (st.yaw - st.lastYaw) / dt; st.lastYaw = st.yaw; st.w = lerp(st.w, w, 0.3);
    const tt = clamp(-st.w * 0.085, -0.42, 0.42);
    st.twistV += (60 * (tt - st.twist) - 6.5 * st.twistV) * dt; st.twist += st.twistV * dt;
    st.hx = lerp(st.hx, st.tx, 1 - Math.exp(-dt * 4)); st.hy = lerp(st.hy, st.ty, 1 - Math.exp(-dt * 4));
    st.zoom = lerp(st.zoom, st.zoomT, 1 - Math.exp(-dt * 5));
    const moving = st.drag || Math.abs(st.v) > 0.02 || Math.abs(st.twistV) > 0.002 || Math.abs(st.twist) > 0.002 || this.ct < 1 || this.fem !== this.femT || st.fast || Math.abs(st.hx - st.tx) > 0.002 || Math.abs(st.hy - st.ty) > 0.002 || Math.abs(st.zoom - st.zoomT) > 0.002 || this.dirty;
    return !red || moving || o.motion !== "still";
  }
  _resize() {
    const c = this.c, dpr = Math.min(global.devicePixelRatio || 1, this.o.maxDpr), w = Math.max(1, Math.round(c.clientWidth * dpr)), h = Math.max(1, Math.round(c.clientHeight * dpr));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    this.dirty = false;
  }
  _matrices(w, h, yaw, bob) {
    const st = this.st, o = this.o, asp = w / h, fy = (o.fov * PI) / 180;
    const halfH = 41 / o.fill, halfW = 39 / o.fill;
    let D = Math.max(halfH / Math.tan(fy / 2), halfW / (Math.tan(fy / 2) * asp));
    D *= st.zoom;
    const z = clamp(1 - st.zoom, 0, 1), el = o.elev, cy = this._ty != null ? this._ty : 12 * z - (2.2 + (o.lift || 0)) * (1 - z);
    const eye = [0, Math.sin(el) * D + cy, Math.cos(el) * D], ctr = [0, cy, 0];
    const V = m4.look(eye, ctr), Pm = m4.persp(fy, asp, 10, D * 2 + 200);
    const red = this.reduced, t = st.t;
    const pitch = (red ? 0 : 0.035 * Math.sin(t * 0.7)) + st.hy * 0.07, roll = red ? 0 : 0.012 * Math.sin(t * 0.53);
    const Mo = m4.mul(m4.model(yaw + st.hx * 0.16, pitch, roll, 0, bob, 0), m4.model(0, 0, 0, 0, -SHAPE.L / 2, 0));
    return { VP: m4.mul(Pm, V), eye, M: Mo };
  }
  _draw(target) {
    const gl = this.gl, st = this.st, o = this.o; if (!this.P) return;
    if (!target) this._resize();
    const w = target ? target.w : this.c.width, h = target ? target.h : this.c.height;
    const red = this.reduced, bob = target ? 0 : red ? 0 : Math.sin(st.t * 1.05) * 0.9;
    const yaw = target ? target.yaw : st.yaw;
    const { VP, eye, M } = this._matrices(w, h, yaw, bob);
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    /* sombra no chão */
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    gl.useProgram(this.PS.p); gl.bindVertexArray(this.vaoS);
    const fy = -SHAPE.L / 2 - 3.2;
    gl.uniformMatrix4fv(this.PS.u.uVP, false, VP);
    gl.uniformMatrix4fv(this.PS.u.uM, false, m4.model(yaw, 0, 0, 0, fy, 1.2, 33, 17.5));
    gl.uniform1f(this.PS.u.uAlpha, (target && target.noShadow) ? 0 : 0.5 - bob * 0.04);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    /* camisa */
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    const P = this.P, U = P.u, L = LIGHTS[o.lights] || LIGHTS.studio;
    gl.useProgram(P.p); gl.bindVertexArray(this.vao);
    gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniformMatrix4fv(U.uModel, false, M);
    gl.uniform1f(U.uTime, st.t); gl.uniform1f(U.uWind, target || red ? 0 : o.wind);
    gl.uniform1f(U.uFem, target && target.fem != null ? target.fem : sstep(0, 1, this.fem));
    gl.uniform1f(U.uTwist, target ? 0 : st.twist); gl.uniform1f(U.uFlare, target ? 0 : clamp(Math.abs(st.w) * 0.0045, 0, 0.05));
    gl.uniform3fv(U.uCam, eye);
    const col = target && target.color ? hexLin(target.color) : this._curColor();
    gl.uniform3fv(U.uColor, col);
    gl.uniform1f(U.uHeather, target && target.color ? (target.heather ? 1 : 0) : this.heather);
    const lu = luma(col);
    gl.uniform1f(U.uExposure, 1.0); gl.uniform1f(U.uSheen, lerp(1.55, 0.85, sstep(0.004, 0.08, lu)));
    if (!L.fd) { L.fd = new Float32Array(L.d.flatMap(v => { const l = Math.hypot(...v); return v.map(x => x / l); })); L.fc = new Float32Array(L.c.flat()); }
    gl.uniform3fv(U.uLd, L.fd); gl.uniform3fv(U.uLc, L.fc);
    gl.uniform3fv(U.uSky, L.sky); gl.uniform3fv(U.uGround, L.ground);
    gl.uniform1f(U.uKnitScale, 2.9); gl.uniform1f(U.uKnitAmt, 0.5);
    gl.uniform4f(U.uTex, TEX_U0, TEX_V0, TEX_U1, TEX_V1);
    gl.uniform1i(U.uKnit, 0); gl.uniform1i(U.uDetail, 1); gl.uniform1i(U.uPrint, 2);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tKnit);
    const G = this.geo.groups;
    const po = !target || target.prints === true || target.prints == null ? this.prints : target.prints === false ? [null, null] : target.prints.map((sp, i) => this._printObj(sp, i));
    [["front", 0], ["back", 1], ["tubes", 2]].forEach(([k, mode]) => {
      gl.uniform1i(U.uMode, mode);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tDet[mode === 1 ? 1 : 0]);
      const pr = mode < 2 ? po[mode] : null, tp = pr && pr.tex;
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tp || this.tNone);
      gl.uniform1f(U.uHasPrint, tp ? 1 : 0);
      gl.uniform4fv(U.uPrintRect, pr ? pr.rect : [0, 1, 1, 0]);
      if (mode === 2) { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); } else gl.disable(gl.CULL_FACE);
      gl.drawElements(gl.TRIANGLES, G[k][1], gl.UNSIGNED_INT, G[k][0] * 4);
    });
  }
  /* foto estática (miniaturas do carrinho etc.) -> dataURL */
  snapshot(opt = {}) {
    if (!this.ready || this.lost) return null;
    const gl = this.gl, w = opt.w || 320, h = opt.h || 320, s = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
    const fbM = gl.createFramebuffer(), rbC = gl.createRenderbuffer(), rbD = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rbC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.RGBA8, w, h);
    gl.bindRenderbuffer(gl.RENDERBUFFER, rbD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbM);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rbC);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rbD);
    const fbR = gl.createFramebuffer(), rbR = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rbR); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbR); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rbR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbM);
    const zs = this.st.zoom; this.st.zoom = opt.zoom || 1; this._ty = opt.ty == null ? null : opt.ty;
    this._draw({ w, h, yaw: opt.yaw == null ? 0.3 : opt.yaw, color: opt.color, heather: opt.heather, prints: opt.prints, noShadow: opt.noShadow, fem: opt.fem || 0 });
    this.st.zoom = zs; this._ty = null;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbM); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbR);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbR);
    const px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    [fbM, fbR].forEach(f => gl.deleteFramebuffer(f)); [rbC, rbD, rbR].forEach(r => gl.deleteRenderbuffer(r));
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const cx = cv.getContext("2d"), id = cx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const si = ((h - 1 - y) * w + x) * 4, di = (y * w + x) * 4, a = px[si + 3];
      if (a) { const k = 255 / a; id.data[di] = Math.min(255, px[si] * k); id.data[di + 1] = Math.min(255, px[si + 1] * k); id.data[di + 2] = Math.min(255, px[si + 2] * k); id.data[di + 3] = a; }
    }
    cx.putImageData(id, 0, 0);
    this._kick();
    if (opt.canvas) return cv;
    const url = cv.toDataURL(opt.type || "image/png"); cv.width = cv.height = 0;
    return url;
  }
  destroy() {
    this.dead = true; cancelAnimationFrame(this.raf);
    const c = this.c;
    c.removeEventListener("pointerdown", this._pd); c.removeEventListener("pointermove", this._pm);
    c.removeEventListener("pointerup", this._pu); c.removeEventListener("pointercancel", this._pu);
    c.removeEventListener("pointerleave", this._pl); c.removeEventListener("dblclick", this._dbl);
    c.removeEventListener("webglcontextlost", this._onLost); c.removeEventListener("webglcontextrestored", this._onRestore);
    document.removeEventListener("visibilitychange", this._vis);
    this.io && this.io.disconnect(); this.ro && this.ro.disconnect();
    const lc = this.gl.getExtension("WEBGL_lose_context"); lc && lc.loseContext();
  }
}
Shirt3D.prepare = prepare;
Shirt3D.anchorRect = anchorRect;
Shirt3D.emblem = emblem;

if (typeof module !== "undefined") module.exports = { buildGeometry, SHAPE, anchorRect, keyPoints, outline, resample };
global.Shirt3DGeo = { geometry, anchorRect, keyPoints, outline, resample, SHAPE, TEX: [TEX_U0, TEX_V0, TEX_U1, TEX_V1] };
if (typeof document !== "undefined") global.Shirt3D = Shirt3D;
})(typeof window !== "undefined" ? window : globalThis);
