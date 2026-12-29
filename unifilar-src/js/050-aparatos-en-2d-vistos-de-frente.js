/* ===================== Aparatos en 2D (vistos de frente) =====================
   Dibujos vectoriales con medidas reales en mm: un módulo DIN mide 18 mm de ancho, los aparatos modulares
   90 mm de alto y su frontal 45 mm. Origen: borde izquierdo del aparato, a la altura del eje del carril DIN
   (o del centro del aparato si no va en carril). Se colocan a escala 1:2 y se puede cambiar.
   Sus bornes (los tornillos) sirven para cablearlos con la herramienta Cable, pero no cuentan en la simulación
   ni en la revisión REBT: son dibujos de cómo se ve el cuadro. */
const MOD = 18;
const clamp2 = (v, a, b) => Math.max(a, Math.min(b, v));
const K2 = {body:'#ECECE7', bodyD:'#D3D3CC', bodyL:'#FAFAF7', face:'#F6F6F2', faceL:'#FFFFFF', line:'#2F3033', mid:'#6E7074', soft:'#A9ABAE',
  recess:'#45484C', recessD:'#232528', screw:'#C9CCD0', screwM:'#A3A7AC', screwD:'#55585C', lever:'#2B2D31', leverL:'#4B4E53', leverH:'#62666C',
  red:'#D32F2F', redD:'#9E1B1B', green:'#2E9E44', greenD:'#1E6B2E', blue:'#1E63C6', blueL:'#4F8FE8', yellow:'#F2C200', amber:'#F39C12', orange:'#EF7D00',
  lcd:'#C3D8AE', lcdD:'#253318', copper:'#C7813A', copperL:'#E2A564', steel:'#C5C9CD', steelL:'#E7EAEC', steelD:'#8B9095', black:'#1C1D1F', white:'#FFFFFF',
  dark:'#33363A', darkL:'#4A4E53', grey:'#8F9296', ral7035:'#D7D8D2', ral7030:'#A3A49C', brown:'#7B4A26', pe:'#2E9E44', peY:'#F2C200'};

/* ---------- Piezas de dibujo ---------- */
function rrP(x, y, w, h, r){
  r = Math.max(0, Math.min(r || 0, w / 2, h / 2));
  if (!r) return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const o = [];
  const corner = (cx, cy, a0) => { for (let i = 0; i <= 3; i++) { const a = (a0 + 30 * i) * Math.PI / 180; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } };
  corner(x + w - r, y + r, -90); corner(x + w - r, y + h - r, 0); corner(x + r, y + h - r, 90); corner(x + r, y + r, 180);
  return o;
}
const F2 = (g, x, y, w, h, fill, r) => g.p(rrP(x, y, w, h, r), {close:true, fill, w:0});
const B2 = (g, x, y, w, h, fill, c, r, lw) => g.p(rrP(x, y, w, h, r), {close:true, fill, c:c || K2.line, w:lw == null ? 0.2 : lw});
const TX2 = (g, x, y, s, size, o) => g.t(x, y, s, Object.assign({size}, o || {}));
const L2 = (g, x1, y1, x2, y2, c, w) => g.l(x1, y1, x2, y2, {c:c || K2.line, w:w == null ? 0.15 : w});
function rotP(cx, cy, w, h, deg){
  const a = deg * Math.PI / 180, co = Math.cos(a), si = Math.sin(a);
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => [cx + x * co - y * si, cy + x * si + y * co]);
}
const polar = (cx, cy, r, deg) => [cx + r * Math.cos(deg * Math.PI / 180), cy + r * Math.sin(deg * Math.PI / 180)];
/* Tornillo de borne con cabeza Pozidriv (o ranura) y su brillo. */
function screw2(g, x, y, r, flat){
  g.c(x, y, r, {fill:K2.screwM, c:K2.screwD, w:0.12});
  g.c(x, y, r * 0.84, {fill:K2.screw, w:0});
  g.a(x, y, r * 0.78, 200, 290, {c:'#F1F3F5', w:Math.max(0.08, r * 0.12)});
  const t = r * 0.26, L = r * 1.36;
  g.p(rotP(x, y, L, t, flat ? 35 : 0), {close:true, fill:K2.recessD, w:0});
  if (!flat) {
    g.p(rotP(x, y, t, L, 0), {close:true, fill:K2.recessD, w:0});
    [45, 135, 225, 315].forEach(a => { const p = polar(x, y, r * 0.42, a), q = polar(x, y, r * 0.6, a); g.l(p[0], p[1], q[0], q[1], {c:'#6B6E72', w:0.06}); });
  }
}
/* Bornes de un aparato 2D: al dibujarlo «en vacío» se apunta dónde queda cada tornillo (arriba entra el cable por
   arriba, abajo por abajo). Así cada aparato tiene sus bornes justo en sus tornillos, también al cambiar sus datos. */
let T2REC = null;
const t2 = (x, y, dir) => { if (T2REC) T2REC.push([Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000, dir || (y < 0 ? 'n' : 's')]); };
/* Hueco del borne (visto de frente) con su tornillo. */
function bay2(g, cx, cy, w, h){
  B2(g, cx - w / 2, cy - h / 2, w, h, K2.recess, K2.line, Math.min(w, h) * 0.16, 0.14);
  F2(g, cx - w / 2 + 0.45, cy - h / 2 + 0.45, w - 0.9, Math.min(1.5, h * 0.18), K2.recessD, 0.4);
  screw2(g, cx, cy + h * 0.04, Math.min(w, h) * 0.34);
  t2(cx, cy + h * 0.04);
}
function led2(g, x, y, r, col, on){
  g.c(x, y, r * 1.45, {fill:'#C9CBCC', c:K2.mid, w:0.08});
  g.c(x, y, r, {fill:on === false ? '#7A7C7E' : col, c:K2.line, w:0.08});
  if (on !== false) g.c(x - r * 0.32, y - r * 0.32, r * 0.32, {fill:'#FFFFFF', w:0});
}
/* Botón redondo con anillo. */
function rbtn2(g, x, y, r, col, label, lc){
  g.c(x, y, r * 1.22, {fill:'#BFC1C3', c:K2.mid, w:0.1});
  g.c(x, y, r, {fill:col, c:K2.line, w:0.12});
  g.a(x, y, r * 0.78, 200, 300, {c:'#FFFFFF', w:Math.max(0.1, r * 0.12)});
  if (label) TX2(g, x, y, label, r * 1.05, {bold:true, c:lc || K2.white});
}
/* Potenciómetro / mando giratorio con su escala. */
function knob2(g, x, y, r, ang, ticks, col){
  const n = ticks ? ticks.length : 0;
  if (n) ticks.forEach((tk, i) => {
    const a = 135 + 270 * i / (n - 1), p = polar(x, y, r * 1.25, a), q = polar(x, y, r * 1.5, a);
    g.l(p[0], p[1], q[0], q[1], {c:K2.line, w:0.12});
    if (tk !== '') { const t = polar(x, y, r * 2.05, a); TX2(g, t[0], t[1], tk, r * 0.62, {c:K2.line}); }
  });
  g.c(x, y, r, {fill:col || '#D9DBDD', c:K2.line, w:0.14});
  g.c(x, y, r * 0.72, {fill:col ? K2.darkL : '#EEF0F1', w:0});
  g.p(rotP(...polar(x, y, r * 0.38, ang), r * 0.95, r * 0.22, ang), {close:true, fill:col ? K2.white : K2.line, w:0});
}
/* Rejilla de ventilación. */
function vents2(g, x, y, w, h, n, vertical){
  for (let i = 0; i < n; i++) {
    if (vertical) { const xx = x + (i + 0.5) * w / n - 0.5; F2(g, xx, y, 1, h, K2.recessD, 0.45); }
    else { const yy = y + (i + 0.5) * h / n - 0.5; F2(g, x, yy, w, 1, K2.recessD, 0.45); }
  }
}
/* Dígitos de 7 segmentos (pantallas LED y LCD). */
const SEG7 = {'0':'abcdef', '1':'bc', '2':'abdeg', '3':'abcdg', '4':'bcfg', '5':'acdfg', '6':'acdefg', '7':'abc', '8':'abcdefg', '9':'abcdfg', '-':'g', 'A':'abcefg', 'H':'bcefg', 'E':'adefg', 'F':'aefg', 'r':'eg', 'P':'abefg', 'L':'def', 'U':'bcdef', 'n':'ceg', 'o':'cdeg', 't':'defg', 'd':'bcdeg', 'b':'cdefg', 'C':'adef', ' ':''};
function seg7(g, x, y, h, txt, on, off){
  const w = h * 0.55, t = h * 0.12, gap = h * 0.3;
  let cx = x;
  for (const ch of String(txt)) {
    if (ch === '.' || ch === ',') { g.c(cx - gap * 0.45, y + h - t * 0.6, t * 0.6, {fill:on, w:0}); continue; }
    const S = SEG7[ch] != null ? SEG7[ch] : '';
    const seg = (k, x1, y1, x2, y2) => { const isH = y1 === y2; const pts = isH ? [[x1 + t * 0.5, y1], [x1 + t, y1 - t / 2], [x2 - t, y1 - t / 2], [x2 - t * 0.5, y1], [x2 - t, y1 + t / 2], [x1 + t, y1 + t / 2]] : [[x1, y1 + t * 0.5], [x1 + t / 2, y1 + t], [x1 + t / 2, y2 - t], [x1, y2 - t * 0.5], [x1 - t / 2, y2 - t], [x1 - t / 2, y1 + t]]; g.p(pts, {close:true, fill:S.includes(k) ? on : (off || 'none'), w:0}); };
    const xl = cx + h * 0.06, xr = cx + w, ym = y + h / 2, sk = h * 0.06;
    seg('a', xl + sk, y, xr + sk, y); seg('g', xl, ym, xr, ym); seg('d', xl - sk, y + h, xr - sk, y + h);
    seg('f', xl + sk * 0.5, y, xl + sk * 0.5, ym); seg('b', xr + sk * 0.5, y, xr + sk * 0.5, ym);
    seg('e', xl - sk * 0.5, ym, xl - sk * 0.5, y + h); seg('c', xr - sk * 0.5, ym, xr - sk * 0.5, y + h);
    cx += w + gap;
  }
}
/* Signos dibujados (las letras del PDF no los tienen): tierra, triángulos, sol, luna y aviso. */
function earth2(g, x, y, s, c){ c = c || K2.line; const w = Math.max(0.1, s * 0.09); L2(g, x, y - s * 0.55, x, y, c, w); L2(g, x - s * 0.45, y, x + s * 0.45, y, c, w); L2(g, x - s * 0.3, y + s * 0.22, x + s * 0.3, y + s * 0.22, c, w); L2(g, x - s * 0.15, y + s * 0.44, x + s * 0.15, y + s * 0.44, c, w); }
function tri2(g, x, y, s, dir, c){ const d = {u:[[0, -1], [0.87, 0.5], [-0.87, 0.5]], d:[[0, 1], [0.87, -0.5], [-0.87, -0.5]], r:[[1, 0], [-0.5, 0.87], [-0.5, -0.87]], l:[[-1, 0], [0.5, 0.87], [0.5, -0.87]]}[dir]; g.p(d.map(q => [x + q[0] * s * 0.5, y + q[1] * s * 0.5]), {close:true, fill:c || K2.line, w:0}); }
function sun2(g, x, y, s, c){ c = c || K2.line; g.c(x, y, s * 0.24, {fill:'none', c, w:Math.max(0.08, s * 0.07)}); for (let i = 0; i < 8; i++) { const p = polar(x, y, s * 0.34, i * 45), q = polar(x, y, s * 0.5, i * 45); g.l(p[0], p[1], q[0], q[1], {c, w:Math.max(0.08, s * 0.07)}); } }
function moon2(g, x, y, s, c){ g.c(x, y, s * 0.42, {fill:c || K2.line, w:0}); g.c(x + s * 0.2, y - s * 0.12, s * 0.36, {fill:K2.face, w:0}); }
function warn2(g, x, y, s){ g.p([[x, y - s * 0.5], [x + s * 0.55, y + s * 0.45], [x - s * 0.55, y + s * 0.45]], {close:true, fill:K2.amber, c:K2.black, w:0.12}); TX2(g, x, y + s * 0.12, '!', s * 0.62, {bold:true, c:K2.black}); }
/* Marca de un borne: texto o el signo de tierra. */
function lab2(g, x, y, s, size, o){ if (s === '⏚') earth2(g, x, y + size * 0.05, size * 1.1, (o && o.c) || K2.line); else TX2(g, x, y, s, size, o); }
/* Sello de precinto. */
function seal2(g, x, y){ g.c(x, y, 1.1, {fill:K2.recessD, c:K2.line, w:0.08}); g.c(x, y, 0.45, {fill:'#777', w:0}); }

/* ---------- Cuerpo de un aparato modular de carril DIN ----------
   n módulos de 18 mm. top / bot: un elemento por módulo con la marca de su borne (o una lista si hay varios
   bornes en el mismo módulo; null = sin borne). Devuelve el ancho. */
let FRONT = false;
const isFront = p => /^frontal/i.test(String((p && p.vista) || ''));
function dinBody(g, n, o){
  o = o || {};
  const W = n * MOD, body = o.body || K2.body;
  if (FRONT) {
    B2(g, 0, -22.5, W, 45, o.face || K2.face, K2.line, 0.8, 0.22);
    F2(g, 0.5, -22, W - 1, 0.6, K2.faceL, 0.2); F2(g, W - 0.9, -21.5, 0.6, 43, K2.bodyD, 0.2);
    return W;
  }
  /* Pestaña de enganche al carril (abajo) con su ranura para el destornillador. */
  B2(g, W / 2 - 4.2, 42.5, 8.4, 5, '#D6D6D0', K2.mid, 0.7, 0.14);
  F2(g, W / 2 - 1.8, 45.2, 3.6, 1.4, K2.recess, 0.5);
  B2(g, 0, -45, W, 90, body, K2.line, 1.4, 0.25);
  F2(g, W - 1.05, -44, 0.7, 88, o.bodyD || K2.bodyD, 0.3);
  F2(g, 0.35, -44, 0.55, 88, K2.bodyL, 0.25);
  F2(g, 0.3, -24, W - 0.6, 1.3, o.bodyD || K2.bodyD, 0.2);
  F2(g, 0.3, 22.6, W - 0.6, 1.3, o.bodyD || K2.bodyD, 0.2);
  /* Frontal (lo que asoma por la tapa del cuadro). */
  B2(g, 0.7, -22.5, W - 1.4, 45, o.face || K2.face, K2.mid, 0.8, 0.15);
  F2(g, 1.1, -22.1, W - 2.2, 0.55, K2.faceL, 0.2);
  F2(g, 1.1, 21.4, W - 2.2, 0.6, '#E3E3DD', 0.2);
  const terms = (row, ys, sign) => (row || []).forEach((lab, i) => {
    if (lab == null) return;
    const labs = Array.isArray(lab) ? lab : [lab], k = labs.length, cx0 = i * MOD;
    labs.forEach((s, j) => {
      const cw = (MOD - 1.6) / k, cx = cx0 + 0.8 + cw * (j + 0.5), bw = Math.min(8.6, cw - 0.9);
      bay2(g, cx, ys, bw, Math.min(8.6, bw + 0.6));
      if (k === 1 && !o.noComb) F2(g, cx - 1.7, ys + sign * 6.4 - 0.8, 3.4, 1.6, K2.recess, 0.5);
      if (s !== '') lab2(g, k === 1 ? cx + 5.4 : cx, ys + sign * (k === 1 ? 6.4 : 6.6), s, k > 2 ? 1.6 : 1.9, {bold:true, c:K2.line});
    });
  });
  terms(o.top, -35.5, 1); terms(o.bot, 35.5, -1);
  if (o.vents) { for (let i = 0; i < n; i++) { vents2(g, i * MOD + 4, -44.2, MOD - 8, 1.4, 1); vents2(g, i * MOD + 4, 42.6, MOD - 8, 1.4, 1); } }
  return W;
}
/* Tira de marcaje del aparato, con su referencia. */
function tag2(g, x, w, ref){
  B2(g, x + 1, -21.2, w - 2, 4.6, K2.white, '#B8B8B2', 0.5, 0.1);
  if (ref) TX2(g, x + w / 2, -18.9, ref, 2.6, {bold:true, c:K2.line});
}
/* Maneta de un interruptor modular, con sus estrías y la marca I / O. */
function lever2(g, cx, w, on, top, bot){
  top = top == null ? -15.2 : top; bot = bot == null ? 3.2 : bot;
  B2(g, cx - w / 2 - 0.9, top, w + 1.8, bot - top, K2.recessD, K2.line, 1, 0.14);
  const h = (bot - top) * 0.56, y = on ? top + 0.8 : bot - 0.8 - h;
  B2(g, cx - w / 2, y, w, h, K2.lever, K2.black, 0.9, 0.14);
  F2(g, cx - w / 2 + 0.5, y + 0.5, 0.9, h - 1, K2.leverH, 0.4);
  for (let i = 0; i < 3; i++) F2(g, cx - w / 2 + 1.6, y + (on ? h - 2.1 : 0.9) + i * 0.55 * (on ? -1 : 1), w - 3.2, 0.28, K2.leverL);
  TX2(g, cx, y + h * (on ? 0.38 : 0.62), on ? 'I' : 'O', Math.min(2.6, w * 0.5), {bold:true, c:K2.white});
  if (on) TX2(g, cx, y + h * 0.62, 'ON', Math.min(1.5, w * 0.26), {bold:true, c:'#DADADA'});
  else TX2(g, cx, y + h * 0.38, 'OFF', Math.min(1.5, w * 0.26), {bold:true, c:'#DADADA'});
}
/* Ventanita que indica si los contactos están cerrados (rojo) o abiertos (verde). */
function ind2(g, x, y, on){
  B2(g, x, y, 3.4, 4.4, K2.recessD, K2.line, 0.5, 0.1);
  F2(g, x + 0.5, y + 0.5, 2.4, 3.4, on ? K2.red : K2.green, 0.3);
  TX2(g, x + 1.7, y + 2.2, on ? 'I' : 'O', 1.6, {bold:true, c:K2.white});
}
/* Pequeño esquema impreso en el frontal. */
function printBreaker(g, x, y, s){
  const c = K2.mid, w = 0.1;
  L2(g, x, y, x, y + s * 0.3, c, w); L2(g, x, y + s * 0.3, x - s * 0.22, y + s * 0.62, c, w); L2(g, x, y + s * 0.62, x, y + s, c, w);
  L2(g, x - s * 0.08, y + s * 0.3 - s * 0.06, x + s * 0.08, y + s * 0.3 + s * 0.06, c, w); L2(g, x - s * 0.08, y + s * 0.3 + s * 0.06, x + s * 0.08, y + s * 0.3 - s * 0.06, c, w);
}
function printRCD(g, x, y, s, n){
  const c = K2.mid, w = 0.1, dx = s * 0.3;
  for (let i = 0; i < n; i++) { const xx = x + i * dx; L2(g, xx, y, xx, y + s * 0.3, c, w); L2(g, xx, y + s * 0.3, xx - s * 0.16, y + s * 0.55, c, w); L2(g, xx, y + s * 0.6, xx, y + s, c, w); }
  g.e(x + dx * (n - 1) / 2, y + s * 0.78, dx * (n - 1) / 2 + s * 0.14, s * 0.07, {c, w});
  L2(g, x + dx * (n - 1) / 2 + s * 0.3, y + s * 0.78, x + dx * (n - 1) + s * 0.3, y + s * 0.78, c, w);
}
/* Sinusoide del tipo de diferencial (AC, A, F, B). */
function classMark(g, x, y, clase){
  if (clase === '—') return;
  B2(g, x, y, 7.4, 4.4, K2.white, K2.mid, 0.4, 0.1);
  const pts = []; for (let i = 0; i <= 16; i++) pts.push([x + 0.8 + i * 0.36, y + 2.2 - 1.3 * Math.sin(i / 16 * Math.PI * 2)]);
  g.p(pts, {c:K2.line, w:0.12});
  const c = String(clase || 'AC').toUpperCase();
  if (c !== 'AC') { const q = []; for (let i = 0; i <= 8; i++) q.push([x + 0.8 + i * 0.36, y + 4 - 1.2 * Math.sin(i / 8 * Math.PI)]); g.p(q, {c:K2.line, w:0.12}); }
  if (c === 'B') L2(g, x + 0.8, y + 0.7, x + 6.6, y + 0.7, K2.line, 0.12);
  TX2(g, x + 9.2, y + 2.2, c, 2.2, {bold:true, c:K2.line});
}
const polesOf = p => String(p || '').toUpperCase().replace(/\s/g, '');
const nPol = p => POLOS[polesOf(p)] || 1;
function poleLabels(p, a, b){
  const P = polesOf(p);
  const L = {'1P':[['1'], ['2']], '1P+N':[['1', 'N'], ['2', 'N']], '2P':[['1', '3'], ['2', '4']], '3P':[['1', '3', '5'], ['2', '4', '6']], '3P+N':[['1', '3', '5', 'N'], ['2', '4', '6', 'N']], '4P':[['1', '3', '5', '7'], ['2', '4', '6', '8']]}[P] || [['1'], ['2']];
  return [a ? a(L[0]) : L[0], b ? b(L[1]) : L[1]];
}
const inA = v => { v = String(v == null ? '' : v).trim(); return isNum(v) ? v + ' A' : v; };

/* ---------- Propiedades ---------- */
const P2_EST = {k:'estado', l:'Maneta', d:'ON', chips:['ON', 'OFF'], cl:['Arriba (I)', 'Abajo (O)']};
const P2_L = (d, chips) => ({k:'L', l:'Largo', u:'mm', d:String(d), chips:chips || ['100', '150', '200', '250', '300', '400', '500']});
const P2_MODS = (d, chips) => ({k:'mods', l:'Módulos', d:String(d), chips:chips || ['1', '2', '3', '4', '6', '8', '12']});

/* Cada aparato: n (nombre), cat, d2 (es 2D), sc0 (escala al ponerlo), bbf(p) (caja), draw(g, p), layer (detrás). */
const S2 = {};

/* ---------- Protección ---------- */
function drawMCB(g, p, o){
  o = o || {};
  const n = nPol(p.polos), on = p.estado !== 'OFF';
  const [top, bot] = poleLabels(p.polos);
  const W = dinBody(g, n, {top, bot});
  tag2(g, 0, W, p.ref);
  for (let i = 0; i < n; i++) lever2(g, i * MOD + MOD / 2, 6.2, on);
  if (n > 1) { const y = on ? -11 : -1.6; B2(g, MOD / 2 - 2.6, y, (n - 1) * MOD + 5.2, 2.2, K2.leverL, K2.black, 0.6, 0.12); }
  ind2(g, (n - 1) * MOD + 13.6, -11.5, on);
  const rating = (p.curva || '') + (String(p.In || '').trim() || '');
  TX2(g, MOD / 2, 7.6, rating, rating.length > 4 ? 3.6 : 4.6, {bold:true, c:K2.line});
  if (o.icp) TX2(g, MOD / 2, 11.6, 'ICP-M', 2, {bold:true, c:K2.red});
  const pdc = String(p.pdc || '').trim();
  if (pdc && !o.icp) {
    const kA = parseFloat(pdc.replace(',', '.')), txt = isFinite(kA) && kA < 100 ? String(Math.round(kA * 1000)) : pdc;
    B2(g, MOD / 2 - 4.6, 10.4, 9.2, 4, K2.white, K2.line, 0.2, 0.12); TX2(g, MOD / 2, 12.4, txt, 2.2, {bold:true, c:K2.line});
    B2(g, MOD / 2 - 1.7, 15.4, 3.4, 3.4, K2.white, K2.line, 0, 0.12); TX2(g, MOD / 2, 17.1, '3', 2, {bold:true, c:K2.line});
  }
  printBreaker(g, 3, 13.4, 6);
  TX2(g, MOD / 2, 20.3, n > 1 ? '400 V~' : '230 V~', 1.4, {c:K2.mid});
  for (let i = 1; i < n; i++) { const x = i * MOD + MOD / 2; TX2(g, x, 7.6, rating, rating.length > 4 ? 3.6 : 4.6, {bold:true, c:K2.line}); printBreaker(g, x - 6, 13.4, 6); }
  if (o.icp) { seal2(g, 3.2, -9); seal2(g, W - 3.2, 18); B2(g, 1.3, -22, W - 2.6, 44, 'none', '#7FA7C9', 0.8, 0.14); TX2(g, W / 2, 17.5, 'Precintable', 1.3, {c:'#4E7FA8'}); }
}
const PIA_PROPS = [P_REF('Q1'), P_POL('1P+N'), P_IN('16'), P_CUR, {k:'pdc', l:'Poder de corte', u:'kA', d:'6', chips:['4,5', '6', '10', '15', '25']}, P2_EST];
S2.d2pia = {n:'Magnetotérmico (PIA)', cat:'d2prot', pre:'Q', props:PIA_PROPS, bbf:p => [0, -45, nPol(p.polos) * MOD, 47.5], draw(g, p){ drawMCB(g, p); }};
S2.d2iga = {n:'Interruptor general automático (IGA)', cat:'d2prot', pre:'', props:[P_REF('IGA'), P_POL('2P'), P_IN('40', ['25', '32', '40', '50', '63']), P_CUR, {k:'pdc', l:'Poder de corte', u:'kA', d:'6', chips:['4,5', '6', '10', '15']}, P2_EST], bbf:p => [0, -45, nPol(p.polos) * MOD, 47.5], draw(g, p){ drawMCB(g, p); }};
S2.d2icp = {n:'ICP-M (control de potencia)', cat:'d2prot', pre:'', props:[P_REF('ICP'), P_POL('1P+N', ['1P+N', '2P', '3P+N', '4P']), P_IN('25', ['15', '20', '25', '32', '40', '50', '63']), {k:'curva', l:'Curva', d:'', chips:['', 'ICP']}, P2_EST], bbf:p => [0, -45, nPol(p.polos) * MOD, 47.5], draw(g, p){ drawMCB(g, Object.assign({}, p, {curva:p.curva || ''}), {icp:true}); }};
function drawRCD(g, p, o){
  o = o || {};
  const n = Math.max(2, nPol(p.polos) === 3 ? 4 : nPol(p.polos)), on = p.estado !== 'OFF';
  const lab = n >= 4 ? [['1', '3', '5', 'N'], ['2', '4', '6', 'N']] : [['1', 'N'], ['2', 'N']];
  const mods = o.mods || n;
  const W = dinBody(g, mods, {top:lab[0].concat(Array(mods - n).fill(null)), bot:lab[1].concat(Array(mods - n).fill(null))});
  tag2(g, 0, n * MOD, p.ref);
  const cx = n * MOD / 2;
  lever2(g, cx, n >= 4 ? 13 : 9, on);
  ind2(g, 1.8, -11.5, on);
  /* Botón de prueba T */
  rbtn2(g, n * MOD - 5, -10.2, 2.3, '#E8CF3A', 'T', K2.line);
  TX2(g, cx, 6.2, 'In ' + inA(p.In), 2.3, {bold:true, c:K2.line});
  TX2(g, cx, 9.9, 'IΔn ' + (sensTxt(p.sens) || '30 mA'), 2.6, {bold:true, c:K2.line});
  classMark(g, cx - 6.4, 12.6, p.clase);
  if (String(p.clase || '').toUpperCase().includes('SI')) TX2(g, cx + 7.4, 14.8, 'SI', 2.2, {bold:true, c:K2.blue});
  printRCD(g, 2.4, 13.2, 7, n >= 4 ? 4 : 2);
  TX2(g, cx, 20.3, (n >= 4 ? '400 V~' : '230 V~') + (o.combo ? '' : '  ·  10 kA'), 1.4, {c:K2.mid});
  if (o.combo) { TX2(g, n * MOD - 5, 5.8, (p.curva || 'C') + String(p.In || ''), 3, {bold:true, c:K2.line}); }
  return W;
}
const DIF_PROPS = [P_REF('ID1'), P_POL('2P', ['2P', '4P']), P_IN('40', ['25', '40', '63', '80']), P_SENS, P_CLASE, P2_EST];
S2.d2dif = {n:'Interruptor diferencial', cat:'d2prot', pre:'ID', props:DIF_PROPS, bbf:p => [0, -45, (nPol(p.polos) >= 3 ? 4 : 2) * MOD, 47.5], draw(g, p){ drawRCD(g, p); }};
S2.d2mtd = {n:'Magnetotérmico-diferencial (combinado)', cat:'d2prot', pre:'Q', props:[P_REF('Q1'), P_POL('1P+N', ['1P+N', '4P']), P_IN('16', ['6', '10', '16', '20', '25', '32', '40']), P_CUR, P_SENS, P_CLASE, P2_EST], bbf:p => [0, -45, (nPol(p.polos) >= 3 ? 4 : 2) * MOD, 47.5], draw(g, p){ drawRCD(g, p, {combo:true}); }};
S2.d2rearme = {n:'Diferencial con rearme automático', cat:'d2prot', pre:'ID', props:DIF_PROPS, bbf:p => [0, -45, ((nPol(p.polos) >= 3 ? 4 : 2) + 2) * MOD, 47.5],
  draw(g, p){
    const n = nPol(p.polos) >= 3 ? 4 : 2, W = drawRCD(g, p, {mods:n + 2}), x = n * MOD;
    B2(g, x + 0.6, -22, 2 * MOD - 1.8, 44, '#EEF1F4', K2.mid, 0.6, 0.12);
    TX2(g, x + MOD, -14.5, 'REARME', 2.2, {bold:true, c:K2.blue}); TX2(g, x + MOD, -11.6, 'AUTOMÁTICO', 1.5, {bold:true, c:K2.blue});
    led2(g, x + 7, -5.5, 1, K2.green); TX2(g, x + 10, -5.5, 'ON', 1.5, {anchor:'start'});
    led2(g, x + 7, -1.2, 1, K2.red, false); TX2(g, x + 10, -1.2, 'BLOQUEO', 1.5, {anchor:'start'});
    B2(g, x + 7, 4.2, 22, 5, K2.recessD, K2.line, 2.5, 0.12); B2(g, x + 7.6, 4.8, 9, 3.8, K2.white, K2.line, 1.9, 0.1);
    TX2(g, x + 9, 11.4, 'AUTO', 1.4, {bold:true}); TX2(g, x + 27, 11.4, 'OFF', 1.4, {bold:true});
    TX2(g, x + MOD, 16.8, '3 intentos · 230 V~', 1.4, {c:K2.mid});
    return W;
  }};
S2.d2bloqdif = {n:'Bloque diferencial adosable', cat:'d2prot', pre:'', props:[P_REF(''), P_POL('2P', ['2P', '4P']), P_IN('40', ['25', '40', '63']), P_SENS, P_CLASE], bbf:p => [0, -45, (nPol(p.polos) >= 3 ? 3 : 2) * MOD, 47.5],
  draw(g, p){
    const n = nPol(p.polos) >= 3 ? 3 : 2, four = n === 3;
    const W = dinBody(g, n, {top:Array(n).fill(null), bot:four ? ['2', '4', ['6', 'N']] : ['2', 'N']});
    tag2(g, 0, W, p.ref);
    if (!FRONT) for (let i = 0; i < n; i++) { F2(g, i * MOD + 3, -42, MOD - 6, 3, K2.copper, 0.5); F2(g, i * MOD + 3.5, -41.4, MOD - 7, 0.8, K2.copperL, 0.3); }
    B2(g, W / 2 - 4.5, -14.5, 9, 9, K2.recessD, K2.line, 1, 0.12); B2(g, W / 2 - 3.4, -13.4, 6.8, 4, K2.lever, K2.black, 0.6, 0.1); TX2(g, W / 2, -11.4, 'R', 1.8, {bold:true, c:K2.white});
    rbtn2(g, W - 5, -10, 2.2, '#E8CF3A', 'T', K2.line);
    TX2(g, W / 2, 2, 'IΔn ' + (sensTxt(p.sens) || '30 mA'), 2.5, {bold:true}); TX2(g, W / 2, 5.8, 'In ≤ ' + inA(p.In), 2, {bold:true});
    classMark(g, W / 2 - 6, 9.4, p.clase);
    TX2(g, W / 2, 19, 'Bloque diferencial', 1.5, {c:K2.mid});
  }};
S2.d2sobret = {n:'Protector contra sobretensiones transitorias', cat:'d2prot', pre:'', props:[P_REF('SPD'), P_POL('1P+N', ['1P+N', '3P+N']), {k:'tipo', l:'Tipo', d:'2', chips:['1', '1+2', '2', '3']}, {k:'imax', l:'Imax', u:'kA', d:'40', chips:['15', '20', '40', '65']}, {k:'up', l:'Up', u:'kV', d:'1,5', chips:['1', '1,2', '1,5', '2,5']}], bbf:p => [0, -45, (nPol(p.polos) >= 3 ? 4 : 2) * MOD, 47.5],
  draw(g, p){
    const n = nPol(p.polos) >= 3 ? 4 : 2, labs = n === 4 ? ['L1', 'L2', 'L3', 'N'] : ['L', 'N'];
    const bot = Array(n).fill(null); bot[n - 1] = 'PE';
    const W = dinBody(g, n, {top:labs, bot});
    for (let i = 0; i < n; i++) {
      const x = i * MOD;
      B2(g, x + 1.4, -22, MOD - 2.8, 43.4, '#F2F2EE', K2.mid, 0.8, 0.14);
      for (let k = 0; k < 4; k++) F2(g, x + 3.6, -20.6 + k * 1.1, MOD - 7.2, 0.45, '#C9C9C3');
      B2(g, x + 4.4, -14.2, MOD - 8.8, 6, K2.recessD, K2.line, 0.6, 0.12); F2(g, x + 5, -13.6, MOD - 10, 4.8, K2.green, 0.4); TX2(g, x + MOD / 2, -11.2, 'OK', 1.6, {bold:true, c:K2.white});
      TX2(g, x + MOD / 2, -4.6, labs[i], 2.6, {bold:true});
      TX2(g, x + MOD / 2, -0.6, 'Tipo ' + (p.tipo || '2'), 1.6, {bold:true, c:K2.red});
      TX2(g, x + MOD / 2, 3, 'Uc 275 V', 1.3); TX2(g, x + MOD / 2, 5.6, 'In 20 kA', 1.3); TX2(g, x + MOD / 2, 8.2, 'Imax ' + un(p.imax || '40', 'kA'), 1.3); TX2(g, x + MOD / 2, 10.8, 'Up ' + un(p.up || '1,5', 'kV'), 1.3);
      const zx = x + MOD / 2;
      L2(g, zx, 13.4, zx, 15, K2.mid, 0.1); g.p([[zx - 1.1, 15], [zx + 1.1, 15], [zx, 16.6]], {close:true, c:K2.mid, w:0.1, fill:'none'}); L2(g, zx - 1.1, 16.6, zx + 1.1, 16.6, K2.mid, 0.1); L2(g, zx, 16.6, zx, 18.2, K2.mid, 0.1);
      L2(g, zx - 1.4, 18.2, zx + 1.4, 18.2, K2.mid, 0.1); L2(g, zx - 0.9, 18.8, zx + 0.9, 18.8, K2.mid, 0.1); L2(g, zx - 0.4, 19.4, zx + 0.4, 19.4, K2.mid, 0.1);
    }
    tag2(g, 0, W, p.ref);
  }};
S2.d2pop = {n:'Protector de sobretensiones permanentes', cat:'d2prot', pre:'', props:[P_REF(''), {k:'u', l:'Disparo', u:'V', d:'255', chips:['245', '255', '275']}], bbf:() => [0, -45, MOD, 47.5],
  draw(g, p){
    const W = dinBody(g, 1, {top:['L'], bot:['N']}); tag2(g, 0, W, p.ref);
    B2(g, 4.4, -14, 9.2, 7, K2.recessD, K2.line, 0.8, 0.12); led2(g, 9, -10.5, 1.4, K2.red, false);
    TX2(g, 9, -3.6, 'U >', 3, {bold:true}); TX2(g, 9, 0.6, un(p.u || '255', 'V'), 2, {bold:true});
    rbtn2(g, 9, 7, 2.2, '#E8CF3A', 'T', K2.line);
    TX2(g, 9, 13, 'Sobretensión', 1.3, {c:K2.mid}); TX2(g, 9, 15.2, 'permanente', 1.3, {c:K2.mid}); TX2(g, 9, 18.6, '230 V~', 1.3, {c:K2.mid});
  }};
S2.d2fus = {n:'Base portafusibles 10×38 (seccionable)', cat:'d2prot', pre:'F', props:[P_REF('F1'), P_POL('1P', ['1P', '1P+N', '2P', '3P', '3P+N', '4P']), {k:'In', l:'Fusible', u:'A', d:'16', chips:['2', '4', '6', '10', '16', '20', '25', '32']}, {k:'tipo', l:'Tipo', d:'gG', chips:['gG', 'aM', 'gPV']}, {k:'estado', l:'Portafusible', d:'ON', chips:['ON', 'OFF'], cl:['Cerrado', 'Abierto']}], bbf:p => [0, -45, nPol(p.polos) * MOD, 47.5],
  draw(g, p){
    const n = nPol(p.polos), [top, bot] = poleLabels(p.polos), on = p.estado !== 'OFF';
    dinBody(g, n, {top, bot, noComb:true});
    for (let i = 0; i < n; i++) {
      const x = i * MOD, dy = on ? 0 : 3;
      B2(g, x + 1.3, -22 + dy, MOD - 2.6, 43.4 - dy, '#EFEFEA', K2.line, 0.8, 0.16);
      for (let k = 0; k < 5; k++) F2(g, x + 3.4, -20.5 + dy + k * 1.05, MOD - 6.8, 0.45, '#BEBEB8');
      B2(g, x + 4.2, -12.4 + dy, MOD - 8.4, 24, '#2E3134', K2.line, 0.8, 0.12);
      F2(g, x + 5.4, -10.8 + dy, MOD - 10.8, 3.6, K2.steel, 0.5); F2(g, x + 5.4, 6.8 + dy, MOD - 10.8, 3.6, K2.steel, 0.5);
      F2(g, x + 5.9, -7.2 + dy, MOD - 11.8, 14, '#F3EEE2', 0.3); F2(g, x + 6.4, -7.2 + dy, 1, 14, '#FFFFFF', 0.3);
      TX2(g, x + MOD / 2, -2.4 + dy, (p.tipo || 'gG'), 1.6, {bold:true}); TX2(g, x + MOD / 2, 0.4 + dy, inA(p.In), 1.8, {bold:true}); TX2(g, x + MOD / 2, 3 + dy, '10×38', 1.2);
      led2(g, x + MOD / 2, 15.4 + dy, 0.9, K2.red, false);
      TX2(g, x + MOD / 2, 18.6 + dy, i ? '' : (p.ref || ''), 1.8, {bold:true});
    }
  }};
S2.d2nh = {n:'Base y fusible NH (cuchillas)', cat:'d2prot', pre:'F', props:[P_REF('F1'), {k:'tam', l:'Tamaño', d:'00', chips:['000', '00', '1', '2', '3']}, {k:'In', l:'Fusible', u:'A', d:'100', chips:['40', '63', '80', '100', '125', '160', '250', '400']}, {k:'tipo', l:'Tipo', d:'gG', chips:['gG', 'aM']}], bbf:() => [0, -62, 34, 62],
  draw(g, p){
    B2(g, 0, -62, 34, 124, '#2F3236', K2.line, 2, 0.25); F2(g, 1, -61, 32, 2, K2.darkL, 1);
    [-1, 1].forEach(s => {
      const y = s * 48;
      B2(g, 5, y - 9, 24, 18, '#3B3F44', K2.line, 1, 0.14);
      screw2(g, 17, y + s * 3, 4.4, true); t2(17, y + s * 3);
      B2(g, 8, y - s * 13 - 4, 18, 8, K2.steelD, K2.line, 0.6, 0.14); F2(g, 9, y - s * 13 - 3, 16, 1.4, K2.steelL, 0.4);
    });
    B2(g, 3.5, -30, 27, 60, '#E7E2D4', K2.line, 1.2, 0.22);
    F2(g, 4.5, -29, 2, 58, '#F7F4EA', 0.6); F2(g, 27.5, -29, 2, 58, '#CFC9B8', 0.6);
    B2(g, 9.5, -35, 15, 6, K2.steelD, K2.line, 1, 0.14); B2(g, 9.5, 29, 15, 6, K2.steelD, K2.line, 1, 0.14);
    F2(g, 13, -34, 8, 3.2, K2.steelL, 0.8); F2(g, 13, 30.6, 8, 3.2, K2.steelL, 0.8);
    B2(g, 7, -24, 20, 12, K2.white, K2.mid, 0.5, 0.1);
    TX2(g, 17, -21, 'NH' + (p.tam || '00'), 2.6, {bold:true}); TX2(g, 17, -16.6, (p.tipo || 'gG') + '  500 V', 1.7, {bold:true});
    TX2(g, 17, -2, inA(p.In), 5.4, {bold:true});
    g.c(17, 12, 2.4, {fill:K2.red, c:K2.line, w:0.12}); TX2(g, 17, 17, 'indicador', 1.3, {c:K2.mid});
    TX2(g, 17, 23, p.ref || '', 2.2, {bold:true});
  }};
S2.d2guardamotor = {n:'Guardamotor', cat:'d2prot', pre:'Q', props:[P_REF('Q1'), {k:'rango', l:'Regulación', u:'A', d:'4-6,3', chips:['1-1,6', '1,6-2,5', '2,5-4', '4-6,3', '6-10', '9-14', '13-18', '17-23', '20-25']}, {k:'In', l:'Ajuste', u:'A', d:'5', chips:[]}, P2_EST], bbf:() => [0, -45, 45, 47.5],
  draw(g, p){
    const on = p.estado !== 'OFF';
    const W = 45;
    if (!FRONT) {
      B2(g, W / 2 - 4.2, 42.5, 8.4, 5, '#D6D6D0', K2.mid, 0.7, 0.14);
      B2(g, 0, -45, W, 90, K2.ral7035, K2.line, 2, 0.25); F2(g, W - 1.2, -44, 0.8, 88, '#BDBEB6', 0.3);
      ['1/L1', '3/L2', '5/L3'].forEach((s, i) => { bay2(g, 7.5 + i * 15, -36.5, 9.4, 9.4); TX2(g, 7.5 + i * 15, -29.6, s, 1.6, {bold:true}); });
      ['2/T1', '4/T2', '6/T3'].forEach((s, i) => { bay2(g, 7.5 + i * 15, 36.5, 9.4, 9.4); TX2(g, 7.5 + i * 15, 29.6, s, 1.6, {bold:true}); });
    }
    B2(g, 2.5, FRONT ? -22.5 : -26.5, W - 5, FRONT ? 45 : 53, '#ECEDE7', K2.mid, 1.4, 0.16);
    tag2(g, 2.2, W - 4.4, p.ref);
    /* Mando giratorio */
    const cx = 17, cy = 1;
    g.c(cx, cy, 10.5, {fill:'#2A2C2F', c:K2.black, w:0.2}); g.c(cx, cy, 9.4, {fill:'#3A3D41', w:0});
    const a = on ? 0 : -90;
    g.p(rotP(cx, cy, 19, 6, a), {close:true, fill:'#1F2124', c:K2.black, w:0.14}); g.p(rotP(...polar(cx, cy, 6.5, a), 4.5, 2, a), {close:true, fill:K2.white, w:0});
    TX2(g, cx + 12.6, cy, 'I', 2.4, {bold:true}); TX2(g, cx, cy - 12.6, 'O', 2.4, {bold:true}); TX2(g, cx + 9.4, cy - 9.4, 'TRIP', 1.3, {bold:true, c:K2.red});
    /* Ajuste de la protección térmica */
    const rg = String(p.rango || '4-6,3').split('-');
    knob2(g, 37, -10, 3, 0, [rg[0] || '', '', rg[1] || ''], '#3D6FB6');
    TX2(g, 37, -2.4, 'Ir (A)', 1.3, {bold:true});
    rbtn2(g, 37, 6.6, 2.2, K2.red, 'T', K2.white); TX2(g, 37, 10.6, 'TEST', 1.2, {bold:true});
    TX2(g, W / 2, 16.6, 'Guardamotor  ' + (p.In ? un(p.In, 'A') : (p.rango || '') + ' A'), 1.6, {bold:true});
    TX2(g, W / 2, 19.6, '400 V  ·  Icu 50 kA  ·  AC-3', 1.3, {c:K2.mid});
    printBreaker(g, 5, 18, 5);
  }};
S2.d2termico = {n:'Relé térmico', cat:'d2prot', pre:'F', props:[P_REF('F1'), {k:'rango', l:'Regulación', u:'A', d:'5,5-8', chips:['1-1,6', '2,5-4', '4-6', '5,5-8', '7-10', '9-13', '12-18', '17-25']}, {k:'modo', l:'Rearme', d:'M', chips:['M', 'A'], cl:['Manual', 'Automático']}], bbf:() => [0, -30, 45, 30],
  draw(g, p){
    const W = 45;
    B2(g, 0, -30, W, 60, K2.ral7035, K2.line, 1.6, 0.25); F2(g, W - 1.2, -29, 0.8, 58, '#BDBEB6', 0.3);
    [['95', 4], ['96', 10]].forEach(([s, x]) => { bay2(g, x, -24, 5.4, 5.4); TX2(g, x, -19.4, s, 1.3, {bold:true}); });
    [['97', 35], ['98', 41]].forEach(([s, x]) => { bay2(g, x, -24, 5.4, 5.4); TX2(g, x, -19.4, s, 1.3, {bold:true}); });
    ['2/T1', '4/T2', '6/T3'].forEach((s, i) => { bay2(g, 7.5 + i * 15, 22.5, 9.4, 9.4); TX2(g, 7.5 + i * 15, 15.6, s, 1.5, {bold:true}); });
    B2(g, 2, -16, W - 4, 27, '#ECEDE7', K2.mid, 1, 0.14);
    const rg = String(p.rango || '5,5-8').split('-');
    knob2(g, 13, -4, 4.4, 30, [rg[0] || '', '', '', rg[1] || ''], '#3D6FB6'); TX2(g, 13, 6.4, 'Ir (A)', 1.3, {bold:true});
    rbtn2(g, 30, -8, 2.6, K2.blue, 'R', K2.white); TX2(g, 30, -3.6, 'RESET', 1.2, {bold:true});
    rbtn2(g, 39.5, -8, 2.3, K2.red, '', K2.white); TX2(g, 39.5, -3.6, 'STOP', 1.2, {bold:true});
    B2(g, 26, 0.6, 16, 5.4, K2.recessD, K2.line, 0.6, 0.1); F2(g, p.modo === 'A' ? 34.4 : 26.6, 1.2, 7, 4.2, K2.white, 0.4); TX2(g, 30, 8.4, 'M', 1.4, {bold:true}); TX2(g, 38, 8.4, 'A', 1.4, {bold:true});
    TX2(g, 5, -12.6, p.ref || '', 2, {bold:true, anchor:'start'});
  }};
S2.d2cajamol = {n:'Interruptor de caja moldeada', cat:'d2prot', pre:'Q', props:[P_REF('Q1'), P_POL('3P', ['3P', '4P']), P_IN('160', ['63', '100', '125', '160', '250', '400', '630']), {k:'icu', l:'Icu', u:'kA', d:'36', chips:['16', '25', '36', '50', '70']}, P2_EST], bbf:p => [0, -80, nPol(p.polos) >= 4 ? 140 : 105, 80],
  draw(g, p){
    const W = nPol(p.polos) >= 4 ? 140 : 105, n = W === 140 ? 4 : 3, on = p.estado !== 'OFF';
    B2(g, 0, -80, W, 160, '#34373B', K2.black, 3, 0.3); F2(g, 1, -79, W - 2, 2, '#4C5056', 2);
    const labs = n === 4 ? ['1', '3', '5', 'N'] : ['1', '3', '5'], labs2 = n === 4 ? ['2', '4', '6', 'N'] : ['2', '4', '6'];
    for (let i = 0; i < n; i++) {
      const x = W / n * (i + 0.5);
      [-1, 1].forEach(s => {
        B2(g, x - 13, s * 64 - 12, 26, 24, '#2A2C2F', K2.black, 1.5, 0.2);
        F2(g, x - 9, s * 64 - 8, 18, 16, K2.copper, 1); F2(g, x - 8, s * 64 - 7, 16, 3, K2.copperL, 0.8);
        screw2(g, x, s * 64 + 1, 5, false);
        TX2(g, x, s * 49, s < 0 ? labs[i] : labs2[i], 3, {bold:true, c:K2.white});
      });
    }
    B2(g, 6, -44, W - 12, 88, '#3E4247', K2.black, 2, 0.2);
    B2(g, W / 2 - 11, -36, 22, 46, '#202225', K2.black, 2, 0.2);
    const y = on ? -34 : -10;
    B2(g, W / 2 - 8, y, 16, 22, '#111214', K2.black, 1.6, 0.2); F2(g, W / 2 - 6.6, y + 1.4, 2, 19, '#3C3F44', 0.8);
    TX2(g, W / 2 + 15, -30, 'I  ON', 2.6, {bold:true, c:K2.white, anchor:'start'}); TX2(g, W / 2 + 15, -12, 'TRIP', 2.2, {bold:true, c:K2.amber, anchor:'start'}); TX2(g, W / 2 + 15, 6, 'O  OFF', 2.6, {bold:true, c:K2.white, anchor:'start'});
    B2(g, 10, -40, 26, 30, '#26282B', K2.black, 1.4, 0.14);
    knob2(g, 18, -30, 3.2, 300, null, null); TX2(g, 18, -23, 'Ir', 2, {bold:true, c:K2.white});
    knob2(g, 29, -30, 3.2, 20, null, null); TX2(g, 29, -23, 'Im', 2, {bold:true, c:K2.white});
    TX2(g, 23, -14.5, '0,8 … 1 × In', 1.6, {c:'#C9CDD2'});
    rbtn2(g, 20, 4, 2.6, K2.red, '', K2.white); TX2(g, 20, 9, 'PUSH TO TRIP', 1.5, {bold:true, c:K2.white});
    B2(g, 12, 18, W - 24, 22, '#F0F0EC', K2.line, 1, 0.14);
    TX2(g, W / 2, 23, (p.ref ? p.ref + '   ' : '') + 'In ' + inA(p.In), 3.4, {bold:true});
    TX2(g, W / 2, 29, 'Icu ' + un(p.icu || '36', 'kA') + ' / 415 V   ·   Ue 690 V', 1.9);
    TX2(g, W / 2, 34, n + 'P  ·  IEC 60947-2', 1.7, {c:K2.mid});
  }};

