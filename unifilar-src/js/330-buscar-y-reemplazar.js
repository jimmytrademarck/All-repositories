/* ---------- Buscar y reemplazar ----------
   En los textos de la hoja: los datos de los símbolos (referencia, descripción, calibre…), los textos de los cables,
   los textos sueltos, los recuadros y el cajetín. */
const FIND_SKIP = new Set(['b', 'tor']);
function findFields(d){
  const out = [];
  (d.els || []).forEach(el => {
    if (!el) return;
    if (el.type === 'sym' && el.p && SYM[el.k]) {
      const D = SYM[el.k], lab = k => { const f = (D.props || []).find(x => x.k === k); return f ? f.l : k; };
      Object.keys(el.p).forEach(k => { if (!FIND_SKIP.has(k) && typeof el.p[k] === 'string' && el.p[k]) out.push({el, k, v:el.p[k], where:(String(el.p.ref || '').trim() || D.n) + ' · ' + lab(k)}); });
    } else if (el.type === 'wire' && el.txt) out.push({el, k:'txt', v:el.txt, where:'Texto de un cable'});
    else if ((el.type === 'text' || el.type === 'frame') && el.s) out.push({el, k:'s', v:el.s, where:el.type === 'text' ? 'Texto' : 'Recuadro'});
  });
  Object.keys(CAJ_NAMES).forEach(k => { if (d.info && d.info[k]) out.push({el:null, k, v:String(d.info[k]), where:'Cajetín · ' + CAJ_NAMES[k]}); });
  return out;
}
const findRe = (q, cs) => new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), cs ? 'g' : 'gi');
function findOpen(){
  if (!doc || !$('#home').hidden) return;
  if (sim) setSim(false);
  closeModals(); openModal('#m-find');
  findRender();
  setTimeout(() => { const i = $('#find-q'); if (i) { i.focus(); i.select(); } }, 30);
}
function findRender(){
  const q = $('#find-q').value, cs = $('#find-cs').getAttribute('aria-pressed') === 'true';
  const box = $('#find-res');
  if (!q) { box.innerHTML = '<p class="hint" style="margin:0">Escribe lo que buscas: una referencia (Q1), un texto (Iluminación), un calibre (16 A)…</p>'; $('#find-all').disabled = true; $('#find-all').textContent = 'Reemplazar todo'; return; }
  const re = findRe(q, cs), hits = findFields(doc).filter(f => { re.lastIndex = 0; return re.test(f.v); });
  const n = hits.reduce((a, f) => a + (f.v.match(findRe(q, cs)) || []).length, 0);
  const mark = v => hesc(v).replace(findRe(hesc(q), cs), m => '<mark>' + m + '</mark>');
  box.innerHTML = hits.length ? `<p class="hint" style="margin:0"><b>${n} ${n === 1 ? 'vez' : 'veces'}</b> en ${hits.length} ${hits.length === 1 ? 'sitio' : 'sitios'}. Toca uno para verlo en la hoja.</p><ul class="find-l">${hits.slice(0, 200).map((f, i) => `<li><button type="button" data-fi="${i}"><small>${hesc(f.where)}</small><span>${mark(f.v)}</span></button></li>`).join('')}</ul>`
    : '<p class="hint" style="margin:0">No aparece en esta hoja.</p>';
  findRender.hits = hits;
  $('#find-all').disabled = !hits.length;
  $('#find-all').textContent = hits.length ? 'Reemplazar ' + (n === 1 ? 'la única' : 'las ' + n) : 'Reemplazar todo';
}
function findReplaceAll(){
  const q = $('#find-q').value, r = $('#find-r').value, cs = $('#find-cs').getAttribute('aria-pressed') === 'true';
  if (!q || !doc) return;
  let n = 0;
  findFields(doc).forEach(f => {
    const re = findRe(q, cs), m = f.v.match(re); if (!m) return;
    const nv = f.v.replace(re, () => r); n += m.length;
    if (!f.el) doc.info[f.k] = nv.slice(0, 300);
    else if (f.el.type === 'sym') f.el.p[f.k] = nv.slice(0, 300);
    else f.el[f.k] = nv;
  });
  if (!n) return;
  commit(); renderAll(); renderProps(); findRender();
  toast(n + (n === 1 ? ' cambio.' : ' cambios.'), 5000, {label:'Deshacer', fn:() => { undo(); findRender(); }});
}
window.unifilarFind = findOpen;

$('#eti-body').addEventListener('click', e => {
  const k = e.target.closest('[data-ek]'); if (k) { etiOpen.kind = k.dataset.ek; etiOpen(); return; }
  const m = e.target.closest('[data-emod]'); if (m) { etiOpen.mod2 = m.dataset.emod === '1'; etiOpen(); return; }
  const c = e.target.closest('[data-ecop]'); if (c) { etiOpen.copias = +c.dataset.ecop === 1 ? 1 : 2; etiOpen(); }
});
$('#eti-pdf').addEventListener('click', () => {
  const L = etiOpen.last, kind = etiOpen.kind || 'cuadro'; if (!L || !L.length) return;
  const p = projOf(doc), t = kind === 'cables' || kind === 'bornes' ? (p ? {name:p.name, info:{titulo:p.name}} : doc) : doc;
  let blob; try { blob = etiPDF(t, kind, L); } catch (er) { toast('No se pudieron crear las etiquetas.'); return; }
  const nm = {cuadro:'etiquetas del cuadro', aparatos:'etiquetas de aparatos', cables:'números de cable', bornes:'etiquetas de bornes'}[kind];
  deliver(blob, safeName(t.name) + ' - ' + nm + '.pdf', 'application/pdf', 'Etiquetas');
});
$('#x-eti').addEventListener('click', etiOpen);
$('#find-q').addEventListener('input', findRender);
$('#find-q').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#find-r').focus(); } });
$('#find-r').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); findReplaceAll(); } });
$('#find-cs').addEventListener('click', () => { const b = $('#find-cs'); b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); findRender(); });
$('#find-all').addEventListener('click', findReplaceAll);
$('#find-res').addEventListener('click', e => {
  const b = e.target.closest('[data-fi]'); if (!b) return;
  const f = (findRender.hits || [])[+b.dataset.fi]; if (!f) return;
  closeModals(); setTool('sel');
  if (f.el) requestAnimationFrame(() => focusEls([f.el.id]));
  else { sel.clear(); renderOverlay(); renderProps(); const s = document.querySelector('#sect-caj'); if (s) s.scrollIntoView({block:'start'}); }
});
/* Logotipo: se reduce a un tamaño pequeño (como mucho 360 píxeles) para que el esquema no pese. */
function logoLoad(file){
  if (!doc || !file) return;
  if (!/^image\/(png|jpeg)$/.test(file.type || '')) { toast('Elige una imagen PNG o JPG.', 3500); return; }
  const url = URL.createObjectURL(file), img = new Image();
  img.onload = () => {
    URL.revokeObjectURL(url);
    const k = Math.min(1, 360 / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || 1) * k)), h = Math.max(1, Math.round((img.naturalHeight || 1) * k));
    const draw = white => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (white) { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); } g.drawImage(img, 0, 0, w, h); return c; };
    let data = '';
    try { data = file.type === 'image/png' ? draw(false).toDataURL('image/png') : ''; if (!data || data.length > 250000) data = draw(true).toDataURL('image/jpeg', 0.88); } catch (er) { data = ''; }
    if (!LOGO_RE.test(data)) { toast('No se pudo leer la imagen.', 3500); return; }
    doc.info.logo = data; doc.info.logoW = w; doc.info.logoH = h;
    if (prefs.logo) { prefs.logo = {src:data, w, h}; savePrefs(); }
    commit(); renderSheet(); renderProps();
    toast('Logotipo puesto en el cajetín.', 4000, {label:'Deshacer', fn:undo});
  };
  img.onerror = () => { URL.revokeObjectURL(url); toast('No se pudo leer la imagen.', 3500); };
  img.src = url;
}
$('#logo-in').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; logoLoad(f); });

/* ---------- Cálculos: caída de tensión y cortocircuito ----------
   Por cada circuito del esquema (salidas y receptores), con su cable, su longitud y su protección:
   · Caída de tensión con el cobre a su temperatura de servicio (γ = 48 en PVC a 70 °C, 44 en XLPE a 90 °C), sin
     reactancia: ΔU = 2·L·I·cos φ/(γ·S) en monofásico y √3·L·I·cos φ/(γ·S) en trifásico. Límites: ITC-BT-19
     (viviendas 3 %; otros usos 3 % en alumbrado y 5 % en lo demás; con transformador propio 4,5 % y 6,5 %),
     ITC-BT-52 (5 % hasta el punto de recarga) e ITC-BT-15 en la derivación individual (1,5 %, 1 % o 0,5 %).
   · Cortocircuito por el método de la Guía técnica de aplicación (anexo 3): Icc = 0,8·U/R, con U = 230 V y R la
     resistencia de fase y neutro desde la caja general de protección (ρ = 0,018 Ω·mm²/m a 20 °C para la máxima;
     con el cobre caliente para la mínima al final de cada circuito). Se comprueba el poder de corte de cada
     protección y que el magnetotérmico dispare al instante al final del cable (curva B 5·In, C 10·In, D 20·In). */
const CALC_USO = {viv:{n:'Vivienda', alu:3, otr:3}, otros:{n:'Local, nave o industria', alu:3, otr:5}, trafo:{n:'Con transformador propio', alu:4.5, otr:6.5}};
const CALC_DI = {'1.5':'Un solo usuario, sin línea general de alimentación (1,5 %)', '1':'Contadores totalmente concentrados (1 %)', '0.5':'Contadores concentrados en más de un lugar (0,5 %)'};
const RHO20 = 0.018, CALC_U0 = 230;
const cNum = v => { const x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(x) ? x : NaN; };
const cTxt = (v, d) => isFinite(v) ? String(Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).replace('.', ',') : '';
const kA = v => isFinite(v) ? cTxt(v / 1000, v < 10000 ? 2 : 1) + ' kA' : '';
const CALC_ALU = /ilumin|alumbr|\bluz|luces|lámpara|punto(s)? de luz/i;
const CALC_MOT = new Set(['motor', 'bomba', 'ventilador', 'gpresion', 'aerotermia', 'ascensor', 'persiana']);
function calcSet(d){
  const c = d && d.calc && typeof d.calc === 'object' ? d.calc : {};
  const viv = (d.els || []).some(e => e && e.type === 'sym' && e.k === 'salida' && /^C\d+$/i.test(String(e.p && e.p.circ || '')));
  return {uso:CALC_USO[c.uso] ? c.uso : (viv ? 'viv' : 'otros'), diLim:CALC_DI[c.diLim] ? c.diLim : '1.5',
    diSec:c.diSec || '', diLen:c.diLen || '', lgaSec:c.lgaSec || '', lgaLen:c.lgaLen || '', icc:c.icc || '',
    len:c.len && typeof c.len === 'object' ? c.len : {}};
}
/* Lo que se sabe de una protección: In, la intensidad que la hace disparar al instante (Im) y su poder de corte */
function calcProt(x){
  if (!x) return null;
  const p = x.p || {}, ref = String(p.ref || '').trim() || (SYM[x.k] ? SYM[x.k].n : '');
  const nums = s => (String(s || '').match(/\d+(?:[.,]\d+)?/g) || []).map(cNum);
  if (x.k === 'guardamotor') {
    const n = nums(p.In), aj = /a\s*(\d+(?:[.,]\d+)?)/.exec(String(p.In || ''));
    const top = n.length ? Math.max(...n) : NaN;
    return {k:x.k, ref, tipo:'Guardamotor', In:aj ? cNum(aj[1]) : top, Im:13 * top, txt:String(p.In || '').trim() ? String(p.In).trim() + ' A' : '', pdc:NaN};
  }
  if (x.k === 'fusible' || x.k === 'fusec') return {k:x.k, ref, tipo:'Fusible', In:cNum(p.In), Im:NaN, txt:un(p.In, 'A') + (p.tipo ? ' ' + p.tipo : ''), pdc:NaN};
  const In = cNum(x.k === 'mccb' && p.ir ? p.ir : p.In), cur = String(p.curva || (x.k === 'mccb' || x.k === 'magnetico' ? '' : 'C')).trim().toUpperCase();
  const k = {B:5, C:10, D:20}[cur];
  return {k:x.k, ref, tipo:isIGA(x) ? 'IGA' : 'Magnetotérmico', In, Im:k ? k * In : (x.k === 'mccb' ? 10 * In : NaN), curva:cur,
    txt:(cur && isFinite(In) ? cur + cTxt(In, 1) : un(p.In, 'A')), pdc:cNum(x.k === 'mccb' ? p.icu : p.pdc) * 1000};
}
function calcOf(d){
  const S = calcSet(d), T = topoOf(d), uso = CALC_USO[S.uso];
  /* Derivación individual: del texto de su cable («DI 2×10+T mm² · 15 m») o de lo escrito en la ventana */
  const wDI = T.wires.find(w => /\bDI\b|derivaci[oó]n individual/i.test(w.txt || '') && /mm²/.test(w.txt || ''));
  const dc = wDI ? bolCable(wDI.txt) : {n:0, sec:'', len:''};
  const igaS = T.syms.find(isIGA) || null, iga = calcProt(igaS);
  const triAll = T.syms.some(s => /4P|3P/.test(String(s.p && s.p.polos || '')) || (s.k === 'red' && /3L/.test(String(s.p.sistema || ''))));
  const di = {sec:cNum(S.diSec) || cNum(dc.sec), len:cNum(S.diLen) || cNum(dc.len), lim:+S.diLim, tri:dc.n >= 3 || (!dc.n && triAll), auto:!!wDI};
  di.Ib = iga && isFinite(iga.In) ? iga.In : NaN;
  di.du = di.sec > 0 && di.len > 0 && di.Ib > 0 ? CAB.du(di.Ib, di.len, di.sec, di.tri, 1, 'XLPE') : NaN;
  di.ok = isFinite(di.du) ? di.du <= di.lim + 1e-9 : null;
  const lga = {sec:cNum(S.lgaSec), len:cNum(S.lgaLen)};
  const R20 = (L, s) => L > 0 && s > 0 ? RHO20 * 2 * L / s : 0, RH = (L, s, g) => L > 0 && s > 0 ? 2 * L / (g * s) : 0;
  /* Cortocircuito en el cuadro: el que escribas, o el que sale de la LGA y la DI */
  const icc0 = cNum(S.icc) * 1000;
  let iccQ = NaN, RupH = NaN, iccFrom = '';
  if (icc0 > 0) { iccQ = icc0; RupH = 0.8 * CALC_U0 / icc0; iccFrom = 'dato'; }
  else { const r20 = R20(lga.len, lga.sec) + R20(di.len, di.sec); if (r20 > 0) { iccQ = 0.8 * CALC_U0 / r20; RupH = RH(lga.len, lga.sec, 44) + RH(di.len, di.sec, 44); iccFrom = lga.len > 0 ? 'lga' : 'di'; } }
  if (iga) {
    iga.need = Math.max(4500, isFinite(iccQ) ? iccQ : 0);
    iga.okPdc = iga.pdc > 0 ? iga.pdc + 1e-6 >= iga.need : null;
  }
  const rows = [];
  T.syms.filter(s => BOL_LOADS.has(s.k) && !(s.k === 'carga' && /^SPL$/i.test(String(s.p && s.p.sigla || '')))).forEach(s => {
    const nets = T.ins(s); if (!nets.length) return;
    const protS = T.up(nets, x => PROT.has(x.k)), prot = calcProt(protS);
    const yd = !!T.up(nets, x => x.k === 'estrella');
    const p = s.p || {};
    const ctext = s.k === 'salida' ? [p.cable, p.extra].filter(Boolean).join(' · ') : (T.wireTxt(nets) || [p.pot, p.nombre].filter(Boolean).join(' · '));
    const cab = bolCable(ctext), par = /(\d)\s*[×x]\s*\d+\s*[×x]\s*\d/.exec(ctext);
    const lenRaw = s.k === 'salida' ? (String(p.len || '').trim() || S.len[s.id] || cab.len) : (S.len[s.id] || cab.len);
    const sec = cNum(cab.sec), L = cNum(lenRaw);
    /* Trifásico: por el cable («4×2,5+T»), por el receptor («3~») o por los polos de su propia protección */
    const tri = cab.n >= 3 || (cab.n !== 2 && (/3~/.test(String(p.fases || '')) || /3P|4P/.test(String(protS && protS.p && protS.p.polos || ''))));
    const motor = CALC_MOT.has(s.k), cosf = motor ? 0.85 : 1, eta = motor ? 0.9 : 1;
    const P = cNum(bolPot(p.pot));
    let Ib = NaN, from = '';
    if (P > 0) { Ib = P / ((tri ? Math.sqrt(3) * 400 : CALC_U0) * cosf * eta); from = 'pot'; }
    else if (prot && prot.In > 0) { Ib = prot.In; from = 'In'; }
    const Icab = Ib / (yd ? Math.sqrt(3) : par ? +par[1] : 1);
    const xl = /RZ1|XLPE|0[,.]6\/1|RV-?K|EPR/i.test(ctext), g = xl ? 44 : 48;
    const du = sec > 0 && L >= 0 && isFinite(L) && Icab > 0 ? CAB.du(Icab, L, sec, tri, cosf, xl ? 'XLPE' : 'PVC') : NaN;
    const desc = s.k === 'salida' ? String(p.desc || '') : (p.nombre || SYM[s.k].n);
    const alu = (s.k === 'salida' && /^C1$/i.test(String(p.circ || ''))) || CALC_ALU.test(desc) || SYM[s.k].cat === 'alum';
    const lim = s.k === 've' ? 5 : (alu ? uso.alu : uso.otr);
    const RcH = sec > 0 && L > 0 ? 2 * L / (g * sec) : NaN;
    const iccEnd = isFinite(RupH) && isFinite(RcH) ? 0.8 * CALC_U0 / (RupH + RcH) : NaN;
    const r = {id:s.id, k:s.k, code:s.k === 'salida' ? String(p.circ || '') : String(p.ref || ''), desc, cable:cab.sec ? (cab.n ? cab.n + '×' : '') + cab.sec + ' mm²' + (par ? ' (' + par[1] + ' cables)' : '') : '',
      len:lenRaw, L, sec, tri, P, Ib, Icab, from, cosf, du, lim, prot, iccStart:iccQ, iccEnd, alu, msgs:[]};
    /* Resultado */
    const M = (lvl, t) => r.msgs.push({lvl, t});
    if (!(sec > 0)) M('warn', 'Falta la sección del cable (escríbela en el cable o en la salida, p. ej. «2×2,5+T mm²»).');
    if (!(L > 0)) M('warn', 'Falta la longitud del circuito.');
    if (isFinite(du)) {
      if (du <= lim + 1e-9) M('ok', 'Caída ' + cTxt(du, 2) + ' % (≤ ' + cTxt(lim, 1) + ' %).');
      else if (isFinite(di.du) && du + di.du <= lim + di.lim + 1e-9) M('warn', 'Caída ' + cTxt(du, 2) + ' %: pasa del ' + cTxt(lim, 1) + ' %, pero con la de la derivación individual (' + cTxt(di.du, 2) + ' %) no pasa de la suma de los dos límites: se puede compensar (Guía técnica de la ITC-BT-19).');
      else M('ko', 'Caída ' + cTxt(du, 2) + ' %: pasa del ' + cTxt(lim, 1) + ' %. Sube la sección o acorta el circuito.');
    }
    if (from === 'In') M('info', 'Calculado con la intensidad de su protección (' + cTxt(Ib, 1) + ' A), lo más desfavorable. Pon la potencia del circuito para calcular con la real.');
    if (prot && isFinite(iccQ)) {
      if (prot.pdc > 0) { if (prot.pdc + 1e-6 >= iccQ) M('ok', 'Poder de corte ' + kA(prot.pdc) + ' ≥ ' + kA(iccQ) + ' en el cuadro.'); else M('ko', 'Poder de corte ' + kA(prot.pdc) + ' < ' + kA(iccQ) + ' en el cuadro: pon uno de más poder de corte.'); }
      else if (prot.k !== 'guardamotor' && prot.k !== 'fusible' && prot.k !== 'fusec') M(iccQ > 4500 ? 'warn' : 'info', 'Pon su poder de corte: hace falta ' + kA(iccQ) + ' como mínimo.');
    }
    if (prot && isFinite(prot.Im) && isFinite(iccEnd)) {
      if (iccEnd >= prot.Im) M('ok', 'Al final del cable, Icc mín. ' + kA(iccEnd) + ' ≥ ' + cTxt(prot.Im, 0) + ' A: dispara al instante.');
      else M('ko', 'Al final del cable, Icc mín. ' + kA(iccEnd) + ' < ' + cTxt(prot.Im, 0) + ' A: no dispara al instante. Acorta el circuito, sube la sección o usa curva B.');
    }
    if (prot && (prot.k === 'fusible' || prot.k === 'fusec') && isFinite(iccEnd)) M('info', 'Fusible: comprueba con su curva que funde en menos de 5 s con ' + kA(iccEnd) + '.');
    if (!prot) M('warn', 'No tiene protección contra sobreintensidades delante.');
    r.lvl = r.msgs.some(m => m.lvl === 'ko') ? 'ko' : r.msgs.some(m => m.lvl === 'warn') ? 'warn' : isFinite(du) ? 'ok' : 'warn';
    rows.push(r);
  });
  const nat = (a, b) => String(a).localeCompare(String(b), 'es', {numeric:true, sensitivity:'base'});
  rows.sort((a, b) => ((b.k === 'salida') - (a.k === 'salida')) || nat(a.code, b.code));
  return {S, uso, di, lga, iga, iccQ, iccFrom, rows, U0:CALC_U0,
    n:{ko:rows.filter(r => r.lvl === 'ko').length + (di.ok === false ? 1 : 0) + (iga && iga.okPdc === false ? 1 : 0), warn:rows.filter(r => r.lvl === 'warn').length + (iga && iga.okPdc === null ? 1 : 0), ok:rows.filter(r => r.lvl === 'ok').length}};
}
/* ---------- Ventana ---------- */
const calcEsc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]));
function calcSave(k, v){
  if (!doc) return;
  if (!doc.calc || typeof doc.calc !== 'object') doc.calc = {};
  if (v === '' || v == null) delete doc.calc[k]; else doc.calc[k] = String(v).slice(0, 20);
  commit();
}
const CALC_LVL = {ko:'No cumple', warn:'Revisar', ok:'Cumple', info:'Aviso'};
const calcBadge = l => `<span class="cbad ${l}">${CALC_LVL[l]}</span>`;
const calcChip = (attr, v, cur, l) => `<button class="chip" type="button" ${attr}="${v}" aria-pressed="${String(v === cur)}">${calcEsc(l)}</button>`;
const calcNum = (k, v, ph, u) => `<label class="f cf"><span class="fl">${calcEsc(ph)}${u ? `<small>${calcEsc(u)}</small>` : ''}</span><input type="number" inputmode="decimal" min="0" step="any" data-cset="${k}" value="${calcEsc(v)}"></label>`;
function calcOpen(){
  if (!doc) return;
  if (sim) setSim(false);
  commit();
  let C, X;
  try { C = calcOf(doc); X = calcMore(doc, C); } catch (er) { toast('No se pudieron hacer los cálculos.'); return; }
  calcOpen.last = C; calcOpen.more = X;
  const tab = calcOpen.tab || 'cdt';
  const n = (o, k) => o ? o[k] : 0;
  const tabs = [['cdt', 'Caída y cortocircuito', C.n.ko], ['sel', 'Selectividad', n(X.sel.n, 'ko')], ['fases', 'Reparto de fases', 0], ['tierra', 'Puesta a tierra', X.tierra.lvl === 'ko' ? 1 : 0]];
  const tabsH = `<div class="chips ctabs" role="tablist">${tabs.map(([k, l, ko]) => `<button class="chip" type="button" role="tab" data-ctab="${k}" aria-pressed="${String(k === tab)}">${calcEsc(l)}${ko ? ` <span class="cdot">${ko}</span>` : ''}</button>`).join('')}</div>`;
  $('#calc-body').innerHTML = tabsH + (tab === 'sel' ? calcHtmlSel(C, X) : tab === 'fases' ? calcHtmlFases(C, X) : tab === 'tierra' ? calcHtmlTierra(C, X) : calcHtmlCdt(C));
  ['#calc-copy', '#calc-csv', '#calc-pdf'].forEach(s => { $(s).disabled = !C.rows.length && !X.tierra.R; });
  if ($('#m-calc').hidden) { closeModals(); openModal('#m-calc'); }
}
function calcHtmlCdt(C){
  const S = C.S, di = C.di, e = calcEsc;
  const chip = calcChip, badge = calcBadge, num = calcNum;
  const dash = '<span class="mute">—</span>';
  const rowsH = C.rows.map(r => `<tr class="${r.lvl}">
      <td><b>${e(r.code || '—')}</b><br><span class="mute">${e(r.desc)}</span></td>
      <td>${e(r.cable) || dash}${r.tri ? '<br><span class="mute">trifásico</span>' : ''}</td>
      <td class="cl"><input type="number" inputmode="decimal" min="0" step="any" data-clen="${e(r.id)}" value="${e(r.len)}" aria-label="Longitud de ${e(r.code || r.desc)} en metros"><small>m</small></td>
      <td class="n">${isFinite(r.Ib) ? cTxt(r.Ib, 1) + ' A' : dash}<br><span class="mute">${r.from === 'pot' ? cTxt(r.P, 0) + ' W' : r.from === 'In' ? 'su protección' : ''}</span></td>
      <td class="n"><b>${isFinite(r.du) ? cTxt(r.du, 2) + ' %' : dash}</b><br><span class="mute">≤ ${cTxt(r.lim, 1)} %</span></td>
      <td class="n">${kA(r.iccStart) || dash}<br><span class="mute">${isFinite(r.iccEnd) ? 'final ' + kA(r.iccEnd) : ''}</span></td>
      <td>${r.prot ? e(r.prot.txt || r.prot.tipo) + (r.prot.pdc > 0 ? '<br><span class="mute">' + kA(r.prot.pdc) + '</span>' : '') : dash}</td>
      <td>${badge(r.lvl)}<ul class="cmsg">${r.msgs.filter(m => m.lvl !== 'ok').map(m => `<li class="${m.lvl}">${e(m.t)}</li>`).join('')}</ul></td></tr>`).join('');
  const diRes = isFinite(di.du) ? `${badge(di.ok ? 'ok' : 'ko')} Caída en la derivación individual: <b>${cTxt(di.du, 2)} %</b> (≤ ${cTxt(di.lim, 1)} %) con ${cTxt(di.Ib, 0)} A del IGA.`
    : `${badge('warn')} Para la caída en la derivación individual y el cortocircuito, escribe su sección y su longitud${C.iga ? '' : ' (y pon el IGA en el esquema)'}.`;
  const iccRes = isFinite(C.iccQ) ? `Cortocircuito máximo en el cuadro: <b>${kA(C.iccQ)}</b>${C.iccFrom === 'dato' ? ' (el que has escrito)' : ' (Icc = 0,8·U/R con la ' + (C.iccFrom === 'lga' ? 'LGA y la ' : '') + 'DI, cobre a 20 °C)'}.` : 'Sin la longitud de la derivación individual (o el cortocircuito en el cuadro) no se puede calcular el cortocircuito.';
  const igaRes = C.iga ? (C.iga.okPdc === true ? `${badge('ok')} IGA ${e(C.iga.txt)}: poder de corte ${kA(C.iga.pdc)} (hace falta ${kA(C.iga.need)}; ITC-BT-17 pide 4,5 kA como mínimo).`
    : C.iga.okPdc === false ? `${badge('ko')} IGA ${e(C.iga.txt)}: poder de corte ${kA(C.iga.pdc)}, y hace falta ${kA(C.iga.need)}.`
    : `${badge('warn')} IGA ${e(C.iga.txt)}: pon su poder de corte (hace falta ${kA(C.iga.need)} como mínimo; ITC-BT-17 pide 4,5 kA).`) : '';
  return `
    <div class="f"><span class="fl">Dónde está</span><div class="chips">${Object.keys(CALC_USO).map(k => chip('data-cuso', k, S.uso, CALC_USO[k].n + ' (' + (CALC_USO[k].alu === CALC_USO[k].otr ? cTxt(CALC_USO[k].alu, 1) + ' %' : 'alumbrado ' + cTxt(CALC_USO[k].alu, 1) + ' %, resto ' + cTxt(CALC_USO[k].otr, 1) + ' %') + ')')).join('')}</div></div>
    <div class="cgrid">${num('diSec', S.diSec || (di.auto && di.sec ? cTxt(di.sec, 1) : ''), 'Sección de la DI', 'mm²')}${num('diLen', S.diLen || (di.auto && di.len ? cTxt(di.len, 1) : ''), 'Longitud de la DI', 'm')}${num('icc', S.icc, 'Icc en el cuadro, si la sabes', 'kA')}</div>
    <div class="f"><span class="fl">Contadores</span><div class="chips">${['1.5', '1', '0.5'].map(k => chip('data-cdi', k, S.diLim, CALC_DI[k])).join('')}</div></div>
    <details class="cdet"${S.lgaLen || S.lgaSec ? ' open' : ''}><summary>Línea general de alimentación (si la hay)</summary><div class="cgrid">${num('lgaSec', S.lgaSec, 'Sección de la LGA', 'mm²')}${num('lgaLen', S.lgaLen, 'Longitud de la LGA', 'm')}</div></details>
    <div class="row"><span class="rchip ko">✕ ${C.n.ko} no cumple${C.n.ko === 1 ? '' : 'n'}</span><span class="rchip warn">! ${C.n.warn} a revisar</span><span class="rchip ok">✓ ${C.n.ok} cumple${C.n.ok === 1 ? '' : 'n'}</span></div>
    <p class="cres">${diRes}</p><p class="cres">${iccRes}</p>${igaRes ? `<p class="cres">${igaRes}</p>` : ''}
    ${C.rows.length ? `<div class="bom-wrap"><table class="bom calc"><thead><tr><th>Circuito</th><th>Cable</th><th>Longitud</th><th class="n">Intensidad</th><th class="n">Caída</th><th class="n">Icc</th><th>Protección</th><th>Resultado</th></tr></thead><tbody>${rowsH}</tbody></table></div>`
      : '<p class="hint">Este esquema todavía no tiene circuitos. Genera un cuadro o pon salidas a circuito con su cable.</p>'}
    <p class="hint">Caída de tensión: ΔU = 2·L·I·cos φ/(γ·S) en monofásico y √3·L·I·cos φ/(γ·S) en trifásico, con el cobre a su temperatura de servicio (γ = 48 en PVC, 44 en XLPE). Límites de la ITC-BT-19, la ITC-BT-52 (5 % hasta el punto de recarga) y la ITC-BT-15. Cortocircuito por el método de la Guía técnica (anexo 3): Icc = 0,8·U/R; la mínima, al final de cada circuito con el cobre caliente. Escribe aquí las longitudes que falten: se guardan con el esquema.</p>`;
}
function calcRefresh(){ const b = $('#calc-body'), y = b.parentNode ? b.closest('.mbox').scrollTop : 0; calcOpen(); const m = $('#calc-body').closest('.mbox'); if (m) m.scrollTop = y; }

/* ---------- PDF y Excel ---------- */
const calcCells = r => [r.code || '', r.desc || '', r.cable || '', isFinite(r.L) ? cTxt(r.L, 1) : '', isFinite(r.Ib) ? cTxt(r.Ib, 1) : '', isFinite(r.du) ? cTxt(r.du, 2) : '', cTxt(r.lim, 1),
  isFinite(r.iccStart) ? cTxt(r.iccStart / 1000, 2) : '', isFinite(r.iccEnd) ? cTxt(r.iccEnd / 1000, 2) : '', r.prot ? (r.prot.txt || r.prot.tipo) + (r.prot.pdc > 0 ? ' · ' + kA(r.prot.pdc) : '') : '',
  {ko:'No cumple', warn:'Revisar', ok:'Cumple'}[r.lvl] || '', r.msgs.filter(m => m.lvl !== 'ok').map(m => m.t).join(' ')];
const CALC_HEAD = ['Circuito', 'Descripción', 'Cable', 'Longitud (m)', 'Intensidad (A)', 'Caída (%)', 'Límite (%)', 'Icc cuadro (kA)', 'Icc final (kA)', 'Protección', 'Resultado', 'Notas'];
function calcCSV(d, C){
  const q = v => { const s = String(v == null ? '' : v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const out = [['Caída de tensión y cortocircuito', d.name || ''].map(q).join(';'), [C.uso.n, CALC_DI[C.S.diLim]].map(q).join(';'),
    ['Derivación individual', isFinite(C.di.sec) ? cTxt(C.di.sec, 1) + ' mm²' : '', isFinite(C.di.len) ? cTxt(C.di.len, 1) + ' m' : '', isFinite(C.di.du) ? cTxt(C.di.du, 2) + ' %' : ''].map(q).join(';'),
    ['Icc en el cuadro', kA(C.iccQ)].map(q).join(';'), '', CALC_HEAD.join(';')].concat(C.rows.map(r => calcCells(r).map(q).join(';')));
  return new Blob(['\ufeff' + out.join('\r\n') + '\r\n'], {type:'text/csv;charset=utf-8'});
}
function calcPDF(d, C, X){
  const W = 297, H = 210, M = 12;
  const cols = [[M, 14, 'start'], [M + 15, 40, 'start'], [M + 57, 26, 'start'], [M + 84, 12, 'end'], [M + 98, 13, 'end'], [M + 113, 12, 'end'], [M + 127, 11, 'end'], [M + 140, 13, 'end'], [M + 155, 13, 'end'], [M + 171, 26, 'start'], [M + 199, 18, 'start'], [M + 219, W - M - (M + 219), 'start']];
  const HEAD = ['Circuito', 'Descripción', 'Cable', 'L (m)', 'I (A)', 'ΔU %', 'Lím. %', 'Icc cuadro', 'Icc final', 'Protección', 'Resultado', 'Notas'];
  const pages = []; let pr = null, y = 0;
  const T = (x, yy, s, size, bold, anchor, c) => pr.push({t:'x', x, y:yy, s:String(s), size, bold:!!bold, anchor:anchor || 'start', base:'alpha', rot:0, c:c || '#111'});
  const L = (x0, y0, x1, y1, w, c) => pr.push({t:'p', pts:[[x0, y0], [x1, y1]], w:w || 0.2, c:c || '#999', fill:'none'});
  const wrap = (s, w, size, bold) => {
    const out = []; let cur = '';
    String(s || '').split(/\s+/).filter(Boolean).forEach(word => { const t = cur ? cur + ' ' + word : word; if (cur && textW(t, size, bold) > w) { out.push(cur); cur = word; } else cur = t; });
    if (cur) out.push(cur);
    return out.length ? out : [''];
  };
  const fecha = new Date().toLocaleDateString('es-ES', {day:'2-digit', month:'2-digit', year:'numeric'});
  const head = () => { HEAD.forEach((l, i) => T(cols[i][2] === 'end' ? cols[i][0] + cols[i][1] : cols[i][0], y, l, 2.5, true, cols[i][2], '#555')); y += 1.8; L(M, y, W - M, y, 0.35, '#222'); y += 4; };
  const newPage = () => {
    pr = []; pages.push(pr);
    if (pages.length === 1) {
      T(M, 18, 'Caída de tensión y cortocircuito', 6.4, true);
      T(M, 24.5, (d.info && d.info.titulo) || d.name || '', 3.4, false, 'start', '#333');
      T(W - M, 18, fecha, 3, false, 'end', '#555');
      if (d.info && d.info.autor) T(W - M, 24.5, d.info.autor, 3, false, 'end', '#555');
      y = 32;
      const lines = [
        'Instalación: ' + C.uso.n + ' · ' + (C.uso.alu === C.uso.otr ? 'caída máxima ' + cTxt(C.uso.alu, 1) + ' %' : 'caída máxima ' + cTxt(C.uso.alu, 1) + ' % en alumbrado y ' + cTxt(C.uso.otr, 1) + ' % en lo demás') + ' (ITC-BT-19); recarga del vehículo eléctrico 5 % (ITC-BT-52).',
        'Derivación individual: ' + (isFinite(C.di.sec) ? cTxt(C.di.sec, 1) + ' mm²' : 'sin sección') + ', ' + (isFinite(C.di.len) ? cTxt(C.di.len, 1) + ' m' : 'sin longitud') + ' · ' + CALC_DI[C.S.diLim] + (isFinite(C.di.du) ? ' · caída ' + cTxt(C.di.du, 2) + ' % con ' + cTxt(C.di.Ib, 0) + ' A ' + (C.di.ok ? '(cumple)' : '(NO cumple)') : '') + ' (ITC-BT-15).',
        (isFinite(C.lga.len) && C.lga.len > 0 ? 'Línea general de alimentación: ' + cTxt(C.lga.sec, 1) + ' mm², ' + cTxt(C.lga.len, 1) + ' m. ' : '') + 'Cortocircuito máximo en el cuadro: ' + (kA(C.iccQ) || 'sin calcular') + (C.iccFrom === 'dato' ? ' (dato).' : '.') + (C.iga ? ' IGA ' + (C.iga.txt || '') + (C.iga.pdc > 0 ? ', poder de corte ' + kA(C.iga.pdc) + (C.iga.okPdc ? ' (cumple)' : ' (NO cumple)') : ', sin poder de corte') + '.' : ''),
        'Caída: ΔU = 2·L·I·cos φ/(γ·S) (monofásico) y √3·L·I·cos φ/(γ·S) (trifásico), γ = 48 (PVC) o 44 (XLPE). Cortocircuito (Guía técnica, anexo 3): Icc = 0,8·U/R, U = 230 V, R de fase y neutro desde la CGP (ρ = 0,018 a 20 °C para la máxima; cobre caliente para la mínima). Disparo instantáneo: curva B 5·In, C 10·In, D 20·In.'];
      lines.forEach(t => wrap(t, W - 2 * M, 2.8).forEach(l => { T(M, y, l, 2.8, false, 'start', '#222'); y += 3.9; }));
      y += 3;
    } else y = 18;
    head();
  };
  newPage();
  C.rows.forEach(r => {
    const cells = calcCells(r), size = 2.7, lh = size * 1.38;
    const wr = cells.map((s, i) => wrap(s, cols[i][1], size, i === 0 || i === 10));
    const n = Math.max(...wr.map(w => w.length));
    if (y + n * lh > H - 14) newPage();
    wr.forEach((ls, i) => ls.forEach((l, j) => T(cols[i][2] === 'end' ? cols[i][0] + cols[i][1] : cols[i][0], y + j * lh, l, size, i === 0 || i === 10, cols[i][2], i === 10 ? (r.lvl === 'ko' ? '#B3261E' : r.lvl === 'warn' ? '#8A5A00' : '#17703F') : '#111')));
    const sep = y + (n - 1) * lh + size * 0.55 + 0.6;
    L(M, sep, W - M, sep, 0.15, '#ccc');
    y = sep + size * 0.8 + 1;
  });
  /* Selectividad, reparto de fases y puesta a tierra */
  const para = (title, lines) => {
    if (!lines.length) return;
    if (y > H - 30) { pages.push(pr = []); y = 18; }
    y += 4; T(M, y, title, 4, true); y += 5.5;
    lines.forEach(t => wrap(t, W - 2 * M, 2.8).forEach(l => { if (y > H - 14) { pages.push(pr = []); y = 18; } T(M, y, l, 2.8, false, 'start', '#222'); y += 3.9; }));
  };
  if (X) {
    const lv = {ko:'NO CUMPLE', warn:'REVISAR', ok:'Cumple', info:'Parcial'};
    para('Selectividad', X.sel.pairs.map(p => '· ' + p.upN + ' sobre ' + p.dnN + (p.circ.filter(Boolean).length ? ' (' + p.circ.filter(Boolean).join(', ') + ')' : '') + ': ' + lv[p.lvl] + '. ' + p.msg));
    if (X.fases.tri) para('Reparto de fases', ['L1 ' + cTxt(X.fases.tot.L1 / 1000, 2) + ' kW · L2 ' + cTxt(X.fases.tot.L2 / 1000, 2) + ' kW · L3 ' + cTxt(X.fases.tot.L3 / 1000, 2) + ' kW · diferencia ' + cTxt(X.fases.des, 0) + ' %' + (X.fases.sin ? ' · ' + X.fases.sin + ' sin fase' : '') + '.',
      X.fases.items.filter(i => !i.tri).map(i => (i.code || i.desc) + ' ' + (i.fase || '—')).join(' · ')]);
    const t = X.tierra;
    if (isFinite(t.R)) para('Puesta a tierra', [t.Rs.map(x => x[0] + ' (' + x[2] + '): ' + cTxt(x[1], 1) + ' Ω').join(' · ') + ' · resistividad ' + cTxt(t.rho, 0) + ' Ω·m (valor aproximado, ITC-BT-18 tabla 5).',
      'Resistencia de tierra ' + cTxt(t.R, 1) + ' Ω ' + (t.ok ? '≤' : '>') + ' ' + cTxt(t.Rmax, 0) + ' Ω (' + cTxt(t.Uc, 0) + ' V con ' + cTxt(t.Ia * 1000, 0) + ' mA, ITC-BT-18): ' + (t.ok ? 'cumple' : 'NO cumple') + '. Recomendado menos de ' + t.Rrec + ' Ω (Guía técnica, anexo 4): ' + (t.rec ? 'cumple' : 'no llega') + '. Hay que medirla con el telurómetro.']);
  }
  pages.forEach((p, i) => p.push({t:'x', x:W - M, y:H - 7, s:'Caída de tensión y cortocircuito · ' + (d.name || '') + ' · ' + (i + 1) + ' / ' + pages.length, size:2.4, bold:false, anchor:'end', base:'alpha', rot:0, c:'#777'}));
  return pdfOf(pages, W, H, {title:'Caída de tensión y cortocircuito · ' + (d.name || '')});
}

