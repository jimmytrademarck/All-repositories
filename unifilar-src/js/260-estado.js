/* ---------- Estado ---------- */
let doc = null;
let sel = new Set();
let tool = 'sel', placeKind = null, placeRot = 0;
let sim = false; const simAct = new Set(), simPress = new Set();
let simOut = {}, simT = {}, simLatch = {}, simPrevE = {}, simWake = 0, simBi = {};
let multi = false;
let wireKind = 'linea', wireDraft = null, hoverPt = null, wirePal = false;
let view = {x:-10, y:-10, s:3};
let undoS = [], redoS = [], lastSnap = '', undoChars = 0;
let clip = null, pasteN = 0;
let act = null;
const ptrs = new Map();
const byId = id => doc.els.find(e => e.id === id);
/* La selección solo puede tener lo que sigue en el plano (por si algo se quitó por otro camino). */
function cleanSel(){
  if (!sel.size || !doc) return;
  const ids = new Set(doc.els.map(e => e.id));
  for (const id of [...sel]) if (!ids.has(id)) sel.delete(id);
}

/* ---------- Deshacer y guardar ---------- */
const snapOf = () => JSON.stringify({els:doc.els, page:doc.page, info:doc.info, name:doc.name, calc:doc.calc});
let saveT = 0, commitT = 0;
function pruneWires(){
  /* Un texto vacío que ya no está seleccionado no sirve: se quita. */
  if (doc.els.some(e => e.type === 'text' && !String(e.s == null ? '' : e.s).trim() && !sel.has(e.id) && !(ed && ed.id === e.id))) doc.els = doc.els.filter(e => e.type !== 'text' || String(e.s == null ? '' : e.s).trim() || sel.has(e.id) || (ed && ed.id === e.id));
  const bad = doc.els.filter(e => e.type === 'wire' && (!Array.isArray(e.pts) || simplify(e.pts).length < 2));
  if (!bad.length) return;
  const ids = new Set(bad.map(e => e.id));
  doc.els = doc.els.filter(e => !ids.has(e.id));
  ids.forEach(id => sel.delete(id));
}
function commit(){
  clearTimeout(commitT);
  if (!doc) return;
  tcache = null;
  pruneWires();
  const now = snapOf();
  if (now === lastSnap) return;
  undoS.push(lastSnap); undoChars += lastSnap.length;
  /* Una sesión larga no debe llenar la memoria del iPad: como mucho 150 pasos y unos 12 millones de caracteres. */
  while (undoS.length > 150 || (undoChars > 12e6 && undoS.length > 10)) undoChars -= undoS.shift().length;
  redoS = []; lastSnap = now;
  doc.updated = Date.now();
  try { annoCommit(); } catch (e) {}
  scheduleSave(); updateUndo();
}
const commitSoon = () => { clearTimeout(commitT); commitT = setTimeout(commit, 700); };
function scheduleSave(){
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    /* Guardar lleva unos milisegundos en planos grandes: si se está dibujando, se espera a que se suelte. */
    if (act) { scheduleSave(); return; }
    const ok = Store.save(doc);
    const s = $('#docsave');
    s.textContent = ok ? 'Guardado en ' + DEVN : 'No se pudo guardar: falta espacio';
    s.style.color = ok ? '' : 'var(--ko)';
    if (!ok) toast('No queda espacio para guardar. Exporta el archivo del esquema y borra esquemas viejos.', 7000);
  }, 400);
}
function restore(snap){
  if (ed) { ed = null; ied.hidden = true; $('#ied-tip').hidden = true; }
  const o = JSON.parse(snap);
  doc.els = o.els; doc.page = o.page; doc.info = o.info; doc.name = o.name; if (o.calc) doc.calc = o.calc; else delete doc.calc;
  sel = new Set([...sel].filter(id => byId(id)));
  doc.updated = Date.now(); scheduleSave();
  renderAll(); renderProps(); updateUndo();
}
function undo(){ commit(); if (!undoS.length) return; redoS.push(lastSnap); lastSnap = undoS.pop(); undoChars -= lastSnap.length; restore(lastSnap); }
function redo(){ if (!redoS.length) return; undoS.push(lastSnap); undoChars += lastSnap.length; lastSnap = redoS.pop(); restore(lastSnap); }
function updateUndo(){ $('#b-undo').disabled = !undoS.length; $('#b-redo').disabled = !redoS.length; }

/* ---------- Vista: zoom y desplazamiento ---------- */
/* light: durante un gesto (ampliar o mover la hoja) solo se cambia el encuadre; la capa de selección se rehace al soltar. */
let svgW = 0, svgH = 0;
/* Ampliar y mover con los dedos: mientras dura el gesto, la hoja ya dibujada se escala y se desplaza como una imagen
   (lo hace la tarjeta gráfica, sin volver a dibujar cientos de símbolos en cada movimiento). Al soltar se dibuja
   una sola vez con el encuadre final, nítida. */
let vg = null;
function vgStart(){ if (vg) return; vg = {x:view.x, y:view.y, s:view.s}; svg.classList.add('vgest'); }
function vgSet(){
  if (!vg) { applyView(true); return; }
  svg.style.transform = `translate(${(vg.x - view.x) * view.s}px,${(vg.y - view.y) * view.s}px) scale(${view.s / vg.s})`;
  const zl = Math.round(view.s / MM * 100) + ' %', z = $('#z-fit'); if (z.textContent !== zl) z.textContent = zl;
}
function vgEnd(){ if (!vg) return; vg = null; svg.style.transform = ''; svg.classList.remove('vgest'); applyView(); }
function applyView(light){
  if (!doc) return;
  if (vg) { vgSet(); return; }
  if (!light || !svgW) { const r = stage.getBoundingClientRect(); svgW = r.width; svgH = r.height; }
  if (!svgW) return;
  svg.setAttribute('viewBox', `${view.x} ${view.y} ${svgW / view.s} ${svgH / view.s}`);
  const zl = Math.round(view.s / MM * 100) + ' %', z = $('#z-fit'); if (z.textContent !== zl) z.textContent = zl;
  if (light) return;
  renderOverlay();
  edPlace();
}
function fit(){
  const [W, H] = pageSize(doc.page), r = stage.getBoundingClientRect();
  if (!r.width) return;
  /* En vertical se deja libre la parte de abajo, donde sale el panel de propiedades, para que no tape el cajetín. */
  const cover = isNarrow() ? r.height * 0.44 + 12 : 0;
  const h = Math.max(160, r.height - cover);
  const pad = 22, s = clamp(Math.min((r.width - 2 * pad) / W, (h - 2 * pad) / H), 0.4, 40);
  view.s = s; view.x = W / 2 - r.width / 2 / s; view.y = H / 2 - h / 2 / s;
  applyView();
}
function zoomAt(f, cx, cy, light){
  const r = stage.getBoundingClientRect();
  if (cx == null) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; }
  const w = toWorld(cx, cy), s = clamp(view.s * f, 0.4, 40);
  view.s = s; view.x = w[0] - (cx - r.left) / s; view.y = w[1] - (cy - r.top) / s;
  applyView(light);
}
function toWorld(cx, cy){ const r = stage.getBoundingClientRect(); return [view.x + (cx - r.left) / view.s, view.y + (cy - r.top) / view.s]; }

/* ---------- Conexiones: puntos de unión y simulación ---------- */
/* Índice por cuadrículas de 20 mm: para saber qué cables pasan por un punto sin recorrerlos todos.
   Con planos grandes (cientos de cables) evita que todo vaya a tirones. */
function wireIndex(wires){
  const C = 20, g = new Map(), big = [];
  wires.forEach(w => {
    const ps = w.pts;
    for (let i = 0; i < ps.length - 1; i++) {
      const a = ps[i], b = ps[i + 1];
      const x0 = Math.floor((Math.min(a[0], b[0]) - 0.05) / C), x1 = Math.floor((Math.max(a[0], b[0]) + 0.05) / C);
      const y0 = Math.floor((Math.min(a[1], b[1]) - 0.05) / C), y1 = Math.floor((Math.max(a[1], b[1]) + 0.05) / C);
      if ((x1 - x0 + 1) * (y1 - y0 + 1) > 600) { if (big[big.length - 1] !== w) big.push(w); continue; }
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
        const k = x + ',' + y; let arr = g.get(k); if (!arr) { arr = []; g.set(k, arr); }
        if (arr[arr.length - 1] !== w) arr.push(w);
      }
    }
  });
  return p => { const arr = g.get(Math.floor(p[0] / C) + ',' + Math.floor(p[1] / C)) || []; return big.length ? [...new Set(arr.concat(big))] : [...new Set(arr)]; };
}
function junctions(els){
  const wires = els.filter(e => e.type === 'wire' && e.pts && e.pts.length >= 2), out = [], seen = new Set();
  const at = wireIndex(wires);
  wires.forEach(w => [w.pts[0], w.pts[w.pts.length - 1]].forEach(p => {
    const key = p[0].toFixed(2) + ',' + p[1].toFixed(2);
    if (seen.has(key)) return;
    seen.add(key);
    let cnt = 0, mine = false;
    for (const v of at(p)) {
      const a = v.pts[0], b = v.pts[v.pts.length - 1], ia = eqp(a, p), ib = eqp(b, p);
      if (ia || ib) { cnt += (ia ? 1 : 0) + (ib ? 1 : 0); if (!v.nd) mine = true; }
      else if (onWire(p, v.pts)) { cnt += 2; if (!v.nd) mine = true; }
    }
    if (cnt >= 3 && mine) out.push(p);
  }));
  return out;
}
/* Simulación: cada aparato conduce según su estado. Los contactos siguen a la bobina con su misma referencia,
   los temporizados esperan su tiempo y la bobina de telerruptor cambia en cada impulso. */
const refKey = s => String((s.p && s.p.ref) || '').trim().toUpperCase();
const simNum = v => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isNaN(n) ? 0 : Math.max(0, n); };
function simReset(){ simAct.clear(); simPress.clear(); simOut = {}; simT = {}; simLatch = {}; simPrevE = {}; simBi = {}; clearTimeout(simWake); }
function simulate(depth){
  const now = Date.now();
  const wires = doc.els.filter(e => e.type === 'wire'), syms = doc.els.filter(e => e.type === 'sym' && SYM[e.k]);
  const gp = {};
  const gfind = x => { if (gp[x] === undefined) gp[x] = x; while (gp[x] !== x) { gp[x] = gp[gp[x]]; x = gp[x]; } return x; };
  const guni = (a, b) => { const ra = gfind(a), rb = gfind(b); if (ra !== rb) gp[ra] = rb; };
  const T = [];
  syms.forEach(s => symTerms(s).forEach((t, i) => T.push({k:'t:' + s.id + ':' + i, p:[t.x, t.y]})));
  const byKey = {};
  T.forEach(t => { const key = t.p[0].toFixed(2) + ',' + t.p[1].toFixed(2); gfind(t.k); if (byKey[key]) guni(t.k, byKey[key]); else byKey[key] = t.k; });
  const atS = wireIndex(wires);
  T.forEach(t => atS(t.p).forEach(w => { if (onWire(t.p, w.pts)) guni(t.k, 'w:' + w.id); }));
  wires.forEach(w1 => { gfind('w:' + w1.id); [w1.pts[0], w1.pts[w1.pts.length - 1]].forEach(p => atS(p).forEach(w2 => { if (w2 !== w1 && onWire(p, w2.pts)) guni('w:' + w1.id, 'w:' + w2.id); })); });
  const rem = {};
  syms.forEach(s => { if (s.k === 'remision' || SYM[s.k].rem) { const k = String(s.p.txt || '').trim().toUpperCase(); if (k) { if (rem[k]) guni('t:' + s.id + ':0', rem[k]); else rem[k] = 't:' + s.id + ':0'; } } });
  const coils = syms.filter(s => SYM[s.k].coil && refKey(s));
  const ctype = {}, tcfg = {};
  coils.forEach(c => { const r = refKey(c), t = SYM[c.k].coil, tm = SYM[c.k].tm; ctype[r] = ctype[r] === 'latch' || t === 'latch' ? 'latch' : ctype[r] === 'impulse' || t === 'impulse' ? 'impulse' : (ctype[r] === 'timer' || t === 'timer' ? 'timer' : 'std'); if (t === 'timer') tcfg[r] = tm ? {T:simNum(c.p.tiempo), off:tm === 'off', both:tm === 'both', blink:tm === 'blink'} : {T:simNum(c.p.tiempo), off:/desc/i.test(c.p.modo || '')}; });
  const closedOf = (s, out) => {
    const d = SYM[s.k], m = d.mode || 'brk', a = simAct.has(s.id), r = refKey(s), has = r && (r in ctype);
    if (m === 'no') return a;
    if (m === 'pno') return simPress.has(s.id);
    if (m === 'pnc') return !simPress.has(s.id);
    if (m === 'cno' || m === 'tno') return has ? !!out[r] : a;
    if (m === 'cnc' || m === 'tnc') return has ? !out[r] : !a;
    return !a;
  };
  let out = Object.assign({}, simOut), find, roots, closed, energ = {};
  for (let it = 0; it < 20; it++) {
    const par = Object.assign({}, gp);
    find = x => { if (par[x] === undefined) par[x] = x; while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    const uni = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) par[ra] = rb; };
    closed = new Map();
    syms.forEach(s => {
      const d = SYM[s.k], n = d.t.length;
      let pairs = [];
      if (d.kind === 'cond') { if (d.conn) pairs = d.conn(true); else for (let i = 1; i < n; i++) pairs.push([0, i]); }
      else if (d.kind === 'switch') { const cl = closedOf(s, out); closed.set(s.id, cl); pairs = d.conn ? d.conn(cl) : (cl ? Array.from({length:n - 1}, (_, i) => [0, i + 1]) : []); }
      pairs.forEach(([i, j]) => uni('t:' + s.id + ':' + i, 't:' + s.id + ':' + j));
    });
    roots = new Set();
    syms.forEach(s => { const d = SYM[s.k]; if (d.kind === 'source') (d.src || d.t.map((_, i) => i)).forEach(i => roots.add(find('t:' + s.id + ':' + i))); });
    energ = {};
    coils.forEach(c => { const r = refKey(c); energ[r] = !!energ[r] || roots.has(find('t:' + c.id + ':0')); });
    const ereset = {};
    coils.forEach(c => { if (SYM[c.k].coil === 'latch') { const r = refKey(c); ereset[r] = !!ereset[r] || roots.has(find('t:' + c.id + ':1')); } });
    const nout = {};
    Object.keys(ctype).forEach(r => {
      const e = !!energ[r];
      if (ctype[r] === 'impulse') nout[r] = !!simLatch[r];
      else if (ctype[r] === 'latch') { const rs = !!ereset[r]; nout[r] = e && !rs ? true : rs && !e ? false : !!simBi[r]; }
      else if (ctype[r] === 'timer' && tcfg[r]) {
        const st = simT[r], since = st ? (st.on === e ? st.t : now) : (e ? now : -Infinity), el = (now - since) / 1000, Tm = tcfg[r].T;
        nout[r] = tcfg[r].blink ? (e && (Tm > 0 ? Math.floor(el / Tm) % 2 === 0 : true))
          : tcfg[r].both ? (e ? el >= Tm : ((st && st.on !== e) ? !!simOut[r] : !!(st && st.was)) && el < Tm)
          : tcfg[r].off ? (e || (!!st && st.on !== e ? Tm > 0 : el < Tm)) : (e && el >= Tm);
      } else nout[r] = e;
    });
    const same = Object.keys(nout).every(k => nout[k] === out[k]) && Object.keys(out).every(k => k in nout);
    out = nout;
    if (same) break;
  }
  let latched = false, next = Infinity;
  Object.keys(ctype).forEach(r => {
    const e = !!energ[r];
    if (ctype[r] === 'impulse' && e && !simPrevE[r]) { simLatch[r] = !simLatch[r]; latched = true; }
    if (ctype[r] === 'timer' && tcfg[r]) {
      if (!simT[r]) simT[r] = {on:e, t: e ? now : -Infinity}; else if (simT[r].on !== e) simT[r] = {on:e, t:now, was:!!simOut[r]};
      const st = simT[r], end = st.t + tcfg[r].T * 1000;
      if (tcfg[r].blink) { if (e && tcfg[r].T > 0) { const per = tcfg[r].T * 1000; next = Math.min(next, st.t + (Math.floor((now - st.t) / per) + 1) * per); } }
      else if (end > now && (tcfg[r].both || (tcfg[r].off ? !e : e))) next = Math.min(next, end);
    }
  });
  simPrevE = energ; simOut = out;
  Object.keys(ctype).forEach(r => { if (ctype[r] === 'latch') simBi[r] = !!out[r]; });
  if (latched && !depth) return simulate(1);
  clearTimeout(simWake);
  if (next < Infinity) simWake = setTimeout(() => { if (sim) renderEls(); }, next - now + 40);
  const liveWires = new Set(wires.filter(w => roots.has(find('w:' + w.id))).map(w => w.id));
  const liveSyms = new Set(syms.filter(s => SYM[s.k].t.some((_, i) => roots.has(find('t:' + s.id + ':' + i)))).map(s => s.id));
  if (syms.some(s => SYM[s.k].blink && liveSyms.has(s.id))) { const nb = now + 500 - (now % 500); if (nb < next) { clearTimeout(simWake); simWake = setTimeout(() => { if (sim) renderEls(); }, nb - now + 20); } }
  return {liveWires, liveSyms, closed, coilRefs:new Set(Object.keys(ctype))};
}

/* ---------- Dibujo en pantalla ---------- */
const ORDER = {frame:0, wire:1, sym:2, text:3};
/* Capa de cada elemento. Los aparatos 2D de fondo (cuadro, carril, canaleta…) van detrás de todo. */
/* Los cables de los cuadros en 2D van por delante de los aparatos (en el unifilar, los cables van detrás de los símbolos). */
/* Lo importado de otro programa se pinta en el orden del original (entre los recuadros y lo nuevo que se dibuje). */
const layerOf = e => e.zo != null ? 0.05 + 0.9 * e.zo / 1e6 : e.type === 'sym' && SYM[e.k] && SYM[e.k].layer != null ? SYM[e.k].layer : e.type === 'wire' && e.k === 'cable' ? 2.5 : ORDER[e.type];
const sorted = els => els.map((e, i) => [e, i]).sort((a, b) => (layerOf(a[0]) - layerOf(b[0])) || (a[1] - b[1])).map(x => x[0]);
function elPrims(el, si, out){
  if (el.type === 'sym') return symPrims(el, si ? {sim:true, on:si.closed.has(el.id) ? si.closed.get(el.id) : true, live:si.liveSyms.has(el.id)} : {}, out);
  if (el.type === 'wire') return wirePrims(el, {live: !!(si && si.liveWires.has(el.id))}, out);
  if (el.type === 'text') return textPrims(el, out);
  if (el.type === 'frame') return framePrims(el, out);
  return out;
}
const rect = (b, pad, cls) => `<rect class="${cls}" x="${f2(b[0] - pad)}" y="${f2(b[1] - pad)}" width="${f2(b[2] - b[0] + 2 * pad)}" height="${f2(b[3] - b[1] + 2 * pad)}"/>`;
function elSVG(el, si){
  let hit = '';
  const prims = elPrims(el, si, []);
  if (el.type === 'sym' && SYM[el.k] && SYM[el.k].u && (() => { const b = elBox(el); return b[2] - b[0] > 40 || b[3] - b[1] > 40; })()) {
    /* Un símbolo importado grande (el marco del plano, un armario…) se toca por sus líneas, no por todo su recuadro. */
    hit = `<path class="hitw" d="${prims.filter(p => p.t !== 'x').map(p => p.t === 'a' ? arcPath(p.x, p.y, p.r, p.a0, p.a1) : p.t === 'i' ? 'M' + [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => f2(p.m[0] * u + p.m[2] * v + p.m[4]) + ' ' + f2(p.m[1] * u + p.m[3] * v + p.m[5])).join('L') + 'Z' : primD(p)).join('')}"/>` + prims.filter(p => p.t === 'x').map(p => { const w = textW(p.s, p.size, p.bold); return rect(p.rot ? [p.x - p.size, p.y - w, p.x + p.size, p.y + w] : [p.x - (p.anchor === 'start' ? 0 : w), p.y - p.size, p.x + w, p.y + p.size * 0.3], 0.3, 'hit'); }).join('');
  }
  else if (el.type === 'sym') hit = rect(elBox(el), 1.2, 'hit');
  else if (el.type === 'wire') { hit = `<polyline class="hitw" points="${el.pts.map(p => f2(p[0]) + ',' + f2(p[1])).join(' ')}"/>`; const tb = wireTextBox(el); if (tb) hit += rect(tb, 0.6, 'hit'); }
  else if (el.type === 'text') hit = rect(textBox(el), 1, 'hit');
  else if (el.type === 'frame') { hit = `<rect class="hitf" x="${f2(el.x)}" y="${f2(el.y)}" width="${f2(el.w)}" height="${f2(el.h)}"/>`; if (el.s) { const tx = frameTx(el); hit += rect([el.x + tx, el.y, el.x + tx + 2 + textW(el.s, 2.8, true), el.y + 5], 0.5, 'hit'); } }
  return `<g data-id="${el.id}" data-o="${layerOf(el)}">${svgOf(prims)}${hit}</g>`;
}
let simInfo = null;
function renderSheet(){
  const [W, H] = pageSize(doc.page);
  [pageRect, pgrid, $('#pshadow')].forEach(r => { r.setAttribute('width', W); r.setAttribute('height', H); });
  pgrid.style.display = prefs.grid ? '' : 'none';
  gSheet.innerHTML = svgOf(sheetPrims(doc, []));
}
function renderEls(){
  tcache = null;
  try { ANNO = doc ? annoFor(doc) : ANNO0; } catch (e) { ANNO = ANNO0; }
  simInfo = sim ? simulate() : null;
  gEls.innerHTML = sorted(doc.els).map(e => elSVG(e, simInfo)).join('');
  renderDots();
}
function renderDots(){ gDots.innerHTML = junctions(doc.els).map(p => `<circle cx="${f2(p[0])}" cy="${f2(p[1])}" r="0.75" fill="#000"/>`).join(''); }
function rerenderEl(el){
  const g = gEls.querySelector(`[data-id="${el.id}"]`);
  const tmp = document.createElementNS(NS, 'g');
  tmp.innerHTML = elSVG(el, simInfo);
  if (g) { g.replaceWith(tmp.firstChild); return; }
  /* Elemento nuevo: se añade en su capa (recuadros, cables, símbolos, textos) sin redibujar todo el plano. */
  if (sim || !byId(el.id)) { renderEls(); return; }
  const o = layerOf(el);
  let before = null;
  for (const n of gEls.children) { if (+n.dataset.o > o) { before = n; break; } }
  gEls.insertBefore(tmp.firstChild, before);
}
function renderOverlay(){
  if (!doc) return;
  cleanSel();
  let s = '';
  const px = v => v / view.s;
  if (tool === 'wire' && !sim) {
    /* Los bornes se dibujan una vez y se reutilizan mientras no cambie el plano ni el zoom (trazar va más suelto). */
    const T = allTerms();
    if (!termCache || termCache.T !== T || termCache.s !== view.s) {
      const used = new Set();
      doc.els.forEach(w => { if (w.type === 'wire') { used.add(w.pts[0][0].toFixed(2) + ',' + w.pts[0][1].toFixed(2)); const b = w.pts[w.pts.length - 1]; used.add(b[0].toFixed(2) + ',' + b[1].toFixed(2)); } });
      termCache = {T, s:view.s, svg:T.map(t => `<circle class="term${used.has(t.x.toFixed(2) + ',' + t.y.toFixed(2)) ? ' used' : ''}" cx="${f2(t.x)}" cy="${f2(t.y)}" r="${f2(px(5))}"/>`).join('')};
    }
    s += termCache.svg;
    /* Imán: dónde se engancha (borne o cable) o, si va suelto, el punto exacto en milímetros. */
    const mark = q => !q ? '' : q.kind === 'term' || q.kind === 'wire' ? `<circle class="snapt" cx="${f2(q.p[0])}" cy="${f2(q.p[1])}" r="${f2(px(9))}"/>` : `<path class="snapx" d="M${f2(q.p[0] - px(7))} ${f2(q.p[1])}h${f2(px(14))}M${f2(q.p[0])} ${f2(q.p[1] - px(7))}v${f2(px(14))}"/>`;
    if (act && act.type === 'wire') s += mark(act.s0) + mark(act.snapE);
    else s += mark(hoverPt);
  }
  sel.forEach(id => {
    const el = byId(id); if (!el) return;
    if (el.type === 'wire') s += `<polyline class="selw" points="${el.pts.map(p => f2(p[0]) + ',' + f2(p[1])).join(' ')}"/>`;
    else s += rect(elBox(el), el.type === 'frame' ? 0 : 1.2, 'selr');
    if (sel.size === 1 && !sim && !(ed && ed.id === el.id)) {
      if (el.type === 'frame') s += `<circle class="handle" data-h="resize" cx="${f2(el.x + el.w)}" cy="${f2(el.y + el.h)}" r="${f2(px(11))}"/>`;
      else if (el.type === 'wire') [0, 1].forEach(i => { const q = i ? el.pts[el.pts.length - 1] : el.pts[0]; s += `<circle class="handle wend" data-h="wend${i}" cx="${f2(q[0])}" cy="${f2(q[1])}" r="${f2(px(9))}"><title>Arrastra para alargar o acortar el cable</title></circle>`; });
      /* El asa va un poco por fuera de la esquina para no tapar el dibujo ni el texto. */
      else if (el.type === 'sym') { const b = symBox(el); s += `<circle class="handle" data-h="scale" cx="${f2(b[2] + px(7))}" cy="${f2(b[3] + px(7))}" r="${f2(px(10))}"><title>Arrastra para cambiar el tamaño</title></circle>`; }
      else if (el.type === 'text') { const b = textBox(el); s += `<circle class="handle" data-h="tsize" cx="${f2(b[2] + 1.2 + px(8))}" cy="${f2(b[3] + px(8))}" r="${f2(px(10))}"><title>Arrastra para cambiar el tamaño de la letra</title></circle>`; }
    }
  });
  if (tool === 'place' && placePt && SYM[placeKind] && !sim && !(act && act.type === 'pan')) {
    const gd = SYM[placeKind];
    s += `<g class="ghost">${svgOf(elPrims({type:'sym', id:'ghost', k:placeKind, x:placePt[0], y:placePt[1], r:placeRot, p:defaults(placeKind), sc:gd.d2 && gd.sc0 !== 1 ? gd.sc0 : undefined}, null, []))}</g>`;
  }
  if (wireDraft) {
    let pts = wireDraft.pts;
    if (hoverPt) pts = pts.concat(draftRoute(hoverPt).slice(1));
    if (pts.length > 1) s += `<polyline class="draft" points="${pts.map(p => f2(p[0]) + ',' + f2(p[1])).join(' ')}"/>`;
    s += `<circle class="draft0" cx="${f2(wireDraft.pts[0][0])}" cy="${f2(wireDraft.pts[0][1])}" r="${f2(px(4))}"/>`;
  }
  if (act && act.type === 'wire' && act.preview) s += `<polyline class="draft" points="${act.preview.map(p => f2(p[0]) + ',' + f2(p[1])).join(' ')}"/>`;
  if (tool === 'addsym') doc.els.forEach(e => { if (e.type !== 'sym' || !SYM[e.k] || !SYM[e.k].u || SYM[e.k].layer) return; const b = elBox(e); if (Math.hypot(b[2] - b[0], b[3] - b[1]) < 2.5) return; s += `<rect class="addbox${IMP.lib.MIS[e.k] ? ' on' : ''}" x="${f2(b[0] - 0.8)}" y="${f2(b[1] - 0.8)}" width="${f2(b[2] - b[0] + 1.6)}" height="${f2(b[3] - b[1] + 1.6)}" rx="1"/>`; });
  if (eraserPt && tool === 'erase') s += `<circle class="eraser" cx="${f2(eraserPt[0])}" cy="${f2(eraserPt[1])}" r="${f2(px(12))}"/>`;
  if (act && act.box) { const b = act.box; s += `<rect class="boxsel" x="${f2(Math.min(b[0], b[2]))}" y="${f2(Math.min(b[1], b[3]))}" width="${f2(Math.abs(b[2] - b[0]))}" height="${f2(Math.abs(b[3] - b[1]))}"/>`; }
  gOvl.innerHTML = s;
}
function renderAll(){ renderSheet(); renderEls(); renderOverlay(); updateHeader(); }
function updateHeader(){ $('#docname').textContent = doc.name; document.title = doc.name + ' · Unifilar'; renderHojas(); }

/* ---------- Cables: enganche, rutas y edición ---------- */
let tcache = null, termCache = null;
const allTerms = () => tcache || (tcache = doc.els.filter(el => el.type === 'sym').flatMap(el => symTerms(el)));
/* Paso al dibujar y mover (cables, símbolos, textos y recuadros): 1 mm (al milímetro) o 5 mm (la rejilla). */
const wstep = () => +prefs.wstep === 5 ? 5 : 1;
/* Guías de alineación: al mover o colocar, si un borne (o el centro de un símbolo) queda en línea con otro,
   se ve una línea y, si está a menos de medio milímetro, se alinea exacto. Nunca impide moverlo 1 mm. */
function alignTargets(excl){
  const xs = [], ys = [], sxs = [], sys = [];
  doc.els.forEach(e => {
    if (excl && excl.has(e.id)) return;
    if (e.type === 'sym') {
      xs.push(e.x); ys.push(e.y); symTerms(e).forEach(t => { xs.push(t.x); ys.push(t.y); });
      if (SYM[e.k] && SYM[e.k].d2) { edges2d(e).forEach(q => { xs.push(q[0]); ys.push(q[1]); }); snaps2d(e).forEach(q => { sxs.push(q[0]); sys.push(q[1]); }); }
    }
    else if (e.type === 'wire') e.pts.forEach(p => { xs.push(p[0]); ys.push(p[1]); });
    else if (e.type === 'text' || e.type === 'frame') { xs.push(e.x); ys.push(e.y); }
  });
  const u = a => Float64Array.from(new Set(a.filter(v => isFinite(v)).map(v => Math.round(v * 100) / 100))).sort();
  return {xs:u(xs), ys:u(ys), sxs:u(sxs), sys:u(sys)};
}
/* Puntos de enganche de un aparato 2D (los carriles del cuadro): tienen preferencia al alinear. */
function snaps2d(e){
  const d = SYM[e.k]; if (!d || !d.snaps) return [];
  const k = symScale(e);
  return d.snaps(e.p || {}).map(q => { const r = rotPt(q[0] * k, q[1] * k, e.r || 0); return [e.x + r[0], e.y + r[1]]; });
}
/* Bordes de un aparato 2D y puntos de enganche que ofrece (los carriles del cuadro). */
function edges2d(e){
  const b = symBox(e), d = SYM[e.k], o = [[b[0], b[1]], [b[2], b[3]]];
  if (d.snaps) { const k = symScale(e); d.snaps(e.p || {}).forEach(q => { const r = rotPt(q[0] * k, q[1] * k, e.r || 0); o.push([e.x + r[0], e.y + r[1]]); }); }
  return o;
}
function nearestIn(arr, v){
  if (!arr || !arr.length) return null;
  let lo = 0, hi = arr.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < v) lo = m + 1; else hi = m; }
  return lo > 0 && Math.abs(arr[lo - 1] - v) < Math.abs(arr[lo] - v) ? arr[lo - 1] : arr[lo];
}
function alignMove(refs, T, rdx, rdy, step){
  const tol = Math.min(4 / view.s, 0.6);
  const one = (i, rd, arr, sarr) => {
    const d0 = Math.round(rd / step) * step;
    let best = null, bd = tol;
    for (const r of refs) { const v = r[i] + rd, t = nearestIn(arr, v); if (t != null && Math.abs(t - v) < bd) { bd = Math.abs(t - v); best = {d:Math.round((t - r[i]) * 100) / 100, at:t}; } }
    /* Un carril del cuadro gana a otras alineaciones casi igual de cerca: los aparatos caen en su sitio. */
    if (sarr && sarr.length) for (const r of refs) { const v = r[i] + rd, t = nearestIn(sarr, v); if (t != null && Math.abs(t - v) < tol && Math.abs(t - v) * 0.25 < bd) { bd = Math.abs(t - v) * 0.25; best = {d:Math.round((t - r[i]) * 100) / 100, at:t}; } }
    if (best) return best;
    for (const r of refs) { const v = r[i] + d0, t = nearestIn(arr, v); if (t != null && Math.abs(t - v) < 0.01) return {d:d0, at:t}; }
    return {d:d0, at:null};
  };
  const ax = one(0, rdx, T.xs, T.sxs), ay = one(1, rdy, T.ys, T.sys);
  return {dx:ax.d, dy:ay.d, gx:ax.at, gy:ay.at};
}
let guideKey = '';
function setGuides(gx, gy){
  const on = gx != null || gy != null;
  const k = on ? [gx, gy, view.x, view.y, view.s].join('|') : '';
  if (k === guideKey) return;
  guideKey = k;
  if (!on) { gGuide.innerHTML = ''; return; }
  if (!svgW) { const r = stage.getBoundingClientRect(); svgW = r.width; svgH = r.height; }
  const x0 = view.x, y0 = view.y, x1 = view.x + svgW / view.s, y1 = view.y + svgH / view.s;
  gGuide.innerHTML = (gx != null ? `<line class="guide" x1="${f2(gx)}" y1="${f2(y0)}" x2="${f2(gx)}" y2="${f2(y1)}"/>` : '') + (gy != null ? `<line class="guide" x1="${f2(x0)}" y1="${f2(gy)}" x2="${f2(x1)}" y2="${f2(gy)}"/>` : '');
}
const moveBadge = (dx, dy, al) => (dx || dy ? 'Movido ' + [dx ? fmtN(Math.abs(dx)) + ' mm ' + (dx > 0 ? '→' : '←') : '', dy ? fmtN(Math.abs(dy)) + ' mm ' + (dy > 0 ? '↓' : '↑') : ''].filter(Boolean).join(' · ') : 'Sin mover') + (al ? ' · alineado' : '');
/* Colocar un símbolo: se ve dónde queda (en gris) al pasar el lápiz o el ratón, y se coloca al milímetro. */
let placePt = null, placeT = null;
const placeRel = {};
function placePos(k, w){
  const rk = k + '|' + placeRot;
  if (!placeRel[rk]) {
    const d = SYM[k], gh = {type:'sym', k, x:0, y:0, r:placeRot, p:defaults(k), sc:d.d2 && d.sc0 !== 1 ? d.sc0 : undefined};
    placeRel[rk] = [[0, 0]].concat(symTerms(gh).map(t => [t.x, t.y]));
    if (d.d2) { const b = symBox(gh); placeRel[rk].push([b[0], b[1]], [b[2], b[3]]); }
  }
  const key = allTerms();
  if (!placeT || placeT.key !== key || placeT.n !== doc.els.length) placeT = {key, n:doc.els.length, T:alignTargets(null)};
  const m = alignMove(placeRel[rk], placeT.T, w[0], w[1], wstep());
  return {p:[m.dx, m.dy], gx:m.gx, gy:m.gy};
}
function placeHover(w){
  if (!SYM[placeKind]) return;
  const q = placePos(placeKind, w);
  placePt = q.p; setGuides(q.gx, q.gy); renderOverlay();
}
/* Mover lo seleccionado 1 mm (flechas del teclado o botones del panel). Los cables que no están seleccionados se quedan
   donde están: no se estiran ni se mueven solos (cada uno se alarga o se acorta a mano, si se quiere). */
let nudgeAcc = {dx:0, dy:0, t:0};
function nudgeSel(dx, dy){
  if (!doc || !sel.size || sim || act || (!dx && !dy)) return;
  const a = prepareDrag();
  if (!a.moving.length) return;
  a.moving.forEach(e => translateEl(e, dx, dy));
  tcache = null; pruneWires();
  const changed = a.moving;
  if (changed.length > 250) renderEls();
  else { changed.forEach(e => { if (byId(e.id)) rerenderEl(e); else dropEl(e); }); renderDots(); }
  renderOverlay(); if (ed) edPlace();
  commitSoon();
  const now = Date.now();
  if (now - nudgeAcc.t > 1500) nudgeAcc = {dx:0, dy:0, t:now};
  nudgeAcc.dx = Math.round((nudgeAcc.dx + dx) * 100) / 100; nudgeAcc.dy = Math.round((nudgeAcc.dy + dy) * 100) / 100; nudgeAcc.t = now;
  showSize(moveBadge(nudgeAcc.dx, nudgeAcc.dy, false));
  clearTimeout(sizeT); sizeT = setTimeout(() => { $('#szbadge').hidden = true; }, 1400);
}
const snapW = v => Math.round(v / wstep()) * wstep();
function wireSnap(w, not){
  const R = Math.min(18 / view.s, 3.5);
  let best = null, bd = R;
  allTerms().forEach(t => { if (not && eqp(not, [t.x, t.y])) return; const d = Math.hypot(t.x - w[0], t.y - w[1]); if (d < bd) { bd = d; best = {p:[t.x, t.y], kind:'term', ax:t.ax}; } });
  if (best) return best;
  bd = R;
  doc.els.forEach(el => {
    if (el.type !== 'wire') return;
    if (wireDraft && el === wireDraft.el) return;
    for (let i = 0; i < el.pts.length - 1; i++) {
      const a = el.pts[i], b = el.pts[i + 1];
      if (near(a[0], b[0])) { const y = clamp(snapW(w[1]), Math.min(a[1], b[1]), Math.max(a[1], b[1])); const d = Math.hypot(a[0] - w[0], y - w[1]); if (d < bd) { bd = d; best = {p:[a[0], y], kind:'wire', ax:'h'}; } }
      else if (near(a[1], b[1])) { const x = clamp(snapW(w[0]), Math.min(a[0], b[0]), Math.max(a[0], b[0])); const d = Math.hypot(x - w[0], a[1] - w[1]); if (d < bd) { bd = d; best = {p:[x, a[1]], kind:'wire', ax:'v'}; } }
    }
  });
  if (best) return best;
  return {p:[snapW(w[0]), snapW(w[1])], kind:'grid', ax:null};
}
function route(a, b, da, db){
  if (near(a[0], b[0]) || near(a[1], b[1])) return [a, b];
  da = da || (db === 'v' ? 'h' : db === 'h' ? 'v' : null) || (Math.abs(b[1] - a[1]) >= Math.abs(b[0] - a[0]) ? 'v' : 'h');
  if (da === 'v' && db === 'v') { const m = snapW((a[1] + b[1]) / 2); return [a, [a[0], m], [b[0], m], b]; }
  if (da === 'h' && db === 'h') { const m = snapW((a[0] + b[0]) / 2); return [a, [m, a[1]], [m, b[1]], b]; }
  if (da === 'v') return [a, [a[0], b[1]], b];
  return [a, [b[0], a[1]], b];
}
/* Si el punto suelto queda casi en línea con el anterior (a menos de 12 px en pantalla), el cable sale recto:
   así un trazo a mano alzada no deja «escalones» de un milímetro. */
function lockStraight(from, s){
  if (s.kind !== 'grid') return s;
  const tol = 12 / view.s, dx = Math.abs(s.p[0] - from[0]), dy = Math.abs(s.p[1] - from[1]);
  if (dx < tol && dy >= dx) return Object.assign({}, s, {p:[from[0], s.p[1]]});
  if (dy < tol && dx > dy) return Object.assign({}, s, {p:[s.p[0], from[1]]});
  return s;
}
function draftRoute(s){
  const pts = wireDraft.pts, last = pts[pts.length - 1];
  let ax = wireDraft.ax;
  if (pts.length > 1) { const p = pts[pts.length - 2]; ax = near(p[0], last[0]) ? 'h' : 'v'; }
  s = lockStraight(last, s);
  return route(last, s.p, ax, s.kind === 'grid' ? null : s.ax);
}
/* Cable que se está trazando de un punto a otro: lo mismo se ve mientras se arrastra y lo mismo queda al soltar. */
function wirePlan(a, w){
  const s = lockStraight(a.s0.p, wireSnap(w, a.s0.p));
  /* Desde un punto suelto, el primer tramo sigue la dirección en que empezó el trazo. */
  const da = a.s0.kind === 'grid' ? (a.dir || null) : a.s0.ax;
  return {s, pts:route(a.s0.p, s.p, da, s.kind === 'grid' ? null : s.ax)};
}
/* Medida en directo: largo total y, si hace esquina, cada tramo. */
function wireBadge(pts, kind){
  const P = simplify(pts), segs = [];
  for (let i = 0; i < P.length - 1; i++) segs.push(Math.round(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) * 10) / 10);
  return 'Largo ' + fmtN(wlen(P)) + ' mm' + (segs.length > 1 ? ' (' + segs.map(fmtN).join(' + ') + ')' : '') + (kind === 'term' ? ' · en el borne' : kind === 'wire' ? ' · sobre el cable' : '');
}
function moveSegPts(orig, i, d){
  const pts = orig.map(p => [p[0], p[1]]);
  const a = pts[i], b = pts[i + 1];
  const off = near(a[1], b[1]) ? [0, d[1]] : near(a[0], b[0]) ? [d[0], 0] : d;
  if (!off[0] && !off[1]) return pts;
  if (i + 1 === pts.length - 1) pts.push([b[0], b[1]]);
  if (i === 0) { pts.unshift([a[0], a[1]]); i++; }
  pts[i] = [pts[i][0] + off[0], pts[i][1] + off[1]];
  pts[i + 1] = [pts[i + 1][0] + off[0], pts[i + 1][1] + off[1]];
  return pts;
}
function nearestSeg(pts, w){
  let bi = 0, bd = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
    const t = L ? clamp(((w[0] - a[0]) * dx + (w[1] - a[1]) * dy) / L, 0, 1) : 0;
    const d = Math.hypot(a[0] + t * dx - w[0], a[1] + t * dy - w[1]);
    if (d < bd) { bd = d; bi = i; }
  }
  return bi;
}
