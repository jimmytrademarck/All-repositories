/* ---------- Dictado por voz ----------
   Lo dicho se escribe donde está el cursor del texto que se está escribiendo (también en el cajetín y en los
   recuadros). Usa el reconocimiento de voz del navegador; si no lo hay o no se deja, se puede dictar con el
   micrófono del teclado del iPad, que funciona sin conexión. */
let dict = null;
const SRec = () => window.SpeechRecognition || window.webkitSpeechRecognition || null;
const DICT_ERR = {'not-allowed':'No hay permiso para el micrófono. Actívalo en Ajustes, o dicta con el micrófono del teclado del iPad.', 'service-not-allowed':'El dictado de la app no está disponible aquí. Dicta con el micrófono del teclado del iPad (funciona sin internet) o, en el Mac, pulsando dos veces la tecla Control.', 'network':'El dictado de la app necesita internet. Dicta con el micrófono del teclado del iPad, que funciona sin conexión.', 'no-speech':'No te he oído. Vuelve a tocar «Dictar».', 'audio-capture':'No encuentro el micrófono.', 'aborted':'', 'language-not-supported':'El dictado en español no está disponible en este aparato. Usa el micrófono del teclado.'};
function dictToggle(){
  if (dict) { dictStop(); return; }
  if (!ed) return;
  if (NATIVE) {
    toast(NATIVE_WIN ? 'Para dictar, pulsa la tecla Windows + H y habla: lo que digas se escribe aquí.' : 'Para dictar, pulsa dos veces la tecla Control (o la tecla del micrófono 🎤) y habla: lo que digas se escribe aquí.', 8000);
    try { ied.focus({preventScroll:true}); } catch (er) { ied.focus(); }
    return;
  }
  const SR = SRec();
  if (!SR) { toast('Para dictar, pulsa el micrófono del teclado del iPad. En el Mac, pulsa dos veces la tecla Control (o Fn).', 6000); try { ied.focus({preventScroll:true}); } catch (er) { ied.focus(); } return; }
  const v = ied.value, a = typeof ied.selectionStart === 'number' ? ied.selectionStart : v.length, b = typeof ied.selectionEnd === 'number' ? ied.selectionEnd : a;
  const d = {pre:v.slice(0, a), post:v.slice(b), ed};
  try {
    const rec = new SR(); d.rec = rec;
    rec.lang = 'es-ES'; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
    rec.onresult = ev => {
      if (dict !== d || ed !== d.ed) return;
      let said = '';
      for (let i = 0; i < ev.results.length; i++) said += ev.results[i][0].transcript + ' ';
      said = said.replace(/\s+/g, ' ').trim();
      if (!said) return;
      const sep = d.pre && !/\s$/.test(d.pre) ? ' ' : '', after = d.post && !/^\s/.test(d.post) ? ' ' : '';
      if (!d.pre.trim()) said = said.charAt(0).toUpperCase() + said.slice(1);
      let nv = d.pre + sep + said + after + d.post;
      if (!ed.multi) nv = nv.replace(/[\r\n]+/g, ' ');
      ied.value = nv;
      const caret = (d.pre + sep + said).length;
      try { ied.setSelectionRange(caret, caret); } catch (er) {}
      edApply(nv); edPlace();
    };
    rec.onerror = ev => { const m = DICT_ERR[ev.error]; if (m !== '') toast(m || 'El dictado se ha parado (' + ev.error + ').', 6000); };
    rec.onend = () => { if (dict === d) { dict = null; refreshTxtUI(); } };
    rec.start();
    dict = d;
  } catch (er) { dict = null; toast('No se ha podido empezar a dictar. Usa el micrófono del teclado del iPad.', 5000); }
  refreshTxtUI();
}
/* quiet: al terminar de escribir no hace falta volver a pintar la barra. */
function dictStop(quiet){
  const d = dict; dict = null;
  if (d && d.rec) { try { d.rec.stop(); } catch (er) {} }
  if (d && !quiet) refreshTxtUI();
}
/* Muestra el tamaño mientras se arrastra el asa. */
let sizeT = 0;
function showSize(txt){ const t = $('#szbadge'); t.textContent = txt; t.hidden = false; clearTimeout(sizeT); }
function hideSize(){ clearTimeout(sizeT); sizeT = setTimeout(() => { $('#szbadge').hidden = true; }, 500); }
/* Doble toque en un símbolo: se abren sus datos para escribirlos. */
function focusProps(){
  if (isNarrow()) propsManual = true; else if (!prefs.props) { prefs.props = true; savePrefs(); }
  setPropsMin(false); renderProps();
  const f = $('#props-body input[type="text"], #props-body textarea');
  if (f) { try { f.focus({preventScroll:false}); f.select(); } catch (er) {} }
}

/* ---------- Selección: mover, girar, copiar, borrar ---------- */
function translateEl(e, dx, dy){
  if (e.type === 'wire') e.pts = e.pts.map(p => [p[0] + dx, p[1] + dy]);
  else { e.x += dx; e.y += dy; }
}
function prepareDrag(){
  const moving = doc.els.filter(e => sel.has(e.id));
  /* Al mover un símbolo, sus cables no le siguen: solo se mueve lo seleccionado (cada cable se estira o se acorta a mano). */
  const fine = moving.every(e => e.type === 'text');
  const excl = new Set(moving.map(e => e.id));
  const refs = [];
  for (const e of moving) {
    if (refs.length >= 60) break;
    if (e.type === 'sym') { refs.push([e.x, e.y]); symTerms(e).forEach(t => refs.push([t.x, t.y])); if (SYM[e.k] && SYM[e.k].d2) { const b = symBox(e); refs.push([b[0], b[1]], [b[2], b[3]]); } }
    else if (e.type === 'wire') e.pts.forEach(p => refs.push([p[0], p[1]]));
    else refs.push([e.x, e.y]);
  }
  return {moving, step: fine ? 1 : wstep(), dx:0, dy:0, refs:refs.slice(0, 60), excl, T:null};
}
function moveDrag(w){
  if (!act.T) act.T = alignTargets(act.excl);
  const m = alignMove(act.refs, act.T, w[0] - act.w0[0], w[1] - act.w0[1], act.step), dx = m.dx, dy = m.dy;
  setGuides(m.gx, m.gy);
  showSize(moveBadge(dx, dy, m.gx != null || m.gy != null));
  if (dx === act.dx && dy === act.dy) return;
  act.dx = dx; act.dy = dy;
  act.moving.forEach(e => { const g = gEls.querySelector(`[data-id="${e.id}"]`); if (g) g.setAttribute('transform', `translate(${dx} ${dy})`); });
  gOvl.setAttribute('transform', `translate(${dx} ${dy})`);
  gDots.style.opacity = '0';
  $('#app').classList.add('dragging');
}
function endDrag(){
  gOvl.removeAttribute('transform'); gDots.style.opacity = ''; $('#app').classList.remove('dragging');
  setGuides(); hideSize();
  if (act.dx || act.dy) {
    act.moving.forEach(e => translateEl(e, act.dx, act.dy));
    commit();
  }
  /* Solo se redibuja lo que se ha movido (en planos grandes, rehacer todo daba un tirón al soltar). */
  const changed = act.moving;
  if (sim || changed.length > 250) renderEls();
  else { changed.forEach(e => { if (byId(e.id)) rerenderEl(e); else dropEl(e); }); renderDots(); }
  renderOverlay();
}
/* Un cable que se ha quedado sin largo (sus dos puntas en el mismo sitio) se quita también de la pantalla. */
function dropEl(e){ const g = gEls.querySelector(`[data-id="${e.id}"]`); if (g) g.remove(); }
/* Escala de un aparato 2D al arrastrar su esquina: 1:1, 1:1,5, 1:2, 1:2,5… y de 1:5 en adelante, 1:6, 1:7… hasta 1:20. */
function scale2d(v){
  v = clamp(+v || 0.5, SCMIN, 2);
  let n = 1 / v; n = n < 5 ? Math.round(n * 2) / 2 : Math.round(n); n = clamp(n, 0.5, 1 / SCMIN);
  return Math.round(1000 / n) / 1000;
}
const escTxt = sc => '1:' + fmtN(Math.round(10 / (+sc || 1)) / 10);
/* Encoge o agranda todo lo seleccionado junto, desde su esquina de arriba a la izquierda: posiciones, tamaños, cables
   y letras. Así un cuadro entero se reduce sin que se separen sus aparatos. Los cables que no están seleccionados y
   llegaban a sus bornes se vuelven a enganchar. Devuelve false si algo quedaría demasiado pequeño o grande. */
function scaleGroup(f){
  const S = doc.els.filter(e => sel.has(e.id)); if (!S.length || !(f > 0)) return false;
  const nsc = e => (+e.sc > 0 ? +e.sc : 1) * f;
  if (S.some(e => e.type === 'sym' && (nsc(e) < SCMIN - 1e-9 || nsc(e) > 5))) return false;
  if (S.some(e => e.type === 'text' && ((+e.size || 3.5) * f < 0.8 || (+e.size || 3.5) * f > 40))) return false;
  if (S.some(e => e.type === 'frame' && (e.w * f < 2 || e.h * f > 2000 || e.w * f > 2000))) return false;
  const bx = S.map(e => elBox(e)), ax = Math.min(...bx.map(b => b[0])), ay = Math.min(...bx.map(b => b[1]));
  if (!isFinite(ax) || !isFinite(ay)) return false;
  const P = v => Math.round(v * 1000) / 1000, X = x => P(ax + (x - ax) * f), Y = y => P(ay + (y - ay) * f);
  const syms = S.filter(e => e.type === 'sym');
  S.forEach(e => {
    if (e.type === 'sym') { e.x = X(e.x); e.y = Y(e.y); const k = P(nsc(e)); if (Math.abs(k - 1) < 1e-6) delete e.sc; else e.sc = k; }
    else if (e.type === 'wire') { e.pts = e.pts.map(q => [X(q[0]), Y(q[1])]); if (e.k === 'cable') e.cw = clamp(P(wireCW(e) * f), 0.15, 3); }
    else if (e.type === 'text') { e.x = X(e.x); e.y = Y(e.y); e.size = P(clamp((+e.size || 3.5) * f, 0.8, 40)); }
    else if (e.type === 'frame') { e.x = X(e.x); e.y = Y(e.y); e.w = P(e.w * f); e.h = P(e.h * f); if (e.tx) e.tx = P(e.tx * f); }
  });
  const t1 = syms.map(e => symTerms(e)), T1 = t1.flat();
  /* Los extremos de los cables seleccionados quedan justo en los bornes (sin décimas de diferencia). */
  S.forEach(w => { if (w.type !== 'wire') return; [0, w.pts.length - 1].forEach(i => { const q = w.pts[i], t = T1.find(t => Math.abs(t.x - q[0]) < 0.05 && Math.abs(t.y - q[1]) < 0.05); if (t) w.pts[i] = [t.x, t.y]; }); });
  /* Los cables que no están seleccionados se quedan donde están. */
  return true;
}
/* Selecciona un cuadro 2D con todo lo que tiene dentro (aparatos, cables y textos), para moverlo o reducirlo junto. */
function selectInside(el){
  const b = symBox(el), m = 0.5, ids = new Set([el.id]);
  const inB = q => q[0] >= b[0] - m && q[1] >= b[1] - m && q[0] <= b[2] + m && q[1] <= b[3] + m;
  doc.els.forEach(e => {
    if (e === el) return;
    /* Los cables entran si tocan el cuadro (la derivación individual llega desde fuera). */
    if (e.type === 'wire') { if (e.pts.some(inB)) ids.add(e.id); return; }
    const q = elBox(e); if (q[0] >= b[0] - m && q[1] >= b[1] - m && q[2] <= b[2] + m && q[3] <= b[3] + m) ids.add(e.id);
  });
  /* Y los nombres de las salidas que hay justo debajo (la leyenda queda aparte: está más abajo o a un lado). */
  const k = symScale(el);
  const below = doc.els.filter(e => e.type === 'text' && !ids.has(e.id)).map(e => [e, elBox(e)])
    .filter(([, q]) => q[1] >= b[3] - m && q[0] >= b[0] - 20 && q[2] <= b[2] + 20).sort((p, q) => p[1][1] - q[1][1]);
  let edge = b[3] + 14 * k + 3;
  for (const [e, q] of below) { if (q[1] > edge + 4) break; ids.add(e.id); edge = Math.max(edge, q[3]); }
  sel = ids;
}
/* Cambia el tamaño de un símbolo. Los cables se quedan como están (no se estiran solos). */
function applyScale(el, sc){
  sc = clamp(Math.round((+sc || 1) * 1000) / 1000, SCMIN, 5);
  if (Math.abs(sc - 1) < 1e-6) delete el.sc; else el.sc = sc;
}
function rotateSel(dir){
  let n = 0;
  doc.els.forEach(e => {
    if (!sel.has(e.id)) return;
    if (e.type === 'sym') { e.r = (((e.r || 0) + dir) % 4 + 4) % 4; n++; }
    else if (e.type === 'text') { e.rot = e.rot === -90 ? 0 : -90; n++; }
  });
  if (n) { commit(); renderEls(); renderOverlay(); renderProps(); }
}
function deleteSel(){
  if (!sel.size) return;
  doc.els = doc.els.filter(e => !sel.has(e.id));
  sel.clear(); commit(); renderEls(); renderOverlay(); renderProps();
}
function copySel(){ clip = doc.els.filter(e => sel.has(e.id)).map(clone); pasteN = 0; }
/* ---------- Crear un símbolo con lo seleccionado, y separarlo otra vez ---------- */
/* Texto ya dibujado → hueco de texto de un símbolo (con su línea base y su giro). */
function textRun(p){
  const w = p.fw > 0 ? p.fw : textW(p.s, p.size, p.bold, p.ff), dx = p.anchor === 'end' ? -w : p.anchor === 'middle' ? -w / 2 : 0, dy = p.base === 'mid' ? p.size * 0.355 : 0;
  const th = (p.rot || 0) * Math.PI / 180, co = Math.cos(th), si = Math.sin(th);
  return {s:p.s, x:p.x + dx * co - dy * si, y:p.y + dx * si + dy * co, size:p.size, rot:p.rot || 0, bold:!!p.bold, it:!!p.it, ff:p.ff, c:p.c, w};
}
/* «Añadir símbolos»: tocar un símbolo del plano lo guarda en Mis símbolos con el nombre que se le ponga. */
function addSymAt(t){
  if (!t) { toast('Toca encima de un símbolo.'); return; }
  if (t.type !== 'sym' || !SYM[t.k]) { toast('Eso no es un símbolo. Para juntar varias piezas en uno, selecciónalas y toca «Crear símbolo con lo seleccionado».', 5000); return; }
  if (!SYM[t.k].u) { toast('«' + SYM[t.k].n + '» ya está en la paleta, en el menú Símbolos.', 4000); return; }
  if (IMP.lib.MIS[t.k]) { toast('Ya está en Mis símbolos como «' + SYM[t.k].n + '».', 4000); return; }
  sel = new Set([t.id]); renderOverlay();
  const n = prompt('Nombre del símbolo en Mis símbolos', /^Símbolo importado/.test(SYM[t.k].n) ? '' : SYM[t.k].n);
  sel.clear();
  if (n == null || !n.trim()) { renderOverlay(); return; }
  if (!IMP.lib.addMis(t.k, n.trim())) { renderOverlay(); toast('No se pudo guardar: falta espacio en ' + DEVN + '.', 5000); return; }
  IMP.lib.rename(t.k, n.trim()); delete ICONS[t.k];
  commit(); renderEls(); renderOverlay(); refreshLib();
  toast('«' + n.trim() + '» añadido a Mis símbolos (menú Símbolos, arriba del todo).', 4000);
}
function groupSel(){
  const S = doc.els.filter(e => sel.has(e.id));
  if (S.length < 2) { toast('Selecciona dos o más cosas para juntarlas.'); return; }
  const n0 = 'Mi símbolo ' + (Object.keys(IMP.lib.MIS).length + 1);
  const name = prompt('Nombre del símbolo nuevo (se guarda en Mis símbolos)', n0);
  if (name == null) return;
  const nm = name.trim() || n0;
  const b = S.map(elBox).reduce((a, c) => [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[2], c[2]), Math.max(a[3], c[3])]);
  const ox = Math.round((b[0] + b[2])) / 2, oy = Math.round((b[1] + b[3])) / 2;
  const g = [], sl = [], vals = [], used = new Set();
  sorted(S).forEach(e => elPrims(e, null, []).forEach(p => {
    if (p.t === 'x') { if (!String(p.s).trim()) return; const t = textRun(p); sl.push(Object.assign({x:t.x - ox, y:t.y - oy, z:t.size, r:t.rot, b:t.bold ? 1 : 0, c:p.c && !/^#0{3}(0{3})?$/.test(p.c) ? p.c : '', l:IMP.slotLabel(t.s, used), d:t.s}, p.fw ? {fw:p.fw} : {}, p.ff ? {ff:p.ff} : {}, p.it ? {it:1} : {})); vals.push(t.s); return; }
    const q = IMP.primToDef(p, ox, oy); if (q) g.push(q);
  }));
  /* Bornes: donde le llega un cable (o un borne) de fuera, los bornes libres de sus símbolos
     y las puntas sueltas de sus líneas que quedan en el borde. */
  const ids = new Set(S.map(e => e.id)), others = doc.els.filter(e => !ids.has(e.id));
  const ends = []; others.forEach(e => { if (e.type === 'wire') ends.push(e.pts[0], e.pts[e.pts.length - 1]); else if (e.type === 'sym') symTerms(e).forEach(t => ends.push([t.x, t.y])); });
  const nr = (p, q) => Math.abs(p[0] - q[0]) < 0.3 && Math.abs(p[1] - q[1]) < 0.3;
  const outside = p => ends.some(q => nr(p, q)) || others.some(o => o.type === 'wire' && onWire(p, o.pts, 0.3));
  const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, T = [];
  const addT = (p, d) => { if (!T.some(t => nr(t, p))) T.push([p[0], p[1], d]); };
  S.filter(e => e.type === 'sym').forEach(e => symTerms(e).forEach(t => {
    const p = [t.x, t.y];
    const inner = S.some(o => o !== e && (o.type === 'wire' ? onWire(p, o.pts, 0.05) : o.type === 'sym' && symTerms(o).some(u => nr(p, [u.x, u.y]))));
    if (outside(p) || !inner) addT(p, t.ax === 'v' ? (p[1] < cy ? 'n' : 's') : (p[0] < cx ? 'w' : 'e'));
  }));
  S.filter(e => e.type === 'wire').forEach(w => [[w.pts[0], w.pts[1]], [w.pts[w.pts.length - 1], w.pts[w.pts.length - 2]]].forEach(([p, q]) => {
    const edge = Math.min(Math.abs(p[0] - b[0]), Math.abs(p[0] - b[2]), Math.abs(p[1] - b[1]), Math.abs(p[1] - b[3])) < 0.6;
    const inner = S.some(o => o !== w && (o.type === 'wire' ? onWire(p, o.pts, 0.05) : o.type === 'sym' && symTerms(o).some(u => nr(p, [u.x, u.y]))));
    if (outside(p) || (edge && !inner)) { const dx = p[0] - q[0], dy = p[1] - q[1]; addT(p, Math.abs(dy) >= Math.abs(dx) ? (dy < 0 ? 'n' : 's') : (dx < 0 ? 'w' : 'e')); }
  }));
  const k = IMP.lib.make(nm, g, sl, T.map(t => [t[0] - ox, t[1] - oy, t[2]]));
  if (!k) { toast('No se pudo crear el símbolo con eso.'); return; }
  IMP.lib.rename(k, nm);
  const saved = IMP.lib.addMis(k, nm);
  delete ICONS[k];
  const p = {}; SYM[k].props.forEach((f, i) => { p[f.k] = vals[i] != null ? vals[i] : ''; });
  const el = {type:'sym', id:uid(), k, x:ox, y:oy, r:0, p};
  const zs = S.filter(e => e.zo != null).map(e => e.zo); if (zs.length) el.zo = Math.min(...zs);
  doc.els = doc.els.filter(e => !ids.has(e.id)); doc.els.push(el);
  sel = new Set([el.id]);
  commit(); renderEls(); renderOverlay(); renderProps();
  refreshLib();
  toast(saved ? '«' + nm + '» creado y guardado en Mis símbolos (menú Símbolos).' : '«' + nm + '» creado. No se pudo guardar en Mis símbolos: falta espacio.', 4500);
}
function explodeSel(){
  const el = byId([...sel][0]); if (!el || el.type !== 'sym' || !SYM[el.k] || !SYM[el.k].u) return;
  const out = [], rest = [];
  /* Cada pieza sale con su aspecto exacto (grosor, color, discontinuo, puntas) y en su mismo orden de dibujo. */
  const z = el.zo != null ? {zo:el.zo} : {};
  symPrims(el, {}, []).forEach(p => {
    if (p.t === 'x') { if (String(p.s).trim()) { const t = textRun(p); if (p.fw) t.w = p.fw; t.ff = p.ff; out.push(Object.assign(IMP.exactText(t), {id:uid()}, z)); } return; }
    if (p.t === 'p' && !p.fill && p.w > 0 && p.pts.length >= 2) {
      const pts = simplify(p.close ? p.pts.concat([p.pts[0]]) : p.pts);
      if (pts.length >= 2) {
        const col = /^#[0-9a-f]{6}$/i.test(p.c || '') ? p.c.toLowerCase() : /^#[0-9a-f]{3}$/i.test(p.c || '') ? '#' + p.c.slice(1).split('').map(x => x + x).join('').toLowerCase() : '#000000';
        const w = {type:'wire', id:uid(), pts, k:'linea', n:'', txt:'', col, lw:p.w, cap:p.cap || 'round', join:p.join || 'round', nd:1};
        if (p.dash) { w.dash = p.dash; if (p.dp) w.dp = p.dp; }
        out.push(Object.assign(w, z)); return;
      }
    }
    rest.push(p);
  });
  if (rest.length) {
    const k = IMP.lib.make(SYM[el.k].n.replace(/ \(resto\)$/, '') + ' (resto)', rest.map(p => IMP.primToDef(p, el.x, el.y)).filter(Boolean), [], []);
    if (k) out.push(Object.assign({type:'sym', id:uid(), k, x:el.x, y:el.y, r:0, p:{}}, z));
  }
  if (!out.length) return;
  doc.els = doc.els.filter(e => e.id !== el.id).concat(out);
  sel = new Set(out.map(e => e.id));
  commit(); renderEls(); renderOverlay(); renderProps();
  refreshLib();
  toast('Separado en ' + out.length + ' piezas. Siguen seleccionadas.', 3500);
}
function pasteClip(dx, dy){
  if (!clip || !clip.length) return;
  pasteN++;
  const news = clip.map(e => {
    const n = clone(e); n.id = uid();
    translateEl(n, dx != null ? dx : 10 * pasteN, dy != null ? dy : 10 * pasteN);
    return n;
  });
  news.forEach(n => {
    if (n.type === 'sym' && n.p) {
      const m = /^([A-Za-z]+)(\d+)$/.exec(n.p.ref || '');
      if (isStrip(n.k)) { const st = nextStrip(stripId(n).r); n.p.ref = st.r; n.p.num = st.n; }
      else if (m) n.p.ref = nextRef(m[1]);
      if (n.k === 'salida' && /^C\d+$/i.test(n.p.circ || '')) n.p.circ = nextCirc();
    }
    if (n.type === 'frame') doc.els.unshift(n); else doc.els.push(n);
  });
  sel = new Set(news.map(n => n.id));
  commit(); renderEls(); renderOverlay(); renderProps();
}
function duplicateSel(){
  const els = doc.els.filter(e => sel.has(e.id)); if (!els.length) return;
  const b = els.map(elBox).reduce((a, c) => [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[2], c[2]), Math.max(a[3], c[3])]);
  const only = els.length === 1 && els[0].type === 'sym';
  copySel();
  pasteClip(only ? Math.max(GRID * 2, snapG(b[2] - b[0] + 6)) : 10, only ? 0 : 10);
}

/* ---------- Gestos sobre la hoja ---------- */
/* Goma: borra lo que hay bajo el dedo o el lápiz. Al arrastrar se toman puntos intermedios
   para no saltarse nada aunque el gesto sea rápido. Todo lo borrado en un gesto se deshace de una vez. */
function eraseAt(cx, cy){
  const hit = document.elementFromPoint(cx, cy);
  const g = hit && hit.closest ? hit.closest('[data-id]') : null;
  if (!g || !gEls.contains(g)) return;
  const id = g.dataset.id;
  if (act.gone.has(id) || !byId(id)) return;
  act.gone.add(id);
  doc.els = doc.els.filter(e => e.id !== id);
  sel.delete(id);
  g.remove();
  renderDots();
}
function eraseAlong(x0, y0, x1, y1){
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 5));
  for (let i = 1; i <= n; i++) eraseAt(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n);
}
function endErase(a){
  eraserPt = null;
  if (a.gone.size) { commit(); renderEls(); renderProps(); }
  renderOverlay();
}
let eraserPt = null;
function cancelAct(){
  vgEnd();
  if (!act) return;
  if (act.type === 'erase') { const a = act; act = null; endErase(a); return; }
  if (act.type === 'drag') { gOvl.removeAttribute('transform'); gDots.style.opacity = ''; $('#app').classList.remove('dragging'); renderEls(); }
  if (act.type === 'seg') { act.el.pts = act.orig; renderEls(); }
  if (act.type === 'resize') { act.el.w = act.ow; act.el.h = act.oh; renderEls(); }
  if (act.type === 'scale') { applyScale(act.el, act.sc0); renderEls(); }
  if (act.type === 'tsize') { act.el.size = act.z0; renderEls(); }
  if (act.type === 'wend') { act.el.pts = act.orig; gDots.style.opacity = ''; renderEls(); }
  if (act.type === 'wire' || act.type === 'seg' || act.type === 'wend' || act.type === 'drag') hideSize();
  setGuides();
  act = null; renderOverlay();
}
function startPinch(){
  vgStart();
  const [a, b] = [...ptrs.values()];
  const r = stage.getBoundingClientRect();
  const m = {x:(a.x + b.x) / 2, y:(a.y + b.y) / 2};
  act = {type:'pinch', d0:Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), s0:view.s, wm:[view.x + (m.x - r.left) / view.s, view.y + (m.y - r.top) / view.s]};
}
function doPinch(){
  const [a, b] = [...ptrs.values()];
  const r = stage.getBoundingClientRect();
  const d = Math.hypot(a.x - b.x, a.y - b.y), m = {x:(a.x + b.x) / 2, y:(a.y + b.y) / 2};
  const s = clamp(act.s0 * d / act.d0, 0.4, 40);
  view.s = s; view.x = act.wm[0] - (m.x - r.left) / s; view.y = act.wm[1] - (m.y - r.top) / s;
  vgSet();
}
function onDown(e){
  if (e.button && e.button !== 0 && e.button !== 1) return;
  e.preventDefault();
  const ae = document.activeElement;
  if (ae && ae !== document.body && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) ae.blur();
  /* El primer dedo de un gesto nuevo: si quedaba algún dedo «recordado» de antes (el iPhone a veces no avisa
     al levantarlo), se olvida. Así un dedo nunca se toma por dos ni la hoja se queda sin responder. */
  if (e.isPrimary && ptrs.size) { if (act && act.pressed) simPress.delete(act.pressed); if (act && act.type !== 'pinch') cancelAct(); ptrs.clear(); act = null; }
  try { svg.setPointerCapture(e.pointerId); } catch (er) {}
  ptrs.set(e.pointerId, {x:e.clientX, y:e.clientY});
  if (ptrs.size === 2) { if (act && act.pressed) { simPress.delete(act.pressed); renderEls(); } cancelAct(); startPinch(); return; }
  if (ptrs.size > 2) return;
  const w = toWorld(e.clientX, e.clientY);
  const hEl = e.target.closest ? e.target.closest('[data-h]') : null;
  const tEl = e.target.closest ? e.target.closest('[data-id]') : null;
  const target = tEl ? byId(tEl.dataset.id) : null;
  const base = {x0:e.clientX, y0:e.clientY, w0:w, moved:false, pid:e.pointerId, ptype:e.pointerType, target, vx:view.x, vy:view.y};
  if (e.button === 1 || e.altKey) { act = Object.assign(base, {type:'pan'}); return; }
  if (sim) {
    act = Object.assign(base, {type:'simtap'});
    if (target && target.type === 'sym' && /^p/.test(SYM[target.k].mode || '')) { act.pressed = target.id; simPress.add(target.id); renderEls(); }
    return;
  }
  if (tool === 'hand') { act = Object.assign(base, {type:'pan', hand:true}); return; }
  if (tool === 'erase') {
    /* Con el dedo se espera a que se mueva o se levante: si llega un segundo dedo es un pellizco y no se borra nada. */
    act = Object.assign(base, {type:'erase', gone:new Set(), lx:e.clientX, ly:e.clientY, pending:e.pointerType === 'touch'});
    eraserPt = w;
    if (!act.pending) eraseAt(e.clientX, e.clientY);
    renderOverlay();
    return;
  }
  if (tool === 'wire') { act = Object.assign(base, {type:'wire', s0:wireSnap(w)}); return; }
  /* Con un símbolo elegido, cada toque pone uno (también encima de un cable, para intercalarlo). */
  if (tool === 'place' && SYM[placeKind]) { act = Object.assign(base, {type:'place'}); return; }
  if (tool === 'text') { act = Object.assign(base, {type:'textplace'}); return; }
  if (tool === 'frame') { act = Object.assign(base, {type:'framedraw'}); return; }
  if (tool === 'addsym') { act = Object.assign(base, {type:'addsym'}); return; }
  if (hEl && hEl.dataset.h && sel.size === 1) {
    const f = byId([...sel][0]), h = hEl.dataset.h;
    if (f && h === 'resize' && f.type === 'frame') { act = Object.assign(base, {type:'resize', el:f, ow:f.w, oh:f.h}); return; }
    if (f && (h === 'wend0' || h === 'wend1') && f.type === 'wire') { act = Object.assign(base, {type:'wend', el:f, which:h === 'wend1' ? 1 : 0, orig:f.pts.map(p => [p[0], p[1]])}); return; }
    /* f0: dónde se cogió el asa; el tamaño cambia según cuánto se aleja el dedo desde ahí (sin saltos al empezar). */
    const proj = (v, p) => ((p[0] - f.x) * v[0] + (p[1] - f.y) * v[1]) / ((v[0] * v[0] + v[1] * v[1]) || 1);
    if (f && h === 'scale' && f.type === 'sym') { const b = symBox(f), v0 = [b[2] - f.x, b[3] - f.y]; act = Object.assign(base, {type:'scale', el:f, sc0:symScale(f), v0, f0:Math.max(0.2, proj(v0, w))}); return; }
    if (f && h === 'tsize' && f.type === 'text') { const b = textBox(f), v0 = [b[2] - f.x, b[3] - f.y]; act = Object.assign(base, {type:'tsize', el:f, z0:+f.size || 3.5, v0, f0:Math.max(0.2, proj(v0, w))}); return; }
  }
  if (target) {
    base.wasSel = sel.size === 1 && sel.has(target.id);
    if (multi || e.shiftKey || e.metaKey || (e.ctrlKey && !ON_MAC)) { act = Object.assign(base, {type:'toggle'}); return; }
    /* Pinchar en el extremo de un cable (aunque no esté seleccionado) lo estira desde ahí. */
    if (target.type === 'wire') {
      const tolE = (e.pointerType === 'touch' ? 16 : 10) / view.s, p0 = target.pts[0], p1 = target.pts[target.pts.length - 1];
      const d0 = Math.hypot(w[0] - p0[0], w[1] - p0[1]), d1 = Math.hypot(w[0] - p1[0], w[1] - p1[1]);
      if (Math.min(d0, d1) <= tolE) {
        sel = new Set([target.id]); renderOverlay(); renderProps();
        act = Object.assign(base, {type:'wend', el:target, which:d1 < d0 ? 1 : 0, orig:target.pts.map(p => [p[0], p[1]])});
        return;
      }
    }
    if (!sel.has(target.id)) { sel = new Set([target.id]); renderOverlay(); renderProps(); }
    if (target.type === 'wire' && sel.size === 1) { act = Object.assign(base, {type:'seg', el:target, segI:nearestSeg(target.pts, w), orig:target.pts.map(p => [p[0], p[1]])}); return; }
    act = Object.assign(base, {type:'drag'}, prepareDrag());
    return;
  }
  if (multi || e.pointerType === 'mouse' || e.pointerType === 'pen') act = Object.assign(base, {type:'boxsel', add:e.shiftKey || multi});
  else act = Object.assign(base, {type:'pan'});
}
function onMove(e){
  if (!ptrs.has(e.pointerId)) {
    if (tool === 'wire' && e.pointerType !== 'touch' && !sim) {
      hoverPt = wireSnap(toWorld(e.clientX, e.clientY));
      if (wireDraft) showSize(wireBadge(draftRoute(hoverPt), hoverPt.kind));
      renderOverlay();
    }
    else if (tool === 'erase' && e.pointerType !== 'touch') { eraserPt = toWorld(e.clientX, e.clientY); renderOverlay(); }
    else if (tool === 'place' && e.pointerType !== 'touch' && !sim) placeHover(toWorld(e.clientX, e.clientY));
    return;
  }
  ptrs.set(e.pointerId, {x:e.clientX, y:e.clientY});
  if (act && act.type === 'pinch') { if (ptrs.size >= 2) doPinch(); return; }
  if (!act || e.pointerId !== act.pid) return;
  if (act.type === 'erase') { const w = toWorld(e.clientX, e.clientY); if (act.pending) { act.pending = false; eraseAt(act.lx, act.ly); } eraseAlong(act.lx, act.ly, e.clientX, e.clientY); act.lx = e.clientX; act.ly = e.clientY; eraserPt = w; renderOverlay(); return; }
  const dxp = e.clientX - act.x0, dyp = e.clientY - act.y0;
  if (!act.moved && Math.hypot(dxp, dyp) < (act.ptype === 'touch' ? 9 : 4)) return;
  act.moved = true;
  const w = toWorld(e.clientX, e.clientY);
  switch (act.type) {
    case 'place': if (act.ptype !== 'touch') { placeHover(w); break; }
      /* falls through: con el dedo, arrastrar mueve la hoja */
    case 'pan': case 'simtap': case 'textplace': case 'addsym':
      vgStart(); view.x = act.vx - dxp / view.s; view.y = act.vy - dyp / view.s; vgSet(); break;
    case 'drag': moveDrag(w); break;
    case 'erase': eraseAlong(act.lx, act.ly, e.clientX, e.clientY); act.lx = e.clientX; act.ly = e.clientY; eraserPt = w; renderOverlay(); break;
    case 'seg': {
      const d = [snapW(w[0] - act.w0[0]), snapW(w[1] - act.w0[1])];
      act.el.pts = moveSegPts(act.orig, act.segI, d);
      rerenderEl(act.el); renderOverlay(); gDots.style.opacity = '0';
      { const a0 = act.orig[act.segI], b0 = act.orig[act.segI + 1]; showSize('Tramo movido ' + fmtN(near(a0[1], b0[1]) ? Math.abs(d[1]) : Math.abs(d[0])) + ' mm'); }
      break;
    }
    case 'resize': act.el.w = Math.max(10, snapW(act.ow + w[0] - act.w0[0])); act.el.h = Math.max(10, snapW(act.oh + w[1] - act.w0[1])); rerenderEl(act.el); renderOverlay(); showSize(fmtN(Math.round(act.el.w * 10) / 10) + ' × ' + fmtN(Math.round(act.el.h * 10) / 10) + ' mm'); break;
    case 'wend': {
      const sn = endSnap(w, act.el), other = act.orig[act.which ? 0 : act.orig.length - 1];
      if (eqp(sn.p, other)) break;
      act.el.pts = stretchEnd(act.orig, act.which, sn.p);
      act.snap = sn.kind;
      rerenderEl(act.el); renderOverlay(); gDots.style.opacity = '0';
      showSize('Largo ' + fmtN(wlen(simplify(act.el.pts))) + ' mm' + (sn.kind === 'term' ? ' · en el borne' : sn.kind === 'wire' ? ' · sobre el cable' : ''));
      break;
    }
    case 'scale': case 'tsize': {
      /* Se mide cuánto se ha alejado el dedo del punto de anclaje en la dirección de la esquina. */
      const v = act.v0, L = v[0] * v[0] + v[1] * v[1] || 1, f = ((w[0] - act.el.x) * v[0] + (w[1] - act.el.y) * v[1]) / L / act.f0;
      if (act.type === 'scale') {
        const d2 = SYM[act.el.k] && SYM[act.el.k].d2;
        const sc = d2 ? scale2d(act.sc0 * f) : clamp(Math.round(act.sc0 * f * 4) / 4, 0.25, 4);
        if (sc !== symScale(act.el)) { applyScale(act.el, sc); rerenderEl(act.el); gDots.style.opacity = '0'; renderOverlay(); showSize(d2 ? 'Escala ' + escTxt(sc) : Math.round(sc * 100) + ' %'); }
      } else {
        const z = clamp(Math.round(act.z0 * f * 2) / 2, 1, 40);
        if (z !== act.el.size) { act.el.size = z; rerenderEl(act.el); renderOverlay(); showSize(fmtN(z) + ' mm'); }
      }
      break;
    }
    case 'boxsel': case 'framedraw': act.box = [act.w0[0], act.w0[1], w[0], w[1]]; renderOverlay(); break;
    case 'toggle': act.type = 'boxsel'; act.add = true; act.box = [act.w0[0], act.w0[1], w[0], w[1]]; renderOverlay(); break;
    case 'wire': {
      if (wireDraft) { hoverPt = wireSnap(w); act.preview = null; showSize(wireBadge(draftRoute(hoverPt), hoverPt.kind)); renderOverlay(); break; }
      if (!act.dir) act.dir = Math.abs(dxp) >= Math.abs(dyp) ? 'h' : 'v';
      const pl = wirePlan(act, w);
      act.preview = pl.pts; act.snapE = pl.s;
      showSize(wireBadge(pl.pts, pl.s.kind));
      renderOverlay();
      break;
    }
  }
}
function onUp(e){
  ptrs.delete(e.pointerId);
  if (act && act.type === 'pinch') {
    if (ptrs.size === 1) { const [id, p] = [...ptrs.entries()][0]; act = {type:'pan', pid:id, x0:p.x, y0:p.y, w0:toWorld(p.x, p.y), vx:view.x, vy:view.y, moved:true, ptype:'touch'}; }
    else if (!ptrs.size) act = null;
    if (!act) vgEnd();
    return;
  }
  if (!act || e.pointerId !== act.pid) return;
  const a = act; act = null; tcache = null;
  vgEnd();
  const w = toWorld(e.clientX, e.clientY);
  switch (a.type) {
    case 'simtap':
      if (a.pressed) { simPress.delete(a.pressed); renderEls(); break; }
      if (!a.moved && a.target && a.target.type === 'sym' && SYM[a.target.k].kind === 'switch') {
        const d = SYM[a.target.k], m = d.mode || 'brk', r = refKey(a.target);
        if (/^[ct]n[oc]$/.test(m) && r && simInfo && simInfo.coilRefs.has(r)) { toast('Lo mueve la bobina ' + a.target.p.ref + '. Actúa sobre lo que la alimenta.'); break; }
        if (simAct.has(a.target.id)) simAct.delete(a.target.id); else simAct.add(a.target.id);
        renderEls();
      }
      break;
    case 'place': if (SYM[placeKind] && (!a.moved || a.ptype !== 'touch')) placeSymbol(placeKind, w); setGuides(); break;
    case 'addsym': if (!a.moved) addSymAt(a.target); break;
    case 'textplace':
      if (a.moved) break;
      /* Con «Texto»: sobre un texto se edita ese texto; sobre el cajetín se escribe en su casilla; si no, texto nuevo. */
      if (a.target && (a.target.type === 'text' || a.target.type === 'frame')) { edOpen(a.target.type, a.target.id); break; }
      if (!a.target) { const f = cajetinFieldAt(doc, w); if (f) { edOpen('info', f.k, {selectAll:true}); break; } }
      addText(w);
      break;
    case 'framedraw':
      if (a.moved && a.box) { const b = a.box.map(v => snapG(v)); addFrame(Math.min(b[0], b[2]), Math.min(b[1], b[3]), Math.abs(b[2] - b[0]), Math.abs(b[3] - b[1])); }
      else addFrame(snapG(w[0]), snapG(w[1]), 60, 40);
      break;
    case 'wire': {
      hideSize();
      if (wireDraft) draftAdd(wireSnap(w));
      else if (a.moved) {
        if (!a.dir) a.dir = Math.abs(e.clientX - a.x0) >= Math.abs(e.clientY - a.y0) ? 'h' : 'v';
        const pl = wirePlan(a, w);
        if (!eqp(a.s0.p, pl.s.p)) addWire(pl.pts);
      }
      else { wireDraft = {pts:[a.s0.p], ax:a.s0.kind === 'grid' ? null : a.s0.ax}; updateBanner(); }
      renderOverlay();
      break;
    }
    case 'drag':
      if (a.moved) { act = a; endDrag(); act = null; break; }
      /* Tocar otra vez un texto ya seleccionado (o hacer doble clic) abre la escritura en el plano. */
      if (a.target && a.wasSel && (a.target.type === 'text' || a.target.type === 'frame')) { edOpen(a.target.type, a.target.id); break; }
      if (a.target && a.target.type === 'sym') {
        const now = Date.now();
        if (lastTap.id === a.target.id && now - lastTap.t < 450) { lastTap = {id:null, t:0}; focusProps(); break; }
        lastTap = {id:a.target.id, t:now};
      }
      break;
    case 'erase': if (a.pending) { act = a; eraseAt(a.lx, a.ly); act = null; } endErase(a); break;
    case 'seg':
      hideSize();
      if (a.moved) { a.el.pts = simplify(a.el.pts); gDots.style.opacity = ''; commit(); rerenderEl(a.el); if (sim) renderEls(); else renderDots(); }
      break;
    case 'resize': commit(); renderOverlay(); renderProps(); break;
    case 'wend':
      hideSize(); gDots.style.opacity = '';
      if (a.moved) {
        const pts = simplify(a.el.pts);
        a.el.pts = pts.length >= 2 ? pts : a.orig;
        commit(); rerenderEl(a.el); if (sim) renderEls(); else renderDots(); renderProps();
      }
      break;
    case 'scale': case 'tsize':
      hideSize(); gDots.style.opacity = '';
      if (a.moved) { commit(); if (sim) renderEls(); else renderDots(); renderProps(); }
      /* Un toque en el asa de un texto, sin arrastrar, también abre la escritura. */
      else if (a.type === 'tsize') edOpen('text', a.el.id);
      break;
    case 'toggle':
      if (a.target) { if (sel.has(a.target.id)) sel.delete(a.target.id); else sel.add(a.target.id); renderProps(); }
      break;
    case 'boxsel':
      if (a.moved && a.box) {
        const x0 = Math.min(a.box[0], a.box[2]), x1 = Math.max(a.box[0], a.box[2]), y0 = Math.min(a.box[1], a.box[3]), y1 = Math.max(a.box[1], a.box[3]);
        if (!a.add) sel.clear();
        doc.els.forEach(el => { const b = elBox(el); if (b[0] >= x0 && b[2] <= x1 && b[1] >= y0 && b[3] <= y1) sel.add(el.id); });
      } else {
        if (!a.add) sel.clear();
        /* Con ratón: un clic en una casilla del cajetín y se escribe en ella. */
        const f = !a.add && cajetinFieldAt(doc, w);
        if (f) { edOpen('info', f.k, {selectAll:true}); break; }
      }
      renderProps();
      break;
    case 'pan': case 'boxsel-tap':
      if (!a.moved && !a.hand) {
        /* Con el dedo: si había algo seleccionado, el primer toque solo lo suelta (así no sale el teclado sin querer). */
        if (sel.size) { sel.clear(); renderProps(); break; }
        const f = cajetinFieldAt(doc, w);
        if (f) edOpen('info', f.k, {selectAll:true});
      }
      break;
  }
  renderOverlay();
}
function onCancel(e){
  if (!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  if (!ptrs.size) vgEnd();
  if (act && act.pressed) { simPress.delete(act.pressed); renderEls(); }
  if (act && act.type === 'pinch') { if (ptrs.size === 1) { const [id, p] = [...ptrs.entries()][0]; act = {type:'pan', pid:id, x0:p.x, y0:p.y, w0:toWorld(p.x, p.y), vx:view.x, vy:view.y, moved:true, ptype:'touch'}; } else if (!ptrs.size) act = null; return; }
  if (act) cancelAct();
  if (!ptrs.size) act = null;
}
const safe = fn => e => { try { fn(e); } catch (er) { recover(); } };

