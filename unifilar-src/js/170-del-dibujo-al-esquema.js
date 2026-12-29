/* ======================= Del dibujo al esquema ======================= */
const DESIG = /^[-=+]?[A-Z]{1,4}\d{1,4}(\.\d+)?[A-Z]?$/;
function slotLabel(s, used){
  s = String(s || '').trim();
  let l = DESIG.test(s) ? 'Referencia' : /\bm?A\b/.test(s) && /mA/.test(s) ? 'Sensibilidad' : /^\d+([.,]\d+)?\s*A$/.test(s) ? 'Intensidad'
    : /\b(kW|W|kVA|VA|CV)\b/.test(s) ? 'Potencia' : /mm[²2]/.test(s) ? 'Sección' : /^\d+([.,]\d+)?\s*kA$/.test(s) ? 'Poder de corte' : /^[BCDK]\d{1,3}$/.test(s) ? 'Curva e intensidad' : 'Texto';
  let L = l, n = 2; if (l === 'Texto') { L = 'Texto 1'; n = 2; while (used.has(L)) L = 'Texto ' + n++; } else while (used.has(L)) L = l + ' ' + n++;
  used.add(L); return L;
}
function extents(items, texts, blocks){
  const b = BB();
  items.forEach(it => bbJoin(b, itemBB(it)));
  texts.forEach(t => bbJoin(b, textBB(t)));
  (blocks || []).forEach(k => { k.items.forEach(it => bbJoin(b, itemBB(it))); (k.texts || []).forEach(t => bbJoin(b, textBB(t))); });
  return b;
}
function tfItem(it, T, s){
  const o = Object.assign({}, it);
  if (it.t === 'p') o.pts = it.pts.map(q => T(q[0], q[1]));
  else if (it.t === 'q') o.subs = it.subs.map(sb => ({pts:sb.pts.map(q => T(q[0], q[1])), close:sb.close}));
  else if (it.t === 'i') { const e = T(it.m[4], it.m[5]); o.m = [it.m[0] * s, it.m[1] * s, it.m[2] * s, it.m[3] * s, e[0], e[1]]; }
  else { const p = T(it.x, it.y); o.x = p[0]; o.y = p[1]; if (it.t === 'c' || it.t === 'a') o.r = it.r * s; if (it.t === 'e') { o.rx = it.rx * s; o.ry = it.ry * s; } }
  if (it.d) o.d = it.d.map(v => v * s);
  if (it.dp) o.dp = it.dp * s;
  if (it.w) o.w = it.w * s;
  return o;
}
function tfText(t, T, s){ const p = T(t.x, t.y), o = Object.assign({}, t, {x:p[0], y:p[1], size:t.size * s}); if (t.ex != null) { const e = T(t.ex, t.ey); o.ex = e[0]; o.ey = e[1]; } if (t.w != null) o.w = t.w * s; return o; }

/* Une los trozos de texto que el PDF escribe por separado (letra a letra o palabra a palabra) en frases. */
function mergeTexts(runs){
  const out = [];
  runs.forEach(t => { const r = (t.rot || 0) * Math.PI / 180; t._u = [Math.cos(r), Math.sin(r)]; if (t.ex != null) t.w = Math.max(0, (t.ex - t.x) * t._u[0] + (t.ey - t.y) * t._u[1]); else if (t.w == null) t.w = textW(t.s, t.size, t.bold); t._rb = Math.round(t.rot || 0); });
  const groups = new Map();
  runs.forEach(t => { const k = Math.round(t._rb / 3); let a = groups.get(k); if (!a) groups.set(k, a = []); a.push(t); });
  for (const a of groups.values()) {
    const u = a[0]._u, v = [-u[1], u[0]];
    a.forEach(t => { t._al = t.x * u[0] + t.y * u[1]; t._pp = t.x * v[0] + t.y * v[1]; });
    a.sort((p, q) => p._pp - q._pp);
    const lines = []; let cur = null;
    a.forEach(t => { if (cur && Math.abs(t._pp - cur.pp) < Math.max(0.12, 0.18 * t.size)) cur.ts.push(t); else { cur = {pp:t._pp, ts:[t]}; lines.push(cur); } });
    lines.forEach(ln => {
      ln.ts.sort((p, q) => p._al - q._al);
      let m = null;
      ln.ts.forEach(t => {
        if (m) {
          const gap = t._al - (m._al + m.w), sz = Math.max(m.size, t.size);
          /* Mismo texto escrito dos veces encima (negrita falsa): se queda uno. */
          if (Math.abs(t.size - m.size) < 0.05 * sz && gap < -0.3 * sz && t.s === m.s.slice(-t.s.length) && Math.abs(t._al + t.w - (m._al + m.w)) < 0.3 * sz) { m.bold = true; return; }
          /* Solo se juntan los trozos que van seguidos (como letras de una misma palabra o frase): así cada letra queda donde estaba. */
          if (Math.abs(t.size - m.size) < 0.05 * sz && gap > -0.2 * sz && gap < 0.4 * sz && (t.c || '') === (m.c || '') && !!t.bold === !!m.bold && (t.ff || '') === (m.ff || '')) {
            const sp = gap > 0.15 * sz && !/\s$/.test(m.s) && !/^\s/.test(t.s);
            m.s += (sp ? ' ' : '') + t.s; m.w = t._al + t.w - m._al;
            return;
          }
          out.push(m);
        }
        m = Object.assign({}, t);
      });
      if (m) out.push(m);
    });
  }
  /* Textos repetidos exactamente en el mismo sitio */
  const seen = new Map();
  return out.filter(t => { t.s = t.s.replace(/\s+/g, ' ').trim(); if (!t.s) return false; const k = t.s + '|' + Math.round(t.x * 3) + '|' + Math.round(t.y * 3); if (seen.has(k)) { seen.get(k).bold = true; return false; } seen.set(k, t); return true; });
}

/* Texto suelto del original → texto de la app, exacto: en su línea base, con su giro, color, letra y ancho. */
function exactText(t){
  const w = t.w != null ? t.w : textW(t.s, t.size, t.bold, t.ff);
  const o = {type:'text', x:r2(t.x), y:r2(t.y), s:t.s, size:Math.round(t.size * 1000) / 1000, b:!!t.bold, rot:0, ang:Math.round((t.rot || 0) * 1000) / 1000};
  if (t.c && /^#[0-9a-f]{6}$/i.test(t.c) && t.c.toLowerCase() !== '#000000') o.col = t.c.toLowerCase();
  if (t.ff) o.ff = t.ff;
  if (t.it) o.it = true;
  if (w > 0 && t.s.trim()) { o.fw = Math.round(w * 1000) / 1000; o.fws = t.s; }
  if (t.o != null) o.zo = t.o;
  return o;
}
/* Texto suelto → texto normal de la app (horizontal o vertical hacia arriba): para «Separar» un símbolo hecho en la app. */
function nativeText(t){
  let rot = ((Math.round(t.rot || 0) % 360) + 360) % 360, x = t.x, y = t.y, size = Math.max(1, Math.min(40, t.size));
  const w = t.w != null ? t.w : textW(t.s, size, t.bold);
  const q = Math.round(rot / 90) % 4;
  if (q === 0) return {type:'text', x:r2(x), y:r2(y - 0.98 * size), s:t.s, size:r2(size), b:!!t.bold, rot:0};
  if (q === 3) return {type:'text', x:r2(x - 0.78 * size), y:r2(y), s:t.s, size:r2(size), b:!!t.bold, rot:-90};
  if (q === 2) return {type:'text', x:r2(x - w), y:r2(y + 0.7 * size - 0.98 * size), s:t.s, size:r2(size), b:!!t.bold, rot:0};
  return {type:'text', x:r2(x + 0.7 * size - 0.78 * size), y:r2(y + w), s:t.s, size:r2(size), b:!!t.bold, rot:-90};
}

IMP.convert = function(dr, docName){
  const stats = {sym:0, wire:0, text:0, frame:0, defs:0, img:(dr.notes && dr.notes.img) || 0, cut:!!(dr.notes && dr.notes.cut), cajetin:false};
  const okN = v => typeof v === 'number' && isFinite(v) && Math.abs(v) < 1e6;
  const okIt = it => it && (it.t === 'p' ? Array.isArray(it.pts) && it.pts.length <= 100000 && it.pts.every(q => okN(q[0]) && okN(q[1])) :
    it.t === 'q' ? Array.isArray(it.subs) && it.subs.length && it.subs.length <= 2000 && it.subs.every(sb => sb && Array.isArray(sb.pts) && sb.pts.length >= 2 && sb.pts.length <= 100000 && sb.pts.every(q => okN(q[0]) && okN(q[1]))) :
    it.t === 'i' ? Array.isArray(it.m) && it.m.length === 6 && it.m.every(okN) && typeof it.src === 'string' : okN(it.x) && okN(it.y) && (it.t === 'c' || it.t === 'a' ? okN(it.r) && it.r > 0 : true) && (it.t === 'e' ? okN(it.rx) && okN(it.ry) && it.rx > 0 && it.ry > 0 : true) && (it.t === 'a' ? okN(it.a0) && okN(it.a1) && it.a1 > it.a0 : true)) && (it.w == null || okN(it.w)) && (!it.d || (Array.isArray(it.d) && it.d.every(okN)));
  const okTx = t => t && t.s && okN(t.x) && okN(t.y) && okN(t.size) && t.size > 0 && t.size < 1e4 && (t.rot == null || okN(t.rot)) && (t.ex == null || (okN(t.ex) && okN(t.ey))) && (t.w == null || okN(t.w));
  let items = (dr.items || []).filter(okIt), texts = (dr.texts || []).filter(okTx), blocks = (dr.blocks || []).filter(b => b && Array.isArray(b.items)).map(b => ({name:String(b.name || ''), items:b.items.filter(okIt), texts:(b.texts || []).filter(okTx), attrs:(b.attrs || []).filter(okTx), terms:(b.terms || []).filter(q => Array.isArray(q) && okN(q[0]) && okN(q[1]))})).filter(b => b.items.length || b.texts.length || b.attrs.length);
  let pre = 1;
  if (dr.unitless && texts.length) {
    const a = texts.map(t => t.size).sort((p, q) => p - q), m = a[Math.floor(a.length / 2)];
    const f = m > 0 ? Math.max(0.05, Math.min(20, 2.5 / m)) : 1;
    if (Math.abs(f - 1) > 0.15) { pre = f; const T0 = (x, y) => [x * f, y * f]; items = items.map(it => tfItem(it, T0, f)); texts = texts.map(t => tfText(t, T0, f)); blocks = blocks.map(b => Object.assign({}, b, {items:b.items.map(it => tfItem(it, T0, f)), texts:(b.texts || []).map(t => tfText(t, T0, f)), attrs:(b.attrs || []).map(t => tfText(t, T0, f)), terms:(b.terms || []).map(q => T0(q[0], q[1]).concat([q[2]]))})); }
  }
  /* ---- 1. La hoja: la misma medida que el original, y todo en su sitio exacto (sin escalar) ---- */
  let W0 = dr.W * pre, H0 = dr.H * pre, ex0 = 0, ey0 = 0;
  const page = !!(W0 > 0 && H0 > 0);
  if (!page) {
    /* Sin hoja (DXF, QElectroTech): la del dibujo, con 10 mm de margen; si el dibujo ya trae su marco, sin margen. */
    const b = extents(items, texts, blocks);
    if (!isFinite(b[0])) return null;
    const bw = b[2] - b[0], bh = b[3] - b[1];
    const framed = items.some(it => { const q = itemBB(it); return (it.t === 'p' || it.t === 'q') && q[2] - q[0] >= 0.98 * bw && Math.abs(q[1] - b[1]) < 0.02 * bh + 0.5 && Math.abs(q[3] - b[3]) < 0.02 * bh + 0.5; });
    const mg = framed ? 0 : 10;
    ex0 = b[0] - mg; ey0 = b[1] - mg; W0 = Math.max(20, bw + 2 * mg); H0 = Math.max(20, bh + 2 * mg);
  }
  /* Solo si el plano es enorme (más de 5 m) se reduce, para que quepa en un PDF. */
  const s = Math.max(W0, H0) > 5000 ? 5000 / Math.max(W0, H0) : 1;
  const PW = Math.round(W0 * s * 100) / 100, PH = Math.round(H0 * s * 100) / 100;
  const near = (x, y) => Math.abs(x - y) < 0.6;
  let fmt = 'custom', orient = PW >= PH ? 'l' : 'p';
  if ((near(PW, 297) && near(PH, 210)) || (near(PW, 210) && near(PH, 297))) fmt = 'a4';
  else if ((near(PW, 420) && near(PH, 297)) || (near(PW, 297) && near(PH, 420))) fmt = 'a3';
  const ox = -ex0 * s, oy = -ey0 * s;
  const T = (x, y) => [x * s + ox, y * s + oy];
  items = items.map(it => tfItem(it, T, s));
  texts = texts.map(t => tfText(t, T, s));
  blocks = blocks.map(b => ({name:b.name, items:b.items.filter(okIt).map(it => tfItem(it, T, s)), texts:(b.texts || []).map(t => tfText(t, T, s)), attrs:(b.attrs || []).map(t => tfText(t, T, s)), terms:(b.terms || []).map(q => T(q[0], q[1]).concat([q[2]]))}));
  if (!dr.merged) texts = mergeTexts(texts); else texts.forEach(t => { if (t.w == null) t.w = textW(t.s, t.size, t.bold); });
  /* ---- 2. Limpieza: solo se quita lo que no se ve (trozos vacíos, lo que cae fuera de la hoja, el fondo blanco) ---- */
  const pageBB = [-2, -2, PW + 2, PH + 2], area = PW * PH;
  const white = c => !!c && /^#f[a-f0-9]f[a-f0-9]f[a-f0-9]$/i.test(c) && [1, 3, 5].every(i => parseInt(c.slice(i, i + 2), 16) >= 250);
  const firstO = items.reduce((m, it) => Math.min(m, it.o != null ? it.o : 1e9), 1e9);
  items = items.filter(it => {
    if (it.t === 'p') { if (it.pts.length < 2) return false; let L = 0; for (let i = 1; i < it.pts.length; i++) L += Math.abs(it.pts[i][0] - it.pts[i - 1][0]) + Math.abs(it.pts[i][1] - it.pts[i - 1][1]); if (L < 0.01 && !it.f && it.cap !== 'round' && it.cap !== 'square') return false; }
    const b = itemBB(it); it._bb = b;
    if (!inter(b, pageBB, 0)) return false;
    /* El fondo blanco de toda la hoja, pintado al principio, no hace nada: fuera. */
    if (it.f && white(it.f) && !it.c && (b[2] - b[0]) * (b[3] - b[1]) > area * 0.9 && (it.o == null || it.o - firstO < 5)) return false;
    /* Línea «impresa» como un rectángulo fino relleno (las discontinuas, sobre todo): vuelve a ser una línea,
       con su mismo grosor y sus puntas (redondas si eran redondas). Se ve igual y se edita como línea. */
    if (it.t === 'p' && it.f && it.close && !it.c) {
      const w = b[2] - b[0], h = b[3] - b[1], th = Math.min(w, h), L = Math.max(w, h);
      const rect = !it.curve && it.pts.length <= 5 && it.pts.every(q => (Math.abs(q[0] - b[0]) < 0.01 || Math.abs(q[0] - b[2]) < 0.01) && (Math.abs(q[1] - b[1]) < 0.01 || Math.abs(q[1] - b[3]) < 0.01));
      if (th > 0.01 && th <= 1.2 && L >= 2 * th && (rect || it.curve)) {
        const round = !!it.curve, e = round ? th / 2 : 0, cy = (b[1] + b[3]) / 2, cx = (b[0] + b[2]) / 2;
        const pts = w >= h ? [[b[0] + e, cy], [b[2] - e, cy]] : [[cx, b[1] + e], [cx, b[3] - e]];
        if (Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) > 0.05) { it.pts = pts; it.close = false; it.curve = false; it.c = it.f; it.f = null; it.w = th; it.cap = round ? 'round' : 'butt'; it.join = 'miter'; delete it.rule; it._bb = itemBB(it); }
      }
    }
    return true;
  });
  const med = (() => { const a = texts.map(t => t.size).sort((p, q) => p - q); return a.length ? a[Math.floor(a.length / 2)] : 2.5; })();
  const K = Math.max(0.5, Math.min(1.6, med / 2.5));
  const LSHORT = 2.6 * K, LLEG = 8.5 * K, LWIRE = 10 * K, GAP = 1.5 * K, BIG = 40 * K;

  /* ---- 3. Marco y cajetín del original ---- */
  const els = [], lib = {};
  const segsAll = [];
  items.forEach((it, i) => {
    if (it.t !== 'p' || it.f || !it.c) return;
    const n = it.close ? it.pts.length : it.pts.length - 1;
    for (let j = 0; j < n; j++) { const a = it.pts[j], b = it.pts[(j + 1) % it.pts.length]; const o = Math.abs(a[1] - b[1]) < 0.2 ? 'h' : Math.abs(a[0] - b[0]) < 0.2 ? 'v' : null; if (o) segsAll.push({o, x0:Math.min(a[0], b[0]), x1:Math.max(a[0], b[0]), y0:Math.min(a[1], b[1]), y1:Math.max(a[1], b[1]), i}); }
  });
  let frame = null;
  (() => {
    const E = 0.12 * Math.min(PW, PH) + 8, tol = 0.8;
    const hs = segsAll.filter(q => q.o === 'h'), vs = segsAll.filter(q => q.o === 'v');
    /* Las líneas del marco van casi de lado a lado de la hoja (un recuadro grande de dentro, como el del CGMP, no). */
    const top = hs.filter(q => q.x1 - q.x0 >= 0.8 * PW && q.y0 < E), bot = hs.filter(q => q.x1 - q.x0 >= 0.8 * PW && q.y0 > PH - E);
    const lef = vs.filter(q => q.y1 - q.y0 >= 0.8 * PH && q.x0 < E), rig = vs.filter(q => q.y1 - q.y0 >= 0.8 * PH && q.x0 > PW - E);
    if (!top.length || !bot.length || !lef.length || !rig.length) return;
    const yT = Math.max(...top.map(q => q.y0)), yB = Math.min(...bot.map(q => q.y0)), xL = Math.max(...lef.map(q => q.x0)), xR = Math.min(...rig.map(q => q.x0));
    if (xR - xL < 0.5 * PW || yB - yT < 0.5 * PH) return;
    frame = {inner:[xL, yT, xR, yB], tb:null, lines:new Set([...top, ...bot, ...lef, ...rig].map(q => q.i))};
    const iw = xR - xL, ih = yB - yT;
    let best = 0;
    vs.forEach(v => {
      if (Math.abs(v.y1 - yB) > tol || v.x0 < xL + 0.25 * iw || v.x0 > xR - 5 || v.y1 - v.y0 > 0.6 * ih) return;
      const ty = v.y0;
      if (!hs.some(h => Math.abs(h.y0 - ty) < tol && Math.abs(h.x1 - xR) < tol && h.x0 <= v.x0 + tol)) return;
      const a = (xR - v.x0) * (yB - ty);
      if (a > best && a < 0.45 * iw * ih) { best = a; frame.tb = [v.x0, ty, xR, yB]; }
    });
    hs.forEach(h => {
      if (Math.abs(h.x0 - xL) > tol || Math.abs(h.x1 - xR) > tol || h.y0 < yT + 0.62 * ih || h.y0 > yB - 4) return;
      const a = iw * (yB - h.y0);
      if (a > best && yB - h.y0 < 0.32 * ih) { best = a; frame.tb = [xL, h.y0, xR, yB]; }
    });
  })();
  const inFrame = b => {
    if (!frame) return false;
    const [xL, yT, xR, yB] = frame.inner, t = 0.8;
    if (b[2] <= xL + t || b[0] >= xR - t || b[3] <= yT + t || b[1] >= yB - t) return true;
    if (frame.tb && b[0] >= frame.tb[0] - t && b[1] >= frame.tb[1] - t && b[2] <= frame.tb[2] + t && b[3] <= frame.tb[3] + t) return true;
    return false;
  };
  const frameItems = [], frameTexts = [];
  if (frame) {
    items = items.filter((it, i) => { if (frame.lines.has(i) || inFrame(it._bb)) { frameItems.push(it); return false; } return true; });
    texts = texts.filter(t => { if (inFrame(textBB(t))) { frameTexts.push(t); return false; } return true; });
  }

  /* ---- 4. Piezas: tramos rectos sueltos y formas ---- */
  const atoms = [], bigRects = [];
  const ortho = (a, b) => { const dx = Math.abs(a[0] - b[0]), dy = Math.abs(a[1] - b[1]); return dy <= 0.05 ? 'h' : dx <= 0.05 ? 'v' : null; };
  /* Estilo exacto de una línea: dos tramos solo se juntan si se ven exactamente igual. */
  const stKey = it => [it.c || '', (it.w || 0).toFixed(3), it.d ? it.d.map(v => v.toFixed(3)).join(',') + '/' + (it.dp || 0) : '', it.cap || '', it.join || ''].join('|');
  items.forEach((it, i) => {
    if (it.t === 'p' && !it.close && !it.f && it.c && !it.curve) {
      for (let j = 0; j + 1 < it.pts.length; j++) {
        const a = it.pts[j], b = it.pts[j + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len < 0.02) continue;
        const o = ortho(a, b);
        let A = a, B = b;
        if (o === 'h') { const y = (a[1] + b[1]) / 2; A = [Math.min(a[0], b[0]), y]; B = [Math.max(a[0], b[0]), y]; }
        else if (o === 'v') { const x = (a[0] + b[0]) / 2; A = [x, Math.min(a[1], b[1])]; B = [x, Math.max(a[1], b[1])]; }
        atoms.push({k:'s', a:A, b:B, o, len, bb:[Math.min(A[0], B[0]), Math.min(A[1], B[1]), Math.max(A[0], B[0]), Math.max(A[1], B[1])], it, i, j, st:stKey(it)});
      }
    } else atoms.push({k:'f', it, i, bb:it._bb});
  });
  /* Uniones del original: donde acaba una línea y hay al menos otras dos ramas. Se apuntan antes de juntar tramos,
     porque después una unión en cruz se vería igual que dos cables que solo se cruzan. */
  const uni = [];
  (() => {
    const L = atoms.filter(a => a.k === 's' && a.o && a.len >= 0.3); if (L.length > 60000) return;
    const G = Grid(5), seen = new Set(); L.forEach(a => G.add([a.bb[0] - 0.1, a.bb[1] - 0.1, a.bb[2] + 0.1, a.bb[3] + 0.1], a));
    L.forEach(a => [a.a, a.b].forEach(p => {
      const k = Math.round(p[0] * 10) + ',' + Math.round(p[1] * 10); if (seen.has(k) || uni.length >= 4000) return; seen.add(k);
      let n = 0, h = 0, v = 0; const hit = new Set();
      G.near([p[0] - 0.1, p[1] - 0.1, p[0] + 0.1, p[1] + 0.1], b => { if (hit.has(b) || segD(p, b.a, b.b) > 0.12) return; hit.add(b); const e = Math.hypot(p[0] - b.a[0], p[1] - b.a[1]) < 0.15 || Math.hypot(p[0] - b.b[0], p[1] - b.b[1]) < 0.15; n += e ? 1 : 2; if (b.o === 'h') h++; else v++; });
      if (n >= 3 && h && v) uni.push([r2(p[0]), r2(p[1])]);
    }));
  })();
  /* Tramos rectos seguidos en la misma línea (mismo trazo, sin nada más en la unión) se juntan en uno. */
  (() => {
    const ends = new Map(), key = p => Math.round(p[0] * 20) + ',' + Math.round(p[1] * 20);
    atoms.forEach((a, n) => { if (a.k !== 's' || !a.o) return; [a.a, a.b].forEach(p => { const k = key(p); let l = ends.get(k); if (!l) ends.set(k, l = []); l.push(n); }); });
    const dead = new Set();
    for (const [, l] of ends) {
      if (l.length !== 2) continue;
      let p = atoms[l[0]], q = atoms[l[1]];
      while (p.merged) p = p.merged; while (q.merged) q = q.merged;
      if (p === q || p.o !== q.o || p.st !== q.st || p.it.d || q.it.d) continue;
      const A = p.o === 'h' ? [Math.min(p.a[0], q.a[0]), p.a[1]] : [p.a[0], Math.min(p.a[1], q.a[1])];
      const B = p.o === 'h' ? [Math.max(p.b[0], q.b[0]), p.a[1]] : [p.a[0], Math.max(p.b[1], q.b[1])];
      p.a = A; p.b = B; p.len = Math.hypot(B[0] - A[0], B[1] - A[1]); p.bb = [Math.min(A[0], B[0]), Math.min(A[1], B[1]), Math.max(A[0], B[0]), Math.max(A[1], B[1])];
      p.parts = (p.parts || [[p.i, p.j]]).concat(q.parts || [[q.i, q.j]]);
      q.merged = p; dead.add(q);
    }
    if (dead.size) { const keep = atoms.filter(a => !dead.has(a)); atoms.length = 0; keep.forEach(a => atoms.push(a)); }
  })();
  /* Líneas discontinuas que el PDF trae troceadas (cada trazo suelto): se juntan otra vez en una sola línea discontinua. */
  (() => {
    const G = new Map();
    atoms.forEach(a => { if (a.k !== 's' || !a.o || a.len > 6 * K || a.it.d) return; const k = a.o + '|' + Math.round((a.o === 'h' ? a.a[1] : a.a[0]) * 100) + '|' + a.st; let l = G.get(k); if (!l) G.set(k, l = []); l.push(a); });
    const dead = new Set();
    for (const l of G.values()) {
      if (l.length < 4) continue;
      const h = l[0].o === 'h';
      l.sort((p, q) => h ? p.a[0] - q.a[0] : p.a[1] - q.a[1]);
      let run = [l[0]];
      const flush = () => {
        if (run.length < 4) return;
        const lens = run.map(a => a.len), gaps = [];
        for (let i = 1; i < run.length; i++) gaps.push(h ? run[i].a[0] - run[i - 1].b[0] : run[i].a[1] - run[i - 1].b[1]);
        const ml = lens.reduce((x, v) => x + v, 0) / lens.length, mg = gaps.reduce((x, v) => x + v, 0) / gaps.length;
        /* Solo si los trazos son todos iguales y van igual de separados: la línea discontinua sale exactamente igual. */
        const L0 = lens[0], G0 = gaps[0];
        if (!lens.slice(0, -1).every(v => Math.abs(v - L0) < 0.03) || lens[lens.length - 1] > L0 + 0.03 || !gaps.every(g => Math.abs(g - G0) < 0.03)) return;
        const f = run[0], A = f.a.slice(), B = run[run.length - 1].b.slice();
        f.a = A; f.b = B; f.len = Math.hypot(B[0] - A[0], B[1] - A[1]); f.bb = [Math.min(A[0], B[0]), Math.min(A[1], B[1]), Math.max(A[0], B[0]), Math.max(A[1], B[1])];
        f.dashed = [Math.round(ml * 1000) / 1000, Math.round(mg * 1000) / 1000]; f.st = f.st + '|d' + f.dashed.join(','); f.parts = run.map(a => [a.i, a.j]);
        f.ov = {d:f.dashed, dp:0, o:Math.min(...run.map(a => a.it.o != null ? a.it.o : 1e9))};
        run.slice(1).forEach(a => dead.add(a));
      };
      for (let i = 1; i < l.length; i++) {
        const prev = run[run.length - 1], gap = h ? l[i].a[0] - prev.b[0] : l[i].a[1] - prev.b[1];
        if (gap > 0.1 && gap < 3.5 * K) run.push(l[i]); else { flush(); run = [l[i]]; }
      }
      flush();
    }
    if (dead.size) { const keep = atoms.filter(a => !dead.has(a)); atoms.length = 0; keep.forEach(a => atoms.push(a)); }
    /* Recuadro grande discontinuo hecho con cuatro líneas (el contorno de un cuadro): pasa a ser un recuadro de la app. */
  })();
  /* Rectángulos dibujados con cuatro líneas sueltas: son una caja (un símbolo), no cuatro cables. */
  (() => {
    const H = new Map(), key = (a, b, c) => Math.round(a * 10) + ',' + Math.round(b * 10) + ',' + Math.round(c * 10);
    atoms.forEach(a => { if (a.k === 's' && a.o === 'v' && a.len < BIG) H.set(key(a.a[0], a.a[1], a.b[1]), a); });
    const used = new Set(), HZ = new Map(), hk = (a, b) => Math.round(a * 10) + ',' + Math.round(b * 10);
    atoms.forEach(a => { if (a.k === 's' && a.o === 'h' && a.len < BIG) { const k = hk(a.a[0], a.b[0]); let l = HZ.get(k); if (!l) HZ.set(k, l = []); if (l.length < 400) l.push(a); } });
    atoms.forEach(h => {
      if (h.k !== 's' || h.o !== 'h' || h.len >= BIG || used.has(h)) return;
      const y = h.a[1], x0 = h.a[0], x1 = h.b[0];
      (HZ.get(hk(x0, x1)) || []).forEach(h2 => {
        if (h2 === h || used.has(h) || used.has(h2) || h2.a[1] <= y + 0.3 || h2.a[1] - y > BIG) return;
        if (Math.abs(h2.a[0] - x0) > 0.06 || Math.abs(h2.b[0] - x1) > 0.06) return;
        const v1 = H.get(key(x0, y, h2.a[1])), v2 = H.get(key(x1, y, h2.a[1]));
        if (!v1 || !v2 || used.has(v1) || used.has(v2)) return;
        [h, h2, v1, v2].forEach(a => { used.add(a); a.box = true; });
      });
    });
    used.forEach(a => { a.k = 'f'; a.boxSeg = true; });
  })();

  /* ---- 5. Qué es dibujo de símbolo (semilla) y qué puede ser cable ---- */
  const wires = [], frames = [], alone = [], ticks = [];
  const seeds = [], cands = [];
  atoms.forEach(a => {
    if (a.k === 'f') {
      const b = a.bb, w = b[2] - b[0], h = b[3] - b[1], it = a.it;
      /* Lo grande (un recuadro, un armario…) va como pieza aparte, tal cual. */
      if (Math.hypot(w, h) > BIG * 1.15 || it.t === 'i') { alone.push(a); return; }
      seeds.push(a); return;
    }
    if (!a.o) { if (a.len > 12 * K) wires.push(a); else seeds.push(a); return; }
    if (a.len < LSHORT) seeds.push(a); else cands.push(a);
  });
  /* Grano de los cables posibles, para buscar rápido */
  const cg = Grid(6); cands.forEach((a, n) => cg.add([a.bb[0] - 0.5, a.bb[1] - 0.5, a.bb[2] + 0.5, a.bb[3] + 0.5], a));
  const onCand = (p, self, tol) => { let hit = false; cg.near([p[0] - tol, p[1] - tol, p[0] + tol, p[1] + tol], a => { if (!hit && a !== self && !a.gone && segD(p, a.a, a.b) <= tol) hit = true; }); return hit; };
  /* Los puntos de unión y las rayitas del original se quedan como están dibujados (los cables importados no ponen puntos solos). */
  /* Grano de las semillas */
  const sg = Grid(6); seeds.forEach(a => sg.add(a.bb, a));
  const touchSeed = (p, tol) => { let hit = false; sg.near([p[0] - tol, p[1] - tol, p[0] + tol, p[1] + tol], a => { if (!hit && inside(p, a.bb, tol)) hit = true; }); return hit; };
  /* Tramos cortos: son cable si unen cosas por los dos lados; si tienen un extremo suelto, son parte de un dibujo. */
  cands.forEach(c => {
    if (c.len >= LWIRE) { c.wire = true; return; }
    const ca = onCand(c.a, c, 0.3), cb = onCand(c.b, c, 0.3);
    const sa = ca || touchSeed(c.a, 0.3), sb = cb || touchSeed(c.b, 0.3);
    c.wire = sa && sb && (ca || cb);
  });
  cands.forEach(c => { if (!c.wire) { seeds.push(c); sg.add(c.bb, c); } });
  let wc = cands.filter(c => c.wire);

  /* ---- 6. Agrupar las semillas que están juntas: cada grupo es un símbolo ---- */
  const uf = UF(seeds.length);
  seeds.forEach((a, n) => { a.n = n; });
  const g2 = Grid(4);
  seeds.forEach(a => g2.add([a.bb[0] - GAP / 2, a.bb[1] - GAP / 2, a.bb[2] + GAP / 2, a.bb[3] + GAP / 2], a));
  for (const cell of g2.cells()) {
    if (cell.length > 160) { for (let i = 1; i < cell.length; i++) uf.u(cell[0].n, cell[i].n); continue; }
    for (let i = 0; i < cell.length; i++) for (let j = i + 1; j < cell.length; j++) if (inter(cell[i].bb, cell[j].bb, GAP)) uf.u(cell[i].n, cell[j].n);
  }
  let clusters = new Map();
  seeds.forEach(a => { const r = uf.f(a.n); let c = clusters.get(r); if (!c) clusters.set(r, c = {atoms:[], bb:BB(), texts:[], terms:[]}); c.atoms.push(a); bbJoin(c.bb, a.bb); });
  clusters = [...clusters.values()];
  /* Bloques del original (DXF/SVG): ya vienen agrupados y con nombre. */
  blocks.forEach(b => {
    const c = {atoms:[], bb:BB(), texts:[], terms:b.terms.slice(), name:b.name, fixed:true};
    b.items.forEach(it => { const bb = itemBB(it); c.atoms.push({k:'f', it, bb}); bbJoin(c.bb, bb); });
    (b.attrs || []).concat(b.texts || []).forEach(t => { if (t.s && String(t.s).trim()) { c.texts.push(t); } });
    if (isFinite(c.bb[0]) || c.texts.length) { if (!isFinite(c.bb[0])) c.texts.forEach(t => bbJoin(c.bb, textBB(t))); clusters.push(c); }
  });
  /* Patas de los símbolos: un tramo corto que sale de un símbolo y no llega a nada, es del símbolo. */
  for (let pass = 0; pass < 2; pass++) {
    const cgrid = Grid(8); clusters.forEach(c => cgrid.add([c.bb[0] - 0.5, c.bb[1] - 0.5, c.bb[2] + 0.5, c.bb[3] + 0.5], c));
    wc.forEach(w => {
      if (w.gone) return;
      const T = []; cgrid.near(w.bb, c => { if (inter(c.bb, w.bb, 0.5)) T.push(c); });
      if (!T.length) return;
      const inC = T.find(c => !c.fixed && w.bb[0] >= c.bb[0] - 0.4 && w.bb[1] >= c.bb[1] - 0.4 && w.bb[2] <= c.bb[2] + 0.4 && w.bb[3] <= c.bb[3] + 0.4);
      let tgt = inC || null;
      if (!tgt && T.length === 1 && !T[0].fixed && w.len < LLEG) {
        const c = T[0];
        const out = [w.a, w.b].filter(p => !inside(p, c.bb, 0.5));
        if (out.every(p => !onCand(p, w, 0.3))) tgt = c;
      }
      if (tgt) { w.gone = true; tgt.atoms.push(w); bbJoin(tgt.bb, w.bb); }
    });
    wc = wc.filter(w => !w.gone);
  }
  /* Grupitos de tramos cortos que solo unen dibujos muy juntos (la palanca de un diferencial, el enlace entre
     un contacto y su bobina…) y no llegan a ningún otro sitio: son parte del símbolo, no cables. */
  (() => {
    const cgrid = Grid(8); clusters.forEach(c => cgrid.add([c.bb[0] - 0.5, c.bb[1] - 0.5, c.bb[2] + 0.5, c.bb[3] + 0.5], c));
    const wg = Grid(6); wc.forEach((w, n) => { w.n2 = n; wg.add([w.bb[0] - 0.4, w.bb[1] - 0.4, w.bb[2] + 0.4, w.bb[3] + 0.4], w); });
    const uw = UF(wc.length), touch = (p, self) => { const o = []; wg.near([p[0] - 0.3, p[1] - 0.3, p[0] + 0.3, p[1] + 0.3], w => { if (w !== self && segD(p, w.a, w.b) <= 0.3) o.push(w); }); return o; };
    const endInfo = new Map();
    wc.forEach(w => { const ea = touch(w.a, w), eb = touch(w.b, w); ea.concat(eb).forEach(o => uw.u(w.n2, o.n2)); endInfo.set(w, [ea.length, eb.length]); });
    /* también cuenta si otro tramo acaba sobre este (una T) */
    const comps = new Map(); wc.forEach(w => { const r = uw.f(w.n2); let c = comps.get(r); if (!c) comps.set(r, c = []); c.push(w); });
    const clAt = p => { let f = null, bd = 1e9; cgrid.near([p[0], p[1], p[0], p[1]], c => { if (c.fixed || !inside(p, c.bb, 0.5)) return; const d = rdist([p[0], p[1], p[0], p[1]], c.bb); if (d < bd) { bd = d; f = c; } }); return f; };
    const root = c => { while (c.into) c = c.into; return c; };
    for (const comp of comps.values()) {
      if (comp.length > 6) continue;
      let total = 0, maxL = 0, free = 0; const cl = new Set();
      comp.forEach(w => { total += w.len; maxL = Math.max(maxL, w.len); const [na, nb] = endInfo.get(w); [[w.a, na], [w.b, nb]].forEach(([p, n]) => { const c = clAt(p); if (c) cl.add(root(c)); else if (!n) free++; }); });
      if (!cl.size || free || maxL >= LLEG || total > 2.2 * LLEG) continue;
      const L = [...cl];
      if (L.length > 1 && !L.every(x => L.every(y => x === y || rdist(x.bb, y.bb) <= 3 * K))) continue;
      const A = L[0];
      L.slice(1).forEach(B => { B.atoms.forEach(a => A.atoms.push(a)); bbJoin(A.bb, B.bb); B.atoms = []; B.dead = true; B.into = A; });
      comp.forEach(w => { w.gone = true; A.atoms.push(w); bbJoin(A.bb, w.bb); });
    }
    clusters = clusters.filter(c => !c.dead);
    wc = wc.filter(w => !w.gone);
  })();

  /* ---- 7. Cables: se juntan los tramos en la misma línea y se encadenan en las esquinas ---- */
  let W = [];
  (() => {
    const groups = new Map();
    wc.forEach(w => { const k = w.o + '|' + (w.o === 'h' ? Math.round(w.a[1] * 20) : Math.round(w.a[0] * 20)) + '|' + w.st; let g = groups.get(k); if (!g) groups.set(k, g = []); g.push(w); });
    for (const g of groups.values()) {
      const h = g[0].o === 'h';
      g.sort((p, q) => h ? p.a[0] - q.a[0] : p.a[1] - q.a[1]);
      let cur = null;
      /* Las discontinuas no se juntan con otras (sus trazos cambiarían de sitio). */
      const dashed = !!(g[0].ov || g[0].it.d);
      g.forEach(w => {
        const s0 = h ? w.a[0] : w.a[1], s1 = h ? w.b[0] : w.b[1], wo = w.ov && w.ov.o != null ? w.ov.o : w.it.o;
        if (cur && !dashed && s0 <= cur.e + 0.02) { cur.e = Math.max(cur.e, s1); if (wo != null && (cur.zo == null || wo < cur.zo)) cur.zo = wo; return; }
        if (cur) W.push(cur);
        cur = {o:w.o, c:h ? w.a[1] : w.a[0], s:s0, e:s1, st:w.st, it:w.it, ov:w.ov, zo:wo};
      });
      if (cur) W.push(cur);
    }
    W = W.map(w => ({pts:w.o === 'h' ? [[w.s, w.c], [w.e, w.c]] : [[w.c, w.s], [w.c, w.e]], st:w.st, it:w.it, ov:w.ov, zo:w.zo}));
    wires.forEach(a => W.push({pts:[a.a, a.b], st:a.st, it:a.it, ov:a.ov, zo:a.it.o}));
  })();
  /* Bornes: donde la punta de un cable toca un símbolo */
  const cg2 = Grid(8); clusters.forEach(c => cg2.add([c.bb[0] - 0.6, c.bb[1] - 0.6, c.bb[2] + 0.6, c.bb[3] + 0.6], c));
  const contactAt = p => { let best = null, bd = 1e9; cg2.near([p[0], p[1], p[0], p[1]], c => { if (!inside(p, c.bb, 0.5)) return; const d = rdist([p[0], p[1], p[0], p[1]], c.bb); if (d < bd) { bd = d; best = c; } }); return best; };
  const dirOf = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1]; return Math.abs(dy) >= Math.abs(dx) ? (dy < 0 ? 'n' : 's') : (dx < 0 ? 'w' : 'e'); };
  const nodeKey = p => Math.round(p[0] * 20) + ',' + Math.round(p[1] * 20);
  const contact = new Map();
  W.forEach(w => {
    [[w.pts[0], w.pts[1]], [w.pts[w.pts.length - 1], w.pts[w.pts.length - 2]]].forEach(([p, q]) => {
      const c = contactAt(p); if (!c) return;
      contact.set(nodeKey(p), true);
      const d = dirOf(p, q);
      if (!c.terms.some(t => Math.abs(t[0] - p[0]) < 0.1 && Math.abs(t[1] - p[1]) < 0.1)) c.terms.push([p[0], p[1], d]);
    });
  });
  /* Encadenar: en una esquina donde solo se juntan dos cables iguales, pasan a ser un solo cable con codo. */
  (() => {
    const wg = Grid(8); W.forEach(w => wg.add(BB().map((v, i) => i < 2 ? Math.min(...w.pts.map(q => q[i])) : Math.max(...w.pts.map(q => q[i - 2]))), w));
    const tee = p => { let hit = false; wg.near([p[0] - 0.1, p[1] - 0.1, p[0] + 0.1, p[1] + 0.1], w => { if (hit) return; for (let i = 0; i + 1 < w.pts.length; i++) { const a = w.pts[i], b = w.pts[i + 1]; if (segD(p, a, b) < 0.06 && Math.hypot(p[0] - a[0], p[1] - a[1]) > 0.06 && Math.hypot(p[0] - b[0], p[1] - b[1]) > 0.06) { hit = true; return; } } }); return hit; };
    const ends = new Map();
    W.forEach(w => { [0, 1].forEach(e => { const p = e ? w.pts[w.pts.length - 1] : w.pts[0], k = nodeKey(p); let l = ends.get(k); if (!l) ends.set(k, l = []); l.push([w, e]); }); });
    const next = new Map();
    for (const [k, l] of ends) {
      /* Solo se encadenan si el codo se ve igual (puntas y esquinas redondas, sin discontinuo). */
      if (l.length !== 2 || contact.has(k) || l[0][0] === l[1][0] || l[0][0].st !== l[1][0].st) continue;
      const it0 = l[0][0].it; if (it0.cap !== 'round' || it0.join !== 'round' || it0.d || l[0][0].ov || l[1][0].ov) continue;
      const p = l[0][1] ? l[0][0].pts[l[0][0].pts.length - 1] : l[0][0].pts[0];
      if (tee(p)) continue;
      next.set(l[0][0], (next.get(l[0][0]) || []).concat([[l[0][1], l[1][0], l[1][1]]]));
      next.set(l[1][0], (next.get(l[1][0]) || []).concat([[l[1][1], l[0][0], l[0][1]]]));
    }
    const done = new Set(), out = [];
    W.forEach(w => {
      if (done.has(w)) return;
      /* Ir al principio de la cadena */
      let start = w, startEnd = 0, guard = 0;
      for (;;) { const lk = (next.get(start) || []).find(x => x[0] === startEnd); if (!lk || lk[1] === w || guard++ > 500) break; const nw = lk[1]; startEnd = 1 - lk[2]; start = nw; if (start === w) break; }
      let pts = [], cur = start, ce = startEnd; guard = 0;
      while (cur && !done.has(cur) && guard++ < 500) {
        done.add(cur);
        const seq = ce === 0 ? cur.pts : cur.pts.slice().reverse();
        pts = pts.length ? pts.concat(seq.slice(1)) : seq.slice();
        const lk = (next.get(cur) || []).find(x => x[0] === 1 - ce);
        if (!lk || done.has(lk[1])) break;
        cur = lk[1]; ce = lk[2];
      }
      out.push({pts, st:start.st, it:start.it, ov:start.ov, zo:start.zo});
    });
    W = out;
  })();

  /* ---- 8. Textos: los que están pegados a un símbolo pasan a ser textos de ese símbolo ---- */
  const tg = Grid(10); clusters.forEach(c => tg.add(c.bb, c));
  const wg2 = Grid(8); W.forEach(w => { for (let i = 0; i + 1 < w.pts.length; i++) { const a = w.pts[i], b = w.pts[i + 1]; wg2.add([Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])], [a, b]); } });
  const free = [];
  texts.forEach(t => {
    const b = textBB(t), D = 1.4 * t.size + 1.0;
    if (t.s.length > 28) { free.push(t); return; }
    let best = null, bd = 1e9;
    tg.near([b[0] - D, b[1] - D, b[2] + D, b[3] + D], c => { const d = rdist(b, c.bb); if (d <= D && d < bd) { bd = d; best = c; } });
    if (!best) { free.push(t); return; }
    if (bd > 0) { let dw = 1e9; wg2.near([b[0] - D, b[1] - D, b[2] + D, b[3] + D], s => { dw = Math.min(dw, rdist(b, [Math.min(s[0][0], s[1][0]), Math.min(s[0][1], s[1][1]), Math.max(s[0][0], s[1][0]), Math.max(s[0][1], s[1][1])])); }); if (dw < bd * 0.8) { free.push(t); return; } }
    if (best.texts.length >= 14) { free.push(t); return; }
    best.texts.push(t);
  });

  /* ---- 9. Crear los símbolos (los iguales comparten dibujo), con sus piezas en el orden del original ---- */
  let nImp = 0;
  const byKey = new Map();
  const ordOf = a => a.ov && a.ov.o != null ? a.ov.o : a.it && a.it.o != null ? a.it.o : 1e9;
  const mkSym = (c, name, bg) => {
    const gb = BB(); c.atoms.forEach(a => bbJoin(gb, a.bb)); if (!isFinite(gb[0])) c.texts.forEach(t => bbJoin(gb, textBB(t)));
    if (!isFinite(gb[0])) return;
    const ox = (gb[0] + gb[2]) / 2, oy = (gb[1] + gb[3]) / 2;
    const parts = [];
    const segRuns = new Map();
    c.atoms.forEach(a => {
      if (a.k === 's') {
        if (a.parts || a.box) { parts.push([ordOf(a), a.j || 0, itemToDef(Object.assign({}, a.it, {t:'p', pts:[a.a, a.b], close:false, f:null}, a.dashed ? {d:a.dashed, dp:0} : {}), ox, oy)]); return; }
        let l = segRuns.get(a.it); if (!l) segRuns.set(a.it, l = []); l.push(a); return;
      }
      if (a.boxSeg) { parts.push([ordOf(a), a.j || 0, itemToDef(Object.assign({}, a.it, {t:'p', pts:[a.a, a.b], close:false, f:null}), ox, oy)]); return; }
      const d = itemToDef(a.it, ox, oy); if (d) parts.push([ordOf(a), 0, d]);
    });
    for (const [it, l] of segRuns) {
      l.sort((p, q) => p.j - q.j);
      let run = [l[0]];
      const flush = () => { const pts = [it.pts[run[0].j]]; run.forEach(a => pts.push(it.pts[a.j + 1])); parts.push([it.o != null ? it.o : 1e9, run[0].j, itemToDef(Object.assign({}, it, {pts, close:false}), ox, oy)]); };
      for (let i = 1; i < l.length; i++) { if (l[i].j === run[run.length - 1].j + 1) run.push(l[i]); else { flush(); run = [l[i]]; } }
      flush();
    }
    parts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    const g = parts.map(x => x[2]).filter(Boolean);
    c.texts.sort((p, q) => (Math.round(p.y) - Math.round(q.y)) || (p.x - q.x));
    const used = new Set();
    const sl = c.texts.map(t => Object.assign({x:t.x - ox, y:t.y - oy, z:t.size, r:t.rot || 0, b:t.bold ? 1 : 0, c:t.c && t.c.toLowerCase() !== '#000000' ? t.c : '', l:slotLabel(t.s, used), d:t.s},
      t.w > 0 ? {fw:t.w} : {}, t.ff ? {ff:t.ff} : {}));
    const tm = c.terms.map(q => [q[0] - ox, q[1] - oy, q[2]]);
    const def = cleanDef({n:'x', g, s:sl, t:tm, bg});
    if (!def) return;
    let k = defKey(def);
    let ent = byKey.get(k);
    if (!ent) {
      def.n = name || (c.name ? String(c.name).replace(/^\*+/, '').replace(/[_$]+/g, ' ').trim().slice(0, 50) : '') || 'Símbolo importado ' + (++nImp);
      ent = {k, def}; byKey.set(k, ent);
    } else {
      def.t.forEach(q => { if (!ent.def.t.some(o => Math.abs(o[0] - q[0]) < 0.06 && Math.abs(o[1] - q[1]) < 0.06)) ent.def.t.push(q); });
    }
    /* Cada símbolo con sus textos (y con el ancho de cada texto como en el original, aunque sean distintos entre iguales) */
    const p = {}; c.texts.forEach((t, i) => { p['t' + i] = t.s; if (t.w > 0) { p['f' + i] = String(Math.round(t.w * 1000) / 1000); p['o' + i] = t.s; } });
    const zo = Math.min(parts.length ? parts[0][0] : 1e9, ...c.texts.map(t => t.o != null ? t.o : 1e9));
    const el = {type:'sym', k, x:ox, y:oy, r:0, p};
    if (zo < 1e6) el.zo = zo;
    els.push(el);
    stats.sym++;
  };
  clusters.forEach(c => mkSym(c, null, 0));
  alone.forEach(a => mkSym({atoms:[a], bb:a.bb, texts:[], terms:[]}, null, 0));
  if (frameItems.length || frameTexts.length) {
    const c = {atoms:frameItems.map(it => ({k:'f', it, bb:it._bb})), bb:BB(), texts:frameTexts.slice(0, 90), terms:[]};
    frameTexts.slice(90).forEach(t => free.push(t));
    mkSym(c, 'Marco y cajetín del archivo', 1);
    stats.sym--; stats.cajetin = true;
  }
  for (const {k, def} of byKey.values()) { def.bb = defBB(def.g, def.s.map(x => Object.assign({}, x, {d:(x.d || '') + 'MM'})), def.t); lib[k] = def; register(k, def); stats.defs++; }
  /* ---- 10. Cables y textos, con su aspecto exacto ---- */
  W.forEach(w => {
    const it = w.it, ov = w.ov || {};
    const d = ov.d || it.d || null;
    const el = {type:'wire', pts:w.pts.map(q => [r2(q[0]), r2(q[1])]), k:'linea', n:'', txt:'', col:/^#[0-9a-f]{6}$/i.test(it.c || '') ? it.c.toLowerCase() : '#000000',
      lw:Math.round((it.w || 0.1) * 1000) / 1000, cap:it.cap || 'butt', join:it.join || 'miter', nd:1};
    if (d) { el.dash = d.map(v => Math.round(v * 1000) / 1000); const dp = ov.d ? 0 : it.dp; if (dp) el.dp = Math.round(dp * 1000) / 1000; }
    const zo = w.zo != null ? w.zo : it.o; if (zo != null && zo < 1e6) el.zo = zo;
    els.push(el); stats.wire++;
  });
  free.forEach(t => { els.push(exactText(t)); stats.text++; });
  const today = (() => { const d = new Date(), p = v => String(v).padStart(2, '0'); return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear(); })();
  /* Hoja exacta del original, sin el marco ni el cajetín de la app (el original trae los suyos) */
  const pg = {fmt, orient, cajetin:false, marco:false};
  if (fmt === 'custom') { pg.w = PW; pg.h = PH; }
  return {doc:{app:'unifilar', v:1, name:String(docName || 'Plano importado').slice(0, 120), page:pg, uni, shx:(dr.shx || []).map(t => { const p = T(t[1], t[2]); return [t[0], r2(p[0]), r2(p[1]), r2(t[3] * s), r2(t[4] * s), t[5]]; }),
    info:{titulo:'', emplazamiento:'', titular:'', autor:'', fecha:today, plano:'', escala:'S/E', hoja:'1/1'}, els, lib}, stats};
};
IMP._mergeTexts = mergeTexts;
IMP.nativeText = nativeText;
IMP.exactText = exactText;
IMP.slotLabel = slotLabel;
IMP.wireKey = wireKey;
IMP._textBB = textBB;
})();

