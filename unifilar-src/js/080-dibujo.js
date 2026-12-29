/* ===================== Dibujo: primitivas → SVG (pantalla) y PDF (vectorial) ===================== */
/* Anchos de Helvetica (1/1000 em) para medir textos igual en pantalla y en el PDF. */
const HW=[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,556,0,222,556,333,1000,556,556,333,1000,667,333,1000,0,611,0,0,222,222,333,333,350,556,1000,333,1000,500,333,944,0,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],HBW=[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,761,556,0,278,556,500,1000,556,556,333,1000,667,333,1000,0,611,0,0,278,278,500,500,350,556,1000,333,1000,556,333,944,0,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556];
const SYMF={"Ω":[87,768],"Δ":[68,612],"∆":[68,612],"≤":[163,549],"≥":[179,549],"μ":[109,576],"µ":[109,576],"→":[174,987],"←":[172,987],"↑":[173,603],"↓":[175,603],"≈":[187,549],"√":[214,549],"φ":[102,521],"Φ":[70,763],"−":[45,549],"≠":[185,549],"∅":[198,823],"θ":[113,521],"γ":[103,411],"ρ":[114,549],"λ":[108,549],"Σ":[83,592],"′":[162,247],"″":[178,411]};
const CP1252={"€":128,"‚":130,"„":132,"…":133,"‘":145,"’":146,"“":147,"”":148,"•":149,"–":150,"—":151,"™":153};
const SYMW = {}; Object.keys(SYMF).forEach(k => { SYMW[SYMF[k][0]] = SYMF[k][1]; });

function textRuns(str){
  const out = []; let cur = null;
  for (const ch of String(str == null ? '' : str)) {
    const c = ch.codePointAt(0);
    let sym = false, code;
    if (c >= 32 && c < 127) code = c;
    else if (SYMF[ch]) { sym = true; code = SYMF[ch][0]; }
    else if (c >= 160 && c <= 255) code = c;
    else if (CP1252[ch] !== undefined) code = CP1252[ch];
    else if (c === 0x2009 || c === 0x202F || c === 0x2007) code = 32;
    else if (c < 32) continue;
    else code = 63;
    if (!cur || cur.sym !== sym) { cur = {sym, codes:[]}; out.push(cur); }
    cur.codes.push(code);
  }
  return out;
}
/* Anchos de Times (para los planos importados que usan letra con serifa) y Courier (letra de máquina). */
const TW = [250,333,408,500,500,833,778,180,333,333,500,564,250,333,250,278,500,500,500,500,500,500,500,500,500,500,278,278,564,564,564,444,921,722,667,667,722,611,556,722,722,333,389,722,611,889,722,722,556,722,667,556,611,722,722,944,722,722,611,333,278,333,469,500,333,444,500,444,500,444,333,500,500,278,278,500,278,778,500,500,500,500,333,389,278,500,500,722,500,500,444,480,200,480,541];
const TBW = [250,333,555,500,500,1000,833,278,333,333,500,570,250,333,250,278,500,500,500,500,500,500,500,500,500,500,333,333,570,570,570,500,930,722,667,722,722,667,611,778,778,389,500,778,667,944,722,778,611,778,722,556,667,722,722,1000,722,722,667,333,278,333,581,500,333,500,556,444,556,444,333,500,556,278,333,556,278,833,556,500,556,556,444,389,333,556,500,722,500,500,444,394,220,394,520];
function runW(r, bold, ff){
  let w = 0;
  for (const c of r.codes) {
    if (r.sym) w += SYMW[c] || 500;
    else if (ff === 'mono') w += 600;
    else if (ff === 'serif') w += (c >= 32 && c < 127 ? (bold ? TBW : TW)[c - 32] : 500);
    else w += (bold ? HBW : HW)[c - 32] || 556;
  }
  return w / 1000;
}
function textW(s, size, bold, ff){ let w = 0; textRuns(s).forEach(r => { w += runW(r, bold, ff); }); return w * size; }

/* ---------- Geometría ---------- */
function rotPt(x, y, r){ switch (((r % 4) + 4) % 4) { case 1: return [-y, x]; case 2: return [-x, -y]; case 3: return [y, -x]; default: return [x, y]; } }
const DIRV = {n:[0,-1], s:[0,1], e:[1,0], w:[-1,0]};
function rotDir(d, r){ const v = rotPt(DIRV[d][0], DIRV[d][1], r); return Math.abs(v[0]) > 0.5 ? 'h' : 'v'; }
/* Tamaño de cada símbolo: 1 = normal; 0,5 = la mitad; 2 = el doble. */
const symScale = el => { const k = +el.sc; return isFinite(k) && k > 0 ? k : 1; };
const r3 = v => Math.round(v * 1000) / 1000;
function symTerms(el){
  const d = SYM[el.k]; if (!d) return [];
  const k = symScale(el);
  const T = d.tf ? d.tf(el.p || {}) : d.t;
  return T.map(t => { const q = rotPt(t[0] * k, t[1] * k, el.r || 0); return {x:r3(el.x + q[0]), y:r3(el.y + q[1]), ax:rotDir(t[2], el.r || 0)}; });
}
function symBox(el){
  const d = SYM[el.k], k = symScale(el); const b = (d ? (d.bbf ? d.bbf(el.p || {}) : d.bb) : [-5,-10,5,10]).map(v => v * k);
  const a = rotPt(b[0], b[1], el.r || 0), c = rotPt(b[2], b[3], el.r || 0);
  return [el.x + Math.min(a[0], c[0]), el.y + Math.min(a[1], c[1]), el.x + Math.max(a[0], c[0]), el.y + Math.max(a[1], c[1])];
}
const near = (a, b, e) => Math.abs(a - b) < (e || 1e-6);
function onSeg(p, a, b, e){
  e = e || 0.01;
  if (near(a[0], b[0], e) && near(p[0], a[0], e)) return p[1] >= Math.min(a[1], b[1]) - e && p[1] <= Math.max(a[1], b[1]) + e;
  if (near(a[1], b[1], e) && near(p[1], a[1], e)) return p[0] >= Math.min(a[0], b[0]) - e && p[0] <= Math.max(a[0], b[0]) + e;
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy; if (!L) return near(p[0], a[0], e) && near(p[1], a[1], e);
  const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L; if (t < -1e-6 || t > 1 + 1e-6) return false;
  return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]) < e;
}
function onWire(p, pts, e){ for (let i = 0; i < pts.length - 1; i++) if (onSeg(p, pts[i], pts[i + 1], e)) return true; return false; }
function simplify(pts){
  const o = [];
  pts.forEach(p => { const q = [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000]; if (!o.length || !near(o[o.length - 1][0], q[0]) || !near(o[o.length - 1][1], q[1])) o.push(q); });
  for (let i = 1; i < o.length - 1; i++) {
    const a = o[i - 1], b = o[i], c = o[i + 1];
    if ((near(a[0], b[0]) && near(b[0], c[0])) || (near(a[1], b[1]) && near(b[1], c[1]))) { o.splice(i, 1); i = Math.max(0, i - 2); }
  }
  return o;
}

/* ---------- Lápiz: pasa del sistema local del símbolo al de la hoja ---------- */
function Pen(ox, oy, r, out, base, k, ws){
  base = base || {}; k = k > 0 ? k : 1; ws = ws > 0 ? ws : 1;
  /* k: tamaño del símbolo. Se agranda o se encoge el dibujo y sus letras; el grosor de línea es siempre el mismo,
     salvo en los aparatos 2D (ws), que son dibujos a escala: al reducirlos, sus líneas se afinan con ellos. */
  const tf = (x, y) => { const q = rotPt(x * k, y * k, r); return [ox + q[0], oy + q[1]]; };
  const st = o => {
    const q = {w: (o && o.w != null ? o.w : LW) * ws, c: (o && o.c) || base.c || '#000', fill: (o && o.fill) || null, dash: (o && o.dash) || null};
    /* Estilo exacto de los planos importados: puntas, esquinas, inicio del discontinuo y regla de relleno */
    if (o) { if (o.cap) q.cap = o.cap; if (o.join) q.join = o.join; if (o.ml) q.ml = o.ml; if (o.dp) q.dp = o.dp; if (o.rule) q.rule = o.rule; }
    return q;
  };
  return {
    l(x1, y1, x2, y2, o){ const a = tf(x1, y1), b = tf(x2, y2); out.push({t:'p', pts:[a, b], ...st(o)}); },
    p(pts, o){ out.push({t:'p', pts:pts.map(q => tf(q[0], q[1])), close:!!(o && o.close), ...st(o)}); },
    r(x, y, w, h, o){ this.p([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], Object.assign({}, o, {close:true})); },
    c(x, y, rad, o){ const a = tf(x, y); out.push({t:'c', x:a[0], y:a[1], r:rad * k, ...st(o)}); },
    e(x, y, rx, ry, o){ const a = tf(x, y); const sw = r % 2; out.push({t:'e', x:a[0], y:a[1], rx:(sw ? ry : rx) * k, ry:(sw ? rx : ry) * k, ...st(o)}); },
    a(x, y, rad, a0, a1, o){ const a = tf(x, y); out.push({t:'a', x:a[0], y:a[1], r:rad * k, a0:a0 + r * 90, a1:a1 + r * 90, ...st(o)}); },
    /* Varios trazos en una sola pieza (con huecos, como una letra «O» dibujada) */
    q(subs, o){ out.push({t:'q', subs:subs.map(sb => ({pts:sb.pts.map(v => tf(v[0], v[1])), close:!!sb.close})), ...st(o)}); },
    /* Imagen (el logotipo de un cajetín): m lleva el cuadrado unidad de la imagen a la hoja */
    i(m, src){ const e = tf(m[4], m[5]), u = rotPt(m[0] * k, m[1] * k, r), v = rotPt(m[2] * k, m[3] * k, r); out.push({t:'i', m:[u[0], u[1], v[0], v[1], e[0], e[1]], src}); },
    t(x, y, s, o){ const a = tf(x, y); out.push({t:'x', x:a[0], y:a[1], s:String(s), size:((o && o.size) || FS) * k, anchor:(o && o.anchor) || 'middle', bold:!!(o && o.bold), rot:(o && +o.rot) || 0, ...(o && o.fw > 0 ? {fw:o.fw * k} : {}), ...(o && o.ff ? {ff:o.ff} : {}), ...(o && o.it ? {it:1} : {}), base:(o && o.base) || 'mid', c:(o && o.c) || base.c || '#000'}); }
  };
}

/* ---------- Mando: números de cable, referencias cruzadas y regleta de bornes ----------
   · Números de cable: en los circuitos de mando, cada conexión (todo lo que está unido sin pasar por un aparato)
     lleva su número; la de tierra lleva «PE». Pasan sin cambiar por los bornes, las cajas de derivación y las llegadas / salidas a otra hoja.
     Se numeran por columnas, de izquierda a derecha y de arriba abajo, y siguen de una hoja a la siguiente.
   · Referencias cruzadas: la hoja se divide en columnas numeradas (arriba y abajo del marco). Cada bobina dice en
     qué columnas están sus contactos («NA /3 /5», «NC /7») y cada contacto dónde está su bobina («/4»). Si está en
     otra hoja del proyecto, va la hoja delante: «/2.4» es hoja 2, columna 4.
   · Regleta de bornes: los bornes de cada regleta (X1, X2…) con su número, su cable y a qué va cada lado.
   Todo se calcula del propio esquema cada vez que cambia: no hay que mantener nada a mano. */
const ANNO0 = {wn:new Map(), xl:new Map(), sig:''};
let ANNO = ANNO0;
const xcols = d => { const [W] = pageSize(d.page); return Math.max(4, Math.round((W - 20) / 28)); };
const xcolOf = (d, x) => { const [W] = pageSize(d.page), n = xcols(d), w = (W - 20) / n; return Math.max(1, Math.min(n, Math.floor((x - 10) / w) + 1)); };
/* Columnas numeradas en el marco, para las referencias cruzadas */
function xcolPrims(d, out){
  const [W, H] = pageSize(d.page), m = 10, n = xcols(d), w = (W - 2 * m) / n;
  for (let i = 0; i <= n; i++) {
    const x = m + i * w;
    out.push({t:'p', pts:[[x, m - 3.4], [x, m]], w:0.25, c:'#000'});
    out.push({t:'p', pts:[[x, H - m], [x, H - m + 3.4]], w:0.25, c:'#000'});
  }
  for (let i = 0; i < n; i++) {
    const x = m + (i + 0.5) * w;
    out.push({t:'x', x, y:m - 1.75, s:String(i + 1), size:2.2, anchor:'middle', bold:false, rot:0, base:'mid', c:'#000'});
    out.push({t:'x', x, y:H - m + 1.75, s:String(i + 1), size:2.2, anchor:'middle', bold:false, rot:0, base:'mid', c:'#000'});
  }
  return out;
}
function wireNumPrims(el, m, s, out){
  if (m.vert) out.push({t:'x', x:m.x - 1.7, y:m.y, s, size:FS, anchor:'end', bold:false, rot:0, base:'mid', c:'#000'});
  else {
    const tw = el.txt ? Math.max(...String(el.txt).split('\n').map(t => textW(t, FS, false))) : 0;
    const dx = tw ? -(tw / 2 + textW(s, FS, false) / 2 + 2.5) : 0;
    out.push({t:'x', x:m.x + dx, y:m.y - 1.6, s, size:FS, anchor:'middle', bold:false, rot:0, base:'alpha', c:'#000'});
  }
  return out;
}

/* ---------- Etiquetas de los símbolos ---------- */
function wrapText(s, max){
  if (s.length <= max) return [s];
  const out = []; let cur = '';
  s.split(/\s+/).forEach(w => { if (cur && (cur + ' ' + w).length > max) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; });
  if (cur) out.push(cur);
  return out;
}
function labelOf(el){
  const d = SYM[el.k]; if (!d || !d.lines) return null;
  const side = el.ls == null ? (d.lside || 1) : el.ls;
  if (!side) return null;
  let lines = d.lines(el.p || {}).filter(l => l && l[0] != null && String(l[0]).trim() !== '').map(l => ({s:String(l[0]).trim(), b:!!l[1]}));
  if (d.wrap) lines = lines.flatMap(l => wrapText(l.s, d.wrap).map(s => ({s, b:l.b})));
  const xx = ANNO.xl.get(el.id); if (xx) lines = lines.concat(xx.map(s => ({s, b:false})));
  if (!lines.length) return null;
  const n = lines.length, items = [];
  let bb;
  if (d.along) {
    const tip = rotPt(0, 3 * symScale(el), el.r || 0), dv = rotPt(0, side > 0 ? 1 : 1, el.r || 0);
    const P = [el.x + tip[0], el.y + tip[1]];
    const vert = Math.abs(dv[1]) > 0.5;
    lines.forEach((ln, i) => {
      const w = textW(ln.s, FS, ln.b), off = (i - (n - 1) / 2) * LH;
      if (vert) items.push({x:P[0] + off, y:P[1], rot:-90, anchor: dv[1] > 0 ? 'end' : 'start', ...ln, w});
      else items.push({x:P[0], y:P[1] + off, rot:0, anchor: dv[0] > 0 ? 'start' : 'end', ...ln, w});
    });
    const maxW = Math.max(...items.map(i => i.w)), half = n * LH / 2;
    if (vert) bb = dv[1] > 0 ? [P[0] - half, P[1], P[0] + half, P[1] + maxW] : [P[0] - half, P[1] - maxW, P[0] + half, P[1]];
    else bb = dv[0] > 0 ? [P[0], P[1] - half, P[0] + maxW, P[1] + half] : [P[0] - maxW, P[1] - half, P[0], P[1] + half];
  } else {
    const b = symBox(el), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
    const v = rotPt(side > 0 ? 1 : -1, 0, el.r || 0);
    const ws = lines.map(ln => textW(ln.s, FS, ln.b)), maxW = Math.max(...ws), H = n * LH;
    lines.forEach((ln, i) => {
      if (v[0] > 0.5) items.push({x:b[2] + 1.6, y:cy + (i - (n - 1) / 2) * LH, rot:0, anchor:'start', ...ln, w:ws[i]});
      else if (v[0] < -0.5) items.push({x:b[0] - 1.6, y:cy + (i - (n - 1) / 2) * LH, rot:0, anchor:'end', ...ln, w:ws[i]});
      else if (v[1] > 0.5) items.push({x:cx, y:b[3] + 1.4 + LH / 2 + i * LH, rot:0, anchor:'middle', ...ln, w:ws[i]});
      else items.push({x:cx, y:b[1] - 1.4 - LH / 2 - (n - 1 - i) * LH, rot:0, anchor:'middle', ...ln, w:ws[i]});
    });
    if (v[0] > 0.5) bb = [b[2] + 1.6, cy - H / 2, b[2] + 1.6 + maxW, cy + H / 2];
    else if (v[0] < -0.5) bb = [b[0] - 1.6 - maxW, cy - H / 2, b[0] - 1.6, cy + H / 2];
    else if (v[1] > 0.5) bb = [cx - maxW / 2, b[3] + 1.4, cx + maxW / 2, b[3] + 1.4 + H];
    else bb = [cx - maxW / 2, b[1] - 1.4 - H, cx + maxW / 2, b[1] - 1.4];
  }
  return {items, bb};
}

/* ---------- Primitivas de cada elemento ---------- */
function symPrims(el, c, out){
  const d = SYM[el.k]; if (!d) return out;
  c = c || {};
  const hot = c.sim && c.live && d.kind !== 'earth' && (d.kind !== 'switch' || c.on);
  const k = symScale(el);
  d.draw(Pen(el.x, el.y, el.r || 0, out, hot ? {c:C_LIVE} : null, k, d.d2 && !el.icon ? Math.max(0.15, Math.min(2, k * 2)) : 1), el.p || {}, c);
  const lab = labelOf(el);
  if (lab) lab.items.forEach(it => out.push({t:'x', x:it.x, y:it.y, s:it.s, size:FS, anchor:it.anchor, bold:it.b, rot:it.rot, base:'mid', c:'#000'}));
  return out;
}
function wireMid(pts){
  let best = 0, bi = 0;
  for (let i = 0; i < pts.length - 1; i++) { const L = Math.abs(pts[i + 1][0] - pts[i][0]) + Math.abs(pts[i + 1][1] - pts[i][1]); if (L > best) { best = L; bi = i; } }
  const a = pts[bi], b = pts[bi + 1] || a;
  return {x:(a[0] + b[0]) / 2, y:(a[1] + b[1]) / 2, vert:near(a[0], b[0]) && !near(a[1], b[1]), len:best};
}
/* Colores de los conductores (ITC-BT-19: fases marrón, negro y gris; neutro azul claro; protección amarillo-verde) */
const WCOL = {
  negro:{n:'Negro', u:'fase L2', c:'#111111'}, marron:{n:'Marrón', u:'fase L1', c:'#7B4A26'}, gris:{n:'Gris', u:'fase L3', c:'#8C9196'},
  azul:{n:'Azul claro', u:'neutro', c:'#2F80ED'}, pe:{n:'Amarillo-verde', u:'tierra', c:'#2E9E44'}, rojo:{n:'Rojo', u:'', c:'#C62828'},
  naranja:{n:'Naranja', u:'', c:'#F57C00'}, amarillo:{n:'Amarillo', u:'', c:'#E8B800'}, verde:{n:'Verde', u:'', c:'#2E9E44'},
  azuloscuro:{n:'Azul oscuro', u:'', c:'#1F3A93'}, turquesa:{n:'Turquesa', u:'', c:'#0FA3A3'}, violeta:{n:'Violeta', u:'', c:'#7E3FB8'},
  rosa:{n:'Rosa', u:'', c:'#E0559B'}, blanco:{n:'Blanco', u:'', c:'#FFFFFF'}, beige:{n:'Beige', u:'', c:'#C9AE84'}
};
const wireColor = k => !k ? '#111111' : k[0] === '#' ? k : (WCOL[k] ? WCOL[k].c : '#111111');
const wireColName = k => !k ? 'Negro' : k[0] === '#' ? 'Otro color' : (WCOL[k] ? WCOL[k].n + (WCOL[k].u ? ' (' + WCOL[k].u + ')' : '') : 'Negro');
const wireCW = el => { const v = +el.cw; return isFinite(v) && v > 0 ? Math.max(0.15, Math.min(3, v)) : 1.1; };
function wirePrims(el, c, out){
  c = c || {};
  const key = el.col || 'negro';
  const col = c.live ? C_LIVE : wireColor(key);
  const bus = el.k === 'barra';
  const cab = el.k === 'cable';
  if (cab) {
    /* Cable de un cuadro en 2D: se ve como un conductor de verdad, con su color y su funda. Su grosor (cw)
       va con la escala del cuadro: 1,1 mm en el papel a escala 1:2. */
    const cw = wireCW(el);
    out.push({t:'p', pts:el.pts, w:cw + Math.max(0.1, cw * 0.3), c:c.live ? '#7A1010' : key === 'blanco' ? '#555555' : '#1A1A1A'});
    out.push({t:'p', pts:el.pts, w:cw, c:col});
    if (!c.live && key === 'pe') out.push({t:'p', pts:el.pts, w:cw, c:'#F2C200', dash:[cw * 1.45, cw * 1.45]});
  }
  let w = bus ? 0.9 : (c.live ? LW + 0.15 : (key === 'negro' ? LW : LW + 0.1));
  let dash = el.k === 'disc' ? [1.6, 1] : null;
  /* Línea de un plano importado: tal cual el original (grosor, discontinuo, puntas y esquinas). */
  if (!cab && el.lw != null) {
    out.push(Object.assign({t:'p', pts:el.pts, w:c.live ? el.lw + 0.15 : (el.lw || 0.1), c:c.live ? C_LIVE : key === 'negro' ? '#000000' : col, dash:el.dash || null},
      el.cap ? {cap:el.cap} : {}, el.join ? {join:el.join} : {}, el.dash && el.dp ? {dp:el.dp} : {}));
    w = el.lw || 0.1; dash = 'done';
  }
  if (cab || dash === 'done') {}
  else if (!c.live && key === 'pe') { out.push({t:'p', pts:el.pts, w, c:'#2E9E44', dash}); if (!dash) out.push({t:'p', pts:el.pts, w, c:'#F2C200', dash:[1.3, 1.3]}); }
  else if (!c.live && key === 'blanco') { out.push({t:'p', pts:el.pts, w:w + 0.3, c:'#111111', dash}); out.push({t:'p', pts:el.pts, w:Math.max(0.15, w - 0.12), c:'#FFFFFF', dash}); }
  else out.push({t:'p', pts:el.pts, w, c:col, dash});
  const mark = c.live ? C_LIVE : key === 'blanco' ? '#111111' : key === 'pe' ? '#2E9E44' : col;
  const m = wireMid(el.pts);
  const n = cab ? 0 : parseInt(el.n, 10) || 0;
  if (n > 0 && m.len > 6) {
    const k = Math.min(n, 4);
    for (let i = 0; i < k; i++) {
      const o = (i - (k - 1) / 2) * 1.0;
      if (m.vert) out.push({t:'p', pts:[[m.x - 1, m.y + o + 0.8], [m.x + 1, m.y + o - 0.8]], w:LW, c:mark});
      else out.push({t:'p', pts:[[m.x + o - 0.8, m.y + 1], [m.x + o + 0.8, m.y - 1]], w:LW, c:mark});
    }
    if (n > 4) out.push({t:'x', x:m.vert ? m.x - 1.6 : m.x, y:m.vert ? m.y : m.y + 2.4, s:String(n), size:2.2, anchor:m.vert ? 'end' : 'middle', bold:false, rot:0, base:'mid', c:mark});
  }
  if (el.txt) {
    const lines = String(el.txt).split('\n');
    lines.forEach((s, i) => {
      if (m.vert) out.push({t:'x', x:m.x + 1.8, y:m.y + (i - (lines.length - 1) / 2) * LH, s, size:FS, anchor:'start', bold:false, rot:0, base:'mid', c:'#000'});
      else out.push({t:'x', x:m.x, y:m.y - 1.6 - (lines.length - 1 - i) * LH, s, size:FS, anchor:'middle', bold:false, rot:0, base:'alpha', c:'#000'});
    });
  }
  const wnum = ANNO.wn.get(el.id);
  if (wnum && !cab) wireNumPrims(el, m, wnum, out);
  return out;
}
function wireTextBox(el){
  if (!el.txt) return null;
  const m = wireMid(el.pts), lines = String(el.txt).split('\n'), w = Math.max(...lines.map(s => textW(s, FS, false))), H = lines.length * LH;
  return m.vert ? [m.x + 1.8, m.y - H / 2, m.x + 1.8 + w, m.y + H / 2] : [m.x - w / 2, m.y - 1.6 - H, m.x + w / 2, m.y - 1];
}
function textBox(el){
  if (el.ang != null) {
    const size = +el.size || 3.5, th = (+el.ang || 0) * Math.PI / 180, u = [Math.cos(th), Math.sin(th)], up = [Math.sin(th), -Math.cos(th)];
    let b = [Infinity, Infinity, -Infinity, -Infinity];
    textLines(el).forEach(L => [[0, 0.75], [Math.max(1, L.w), 0.75], [Math.max(1, L.w), -0.22], [0, -0.22]].forEach(q => { const x = L.x + u[0] * q[0] + up[0] * q[1] * size, y = L.y + u[1] * q[0] + up[1] * q[1] * size; b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; }));
    return b;
  }
  const lines = String(el.s || '').split('\n'), size = +el.size || 3.5, w = Math.max(1, ...lines.map(s => textW(s, size, !!el.b, el.ff))), H = lines.length * size * 1.25;
  if (el.rot === -90) return [el.x - size * 0.2, el.y - w, el.x - size * 0.2 + H, el.y];
  return [el.x, el.y, el.x + w, el.y + H];
}
/* Texto de un plano importado (lleva «ang»): (x, y) es el principio de su línea base, como en el original. */
function textLines(el){
  const lines = String(el.s || '').split('\n'), size = +el.size || 3.5, lh = size * 1.25, th = (+el.ang || 0) * Math.PI / 180;
  const fit = el.fw > 0 && el.fws === el.s && lines.length === 1 ? el.fw : 0;
  return lines.map((s, i) => ({s, x:el.x - Math.sin(th) * lh * i, y:el.y + Math.cos(th) * lh * i, w:fit || textW(s, size, !!el.b, el.ff), fit}));
}
/* Color del texto: el elegido (#rrggbb) o negro. */
const txtCol = el => typeof el.col === 'string' && /^#[0-9a-f]{6}$/i.test(el.col) ? el.col : '#000';
function textPrims(el, out){
  const size = +el.size || 3.5, col = txtCol(el), ff = el.ff ? {ff:el.ff} : {}, it = el.it ? {it:1} : {};
  /* Subrayado: una raya fina bajo cada línea, del mismo color que la letra (sale igual en pantalla y en el PDF). */
  const ul = (x0, y0, ux, uy, w) => { if (el.u && w > 0) out.push({t:'p', pts:[[x0, y0], [x0 + ux * w, y0 + uy * w]], w:size * (el.b ? 0.085 : 0.065), c:col, dash:null}); };
  if (el.ang != null) {
    const th = (+el.ang || 0) * Math.PI / 180, co = Math.cos(th), si = Math.sin(th), d = size * 0.13;
    textLines(el).forEach(L => {
      out.push(Object.assign({t:'x', x:L.x, y:L.y, s:L.s, size, anchor:'start', bold:!!el.b, rot:+el.ang || 0, base:'alpha', c:col}, L.fit ? {fw:L.fit} : {}, ff, it));
      if (String(L.s).trim()) ul(L.x - si * d, L.y + co * d, co, si, L.w);
    });
    return out;
  }
  const lines = String(el.s || '').split('\n'), lh = size * 1.25;
  lines.forEach((s, i) => {
    const w = el.u && s.trim() ? textW(s, size, !!el.b, el.ff) : 0;
    if (el.rot === -90) { const x = el.x + lh * (i + 0.5) - size * 0.2; out.push(Object.assign({t:'x', x, y:el.y, s, size, anchor:'start', bold:!!el.b, rot:-90, base:'mid', c:col}, ff, it)); ul(x + size * 0.48, el.y, 0, -1, w); }
    else { const y = el.y + lh * (i + 0.5); out.push(Object.assign({t:'x', x:el.x, y, s, size, anchor:'start', bold:!!el.b, rot:0, base:'mid', c:col}, ff, it)); ul(el.x, y + size * 0.48, 1, 0, w); }
  });
  return out;
}
/* Separación del título desde el borde izquierdo del recuadro (para que no lo cruce la línea que entra) */
const frameTx = el => Math.max(0, Math.min(+el.tx || 0, el.w - 5));
function framePrims(el, out){
  const fc = typeof el.col === 'string' && /^#[0-9a-f]{6}$/.test(el.col) ? el.col : '#000';
  out.push({t:'p', pts:[[el.x, el.y], [el.x + el.w, el.y], [el.x + el.w, el.y + el.h], [el.x, el.y + el.h]], close:true, w:el.dash === false ? 0.5 : 0.35, c:fc, dash:el.dash === false ? null : [2.4, 1.2]});
  if (el.s) out.push({t:'x', x:el.x + frameTx(el) + 1.6, y:el.y + 3.2, s:el.s, size:2.8, anchor:'start', bold:true, rot:0, base:'mid', c:fc});
  return out;
}
function elBox(el){
  if (el.type === 'sym') { const b = symBox(el), l = labelOf(el); return l ? [Math.min(b[0], l.bb[0]), Math.min(b[1], l.bb[1]), Math.max(b[2], l.bb[2]), Math.max(b[3], l.bb[3])] : b; }
  if (el.type === 'wire') { const xs = el.pts.map(p => p[0]), ys = el.pts.map(p => p[1]); let b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; const t = wireTextBox(el); if (t) b = [Math.min(b[0], t[0]), Math.min(b[1], t[1]), Math.max(b[2], t[2]), Math.max(b[3], t[3])]; return b; }
  if (el.type === 'text') return textBox(el);
  if (el.type === 'frame') return [el.x, el.y, el.x + el.w, el.y + el.h];
  return [0, 0, 0, 0];
}

/* ---------- Hoja y cajetín ---------- */
const PAGES = {a4:[297, 210], a3:[420, 297]};
function pageSize(pg){
  /* «Original»: la hoja con la medida exacta del plano importado. */
  if (pg && pg.fmt === 'custom' && pg.w > 0 && pg.h > 0) return [pg.w, pg.h];
  const s = PAGES[pg && pg.fmt] || PAGES.a4; return (pg && pg.orient === 'p') ? [s[1], s[0]] : [s[0], s[1]];
}
function sheetPrims(doc, out){
  const [W, H] = pageSize(doc.page), m = 10;
  if (!(doc.page && doc.page.marco === false)) out.push({t:'p', pts:[[m, m], [W - m, m], [W - m, H - m], [m, H - m]], close:true, w:0.5, c:'#000'});
  if (doc.page && doc.page.xref) xcolPrims(doc, out);
  if (doc.page && doc.page.cajetin === false) return out;
  const I = doc.info || {}, cw = Math.min(170, W - 2 * m), ch = 26, x0 = W - m - cw, y0 = H - m - ch;
  const L = (x1, y1, x2, y2, w) => out.push({t:'p', pts:[[x1, y1], [x2, y2]], w:w || 0.25, c:'#000'});
  const T = (x, y, s, size, b, anchor) => { if (s) out.push({t:'x', x, y, s:String(s), size, anchor:anchor || 'start', bold:!!b, rot:0, base:'mid', c:'#000'}); };
  const CAP = (x, y, s) => out.push({t:'x', x, y, s, size:1.7, anchor:'start', bold:false, rot:0, base:'mid', c:'#555'});
  out.push({t:'p', pts:[[x0, y0], [x0 + cw, y0], [x0 + cw, y0 + ch], [x0, y0 + ch]], close:true, w:0.5, c:'#000'});
  if (hasLogo(doc)) logoPrims(doc, x0, y0, ch, out);
  const xs = x0 + cw * 0.62;
  L(xs, y0, xs, y0 + ch);
  L(x0, y0 + 11, xs, y0 + 11); L(x0, y0 + 18.5, xs, y0 + 18.5);
  L(xs, y0 + 8.7, x0 + cw, y0 + 8.7); L(xs, y0 + 17.4, x0 + cw, y0 + 17.4);
  const xm = xs + (x0 + cw - xs) / 2; L(xm, y0 + 8.7, xm, y0 + ch);
  const fit = (s, w, size, b) => { s = String(s || ''); while (s.length > 1 && textW(s, size, b) > w) s = s.slice(0, -2) + '…'; return s; };
  CAP(x0 + 1.4, y0 + 2, 'ESQUEMA UNIFILAR'); T(x0 + 1.4, y0 + 6.6, fit(I.titulo || doc.name, xs - x0 - 3, 4, true), 4, true);
  CAP(x0 + 1.4, y0 + 13, 'EMPLAZAMIENTO'); T(x0 + 1.4, y0 + 16.2, fit(I.emplazamiento, xs - x0 - 3, 2.6), 2.6);
  CAP(x0 + 1.4, y0 + 20.4, 'TITULAR'); T(x0 + 1.4, y0 + 23.6, fit(I.titular, xs - x0 - 3, 2.6), 2.6);
  const rw = x0 + cw - xs - 2.8, hw = (x0 + cw - xs) / 2 - 2.8;
  CAP(xs + 1.4, y0 + 2, 'INSTALADOR / AUTOR'); T(xs + 1.4, y0 + 5.9, fit(I.autor, rw, 2.6), 2.6);
  CAP(xs + 1.4, y0 + 10.6, 'FECHA'); T(xs + 1.4, y0 + 14.4, fit(I.fecha, hw, 2.6), 2.6);
  CAP(xm + 1.4, y0 + 10.6, 'PLANO Nº'); T(xm + 1.4, y0 + 14.4, fit(I.plano, hw, 2.6), 2.6);
  CAP(xs + 1.4, y0 + 19.3, 'ESCALA'); T(xs + 1.4, y0 + 23.1, fit(I.escala || 'S/E', hw, 2.6), 2.6);
  CAP(xm + 1.4, y0 + 19.3, 'HOJA'); T(xm + 1.4, y0 + 23.1, fit(I.hoja || '1/1', hw, 2.6), 2.6);
  return out;
}
function cajetinBox(doc){
  if (doc.page && doc.page.cajetin === false) return null;
  const [W, H] = pageSize(doc.page), cw = Math.min(170, W - 20);
  return [W - 10 - cw, H - 10 - 26, W - 10, H - 10];
}
/* Casillas del cajetín que se pueden escribir: su recuadro y dónde va su texto (las mismas medidas que sheetPrims). */
const CAJ_NAMES = {titulo:'Título', emplazamiento:'Emplazamiento', titular:'Titular', autor:'Instalador / autor', fecha:'Fecha', plano:'Plano nº', escala:'Escala', hoja:'Hoja'};
function cajetinFields(doc){
  const b = cajetinBox(doc); if (!b) return [];
  const [x0, y0, x1, y1] = b, xs = x0 + (x1 - x0) * 0.62, xm = xs + (x1 - xs) / 2;
  const F = (k, c, tx, ty, size, bold) => ({k, n:CAJ_NAMES[k], box:c, tx, ty, size, bold:!!bold});
  return [
    F('titulo', [x0, y0, xs, y0 + 11], x0 + 1.4, y0 + 6.6, 4, true),
    F('emplazamiento', [x0, y0 + 11, xs, y0 + 18.5], x0 + 1.4, y0 + 16.2, 2.6),
    F('titular', [x0, y0 + 18.5, xs, y1], x0 + 1.4, y0 + 23.6, 2.6),
    F('autor', [xs, y0, x1, y0 + 8.7], xs + 1.4, y0 + 5.9, 2.6),
    F('fecha', [xs, y0 + 8.7, xm, y0 + 17.4], xs + 1.4, y0 + 14.4, 2.6),
    F('plano', [xm, y0 + 8.7, x1, y0 + 17.4], xm + 1.4, y0 + 14.4, 2.6),
    F('escala', [xs, y0 + 17.4, xm, y1], xs + 1.4, y0 + 23.1, 2.6),
    F('hoja', [xm, y0 + 17.4, x1, y1], xm + 1.4, y0 + 23.1, 2.6)
  ];
}
function cajetinFieldAt(doc, w){ return cajetinFields(doc).find(f => w[0] >= f.box[0] && w[0] <= f.box[2] && w[1] >= f.box[1] && w[1] <= f.box[3]) || null; }

/* ---------- Primitivas → SVG ---------- */
const xesc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const f2 = v => (Math.round(v * 100) / 100).toString();
function arcPath(x, y, r, a0, a1){
  const rad = a => a * Math.PI / 180;
  const sx = x + r * Math.cos(rad(a0)), sy = y + r * Math.sin(rad(a0)), ex = x + r * Math.cos(rad(a1)), ey = y + r * Math.sin(rad(a1));
  return `M${f2(sx)} ${f2(sy)}A${f2(r)} ${f2(r)} 0 ${(a1 - a0) > 180 ? 1 : 0} 1 ${f2(ex)} ${f2(ey)}`;
}
/* Una pieza como trazo de un «path». Las cerradas con relleno van todas en el mismo sentido para que,
   al juntar varias seguidas del mismo color en un solo trazo, no se hagan agujeros donde se tocan. */
function primD(p){
  if (p.t === 'p') {
    let pts = p.pts;
    if (p.close && p.fill) { let a = 0; for (let i = 0; i < pts.length; i++) { const q = pts[i], r = pts[(i + 1) % pts.length]; a += q[0] * r[1] - r[0] * q[1]; } if (a < 0) pts = pts.slice().reverse(); }
    return 'M' + pts.map(q => f2(q[0]) + ' ' + f2(q[1])).join('L') + (p.close ? 'Z' : '');
  }
  if (p.t === 'q') return p.subs.map(sb => 'M' + sb.pts.map(q => f2(q[0]) + ' ' + f2(q[1])).join('L') + (sb.close ? 'Z' : '')).join('');
  if (p.t === 'a') return arcPath(p.x, p.y, p.r, p.a0, p.a1);
  if (p.t === 'i' || p.t === 'x') return '';
  const rx = p.t === 'c' ? p.r : p.rx, ry = p.t === 'c' ? p.r : p.ry;
  return `M${f2(p.x - rx)} ${f2(p.y)}A${f2(rx)} ${f2(ry)} 0 1 1 ${f2(p.x + rx)} ${f2(p.y)}A${f2(rx)} ${f2(ry)} 0 1 1 ${f2(p.x - rx)} ${f2(p.y)}Z`;
}
/* Piezas que se pueden juntar con las de al lado si tienen el mismo aspecto: solo relleno o solo línea. */
const mergeKey = p => (p.t === 'p' || p.t === 'c' || p.t === 'e') && !p.rule && (!p.fill !== !(p.w > 0)) ? (p.fill ? 'f' + p.fill : 's' + p.c + '|' + p.w + '|' + (p.dash ? p.dash.join(',') + '|' + (p.dp || 0) : '') + '|' + (p.cap || '') + (p.join || '') + (p.ml || '')) : null;
const f4 = v => { const r = Math.round(v * 10000) / 10000; return !isFinite(r) || Object.is(r, -0) ? '0' : String(r); };
/* Estilo exacto de una línea (planos importados): puntas, esquinas e inicio del discontinuo. */
const strokeX = p => (p.cap ? ` stroke-linecap="${p.cap}"` : '') + (p.join ? ` stroke-linejoin="${p.join}"` : '') + (p.join === 'miter' ? ` stroke-miterlimit="${p.ml || 10}"` : '') + (p.dash && p.dp ? ` stroke-dashoffset="${f2(p.dp)}"` : '');
const FFAM = {serif:"'Times New Roman',Times,serif", mono:"'Courier New',Courier,monospace"};
function svgOf(prims){
  let s = '';
  const one = p => {
    const stroke = p.w > 0 ? ` stroke="${p.c}" stroke-width="${f2(p.w)}"${strokeX(p)}` : ' stroke="none"';
    const dash = p.dash ? ` stroke-dasharray="${p.dash.join(' ')}"` : '';
    const fill = ` fill="${p.fill || 'none'}"${p.rule === 'evenodd' ? ' fill-rule="evenodd"' : ''}`;
    if (p.t === 'q') return `<path d="${primD(p)}"${stroke}${dash}${fill}/>`;
    if (p.t === 'i') return /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(p.src || '') && p.m.every(isFinite) ? `<image href="${p.src}" x="0" y="0" width="1" height="1" preserveAspectRatio="none" transform="matrix(${p.m.map(f4).join(' ')})"/>` : '';
    if (p.t === 'p') return `<${p.close ? 'polygon' : 'polyline'} points="${p.pts.map(q => f2(q[0]) + ',' + f2(q[1])).join(' ')}"${stroke}${dash}${fill}/>`;
    if (p.t === 'c') return `<circle cx="${f2(p.x)}" cy="${f2(p.y)}" r="${f2(p.r)}"${stroke}${dash}${fill}/>`;
    if (p.t === 'e') return `<ellipse cx="${f2(p.x)}" cy="${f2(p.y)}" rx="${f2(p.rx)}" ry="${f2(p.ry)}"${stroke}${dash}${fill}/>`;
    if (p.t === 'a') return `<path d="${arcPath(p.x, p.y, p.r, p.a0, p.a1)}${p.fill ? 'Z' : ''}"${stroke}${dash}${fill}/>`;
    if (p.t === 'x') {
      const dy = p.base === 'mid' ? p.size * 0.355 : 0;
      const tr = p.rot ? ` transform="rotate(${p.rot} ${f2(p.x)} ${f2(p.y)})"` : '';
      const fit = p.fw > 0 && String(p.s).trim() ? ` textLength="${f2(p.fw)}" lengthAdjust="spacingAndGlyphs"` : '', fam = FFAM[p.ff] ? ` font-family="${FFAM[p.ff]}"` : '';
      return `<text x="${f2(p.x)}" y="${f2(p.y + dy)}" font-size="${f2(p.size)}"${p.bold ? ' font-weight="700"' : ''}${p.it ? ' font-style="italic"' : ''}${fam} text-anchor="${p.anchor}" fill="${p.c}"${fit}${tr}>${xesc(p.s)}</text>`;
    }
    return '';
  };
  /* Varias piezas seguidas iguales (mismo relleno, o misma línea) van en un solo trazo: menos piezas que pintar
     y el plano se mueve más suelto en el iPad y en el Mac. Se ve exactamente igual. */
  for (let i = 0; i < prims.length;) {
    const k = mergeKey(prims[i]);
    let j = i + 1;
    if (k) while (j < prims.length && mergeKey(prims[j]) === k) j++;
    if (j - i < 2) { s += one(prims[i]); i++; continue; }
    const p = prims[i], d = prims.slice(i, j).map(primD).join('');
    s += p.fill ? `<path d="${d}" fill="${p.fill}" stroke="none"/>` : `<path d="${d}" fill="none" stroke="${p.c}" stroke-width="${f2(p.w)}"${p.dash ? ` stroke-dasharray="${p.dash.join(' ')}"` : ''}${strokeX(p)}/>`;
    i = j;
  }
  return s;
}

