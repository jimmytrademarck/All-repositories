/* ---------- Estirar un cable desde un extremo, al milímetro ----------
   El extremo va de 1 en 1 mm; si pasa cerca de un borne o de otro cable se engancha a él. Si el cable es recto y el
   dedo se mueve en su misma dirección, solo se alarga o se acorta; si se va hacia un lado, el cable hace una esquina. */
const wlen = pts => { let L = 0; for (let i = 0; i < pts.length - 1; i++) L += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); return Math.round(L * 10) / 10; };
function endSnap(w, wire){
  const R = Math.min(18 / view.s, 3.5);
  let best = null, bd = R;
  allTerms().forEach(t => { const d = Math.hypot(t.x - w[0], t.y - w[1]); if (d < bd) { bd = d; best = {p:[t.x, t.y], kind:'term'}; } });
  if (best) return best;
  bd = R;
  doc.els.forEach(el => {
    if (el.type !== 'wire' || el === wire) return;
    for (let i = 0; i < el.pts.length - 1; i++) {
      const a = el.pts[i], b = el.pts[i + 1];
      if (near(a[0], b[0])) { const y = clamp(snapW(w[1]), Math.min(a[1], b[1]), Math.max(a[1], b[1])); const d = Math.hypot(a[0] - w[0], y - w[1]); if (d < bd) { bd = d; best = {p:[a[0], y], kind:'wire'}; } }
      else if (near(a[1], b[1])) { const x = clamp(snapW(w[0]), Math.min(a[0], b[0]), Math.max(a[0], b[0])); const d = Math.hypot(x - w[0], a[1] - w[1]); if (d < bd) { bd = d; best = {p:[x, a[1]], kind:'wire'}; } }
    }
  });
  if (best) return best;
  return {p:[snapW(w[0]), snapW(w[1])], kind:'mm'};
}
function stretchEnd(orig, which, np){
  let pts = orig.map(p => [p[0], p[1]]);
  if (which === 1) pts.reverse();
  const a = pts[0], b = pts[1];
  const vert = near(a[0], b[0]) && !near(a[1], b[1]), horiz = near(a[1], b[1]) && !near(a[0], b[0]);
  /* Si el dedo se separa poco de la línea del cable (menos de 12 px), el cable sigue recto. */
  const tol = 12 / view.s;
  if (vert && Math.abs(np[0] - a[0]) < tol) np = [a[0], np[1]];
  else if (horiz && Math.abs(np[1] - a[1]) < tol) np = [np[0], a[1]];
  if (pts.length === 2) {
    /* Cable recto que se lleva hacia un lado: esquina en ángulo recto, entrando al otro extremo por donde entraba. */
    if (vert && !near(np[0], a[0])) pts = [np, [b[0], np[1]], b];
    else if (horiz && !near(np[1], a[1])) pts = [np, [np[0], b[1]], b];
    else pts[0] = np;
  } else {
    pts[0] = np;
    if (vert) pts[1] = [np[0], pts[1][1]];
    else if (horiz) pts[1] = [pts[1][0], np[1]];
  }
  if (which === 1) pts.reverse();
  return pts;
}
/* Largo exacto escrito a mano: se mueve el extremo que no está en un borne, en la dirección de su último tramo. */
function setWireLen(el, L){
  if (!(L > 0) || !Array.isArray(el.pts) || el.pts.length < 2) return;
  const terms = [];
  doc.els.forEach(s => { if (s.type === 'sym') symTerms(s).forEach(t => terms.push([t.x, t.y])); });
  const onT = p => terms.some(t => eqp(t, p));
  const n = el.pts.length, which = onT(el.pts[n - 1]) && !onT(el.pts[0]) ? 0 : 1;
  const pts = el.pts.map(p => [p[0], p[1]]);
  if (which === 0) pts.reverse();
  const e = pts[pts.length - 1], f = pts[pts.length - 2];
  const seg = Math.hypot(e[0] - f[0], e[1] - f[1]), rest = wlen(pts.slice(0, -1));
  if (seg < 1e-6) return;
  const newSeg = Math.max(0.5, L - rest);
  pts[pts.length - 1] = [Math.round((f[0] + (e[0] - f[0]) / seg * newSeg) * 1000) / 1000, Math.round((f[1] + (e[1] - f[1]) / seg * newSeg) * 1000) / 1000];
  if (which === 0) pts.reverse();
  const out = simplify(pts);
  if (out.length >= 2) el.pts = out;
}
function addWire(pts){
  pts = simplify(pts);
  if (pts.length < 2) return null;
  const el = {type:'wire', id:uid(), pts, k:wireKind, n:'', txt:'', col:prefs.wireCol || 'negro'};
  doc.els.push(el);
  commit(); rerenderEl(el); renderDots(); renderOverlay();
  return el;
}
function finishDraft(){
  if (wireDraft && wireDraft.pts.length > 1) addWire(wireDraft.pts);
  wireDraft = null; hoverPt = null; hideSize();
  renderOverlay(); updateBanner();
}
function draftAdd(s){
  const last = wireDraft.pts[wireDraft.pts.length - 1];
  s = lockStraight(last, s);
  if (eqp(last, s.p)) { finishDraft(); return; }
  wireDraft.pts = wireDraft.pts.concat(draftRoute(s).slice(1));
  if (s.kind !== 'grid') finishDraft(); else { renderOverlay(); updateBanner(); }
}

/* ---------- Colocar elementos ---------- */
function nextRef(pre, two){
  if (!pre) return '';
  const re = new RegExp('^' + pre + '(\\d+)$', 'i');
  let mx = 0;
  doc.els.forEach(e => { if (e.type === 'sym' && e.p && e.p.ref && !!(SYM[e.k] && SYM[e.k].d2) === !!two) { const m = re.exec(e.p.ref); if (m) mx = Math.max(mx, +m[1]); } });
  return pre + (mx + 1);
}
function nextCirc(){
  let mx = 0;
  doc.els.forEach(e => { if (e.type === 'sym' && e.k === 'salida') { const m = /^C(\d+)$/i.exec(e.p.circ || ''); if (m) mx = Math.max(mx, +m[1]); } });
  return 'C' + (mx + 1);
}
function placeSymbol(k, w){
  const d = SYM[k]; if (!d) return;
  const p = defaults(k);
  if (isStrip(k)) { const st = nextStrip(); p.ref = st.r; p.num = st.n; }
  else if ('ref' in p && d.pre) p.ref = nextRef(d.pre, d.d2);
  if (k === 'salida') p.circ = nextCirc();
  const q = placePos(k, w).p;
  const el = {type:'sym', id:uid(), k, x:q[0], y:q[1], r:placeRot, p};
  if (d.d2 && d.sc0 && d.sc0 !== 1) el.sc = d.sc0;
  doc.els.push(el);
  addRecent(k);
  sel = new Set([el.id]);
  commit(); rerenderEl(el); renderOverlay(); renderProps();
}
function addText(w){
  /* Donde se toca queda el centro de la primera línea, y se escribe ahí mismo. */
  const T = txtDef();
  const el = Object.assign({type:'text', id:uid(), x:snapG(w[0], 1), y:snapG(w[1] - T.size * 0.625, 0.5), s:'', size:T.size, b:T.b, rot:0}, T.it ? {it:true} : {}, T.u ? {u:true} : {}, T.ff ? {ff:T.ff} : {}, T.col ? {col:T.col} : {});
  doc.els.push(el); sel = new Set([el.id]);
  rerenderEl(el); renderOverlay();
  edOpen('text', el.id, {isNew:true});
}
function addFrame(x, y, w, h){
  const el = {type:'frame', id:uid(), x, y, w:Math.max(10, w), h:Math.max(10, h), s:'CGMP', dash:true};
  doc.els.unshift(el); sel = new Set([el.id]);
  commit(); renderEls(); renderOverlay(); renderProps();
}

/* ---------- Escribir directamente en el plano y en el cajetín ----------
   Un cuadro de escritura se pone encima del texto, en su sitio y con su tamaño, y lo escrito se ve en la hoja al momento.
   Enter, Esc o tocar fuera terminan; Mayús+Enter hace otra línea en los textos; Tab pasa a la siguiente casilla del cajetín. */
const ied = $('#ied'), iedTip = $('#ied-tip'), iedGrip = $('#ied-grip');
/* Nada de la app se selecciona ni saca el menú de Copiar, Seleccionar o Buscar al mantener pulsado: solo lo que se escribe. */
const editable = t => !!(t && t.closest && t.closest('input, textarea, select, [contenteditable="true"]'));
document.addEventListener('selectstart', e => { if (!editable(e.target)) e.preventDefault(); });
document.addEventListener('contextmenu', e => { if (!editable(e.target)) e.preventDefault(); });
let ed = null, lastTap = {id:null, t:0};
function edSpec(){
  if (!ed || !doc) return null;
  if (ed.kind === 'info') {
    const f = cajetinFields(doc).find(x => x.k === ed.k); if (!f) return null;
    return {x:f.tx, cy:f.ty, size:f.size, bold:f.bold, minW:f.box[2] - f.tx - 1};
  }
  const el = byId(ed.id); if (!el) return null;
  if (el.type === 'text') { const z = +el.size || 3.5; return {x:el.rot === -90 ? el.x - z * 0.2 : el.x, cy:el.y + z * 0.625, size:z, bold:!!el.b, it:!!el.it, u:!!el.u, ff:el.ff || '', col:txtCol(el), minW:z * 4}; }
  if (el.type === 'frame') { const tx = frameTx(el); return {x:el.x + tx + 1.6, cy:el.y + 3.2, size:2.8, bold:true, minW:Math.min(Math.max(10, el.w - tx - 3), 50)}; }
  return null;
}
function edPlace(){
  if (!ed) return;
  const sp = edSpec(); if (!sp) { edClose(false); return; }
  const sr = stage.getBoundingClientRect(), r = stage.getBoundingClientRect();
  /* Si la letra en pantalla es muy pequeña, el cuadro se agranda para que se lea bien al escribir. */
  const fpx = Math.max(15, sp.size * view.s), lh = Math.round(fpx * 1.25);
  const lines = ied.value.split('\n'), shown = ied.value ? lines : [ied.placeholder || ''];
  const tw = Math.max(...shown.map(l => textW(l, fpx, sp.bold, sp.ff)));
  const w = Math.ceil(Math.max(sp.minW * view.s, tw + fpx * 1.2, 56)) + 10, h = Math.max(1, lines.length) * lh + 8;
  const left = clamp(r.left - sr.left + (sp.x - view.x) * view.s - 5, 4, Math.max(4, sr.width - w - 4));
  const top = clamp(r.top - sr.top + (sp.cy - view.y) * view.s - lh / 2 - 4, 4, Math.max(4, sr.height - h - 4));
  const st = ied.style;
  st.left = left + 'px'; st.top = top + 'px'; st.width = w + 'px'; st.height = h + 'px';
  st.fontSize = fpx + 'px'; st.lineHeight = lh + 'px'; st.fontWeight = sp.bold ? '700' : '400';
  /* Lo que se escribe se ve con su letra: cursiva, tipo de letra, color y subrayado. */
  st.fontStyle = sp.it ? 'italic' : 'normal'; st.fontFamily = FFCSS[sp.ff || ''] || FFCSS['']; st.color = sp.col || '#000'; st.textDecoration = sp.u ? 'underline' : 'none';
  /* Barra de la letra y del dictado: encima del cuadro, o debajo si arriba no cabe. La ayuda va al otro lado. */
  let barAbove = null;
  if (!tbar.hidden) {
    const bw = tbar.offsetWidth, bh = tbar.offsetHeight, vv = window.visualViewport;
    tbar.style.left = clamp(left, 4, Math.max(4, sr.width - bw - 4)) + 'px';
    const limit = Math.min(sr.height, (vv ? vv.offsetTop + vv.height : innerHeight) - sr.top) - 4;
    if (IPAD) barAbove = !(top + h + 10 + bh <= limit) && top - bh - 8 >= 4;
    else barAbove = top - bh - 8 >= 4;
    tbar.style.top = (barAbove ? top - bh - 8 : top + h + 10) + 'px';
  }
  if (!iedGrip.hidden) {
    const gs = 36, gl = left - gs - 6 >= 4 ? left - gs - 6 : Math.min(sr.width - gs - 4, left + w + 6);
    iedGrip.style.left = gl + 'px'; iedGrip.style.top = clamp(top + h / 2 - gs / 2, 4, Math.max(4, sr.height - gs - 4)) + 'px';
  }
  const tw2 = iedTip.offsetWidth || 0, below = top + h + 4 + 26 < sr.height;
  const tipTop = barAbove === null ? (below ? top + h + 4 : Math.max(4, top - 26)) : barAbove ? (below ? top + h + 4 : null) : (top - 26 >= 4 ? top - 26 : null);
  iedTip.style.visibility = tipTop == null ? 'hidden' : '';
  iedTip.style.left = clamp(left, 4, Math.max(4, sr.width - tw2 - 4)) + 'px';
  iedTip.style.top = (tipTop == null ? 4 : tipTop) + 'px';
}
/* En el iPad, si el teclado tapa lo que se escribe (el cajetín está abajo), la hoja se desplaza para verlo. */
function edEnsureVisible(){
  if (!ed) return;
  const sp = edSpec(); if (!sp) return;
  const sr = stage.getBoundingClientRect(), r = stage.getBoundingClientRect(), vv = window.visualViewport;
  const lh = Math.max(15, sp.size * view.s) * 1.25;
  const sy = r.top + (sp.cy - view.y) * view.s, sx = r.left + (sp.x - view.x) * view.s;
  let bottom = Math.min(sr.bottom, vv ? vv.offsetTop + vv.height : innerHeight) - lh - 24 - (IPAD && !tbar.hidden ? (tbar.offsetHeight || 48) + 10 : 0);
  const bn = $('#banner'), bb = !bn.hidden ? bn.getBoundingClientRect() : null;
  const topL = Math.max(sr.top + lh + 8, bb && bb.height ? bb.bottom + lh * 0.6 + 8 : 0), pr = $('#props');
  /* En vertical, el panel de propiedades flota abajo: tampoco debe tapar lo que se escribe. */
  if (isNarrow() && !pr.hidden) { const q = pr.getBoundingClientRect(); if (q.height && q.left < sx + 60) bottom = Math.min(bottom, q.top - lh - 16); }
  let dx = 0, dy = 0;
  if (sy > bottom) dy = sy - bottom; else if (sy < topL) dy = sy - topL;
  if (sx < sr.left + 8) dx = sx - sr.left - 8; else if (sx > sr.right - 80) dx = sx - (sr.right - 80);
  if (dx || dy) { view.x += dx / view.s; view.y += dy / view.s; applyView(); }
}
function edOpen(kind, ref, o){
  o = o || {};
  if (sim || !doc) return false;
  if (ed) edClose(true);
  let e;
  if (kind === 'text' || kind === 'frame') {
    const el = byId(ref); if (!el || el.type !== kind) return false;
    e = {kind, id:el.id, multi:kind === 'text', orig:String(el.s == null ? '' : el.s), isNew:!!o.isNew};
    sel = new Set([el.id]);
  } else if (kind === 'info') {
    if (!cajetinFields(doc).some(f => f.k === ref)) return false;
    e = {kind, k:ref, multi:false, orig:String(doc.info[ref] == null ? '' : doc.info[ref])};
    sel.clear();
  } else return false;
  e.t0 = performance.now();
  ed = e;
  ied.value = o.append != null ? e.orig + o.append : e.orig;
  ied.placeholder = kind === 'info' ? (ref === 'titulo' ? doc.name : CAJ_NAMES[ref]) : kind === 'frame' ? 'Nombre del recuadro' : 'Escribe aquí';
  ied.setAttribute('aria-label', kind === 'info' ? 'Cajetín: ' + CAJ_NAMES[ref] : kind === 'frame' ? 'Nombre del recuadro' : 'Texto');
  iedTip.textContent = kind === 'info' ? 'Cajetín · ' + CAJ_NAMES[ref] + ' — Enter para terminar · Tab, siguiente casilla' : kind === 'text' ? 'Intro, otra línea · ' + MODK + ' Intro o Esc para terminar' : 'Enter para terminar';
  ied.hidden = false; iedTip.hidden = true; iedGrip.hidden = kind !== 'text';
  /* La letra se elige en el desplegable de «Texto» (▾), que no se mueve con el texto; Dictar y OK van en la barra
     de arriba, fija. Junto al texto solo queda el asa para moverlo. */
  txtPal = false; tbar.hidden = true;
  if (o.append != null) edApply(ied.value);
  edPlace();
  renderOverlay(); renderProps();
  try { ied.focus({preventScroll:true}); } catch (er) { ied.focus(); }
  if (o.selectAll) ied.select(); else { const n = ied.value.length; try { ied.setSelectionRange(n, n); } catch (er) {} }
  updateBanner();
  edEnsureVisible();
  if (!txtCfg.hidden) txtCfgRender();
  return true;
}
function edApply(v){
  if (!ed) return;
  if (ed.kind === 'info') { doc.info[ed.k] = v.slice(0, 300); renderSheet(); }
  else { const el = byId(ed.id); if (!el) return; el.s = v.slice(0, ed.kind === 'frame' ? 200 : 2000); rerenderEl(el); renderOverlay(); }
}
/* soft: se sigue escribiendo el mismo texto en el panel de propiedades; no se quita aunque esté vacío ni se rehace el panel. */
function edClose(keep, soft){
  if (!ed) return;
  dictStop(true);
  const e = ed; ed = null;
  ied.hidden = true; iedTip.hidden = true; tbar.hidden = true; txtPal = false; iedGrip.hidden = true; gripDrag = null;
  updateBanner();
  if (!txtCfg.hidden) setTimeout(() => { if (!txtCfg.hidden) txtCfgRender(); }, 0);
  if (document.activeElement === ied) ied.blur();
  if (e.kind === 'info') { if (!keep) doc.info[e.k] = e.orig; }
  else {
    const el = byId(e.id);
    if (el && !keep) el.s = e.orig;
    /* Un texto que se queda vacío se quita. */
    if (el && el.type === 'text' && !soft && !String(el.s).trim()) { doc.els = doc.els.filter(x => x !== el); sel.delete(el.id); }
  }
  commit();
  renderAll();
  if (!soft) renderProps();
}
/* ¿El foco va al mismo dato en el panel de propiedades? */
const samePropField = t => !!(ed && t && t.closest && t.closest('#props-body') && ((ed.kind === 'info' && t.dataset.scope === 'info' && t.dataset.k === ed.k) || (ed.kind !== 'info' && t.dataset.scope === 'el' && t.dataset.k === 's')));
ied.addEventListener('input', () => {
  if (!ed) return;
  if (!ed.multi && /[\r\n]/.test(ied.value)) ied.value = ied.value.replace(/[\r\n]+/g, ' ');
  edApply(ied.value); edPlace();
});
ied.addEventListener('keydown', e => {
  e.stopPropagation();
  if (!ed || e.isComposing || e.keyCode === 229) return;
  if ((e.metaKey || e.ctrlKey) && !e.altKey && ed.kind === 'text' && /^[biu]$/i.test(e.key)) { e.preventDefault(); const k = e.key.toLowerCase(); txtAct(k === 'i' ? 'it' : k); return; }
  /* En un texto, Intro baja a la línea siguiente, como en un procesador de textos. Se termina con OK, tocando fuera,
     con ⌘ Intro (Ctrl + Intro en Windows) o con Esc. En el cajetín y en los recuadros, Intro termina. */
  if (e.key === 'Enter' && ed.multi && (e.metaKey || e.ctrlKey)) { e.preventDefault(); edClose(true); }
  else if (e.key === 'Enter' && !ed.multi) { e.preventDefault(); edClose(true); }
  else if (e.key === 'Escape') { e.preventDefault(); edClose(true); }
  else if (e.key === 'Tab' && ed.kind === 'info') {
    e.preventDefault();
    const ks = cajetinFields(doc).map(f => f.k), i = ks.indexOf(ed.k), nk = ks[(i + (e.shiftKey ? -1 : 1) + ks.length) % ks.length];
    edClose(true); edOpen('info', nk, {selectAll:true});
  }
});
ied.addEventListener('blur', e => {
  if (!ed) return;
  /* Si el navegador quita el foco justo al abrir (sin ir a ningún otro sitio), se devuelve: así siempre se puede escribir. */
  if (performance.now() - ed.t0 < 450 && (!e.relatedTarget || e.relatedTarget === document.body) && !ied.hidden) { setTimeout(() => { if (ed && document.activeElement !== ied) { try { ied.focus({preventScroll:true}); } catch (er) { ied.focus(); } } }, 0); return; }
  if ((e.relatedTarget && tbar.contains(e.relatedTarget)) || performance.now() - tbarHold < 600) { setTimeout(() => { if (ed && document.activeElement !== ied) { try { ied.focus({preventScroll:true}); } catch (er) { ied.focus(); } } }, 0); return; }
  edClose(true, samePropField(e.relatedTarget));
});
/* El asa del texto abierto: arrastrándola, el texto se mueve por la hoja (de medio en medio milímetro) sin dejar de
   escribir. Las flechas del teclado siguen moviendo el cursor del texto. */
let gripDrag = null;
iedGrip.addEventListener('pointerdown', e => {
  if (!ed || ed.kind !== 'text') return;
  e.preventDefault(); e.stopPropagation(); tbarHold = performance.now();
  const el = byId(ed.id); if (!el) return;
  gripDrag = {id:e.pointerId, px:e.clientX, py:e.clientY, x:el.x, y:el.y, moved:false};
  try { iedGrip.setPointerCapture(e.pointerId); } catch (er) {}
  iedGrip.classList.add('on');
});
iedGrip.addEventListener('pointermove', e => {
  if (!gripDrag || e.pointerId !== gripDrag.id || !ed) return;
  e.preventDefault(); tbarHold = performance.now();
  const el = byId(ed.id); if (!el) return;
  const dx = (e.clientX - gripDrag.px) / view.s, dy = (e.clientY - gripDrag.py) / view.s;
  const nx = Math.round((gripDrag.x + dx) * 2) / 2, ny = Math.round((gripDrag.y + dy) * 2) / 2;
  if (nx === el.x && ny === el.y) return;
  el.x = nx; el.y = ny; gripDrag.moved = true;
  rerenderEl(el); renderOverlay(); edPlace();
});
const gripEnd = e => {
  if (!gripDrag || (e && e.pointerId !== gripDrag.id)) return;
  const moved = gripDrag.moved; gripDrag = null; iedGrip.classList.remove('on'); tbarHold = performance.now();
  if (moved && ed) { const el = byId(ed.id); if (el && sel.size === 1 && sel.has(el.id)) renderProps(); }
  if (ed && document.activeElement !== ied) { try { ied.focus({preventScroll:true}); } catch (er) { ied.focus(); } }
};
iedGrip.addEventListener('pointerup', gripEnd); iedGrip.addEventListener('pointercancel', gripEnd); iedGrip.addEventListener('lostpointercapture', gripEnd);
iedGrip.addEventListener('touchstart', e => e.preventDefault(), {passive:false});
/* Un clic en la hoja no debe llevarse el foco del cuadro de escritura ni seleccionar nada de la página. */
svg.addEventListener('mousedown', e => e.preventDefault());
/* Tocar o hacer clic en cualquier otro sitio termina la escritura (Safari no quita el foco al pulsar un botón). */
document.addEventListener('pointerdown', e => {
  if (!ed || e.target === ied || tbar.contains(e.target) || iedGrip.contains(e.target) || $('#banner').contains(e.target) || txtCfg.contains(e.target) || txtCfgBtn.contains(e.target)) return;
  /* Con «Solo Apple Pencil», un dedo o la palma sobre el plano no cortan lo que se está escribiendo. */
  if (e.pointerType === 'touch' && svg.contains(e.target) && pencilOnly()) return;
  edClose(true, samePropField(e.target));
}, true);
/* ---------- Letra de los textos: tamaño, negrita, cursiva, subrayado, tipo de letra y color ----------
   Se cambia en la barra que sale encima del texto al escribir, en el aviso de la herramienta Texto (para los
   textos nuevos) y en el panel del texto elegido. Lo último elegido al escribir se usa en los textos nuevos. */
/* ---------- Paleta de colores completa ----------
   12 tonos en 6 claridades, 10 grises, los últimos colores que has elegido con «Otro color» y el selector del
   sistema, que en el iPad y en el Mac trae el espectro entero, la cuadrícula, los deslizadores y el cuentagotas. */
const PAL_HUES = [[0, 'Rojo'], [22, 'Naranja'], [40, 'Ámbar'], [54, 'Amarillo'], [88, 'Lima'], [128, 'Verde'], [164, 'Verde azulado'], [190, 'Turquesa'], [212, 'Azul'], [236, 'Añil'], [270, 'Violeta'], [318, 'Magenta']];
const PAL_ROWS = [[0.85, 0.2, 'muy oscuro'], [0.8, 0.3, 'oscuro'], [0.78, 0.42, ''], [0.85, 0.54, 'vivo'], [0.8, 0.68, 'claro'], [0.75, 0.83, 'muy claro']];
const PAL_GRAYS = [['#000000', 'Negro'], ['#262626', 'Gris casi negro'], ['#404040', 'Gris muy oscuro'], ['#595959', 'Gris oscuro'], ['#737373', 'Gris'], ['#8c8c8c', 'Gris medio'], ['#a6a6a6', 'Gris claro'], ['#bfbfbf', 'Gris muy claro'], ['#d9d9d9', 'Gris perla'], ['#ffffff', 'Blanco']];
function palHex(h, s, l){
  const f = n => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); const v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(v * 255).toString(16).padStart(2, '0'); };
  return '#' + f(0) + f(8) + f(4);
}
const PAL_GRID = PAL_ROWS.map(([s, l, nm]) => PAL_HUES.map(([h, hn]) => [palHex(h, s, l), hn + (nm ? ' ' + nm : '')]));
/* Los de siempre en los textos, arriba del todo. */
const PAL_COMMON = [['#000000', 'Negro'], ['#c62828', 'Rojo'], ['#1f3a93', 'Azul oscuro'], ['#2f80ed', 'Azul'], ['#2e9e44', 'Verde'], ['#7b4a26', 'Marrón'], ['#f57c00', 'Naranja'], ['#7e3fb8', 'Violeta'], ['#8c9196', 'Gris']];
const PAL_ALL = [].concat(PAL_COMMON, ...PAL_GRID, PAL_GRAYS);
const palIs = c => typeof c === 'string' && /^#[0-9a-f]{6}$/.test(c);
const palName = c => { c = String(c || '').toLowerCase(); const f = PAL_ALL.find(x => x[0] === c); return f ? f[1] : 'Otro color (' + c.toUpperCase() + ')'; };
function palRecent(){ const r = Array.isArray(prefs.recentCols) ? prefs.recentCols : []; return r.map(c => String(c).toLowerCase()).filter(palIs).slice(0, 12); }
function palAddRecent(c){
  c = String(c || '').toLowerCase(); if (!palIs(c) || PAL_ALL.some(x => x[0] === c)) return;
  prefs.recentCols = [c].concat(palRecent().filter(x => x !== c)).slice(0, 12); savePrefs();
}
/* La paleta: attrs(c) da los atributos de cada botón (a qué se aplica); cur, el color que hay ahora. */
function palGridHTML(cur, attrs, common){
  cur = String(cur || '').toLowerCase();
  const sw = ([c, n]) => { const lt = c === '#ffffff' || c === '#d9d9d9' || PAL_GRID[5].some(x => x[0] === c); return `<button type="button" class="sw${lt ? ' lt' : ''}${cur === c ? ' on' : ''}" ${attrs(c)} style="background:${c}" title="${hesc(n)}" aria-label="${hesc(n)}"></button>`; };
  const rec = palRecent();
  return `<div class="cpal">${common ? `<div class="cpal-com">${PAL_COMMON.map(sw).join('')}</div>` : ''}${rec.length ? `<div class="cpal-rec"><span class="cpal-l">Últimos</span>${rec.map(c => sw([c, 'Otro color (' + c.toUpperCase() + ')'])).join('')}</div>` : ''}<div class="cpal-g">${PAL_GRID.map(r => r.map(sw).join('')).join('')}</div><div class="cpal-g">${PAL_GRAYS.map(sw).join('')}</div></div>`;
}
const tbar = $('#tbar');
/* Todos los tamaños de letra, en mm de alto (con su equivalencia en puntos, como en un procesador de textos). */
const TMAX = 100;
const TSIZES = [1, 1.2, 1.5, 1.8, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 25, 28, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100];
const ptOf = mm => Math.round(mm / 0.3528);
const TCOLS = [['#000000', 'Negro'], ['#c62828', 'Rojo'], ['#1f3a93', 'Azul oscuro'], ['#2f80ed', 'Azul'], ['#2e9e44', 'Verde'], ['#7b4a26', 'Marrón'], ['#f57c00', 'Naranja'], ['#7e3fb8', 'Violeta'], ['#8c9196', 'Gris']];
const FFN = {'':'Normal', serif:'Clásica', mono:'Máquina'};
const FFCSS = {'':'Helvetica,Arial,sans-serif', serif:"'Times New Roman',Times,serif", mono:"'Courier New',Courier,monospace"};
const MIC_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/></svg>';
let txtPal = false, txtSzPal = false, tbarHold = -1e9;
function txtDef(){
  const t = prefs.txt && typeof prefs.txt === 'object' ? prefs.txt : {};
  const size = isFinite(+t.size) && +t.size >= 1 && +t.size <= TMAX ? +t.size : 3.5;
  const col = typeof t.col === 'string' && /^#[0-9a-f]{6}$/i.test(t.col) && t.col.toLowerCase() !== '#000000' ? t.col.toLowerCase() : '';
  return {size, b:!!t.b, it:!!t.it, u:!!t.u, ff:t.ff === 'serif' || t.ff === 'mono' ? t.ff : '', col};
}
function txtSaveDef(st){ prefs.txt = {size:st.size, b:!!st.b, it:!!st.it, u:!!st.u, ff:st.ff || '', col:st.col || ''}; savePrefs(); }
function txtStyleOf(el){ const c = txtCol(el).toLowerCase(); return {size:+el.size || 3.5, b:!!el.b, it:!!el.it, u:!!el.u, ff:el.ff === 'serif' || el.ff === 'mono' ? el.ff : '', col:c === '#000' || c === '#000000' ? '' : c}; }
function stepSize(z, dir){
  if (dir > 0) { const n = TSIZES.find(v => v > z + 0.01); return n || TMAX; }
  const n = TSIZES.slice().reverse().find(v => v < z - 0.01); return n || 1;
}
const fmtMm = v => String(Math.round(v * 100) / 100).replace('.', ',');
function txtCtlHTML(st, edit){
  const col = st.col || '#000000', cn = palName(col);
  return `<button class="tx" type="button" data-tx="sz-" aria-label="Letra más pequeña" title="Letra más pequeña"${st.size <= 1 ? ' disabled' : ''}>A−</button>`
    + `<button class="tx tx-sz" type="button" data-tx="szl" aria-expanded="${txtSzPal}" aria-label="Tamaño de la letra: ${fmtMm(st.size)} mm. Toca para ver todos los tamaños" title="Todos los tamaños">${fmtMm(st.size)} mm <span class="tx-car">▾</span></button>`
    + `<button class="tx" type="button" data-tx="sz+" aria-label="Letra más grande" title="Letra más grande"${st.size >= TMAX ? ' disabled' : ''}>A+</button><span class="tx-sep"></span>`
    + `<button class="tx tx-b" type="button" data-tx="b" aria-pressed="${!!st.b}" aria-label="Negrita" title="Negrita (${MODK}B)">N</button>`
    + `<button class="tx tx-i" type="button" data-tx="it" aria-pressed="${!!st.it}" aria-label="Cursiva" title="Cursiva (${MODK}I)">K</button>`
    + `<button class="tx tx-u" type="button" data-tx="u" aria-pressed="${!!st.u}" aria-label="Subrayado" title="Subrayado (${MODK}U)">S</button>`
    + `<button class="tx" type="button" data-tx="ff" aria-label="Tipo de letra: ${FFN[st.ff || '']}. Toca para cambiarlo" title="Tipo de letra"><span style="font-family:${FFCSS[st.ff || ''].replace(/"/g, '&quot;')}">Aa</span> ${FFN[st.ff || '']}</button>`
    + `<button class="tx" type="button" data-tx="col" aria-expanded="${txtPal}" aria-label="Color: ${hesc(cn)}" title="Color"><span class="tx-dot" style="background:${col}"></span></button>`
    + (edit ? `<span class="tx-sep"></span>${micBtnHTML()}<button class="tx ok" type="button" data-tx="ok" title="Terminar (${MODK} Intro o Esc). Intro: otra línea">OK</button>` : '')
    + (txtSzPal ? `<div class="bpal szpal">${TSIZES.map(v => `<button type="button" class="szb${Math.abs(v - st.size) < 0.01 ? ' on' : ''}" data-tx="sz" data-v="${v}" aria-label="${fmtMm(v)} milímetros"><b>${fmtMm(v)}</b><span>${ptOf(v)} pt</span></button>`).join('')}<span class="szpal-n">mm de alto · pt aproximados</span></div>` : '')
    + (txtPal ? `<div class="bpal">${palGridHTML(col, c => `data-tx="c" data-v="${c}"`, true)}${edit ? '' : `<label class="sw sw-any" title="Otro color"><input type="color" id="tx-any" value="${col}" aria-label="Otro color"></label><span class="bpal-n">Otro color</span>`}</div>` : '');
}
const micBtnHTML = () => `<button class="tx mic${dict ? ' on' : ''}" type="button" data-tx="mic" aria-pressed="${!!dict}" aria-label="${dict ? 'Parar el dictado' : 'Dictar por voz'}" title="${dict ? 'Parar el dictado' : 'Dictar por voz'}">${MIC_SVG}<span>${dict ? 'Escuchando…' : 'Dictar'}</span></button>`;
function tbarHTML(){
  if (!ed) return '';
  if (ed.kind === 'text') { const el = byId(ed.id); if (el) return txtCtlHTML(txtStyleOf(el), true); }
  /* Cajetín y recuadros: su letra es fija; solo dictar y terminar. */
  return micBtnHTML() + '<button class="tx ok" type="button" data-tx="ok">OK</button>';
}
function refreshTxtUI(){
  /* Lo que se escribe se ve enseguida con la letra nueva (tamaño, cursiva, tipo y color). */
  if (ed) edPlace();
  if (tool === 'text' || ed) updateBanner();
  if (!txtCfg.hidden) txtCfgRender();
}
function txtAct(a, v){
  if (a === 'mic') { dictToggle(); return; }
  if (a === 'ok') { dictStop(); edClose(true); return; }
  if (a === 'col') { txtPal = !txtPal; txtSzPal = false; refreshTxtUI(); return; }
  if (a === 'szl') { txtSzPal = !txtSzPal; txtPal = false; refreshTxtUI(); return; }
  if (a === 'cfgx') { txtCfgClose(); return; }
  const el = txtTarget(), editing = !!(el && ed && ed.kind === 'text');
  const st = el ? txtStyleOf(el) : txtDef(), was = Object.assign({}, st);
  if (a === 'sz-' || a === 'sz+') st.size = stepSize(st.size, a === 'sz+' ? 1 : -1);
  else if (a === 'sz') { const n = +v; if (!isFinite(n) || n < 1 || n > TMAX) return; st.size = n; txtSzPal = false; }
  else if (a === 'b' || a === 'it' || a === 'u') st[a] = !st[a];
  else if (a === 'ff') st.ff = st.ff === '' ? 'serif' : st.ff === 'serif' ? 'mono' : '';
  else if (a === 'ffv') st.ff = v === 'serif' || v === 'mono' ? v : '';
  else if (a === 'c') { const c = String(v || '').toLowerCase(); if (!/^#[0-9a-f]{6}$/.test(c)) return; st.col = c === '#000000' ? '' : c; txtPal = false; palAddRecent(c); }
  else return;
  if (el) {
    el.size = st.size; el.b = st.b;
    ['it', 'u'].forEach(k => { if (st[k]) el[k] = true; else delete el[k]; });
    if (st.ff) el.ff = st.ff; else delete el.ff;
    if (st.col) el.col = st.col; else delete el.col;
    /* Un texto importado que cambia de letra o tamaño deja de ir estirado al ancho del original. */
    if (st.size !== was.size || st.b !== was.b || st.it !== was.it || st.ff !== was.ff) { delete el.fw; delete el.fws; }
    rerenderEl(el); renderOverlay();
    if (sel.size === 1 && sel.has(el.id)) renderProps();
    /* Un texto elegido (sin estar escribiéndolo) se guarda ya, y se puede deshacer. */
    if (!editing) commit();
  }
  txtSaveDef(st);
  refreshTxtUI();
}
/* Los botones van al apoyar el dedo, el Pencil o el ratón, sin quitar el foco al cuadro: el teclado del iPad no se
   cierra y se sigue escribiendo. Con el teclado del Mac (Tab y espacio) van con el clic. */
function txtWire(box){
  box.addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-tx]'); if (!b) { if (box === tbar) { e.preventDefault(); tbarHold = performance.now(); } return; }
    e.preventDefault(); tbarHold = performance.now();
    if (e.button > 0 || b.disabled) return;
    txtAct(b.dataset.tx, b.dataset.v);
  });
  box.addEventListener('click', e => { const b = e.target.closest('[data-tx]'); if (b && !e.detail && !b.disabled) txtAct(b.dataset.tx, b.dataset.v); });
}
txtWire(tbar); txtWire($('#banner'));
/* En el iPad, que tocar los botones de la barra no seleccione texto ni saque el menú de Copiar y Seleccionar. */
tbar.addEventListener('touchstart', e => { if (e.target.closest('[data-tx], .bpal')) e.preventDefault(); }, {passive:false});
/* ---------- Desplegable de la letra (la flechita ▾ junto a «Texto») ----------
   Cambia el texto que se está escribiendo; si no, el texto elegido; y siempre deja esa letra para los textos nuevos.
   Va fijo debajo de la barra de arriba: no persigue al texto. Los botones van con el clic (así se puede desplazar
   la lista con el dedo) y no quitan el foco a lo que se escribe. */
const txtCfg = $('#txtcfg'), txtCfgBtn = $('#b-txtcfg');
function txtTarget(){
  if (ed) return ed.kind === 'text' ? byId(ed.id) : null;
  if (sel.size === 1) { const e = byId([...sel][0]); if (e && e.type === 'text') return e; }
  return null;
}
function txtCfgHTML(){
  const el = txtTarget(), st = el ? txtStyleOf(el) : txtDef(), col = st.col || '#000000';
  const who = el ? (ed ? 'El texto que escribes y los nuevos' : 'El texto elegido y los nuevos') : 'Los textos nuevos';
  const ffb = f => `<button class="tx" type="button" data-tx="ffv" data-v="${f}" aria-pressed="${(st.ff || '') === f}"><span style="font-family:${FFCSS[f].replace(/"/g, '&quot;')}">Aa</span> ${FFN[f]}</button>`;
  return `<div class="tc-head"><b>Letra del texto</b><span class="tc-who">${who}</span><button class="tx tc-x" type="button" data-tx="cfgx" aria-label="Cerrar" title="Cerrar (Esc)">✕</button></div>`
    + `<div class="tc-sec"><span class="tc-l">Tamaño</span><div class="tc-row"><button class="tx" type="button" data-tx="sz-" aria-label="Letra más pequeña"${st.size <= 1 ? ' disabled' : ''}>A−</button><span class="tc-cur">${fmtMm(st.size)} mm · ${ptOf(st.size)} pt</span><button class="tx" type="button" data-tx="sz+" aria-label="Letra más grande"${st.size >= TMAX ? ' disabled' : ''}>A+</button></div>`
    + `<div class="szpal">${TSIZES.map(v => `<button type="button" class="szb${Math.abs(v - st.size) < 0.01 ? ' on' : ''}" data-tx="sz" data-v="${v}" aria-label="${fmtMm(v)} milímetros"><b>${fmtMm(v)}</b><span>${ptOf(v)} pt</span></button>`).join('')}<span class="szpal-n">mm de alto · pt aproximados</span></div></div>`
    + `<div class="tc-sec"><span class="tc-l">Estilo</span><div class="tc-row"><button class="tx tx-b" type="button" data-tx="b" aria-pressed="${!!st.b}" aria-label="Negrita" title="Negrita (${MODK}B)">N</button><button class="tx tx-i" type="button" data-tx="it" aria-pressed="${!!st.it}" aria-label="Cursiva" title="Cursiva (${MODK}I)">K</button><button class="tx tx-u" type="button" data-tx="u" aria-pressed="${!!st.u}" aria-label="Subrayado" title="Subrayado (${MODK}U)">S</button></div></div>`
    + `<div class="tc-sec"><span class="tc-l">Tipo de letra</span><div class="tc-row">${['', 'serif', 'mono'].map(ffb).join('')}</div></div>`
    + `<div class="tc-sec"><span class="tc-l">Color · ${hesc(palName(col))}</span>${palGridHTML(col, c => `data-tx="c" data-v="${c}"`, true)}<label class="tc-any"><span class="sw sw-any"><input type="color" id="tc-any" value="${col}" aria-label="Otro color"></span>Otro color</label></div>`;
}
function txtCfgPlace(){
  if (txtCfg.hidden) return;
  const b = ($('[data-tool="text"]') || txtCfgBtn).getBoundingClientRect(), bar = $('.bar').getBoundingClientRect(), vv = window.visualViewport;
  const vw = innerWidth, vh = vv ? vv.offsetTop + vv.height : innerHeight;
  const w = Math.min(560, vw - 16), top = Math.round(bar.bottom + 6);
  txtCfg.style.width = w + 'px';
  txtCfg.style.left = clamp(Math.round(b.left), 8, Math.max(8, vw - w - 8)) + 'px';
  txtCfg.style.top = top + 'px';
  txtCfg.style.maxHeight = Math.max(200, vh - top - 10) + 'px';
}
function txtCfgRender(){
  const sc = txtCfg.scrollTop;
  txtCfg.innerHTML = txtCfgHTML(); txtCfgPlace(); txtCfg.scrollTop = sc;
}
function txtCfgOpen(){
  /* Sin texto abierto ni elegido, deja puesta la herramienta Texto: eliges la letra y tocas el plano para escribir. */
  if (!ed && !txtTarget() && tool !== 'text' && !sim) setTool('text');
  txtCfg.hidden = false; txtCfgBtn.setAttribute('aria-expanded', 'true');
  txtCfg.scrollTop = 0; txtCfgRender();
}
function txtCfgClose(){
  if (txtCfg.hidden) return;
  txtCfg.hidden = true; txtCfgBtn.setAttribute('aria-expanded', 'false');
  if (ed && document.activeElement !== ied) { try { ied.focus({preventScroll:true}); } catch (er) { ied.focus(); } }
}
txtCfgBtn.addEventListener('pointerdown', e => { e.preventDefault(); tbarHold = performance.now(); });
txtCfgBtn.addEventListener('click', () => { tbarHold = performance.now(); if (txtCfg.hidden) txtCfgOpen(); else txtCfgClose(); });
txtCfg.addEventListener('pointerdown', e => { if (e.target.closest('label, input')) return; e.preventDefault(); tbarHold = performance.now(); });
txtCfg.addEventListener('click', e => {
  const b = e.target.closest('[data-tx]'); if (!b || b.disabled) return;
  tbarHold = performance.now();
  txtAct(b.dataset.tx, b.dataset.v);
  if (ed && document.activeElement !== ied) { try { ied.focus({preventScroll:true}); } catch (er) { ied.focus(); } }
});
txtCfg.addEventListener('change', e => { if (e.target.id === 'tc-any') txtAct('c', e.target.value); });
/* Se cierra al tocar fuera (y ese toque sigue: en el plano, con Texto, empieza a escribir) o con Esc. Tocar el texto
   que se escribe o su asa para moverlo no lo cierra. */
document.addEventListener('pointerdown', e => { if (!txtCfg.hidden && !txtCfg.contains(e.target) && !txtCfgBtn.contains(e.target) && e.target !== ied && !iedGrip.contains(e.target)) txtCfgClose(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !txtCfg.hidden && !ed) { e.stopPropagation(); txtCfgClose(); } }, true);
addEventListener('resize', txtCfgPlace);
if (window.visualViewport) visualViewport.addEventListener('resize', txtCfgPlace);
/* «Otro color» de la herramienta Texto: el selector del sistema. */
$('#banner').addEventListener('change', e => { if (e.target.id === 'tx-any') txtAct('c', e.target.value); });

