/* ---------- Apple Pencil, dedos y palma ----------
   Con «Solo Apple Pencil» (lo normal en el iPad): el lápiz dibuja y edita, igual que el ratón en el Mac.
   Los dedos sobre el plano solo sirven para ampliarlo y moverlo con dos dedos. Un dedo suelto no hace nada,
   y la palma apoyada mientras se dibuja se ignora: mientras el lápiz está en la pantalla (y un momento después)
   cualquier contacto de la mano se descarta, igual que los contactos grandes. */
const IPAD = /iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const pencilOnly = () => !NATIVE && (prefs.input || (IPAD ? 'pencil' : 'touch')) === 'pencil';
const zt = new Map(), palm = new Set(), penIds = new Set();
let zoomG = null, penUpAt = -1e9;
/* La palma da un contacto mucho más grande que un dedo (un dedo en el iPad mide unos 40–50 px). */
const isPalm = e => (e.width || 0) > 90 || (e.height || 0) > 90;
let penSeen = 0;
/* Si el iPad no llegara a avisar de que el lápiz se levantó (pasa al cambiar de app o con un aviso del sistema),
   no se queda bloqueado el zoom: un lápiz «apoyado» sin moverse ni un poco en 2 s se da por levantado. */
const penBusy = () => { if (penIds.size && performance.now() - penSeen > 2000) penIds.clear(); return penIds.size > 0; };
function inputReset(){ zt.clear(); palm.clear(); penIds.clear(); if (zoomG) { zoomG = null; vgEnd(); } }
function zStart(){
  const [a, b] = [...zt.values()], r = stage.getBoundingClientRect(), m = [(a.x + b.x) / 2, (a.y + b.y) / 2];
  vgStart();
  zoomG = {d0:Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), s0:view.s, wm:[view.x + (m[0] - r.left) / view.s, view.y + (m[1] - r.top) / view.s], left:r.left, top:r.top};
}
function zFrame(){
  if (!zoomG || zt.size < 2) return;
  const [a, b] = [...zt.values()], d = Math.hypot(a.x - b.x, a.y - b.y), m = [(a.x + b.x) / 2, (a.y + b.y) / 2];
  const sNew = clamp(zoomG.s0 * d / zoomG.d0, 0.4, 40);
  view.s = sNew; view.x = zoomG.wm[0] - (m[0] - zoomG.left) / sNew; view.y = zoomG.wm[1] - (m[1] - zoomG.top) / sNew;
  vgSet();
}
function zEnd(){ if (!zoomG) return; zoomG = null; vgEnd(); }
function tDown(e){
  e.preventDefault();
  const now = performance.now();
  /* Primer dedo de un toque nuevo: si quedaba algo de antes (un aviso de «soltar» que no llegó), se olvida. */
  if (e.isPrimary && (zt.size || palm.size)) { zt.clear(); palm.clear(); if (zoomG) { zoomG = null; vgEnd(); } }
  /* Palma: el lápiz está apoyado o se acaba de levantar, el contacto es grande, o ya hay dos dedos. */
  if (penBusy() || now - penUpAt < 400 || isPalm(e) || zt.size >= 2) { palm.add(e.pointerId); return; }
  zt.set(e.pointerId, {x:e.clientX, y:e.clientY, x0:e.clientX, y0:e.clientY, t:now});
  try { svg.setPointerCapture(e.pointerId); } catch (er) {}
  if (zt.size === 2) zStart();
}
function tMove(e){
  if (palm.has(e.pointerId)) return;
  const p = zt.get(e.pointerId); if (!p) return;
  p.x = e.clientX; p.y = e.clientY;
  if (zoomG) frameOnce(zFrame);
}
function tUp(e){
  palm.delete(e.pointerId);
  const p = zt.get(e.pointerId); if (!p) return;
  zt.delete(e.pointerId);
  if (zoomG) { if (zt.size < 2) zEnd(); return; }
}
/* Los movimientos se juntan y se procesan una vez por fotograma: el Pencil manda hasta 240 por segundo. */
const pendMove = new Map(); let moveRaf = 0, frameFns = new Set(), frameRaf = 0;
function frameOnce(fn){ frameFns.add(fn); if (!frameRaf) frameRaf = requestAnimationFrame(() => { frameRaf = 0; const f = [...frameFns]; frameFns.clear(); f.forEach(g => safe(g)()); }); }
function flushMove(){
  if (moveRaf) { cancelAnimationFrame(moveRaf); moveRaf = 0; }
  if (!pendMove.size) return;
  const evs = [...pendMove.values()]; pendMove.clear();
  evs.forEach(ev => safe(onMove)(ev));
}
const byTouch = e => e.pointerType === 'touch';
function pDown(e){
  if (byTouch(e)) {
    if (pencilOnly()) { tDown(e); return; }
    /* Con «Pencil y dedo», la palma también se ignora mientras se dibuja con el lápiz. */
    if (!NATIVE && (penBusy() || performance.now() - penUpAt < 400 || isPalm(e))) { e.preventDefault(); palm.add(e.pointerId); return; }
  }
  if (e.pointerType === 'pen') {
    penIds.add(e.pointerId); penSeen = performance.now();
    /* El lápiz manda: si había dedos ampliando, se dejan de tener en cuenta. */
    if (zt.size) { zt.forEach((v, id) => palm.add(id)); zt.clear(); zEnd(); }
    if (ptrs.size) { [...ptrs.keys()].forEach(id => { if (id !== e.pointerId) palm.add(id); }); }
  }
  flushMove();
  onDown(e);
}
function pMove(e){
  if (e.pointerType === 'pen') penSeen = performance.now();
  if (palm.has(e.pointerId)) return;
  if (byTouch(e) && pencilOnly()) { tMove(e); return; }
  pendMove.set(e.pointerId, e);
  if (!moveRaf) moveRaf = requestAnimationFrame(() => { moveRaf = 0; flushMove(); });
}
function pEnd(e, cancel){
  if (e.pointerType === 'pen') { penIds.delete(e.pointerId); penUpAt = performance.now(); }
  if (palm.has(e.pointerId)) { palm.delete(e.pointerId); if (ptrs.has(e.pointerId)) { ptrs.delete(e.pointerId); } return; }
  if (byTouch(e) && pencilOnly()) { tUp(e); return; }
  flushMove();
  if (cancel) onCancel(e); else onUp(e);
}
svg.addEventListener('pointerdown', safe(pDown));
svg.addEventListener('pointermove', safe(pMove));
svg.addEventListener('pointerup', safe(e => pEnd(e, false)));
svg.addEventListener('pointercancel', safe(e => pEnd(e, true)));
svg.addEventListener('pointerleave', e => {
  if (e.pointerType === 'touch' || ptrs.has(e.pointerId)) return;
  if (hoverPt) { pendMove.delete(e.pointerId); hoverPt = null; if (!wireDraft) hideSize(); renderOverlay(); }
  if (placePt) { pendMove.delete(e.pointerId); placePt = null; setGuides(); renderOverlay(); }
});
let wheelT = 0;
let wAcc = null, wVg = false, wPinchAt = 0;
function wheelEnd(){ clearTimeout(wheelT); wheelT = setTimeout(() => { try { if (wVg) { wVg = false; vgEnd(); } else applyView(); } catch (er) { recover(); } }, 140); }
function wheelFlush(){
  const a = wAcc; wAcc = null;
  if (!a || !doc) return;
  if (a.z) { if (!ptrs.size && !zt.size) { vgStart(); wVg = true; } zoomAt(Math.exp(-clamp(a.z, -300, 300) * 0.01), a.cx, a.cy, true); }
  if (a.dx || a.dy) { view.x += a.dx / view.s; view.y += a.dy / view.s; applyView(true); }
  wheelEnd();
}
svg.addEventListener('wheel', e => {
  e.preventDefault();
  const f = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
  if (!wAcc) { wAcc = {z:0, dx:0, dy:0, cx:e.clientX, cy:e.clientY}; requestAnimationFrame(() => { try { wheelFlush(); } catch (er) { recover(); } }); }
  if (e.ctrlKey || e.metaKey) { wAcc.z += e.deltaY * f; wAcc.cx = e.clientX; wAcc.cy = e.clientY; wPinchAt = performance.now(); }
  else { wAcc.dx += (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * f; wAcc.dy += (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * f; }
}, {passive:false});
/* Safari del Mac: pellizcar en el trackpad llega como «gesture». En el iPad los dedos van por su camino (no se usa esto). */
let gz = null;
['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => {
  e.preventDefault();
  if (navigator.maxTouchPoints > 0 || !doc || !$('#home').hidden) return;
  try {
    if (t === 'gesturestart') { gz = {s0:view.s}; return; }
    if (!gz || performance.now() - wPinchAt < 400) return;
    if (t === 'gesturechange' && e.scale > 0) {
      const r = stage.getBoundingClientRect(), cx = e.clientX || r.left + r.width / 2, cy = e.clientY || r.top + r.height / 2;
      if (!ptrs.size) { vgStart(); wVg = true; }
      zoomAt(gz.s0 * e.scale / view.s, cx, cy, true); wheelEnd();
    } else if (t === 'gestureend') gz = null;
  } catch (er) { recover(); }
}, {passive:false}));
svg.addEventListener('lostpointercapture', safe(e => {
  if (e.pointerType === 'pen' && penIds.has(e.pointerId)) { penIds.delete(e.pointerId); penUpAt = performance.now(); }
  if (zt.has(e.pointerId) || palm.has(e.pointerId)) { tUp(e); palm.delete(e.pointerId); return; }
  if (ptrs.has(e.pointerId)) { flushMove(); onCancel(e); }
}));
/* Al cambiar de app, girar el iPad o perder el foco, cualquier gesto a medias se termina limpio. */
const gestureReset = () => { try { flushMove(); if (act) cancelAct(); ptrs.clear(); inputReset(); vgEnd(); } catch (er) {} };
window.addEventListener('blur', gestureReset);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') gestureReset(); });
window.addEventListener('orientationchange', gestureReset);
if (window.visualViewport) window.visualViewport.addEventListener('resize', () => requestAnimationFrame(() => { applyView(); edEnsureVisible(); if (!dd.hidden) ddPlace(); }));
let lastPType = 'mouse';
svg.addEventListener('pointerdown', e => { lastPType = e.pointerType; }, true);
svg.addEventListener('dblclick', e => { e.preventDefault(); if (tool === 'wire' && wireDraft && lastPType === 'mouse') finishDraft(); });
svg.addEventListener('contextmenu', e => e.preventDefault());

/* ---------- Herramientas y avisos ---------- */
function setTool(t, kind){
  hoverPt = null; placePt = null; hideSize(); setGuides();
  if (wireDraft && t !== 'wire') finishDraft();
  if (sim && t !== 'sim') setSim(false);
  if ((t === 'hand' || t === 'erase' || t === 'addsym') && sel.size) { sel.clear(); renderProps(); }
  eraserPt = null;
  tool = t; placeKind = t === 'place' ? kind : null;
  if (t !== 'place') placeRot = 0;
  document.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === t)));
  document.querySelectorAll('.tile').forEach(b => b.setAttribute('aria-pressed', String(t === 'place' && b.dataset.k === kind)));
  updateBanner(); renderOverlay();
}
function setSim(on){
  if (on) edClose(true);
  sim = on;
  if (on) { simReset(); if (wireDraft) finishDraft(); tool = 'sel'; placeKind = null; sel.clear(); document.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', 'false')); document.querySelectorAll('.tile').forEach(b => b.setAttribute('aria-pressed', 'false')); }
  else { simReset(); document.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === tool))); }
  $('#b-sim').setAttribute('aria-pressed', String(on));
  renderEls(); renderOverlay(); renderProps(); updateBanner();
}
/* Barra pequeña de la herramienta: sin mensajes ni «OK». Solo sale cuando la herramienta tiene opciones
   (cable: tipo y color; colocar símbolo: cuál y girar; simulación). La herramienta elegida queda resaltada
   en la barra de arriba y sigue activa hasta que se elige otra. */
function updateBanner(){
  const b = $('#banner');
  let h = '', cls = '';
  const stepBtns = `<button class="bb${wstep() === 1 ? ' on' : ''}" data-b="ws-1" type="button" title="Cables y símbolos van de milímetro en milímetro">1 mm</button><button class="bb${wstep() === 5 ? ' on' : ''}" data-b="ws-5" type="button" title="Cables y símbolos van por la rejilla de 5 mm">5 mm</button>`;
  if (sim) {
    cls = 'sim';
    const sources = doc && doc.els.some(e => e.type === 'sym' && SYM[e.k].kind === 'source');
    h = `<span class="mtag">⚡ ${sources ? 'Simulación' : 'Simulación: falta una red o un generador'}</span><button class="bb" data-b="simreset" type="button">Reiniciar</button><button class="bb bx" data-b="simoff" type="button" aria-label="Salir de la simulación">✕</button>`;
  } else if (ed) {
    /* Escribiendo: Dictar y OK en esta barra fija de arriba; la letra, en la flechita ▾ de «Texto». */
    const msg = ed.kind === 'text' ? 'Intro: otra línea' : ed.kind === 'info' ? 'Cajetín · ' + CAJ_NAMES[ed.k] + ' · Tab: siguiente' : 'Nombre del recuadro';
    h = `<span class="mtag">${hesc(msg)}</span>${micBtnHTML()}<button class="tx ok" type="button" data-tx="ok" title="Terminar (${ed.kind === 'text' ? MODK + ' Intro' : 'Intro'} o Esc)">OK</button>`;
  } else if (tool === 'wire') {
    const dot = `<span class="dot" style="${swStyle(prefs.wireCol || 'negro')}"></span>`;
    if (wireDraft) h = `<span class="mtag">Cable: toca para hacer esquinas</span><button class="bb pri" data-b="wfinish" type="button">Terminar</button><button class="bb" data-b="wcancel" type="button">Cancelar</button>`;
    else h = `<button class="bb${wireKind === 'linea' ? ' on' : ''}" data-b="wk-linea" type="button">Línea</button><button class="bb${wireKind === 'barra' ? ' on' : ''}" data-b="wk-barra" type="button">Barra</button><button class="bb${wireKind === 'cable' ? ' on' : ''}" data-b="wk-cable" type="button" title="Cable grueso con su color, para cablear aparatos 2D">Cable 2D</button><button class="bb${wirePal ? ' on' : ''}" data-b="wcol" type="button" aria-label="Color del cable">${dot}Color</button>${stepBtns}`
      + (wirePal ? `<div class="bpal">${Object.keys(WCOL).map(k => `<button type="button" class="sw${(prefs.wireCol || 'negro') === k ? ' on' : ''}" data-b="wc-${k}" style="${swStyle(k)}" title="${hesc(wireColName(k))}" aria-label="${hesc(wireColName(k))}"></button>`).join('')}<div class="bpal-br"></div>${palGridHTML(/^#/.test(prefs.wireCol || '') ? prefs.wireCol : '', c => `data-b="wc-${c}"`)}<label class="sw sw-any" title="Otro color"><input type="color" id="wc-any" value="${/^#/.test(prefs.wireCol || '') ? prefs.wireCol : '#ff00aa'}" aria-label="Otro color"></label><span class="bpal-n">${hesc(wireColName(prefs.wireCol || 'negro'))}</span></div>` : '');
  } else if (tool === 'text') {
    h = `<span class="mtag">Toca el plano para escribir · la letra, en ▾ junto a Texto</span>`;
  } else if (tool === 'addsym') {
    h = `<span class="mtag">Toca un símbolo del plano para añadirlo a Mis símbolos</span><button class="bb pri" data-b="addsym-off" type="button">Terminar</button>`;
  } else if (tool === 'place' && SYM[placeKind]) {
    h = `<span class="mtag">${ICONS[placeKind] ? `<span class="micon">${ICONS[placeKind]}</span>` : ''}${hesc(SYM[placeKind].n)}</span><button class="bb" data-b="prot" type="button">Girar ↻${placeRot ? ' ' + placeRot * 90 + '°' : ''}</button>${stepBtns}`;
  }
  b.className = 'banner mini ' + cls;
  if (b.innerHTML !== h) b.innerHTML = h;
  b.hidden = !h;
  const two = tool === 'place' && SYM[placeKind] && SYM[placeKind].d2;
  $('#b-lib').setAttribute('aria-pressed', String(tool === 'place' && !two));
  $('#b-2d').setAttribute('aria-pressed', String(!!two));
}
$('#banner').addEventListener('input', e => { if (e.target.id === 'wc-any') { prefs.wireCol = e.target.value; savePrefs(); const n = $('#banner .bpal-n'); if (n) n.textContent = 'Otro color'; const d = $('#banner .dot'); if (d) d.setAttribute('style', swStyle(prefs.wireCol)); } });
$('#banner').addEventListener('change', e => { if (e.target.id === 'wc-any') { palAddRecent(e.target.value); wirePal = false; updateBanner(); } });
$('#banner').addEventListener('click', e => {
  const t = e.target.closest('[data-b]'); if (!t) return;
  const k = t.dataset.b;
  if (k === 'addsym-off') { setTool('sel'); return; }
  if (k === 'simoff') setSim(false);
  else if (k === 'simreset') { simReset(); renderEls(); }
  else if (k === 'wfinish') finishDraft();
  else if (k === 'wcancel') { wireDraft = null; hoverPt = null; hideSize(); renderOverlay(); updateBanner(); }
  else if (k === 'wk-linea' || k === 'wk-barra' || k === 'wk-cable') { wireKind = k.slice(3); updateBanner(); }
  else if (k === 'wcol') { wirePal = !wirePal; updateBanner(); }
  else if (k.startsWith('wc-')) { prefs.wireCol = k.slice(3); savePrefs(); wirePal = false; updateBanner(); }
  else if (k === 'prot') { placeRot = (placeRot + 1) % 4; if (placePt) placePt = null; setGuides(); renderOverlay(); updateBanner(); }
  else if (k === 'ws-1' || k === 'ws-5') { prefs.wstep = k === 'ws-5' ? 5 : 1; savePrefs(); updateBanner(); }
  else if (k === 'done') setTool('sel');
});
document.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', () => setTool(b.dataset.tool)));
$('#b-sim').addEventListener('click', () => setSim(!sim));
$('#b-undo').addEventListener('click', undo);
$('#b-redo').addEventListener('click', redo);
$('#z-in').addEventListener('click', () => zoomAt(1.25));
$('#z-out').addEventListener('click', () => zoomAt(0.8));
$('#z-fit').addEventListener('click', fit);
$('#b-caj').addEventListener('click', () => { if (sim) setSim(false); openCajetin(); });
/* Botón «Mano»: activar o desactivar el uso de la mano (los dedos) en el plano. Solo en pantallas táctiles. */
function updateHand(){
  const b = $('#b-hand'); if (!b) return;
  b.hidden = !!NATIVE || !(navigator.maxTouchPoints > 0);
  const on = !pencilOnly();
  b.setAttribute('aria-pressed', String(on));
  b.setAttribute('aria-label', on ? 'Mano activada' : 'Mano desactivada');
  const l = b.querySelector('.hand-l'); if (l) l.textContent = on ? 'Mano sí' : 'Mano no';
}
$('#b-hand').addEventListener('click', () => {
  prefs.input = pencilOnly() ? 'touch' : 'pencil'; savePrefs();
  updateHand(); if (doc) renderProps();
  toast(pencilOnly() ? 'Mano desactivada: se dibuja solo con el Apple Pencil. Con dos dedos amplías y mueves el plano.' : 'Mano activada: con el dedo también dibujas, eliges y mueves.', 4000);
});
updateHand();
$('#b-multi').addEventListener('click', () => { multi = !multi; $('#b-multi').setAttribute('aria-pressed', String(multi)); if (multi) toast('Arrastra un recuadro o toca elementos para seleccionar varios'); });

/* ---------- Biblioteca de símbolos ---------- */
function iconSVG(k){
  const d = SYM[k], el = {type:'sym', k, x:0, y:0, r:0, p:defaults(k), ls:0, icon:true};
  const prims = symPrims(el, {}, []);
  const b = d.bbf ? d.bbf(el.p) : d.bb, pad = d.d2 ? Math.max(1, (b[3] - b[1]) * 0.03) : 2.2;
  if (d.d2) {
    const w = b[2] - b[0] + 2 * pad, h = b[3] - b[1] + 2 * pad, s = Math.max(w, h), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
    return `<svg viewBox="${f2(cx - s / 2)} ${f2(cy - s / 2)} ${f2(s)} ${f2(s)}" xmlns="${NS}" font-family="Helvetica,Arial,sans-serif" stroke-linecap="round" stroke-linejoin="round">${svgOf(prims)}</svg>`;
  }
  const w = b[2] - b[0] + 2 * pad, h = b[3] - b[1] + 2 * pad, s = Math.max(w, h);
  const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
  return `<svg viewBox="${f2(cx - s / 2)} ${f2(cy - s / 2)} ${f2(s)} ${f2(s)}" xmlns="${NS}" font-family="Helvetica,Arial,sans-serif" stroke-linecap="round" stroke-linejoin="round">${svgOf(prims.map(p => p.t === 'x' ? p : Object.assign({}, p, {w:p.w ? Math.max(p.w, 0.5) : p.w})))}</svg>`;
}
const ICONS = {};
const CLOSED0 = ['mando', 'senal', 'alum', 'med', 'comp', 'con', 'plano'];
function buildLib(q){
  q = String(q || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const closed = Array.isArray(prefs.closed) ? prefs.closed : CLOSED0;
  const tile = k => { ICONS[k] = ICONS[k] || iconSVG(k); return `<button class="tile" type="button" data-k="${k}" aria-pressed="${tool === 'place' && placeKind === k}">${ICONS[k]}<span>${hesc(SYM[k].n)}</span></button>`; };
  const sect = (key, name, ks, open) => `<button class="cat" type="button" data-cat="${key}" aria-expanded="${open}"><span>${hesc(name)}</span><small>${ks.length}</small><svg class="chev" viewBox="0 0 24 24"><path d="M8 10l4 4 4-4"/></svg></button>` + (open ? `<div class="tiles">${ks.map(tile).join('')}</div>` : '');
  let h = '';
  const recent = (prefs.recent || []).filter(k => SYM[k] && !SYM[k].d2 && (!SYM[k].u || uVisible(k)));
  if (!q && recent.length) h += sect('_rec', 'Recientes', recent, !closed.includes('_rec'));
  /* Mis símbolos y los del archivo abierto */
  const mis = misKeys(), hit = k => !q || norm(SYM[k].n).includes(q);
  if (mis.filter(hit).length) h += sect('_mis', 'Mis símbolos', mis.filter(hit), !!q || !closed.includes('_mis'));
  CATS.forEach(c => {
    const ks = Object.keys(SYM).filter(k => SYM[k].cat === c.k && (!q || norm(SYM[k].n).includes(q) || norm(c.n).includes(q) || k.toLowerCase().includes(q)));
    if (!ks.length) return;
    h += sect(c.k, c.n, ks, !!q || !closed.includes(c.k));
  });
  $('#lib-list').innerHTML = h || '<p class="hint" style="padding:10px 4px">No hay ningún símbolo con ese nombre.</p>';
  $('#lib-q').placeholder = 'Buscar';
}
$('#lib-list').addEventListener('click', e => {
  const b = e.target.closest('[data-cat]'); if (!b || $('#lib-q').value.trim()) return;
  const closed = (Array.isArray(prefs.closed) ? prefs.closed : CLOSED0).slice();
  const k = b.dataset.cat, i = closed.indexOf(k);
  if (i >= 0) closed.splice(i, 1); else closed.push(k);
  prefs.closed = closed; savePrefs(); buildLib('');
});
function addRecent(k){
  if (SYM[k] && SYM[k].d2) { prefs.recent2 = [k].concat((prefs.recent2 || []).filter(x => x !== k && SYM[x])).slice(0, 8); savePrefs(); return; }
  const was = (prefs.recent || [])[0];
  prefs.recent = [k].concat((prefs.recent || []).filter(x => x !== k)).slice(0, 8);
  savePrefs();
  if (was !== k && !$('#lib').hidden && !$('#lib-q').value.trim()) { const L = $('#lib-list'), top = L.scrollTop; buildLib(''); L.scrollTop = top; }
}
$('#lib-q').addEventListener('input', e => buildLib(e.target.value));
/* Toca un símbolo para elegirlo, o arrástralo hasta la hoja. Sirve para el panel y para el menú desplegable. */
function tileDrag(list, itemSel, onTap, onDrop){
  let tp = null, ghost = null;
  list.addEventListener('pointerdown', e => {
    const t = e.target.closest(itemSel); if (!t || (e.button && e.button !== 0)) return;
    tp = {k:t.dataset.k, x:e.clientX, y:e.clientY, id:e.pointerId, moved:false, finger:e.pointerType === 'touch' && pencilOnly()};
    try { t.setPointerCapture(e.pointerId); } catch (er) {}
  });
  list.addEventListener('pointermove', e => {
    if (!tp || e.pointerId !== tp.id) return;
    const dx = e.clientX - tp.x, dy = e.clientY - tp.y;
    /* Con «Solo Apple Pencil», el dedo solo elige (toca) o desplaza la lista; arrastrar al plano es con el lápiz. */
    if (tp.finger) { if (Math.hypot(dx, dy) > 10) tp.moved = true; return; }
    if (!tp.moved && Math.hypot(dx, dy) > 10 && Math.abs(dx) > Math.abs(dy) * 0.8) {
      tp.moved = true;
      ghost = document.createElement('div'); ghost.className = 'dragghost'; ghost.innerHTML = ICONS[tp.k] || (ICONS[tp.k] = iconSVG(tp.k));
      $('#app').classList.add('dragging');
      document.body.appendChild(ghost);
    }
    if (ghost) { ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px'; }
  });
  const end = (e, cancel) => {
    if (!tp || e.pointerId !== tp.id) return;
    const k = tp.k, moved = tp.moved, finger = tp.finger; tp = null;
    if (ghost) { ghost.remove(); ghost = null; $('#app').classList.remove('dragging'); }
    if (cancel || !SYM[k]) return;
    if (moved && finger) return;
    if (moved) {
      const r = stage.getBoundingClientRect();
      if (e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) {
        if (sim) setSim(false);
        placeSymbol(k, toWorld(e.clientX, e.clientY));
        if (onDrop) onDrop(k);
      }
    } else onTap(k);
  };
  list.addEventListener('pointerup', e => end(e, false));
  list.addEventListener('pointercancel', e => end(e, true));
}
tileDrag($('#lib-list'), '.tile', k => {
  if (sim) setSim(false);
  if (tool === 'place' && placeKind === k) setTool('sel'); else setTool('place', k);
  if (isPhone() && tool === 'place') { libPhone = false; updatePanels(); }
}, () => { if (isPhone()) { libPhone = false; updatePanels(); } });

/* ---------- Menú desplegable «Símbolos»: buscar, elegir e insertar ---------- */
const dd = $('#dd'), ddList = $('#dd-list'), ddQ = $('#dd-q');
const ddCats = new Set(['_rec', '_mis']), ddCats2 = new Set(['_rec', 'd2prot']);
let ddMode = 'sym';
const ddBtn = () => $(ddMode === '2d' ? '#b-2d' : '#b-lib');
const catName2 = k => { const c = CATS2D.find(x => x.k === k); return c ? c.n : ''; };
const normS = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const catName = k => { const c = CATS.find(x => x.k === k); return c ? c.n : ''; };
/* Símbolos importados que se enseñan: los de «Mis símbolos» y los que usa el esquema abierto. */
/* El panel fijo de símbolos se rehace cuando cambian «Mis símbolos» o los del archivo abierto. */
function refreshLib(){ try { if (!$('#lib').hidden) { const L = $('#lib-list'), top = L.scrollTop; buildLib($('#lib-q').value); L.scrollTop = top; } } catch (e) {} }
function misKeys(){ return Object.keys(IMP.lib.MIS).filter(k => SYM[k]).sort((a, b) => SYM[a].n.localeCompare(SYM[b].n, 'es')); }
/* En la paleta solo salen los importados que el usuario ha añadido él mismo a «Mis símbolos». */
function uVisible(k){ return !!IMP.lib.MIS[k]; }
function openMis(){
  const ks = misKeys();
  $('#mis-list').innerHTML = ks.length ? ks.map(k => { ICONS[k] = ICONS[k] || iconSVG(k); return `<div class="misrow" data-k="${hesc(k)}">${ICONS[k]}<input type="text" value="${hesc(SYM[k].n)}" maxlength="60" aria-label="Nombre"><button class="btn del" type="button" data-mdel="1">Quitar</button></div>`; }).join('')
    : '<p class="hint">Todavía no hay ninguno. Selecciona un símbolo importado y toca «Añadir a Mis símbolos», o selecciona varias piezas y toca «Crear símbolo con lo seleccionado».</p>';
  openModal('#m-mis');
}
$('#mis-list').addEventListener('change', e => {
  const r = e.target.closest('.misrow'); if (!r || e.target.tagName !== 'INPUT') return;
  const k = r.dataset.k, n = e.target.value.trim();
  if (!n) { e.target.value = SYM[k] ? SYM[k].n : ''; return; }
  IMP.lib.addMis(k, n); IMP.lib.rename(k, n);
  if (doc) { commit(); renderProps(); }
  refreshLib();
});
$('#mis-list').addEventListener('click', e => {
  const b = e.target.closest('[data-mdel]'); if (!b) return;
  const r = b.closest('.misrow'), k = r.dataset.k;
  if (!confirm('¿Quitar «' + (SYM[k] ? SYM[k].n : '') + '» de Mis símbolos? Los esquemas que ya lo usan no cambian.')) return;
  IMP.lib.delMis(k); r.remove(); refreshLib();
  if (!$('#mis-list').children.length) openMis();
});
function ddBuild(){
  const q = normS(ddQ.value.trim()), two = ddMode === '2d', cats = two ? CATS2D : CATS, cn = two ? catName2 : catName, open = two ? ddCats2 : ddCats;
  const pool = Object.keys(SYM).filter(k => !!SYM[k].d2 === two && (!SYM[k].u || uVisible(k)));
  const item = (k, sub) => { ICONS[k] = ICONS[k] || iconSVG(k); return `<button class="dd-it${two ? ' d2' : ''}" type="button" role="menuitem" data-k="${k}">${ICONS[k]}<span>${hesc(SYM[k].n)}${sub ? `<small>${hesc(sub)}</small>` : ''}</span></button>`; };
  let h = '';
  if (q) {
    /* Primero lo que se llama justo así, luego lo que empieza así, luego lo que lo contiene. */
    const rank = k => { const n = normS(SYM[k].n); return n === q ? 0 : n.startsWith(q) ? 1 : new RegExp('(^|[^a-z0-9])' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(n) ? 2 : n.includes(q) ? 3 : k.toLowerCase().includes(q) ? 4 : normS(cn(SYM[k].cat)).includes(q) ? 5 : 9; };
    const ks = pool.map(k => [k, rank(k)]).filter(x => x[1] < 9).sort((a, b) => a[1] - b[1]).map(x => x[0]);
    h = ks.length ? ks.slice(0, 120).map(k => item(k, cn(SYM[k].cat))).join('') : `<p class="hint" style="padding:12px 6px">No hay ningún ${two ? 'aparato 2D' : 'símbolo'} con ese nombre.</p>`;
  } else {
    const sect = (key, name, ks) => { const o = open.has(key); return `<button class="cat dd-cat" type="button" data-cat="${key}" aria-expanded="${o}"><span>${hesc(name)}</span><small>${ks.length}</small><svg class="chev" viewBox="0 0 24 24"><path d="M8 10l4 4 4-4"/></svg></button>` + (o ? `<div class="dd-grp${two ? ' d2' : ''}" role="group">${ks.map(k => item(k)).join('')}</div>` : ''); };
    const recent = ((two ? prefs.recent2 : prefs.recent) || []).filter(k => SYM[k] && !!SYM[k].d2 === two && (!SYM[k].u || uVisible(k)));
    if (recent.length) h += sect('_rec', 'Recientes', recent);
    if (!two) {
      const mis = misKeys();
      if (mis.length) { h += sect('_mis', 'Mis símbolos', mis); if (open.has('_mis')) h += '<button class="dd-it dd-mis" type="button" data-mis="1"><span>Cambiar nombres o quitar de Mis símbolos…</span></button>'; }
    }
    cats.forEach(c => { const ks = pool.filter(k => SYM[k].cat === c.k); if (ks.length) h += sect(c.k, c.n, ks); });
  }
  ddList.innerHTML = h;
  const libOn = isPhone() ? libPhone : prefs.lib;
  $('#dd-panel').textContent = libOn ? 'Quitar el panel de símbolos de la izquierda' : 'Dejar el panel de símbolos fijo a la izquierda';
  $('#dd-panel').parentNode.hidden = two;
  dd.classList.toggle('two', two);
}
function ddPlace(){
  const b = ddBtn().getBoundingClientRect(), vw = innerWidth, vh = window.visualViewport ? window.visualViewport.height : innerHeight;
  const W = Math.min(ddMode === '2d' ? 360 : 320, vw - 12), left = clamp(b.left + b.width / 2 - W / 2, 6, vw - W - 6), top = b.bottom + 6;
  dd.style.width = W + 'px'; dd.style.left = left + 'px'; dd.style.top = top + 'px';
  dd.style.maxHeight = Math.max(220, vh - top - 10) + 'px';
}
function ddShow(mode){
  if (sim) setSim(false);
  edClose(true);
  ddQ.value = '';
  ddMode = mode === '2d' ? '2d' : 'sym';
  $('#b-lib').setAttribute('aria-expanded', 'false'); $('#b-2d').setAttribute('aria-expanded', 'false');
  dd.hidden = false; ddBtn().setAttribute('aria-expanded', 'true');
  dd.setAttribute('aria-label', ddMode === '2d' ? 'Aparatos 2D' : 'Símbolos');
  ddQ.placeholder = ddMode === '2d' ? 'Buscar aparato 2D' : 'Buscar símbolo';
  $('#dd-tip').textContent = ddMode === '2d' ? 'Aparatos vistos de frente, a escala 1:2 (luego puedes hacerlos más pequeños). Toca uno y luego el plano donde lo quieras, o arrástralo. Se alinean solos con el carril y con los de al lado, y sus tornillos son bornes para cablearlos.' : 'Toca un símbolo y luego el plano donde lo quieras (puedes poner varios), o arrástralo hasta su sitio.';
  ddBuild(); ddPlace(); ddList.scrollTop = 0;
  /* Con ratón o trackpad se puede escribir enseguida para buscar; en el iPad no se abre el teclado sin pedirlo. */
  if (window.matchMedia('(hover:hover) and (pointer:fine)').matches) { try { ddQ.focus({preventScroll:true}); } catch (er) {} }
}
function ddClose(){ if (dd.hidden) return; dd.hidden = true; $('#b-lib').setAttribute('aria-expanded', 'false'); $('#b-2d').setAttribute('aria-expanded', 'false'); if (document.activeElement && dd.contains(document.activeElement)) document.activeElement.blur(); }
/* Pone el símbolo en el centro de lo que se ve de la hoja (sin pisar otro símbolo ni el cajetín) y lo deja seleccionado. */
function insertSym(k){
  if (!SYM[k] || !doc) return;
  if (sim) setSim(false);
  if (wireDraft) finishDraft();
  edClose(true);
  setTool('sel');
  const [W, H] = pageSize(doc.page), r = stage.getBoundingClientRect();
  const c = toWorld(r.left + r.width / 2, r.top + r.height * (isNarrow() ? 0.3 : 0.45));
  let x = clamp(snapG(c[0]), 25, snapG(W - 25)), y = clamp(snapG(c[1]), 25, snapG(H - 25));
  const cb = cajetinBox(doc);
  if (cb && x >= cb[0] - 12 && y >= cb[1] - 14) y = snapG(cb[1] - 20);
  /* Si ahí ya hay algo dibujado, se busca al lado un hueco libre. */
  const others = doc.els.filter(e => e.type === 'sym' || e.type === 'text').map(elBox).concat(cb ? [cb] : []);
  const busy = (x, y) => { const b = elBox({type:'sym', k, x, y, r:0, p:defaults(k)}); return others.some(o => b[0] < o[2] + 2 && b[2] > o[0] - 2 && b[1] < o[3] + 2 && b[3] > o[1] - 2); };
  for (let i = 0; i < 60 && busy(x, y); i++) { x += GRID * 3; if (x > W - 25) { x = 25; y = y + GRID * 5 > H - 25 ? 25 : y + GRID * 5; } }
  placeSymbol(k, [x, y]);
  ddClose();
  const sp = [r.left + (x - view.x) * view.s, r.top + (y - view.y) * view.s];
  if (sp[0] < r.left + 20 || sp[0] > r.right - 20 || sp[1] < r.top + 20 || sp[1] > r.bottom - 20) { view.x = x - r.width / 2 / view.s; view.y = y - r.height / 2 / view.s; applyView(); }
  toast('«' + SYM[k].n + '» puesto en la hoja. Arrástralo a su sitio.');
}
$('#b-lib').addEventListener('click', () => { if (!dd.hidden && ddMode === 'sym') ddClose(); else ddShow('sym'); });
$('#b-2d').addEventListener('click', () => { if (!dd.hidden && ddMode === '2d') ddClose(); else ddShow('2d'); });
$('#dd-x').addEventListener('click', ddClose);
ddQ.addEventListener('input', () => { ddBuild(); ddList.scrollTop = 0; });
ddList.addEventListener('click', e => {
  if (e.target.closest('[data-mis]')) { ddClose(); openMis(); return; }
  const c = e.target.closest('[data-cat]');
  if (c) { const k = c.dataset.cat, set = ddMode === '2d' ? ddCats2 : ddCats; if (set.has(k)) set.delete(k); else set.add(k); const top = ddList.scrollTop; ddBuild(); ddList.scrollTop = top; const nb = ddList.querySelector(`[data-cat="${k}"]`); if (nb && e.detail === 0) nb.focus(); return; }
  /* Con el teclado (Enter o espacio sobre un símbolo) también se inserta. */
  const it = e.target.closest('.dd-it'); if (it && e.detail === 0) ddPick(it.dataset.k);
});
function ddPick(k){
  if (!SYM[k]) return;
  if (sim) setSim(false);
  ddClose();
  setTool('place', k);
}
tileDrag(ddList, '.dd-it', ddPick, () => ddClose());
$('#dd-panel').addEventListener('click', () => { if (isPhone()) libPhone = !libPhone; else { prefs.lib = !prefs.lib; savePrefs(); } updatePanels(); ddClose(); });
dd.addEventListener('keydown', e => {
  e.stopPropagation();
  if (e.key === 'Escape') { e.preventDefault(); ddClose(); return; }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const items = [ddQ, ...ddList.querySelectorAll('button')], i = items.indexOf(document.activeElement);
    const n = clamp((i < 0 ? 0 : i) + (e.key === 'ArrowDown' ? 1 : -1), 0, items.length - 1);
    items[n].focus(); if (items[n] !== ddQ) items[n].scrollIntoView({block:'nearest'});
  } else if (e.key === 'Enter' && e.target === ddQ) {
    e.preventDefault();
    const f = ddList.querySelector('.dd-it');
    if (f) ddPick(f.dataset.k);
    else { const c = ddList.querySelector('[data-cat]'); if (c) c.click(); }
  }
});
document.addEventListener('pointerdown', e => { if (!dd.hidden && !dd.contains(e.target) && !$('#b-lib').contains(e.target) && !$('#b-2d').contains(e.target)) ddClose(); }, true);
window.addEventListener('resize', () => { if (!dd.hidden) ddPlace(); });

