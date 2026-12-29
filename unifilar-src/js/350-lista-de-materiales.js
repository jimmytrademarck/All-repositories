/* ---------- Lista de materiales ----------
   Sale del propio esquema. Cada aparato cuenta una vez aunque salga en el circuito de potencia y en el de mando:
   el contactor KM1, su bobina KM1 y sus contactos KM1 son un solo contactor. Los cables salen de las salidas a
   circuito y de los textos de los cables («2×2,5+T mm² · 20 m»), sumando los metros cuando los pone. */
const BOM_SKIP = new Set(['red', 'remision', 'tierra', 'masa', 'tierraPE', 'derivacion', 'salida', 'csTierra']);
const BOM_COIL = new Set(['bobina', 'bobinaT', 'bobinaTR', 'csBob', 'csBobBi', 'csTelerr', 'csTon', 'csToff', 'csTonoff', 'csTint']);
const BOM_CONTACT = new Set(['cNA', 'cNC', 'ctNA', 'ctNC']);
const BOM_CAT_ORDER = ['ali', 'd2ali', 'prot', 'csFus', 'csProt', 'd2prot', 'man', 'csCont', 'd2man', 'med', 'd2med', 'mando', 'csMan', 'csSen', 'd2pan', 'senal', 'comp', 'con', 'd2mon', 'csCab', 'rec', 'csMot', 'csPot', 'alum', 'plano', 'd2mec', 'd2fv'];
const BOM_NAME = {ve:'Punto de recarga de vehículo eléctrico', bobina:'Contactor o relé', bobinaT:'Temporizador'};
const bomRank = s => BOM_CONTACT.has(s.k) || (SYM[s.k] && SYM[s.k].cat === 'csCto') ? 3 : BOM_COIL.has(s.k) ? 2 : 1;
function bomChars(s){
  const def = SYM[s.k];
  let lines = [];
  try { lines = def && def.lines ? def.lines(Object.assign({}, defaults(s.k), s.p || {})) || [] : []; } catch (e) { lines = []; }
  return lines.slice(1).map(l => String((l && l[0]) || '').trim()).filter(Boolean).join(' · ');
}
const BOM_CABLE = /(\d+\s*[×x]\s*\d+(?:[.,]\d+)?(?:\s*\+\s*(?:T|TT)\s*\d*(?:[.,]\d+)?)?\s*mm²)/i;
const BOM_LEN = /(?:·|,|\s)\s*(\d+(?:[.,]\d+)?)\s*m(?![m²\w])/i;
function bomOf(d){
  const syms = (d && d.els || []).filter(e => e && e.type === 'sym' && SYM[e.k] && !BOM_SKIP.has(e.k) && SYM[e.k].cat !== 'csAli');
  /* Un aparato por referencia: el principal es el que no es bobina ni contacto */
  const byRef = new Map(), alone = [];
  syms.forEach(s => {
    const ref = String(s.p && s.p.ref || '').trim();
    if (!ref) { alone.push(s); return; }
    const key = ref.toUpperCase();
    if (!byRef.has(key)) byRef.set(key, []);
    byRef.get(key).push(s);
  });
  const devices = alone.map(s => ({s, ref:''}));
  /* Referencias que ya son de un aparato principal; también las de uno que lleva varias, como el arrancador
     estrella-triángulo «KM2 Δ / KM3 Y»: sus bobinas y contactos no cuentan aparte. */
  const owned = new Set();
  const toks = ref => (String(ref).match(/\b[A-Z]{1,4}\d+[A-Z]?\b/gi) || []).map(t => t.toUpperCase());
  byRef.forEach((list, key) => { if (list.some(s => bomRank(s) === 1)) { owned.add(key); list.filter(s => bomRank(s) === 1).forEach(s => toks(s.p.ref).forEach(t => owned.add(t))); } });
  byRef.forEach((list, key) => {
    const best = Math.min(...list.map(bomRank));
    if (best > 1 && owned.has(key)) return;
    const main = list.filter(s => bomRank(s) === best);
    /* Si hay dos aparatos principales distintos con la misma referencia (p. ej. dos fusibles F1), cuentan los dos */
    main.forEach(s => devices.push({s, ref:String(s.p.ref).trim() + (s.k === 'borne' && String(s.p.num || '').trim() && !/:/.test(String(s.p.ref)) ? ':' + String(s.p.num).trim() : '')}));
  });
  const rows = new Map();
  devices.forEach(({s, ref}) => {
    const def = SYM[s.k];
    let name = BOM_NAME[s.k] || def.n || s.k, chars = bomChars(s);
    if (BOM_COIL.has(s.k)) name = BOM_NAME[s.k] || String(def.n || '').replace(/^bobina\s+(de\s+|del\s+)?/i, '').replace(/^./, c => c.toUpperCase()) || 'Contactor o relé';
    else if (BOM_CONTACT.has(s.k) || def.cat === 'csCto') name = 'Contacto auxiliar';
    else if ((s.k === 'carga' || s.k === 'cs') && s.p && s.p.nombre) { name = s.p.nombre; chars = [s.p.sigla, s.p.pot].filter(Boolean).join(' · '); }
    const key = name + '|' + chars;
    if (!rows.has(key)) rows.set(key, {n:0, name, chars, refs:[], cat:def.cat || '', k:s.k, key});
    const r = rows.get(key); r.n++; if (ref) r.refs.push(ref);
  });
  const ord = c => { const i = BOM_CAT_ORDER.indexOf(c); return i < 0 ? 99 : i; };
  const natural = (a, b) => String(a).localeCompare(String(b), 'es', {numeric:true, sensitivity:'base'});
  const items = [...rows.values()].sort((a, b) => ord(a.cat) - ord(b.cat) || natural(a.name, b.name) || natural(a.chars, b.chars));
  items.forEach(r => r.refs.sort(natural));
  /* Cables */
  const cab = new Map();
  const addCable = (txt, circ) => {
    const m = BOM_CABLE.exec(String(txt || '')); if (!m) return;
    const spec = m[1].replace(/\s+/g, '').replace(/x/i, '×').replace('mm²', ' mm²');
    const l = BOM_LEN.exec(String(txt).slice(m.index + m[0].length));
    if (!cab.has(spec)) cab.set(spec, {spec, n:0, m:0, sin:0, circ:[], key:'cable|' + spec});
    const c = cab.get(spec); c.n++;
    if (l) c.m += parseFloat(l[1].replace(',', '.')) || 0; else c.sin++;
    if (circ) c.circ.push(circ);
  };
  (d && d.els || []).forEach(e => {
    if (!e) return;
    if (e.type === 'sym' && e.k === 'salida' && e.p) addCable([e.p.cable, e.p.len ? e.p.len + ' m' : '', e.p.extra].filter(Boolean).join(' · '), e.p.circ);
    else if (e.type === 'wire' && e.txt) addCable(e.txt, '');
  });
  const cables = [...cab.values()].sort((a, b) => natural(a.spec, b.spec));
  cables.forEach(c => c.circ.sort(natural));
  return {items, cables, total:items.reduce((t, r) => t + r.n, 0)};
}
/* Referencias: las repetidas una vez con cuántas son («X1 ×8»: ocho bornes de la regleta X1 sin número) */
const bomRefs = r => { if (!r.refs.length) return ''; const c = new Map(); r.refs.forEach(x => c.set(x, (c.get(x) || 0) + 1)); return [...c].map(([x, n]) => n > 1 ? x + ' ×' + n : x).join(', '); };
const bomMeters = c => (c.m ? (Math.round(c.m * 10) / 10).toString().replace('.', ',') + ' m' : '') + (c.sin ? (c.m ? ' + ' : '') + c.sin + (c.sin === 1 ? ' tramo' : ' tramos') + ' sin medida' : '');
function bomCSV(d, B){
  const q = v => { const s = String(v == null ? '' : v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const hj = bomOpen.hojas || [d], mk = k => mkGet(k, hj) || {m:'', r:''};
  const out = [['Lista de materiales', d.name || ''].map(q).join(';'), '', ['Cantidad', 'Aparato', 'Características', 'Marca', 'Referencia del fabricante', 'Referencias'].join(';')];
  B.items.forEach(r => out.push([r.n, r.name, r.chars, mk(r.key).m, mk(r.key).r, bomRefs(r)].map(q).join(';')));
  if (B.cables.length) {
    out.push('', ['Tramos', 'Cable', 'Metros', 'Marca', 'Referencia del fabricante', 'Circuitos'].join(';'));
    B.cables.forEach(c => out.push([c.n, c.spec, c.m ? String(Math.round(c.m * 10) / 10).replace('.', ',') : '', mk(c.key).m, mk(c.key).r, c.circ.join(', ')].map(q).join(';')));
  }
  /* Con la marca UTF-8 delante, Excel abre bien los acentos */
  return new Blob(['\ufeff' + out.join('\r\n') + '\r\n'], {type:'text/csv;charset=utf-8'});
}
function bomPDF(d, B){
  const hj = bomOpen.hojas || [d], mkT = k => mkTxt(mkGet(k, hj)), hasMk = B.items.some(r => mkT(r.key)) || B.cables.some(c => mkT(c.key));
  const W = 210, H = 297, M = 15, cols = hasMk ? [[M, 14, 'end', 'Cant.'], [M + 17, 44, 'start', 'Aparato'], [M + 64, 46, 'start', 'Características'], [M + 113, 38, 'start', 'Marca y referencia'], [M + 154, 26, 'start', 'Referencias']]
    : [[M, 14, 'end', 'Cant.'], [M + 17, 56, 'start', 'Aparato'], [M + 76, 62, 'start', 'Características'], [M + 141, 39, 'start', 'Referencias']];
  const pages = []; let pr = null, y = 0;
  const T = (x, yy, s, size, bold, anchor, c) => pr.push({t:'x', x, y:yy, s:String(s), size, bold:!!bold, anchor:anchor || 'start', base:'alpha', rot:0, c:c || '#111'});
  const L = (x0, y0, x1, y1, w, c) => pr.push({t:'p', pts:[[x0, y0], [x1, y1]], w:w || 0.2, c:c || '#999', fill:'none'});
  const wrap = (s, w, size, bold) => {
    const out = []; let cur = '';
    String(s || '').split(/\s+/).filter(Boolean).forEach(word => {
      const t = cur ? cur + ' ' + word : word;
      if (cur && textW(t, size, bold) > w) { out.push(cur); cur = word; } else cur = t;
    });
    if (cur) out.push(cur);
    return out.length ? out : [''];
  };
  const fecha = new Date().toLocaleDateString('es-ES', {day:'2-digit', month:'2-digit', year:'numeric'});
  const newPage = () => {
    pr = []; pages.push(pr);
    if (pages.length === 1) {
      T(M, 24, 'Lista de materiales', 7, true);
      T(M, 31, (d.info && d.info.titulo) || d.name || '', 3.6, false, 'start', '#333');
      T(W - M, 24, fecha, 3.2, false, 'end', '#555');
      y = 40;
    } else y = 22;
  };
  const header = labels => {
    labels.forEach(([x, w, a, l]) => T(a === 'end' ? x + w : x, y, l, 2.8, true, a, '#555'));
    y += 2; L(M, y, W - M, y, 0.35, '#222'); y += 4.6;
  };
  const row = (cells, size) => {
    const lh = size * 1.4, wr = cells.map((s, i) => wrap(s, cols[i][1], size, i === 1)), n = Math.max(...wr.map(w => w.length));
    if (y + n * lh > H - 18) { newPage(); header(cols); }
    wr.forEach((ls, i) => ls.forEach((l, j) => T(cols[i][2] === 'end' ? cols[i][0] + cols[i][1] : cols[i][0], y + j * lh, l, size, i === 1, cols[i][2])));
    const sep = y + (n - 1) * lh + size * 0.55 + 0.6;
    L(M, sep, W - M, sep, 0.15, '#ccc');
    y = sep + size * 0.8 + 1;
  };
  newPage(); header(cols);
  B.items.forEach(r => row(hasMk ? [String(r.n), r.name, r.chars, mkT(r.key), bomRefs(r)] : [String(r.n), r.name, r.chars, bomRefs(r)], 3.1));
  y += 2; if (y > H - 30) { newPage(); }
  T(M, y + 1, 'Total: ' + B.total + (B.total === 1 ? ' aparato' : ' aparatos'), 3.2, true); y += 8;
  if (B.cables.length) {
    if (y > H - 40) newPage();
    T(M, y, 'Cables', 4.4, true); y += 6;
    const cc = hasMk ? [[M, 14, 'end', 'Tramos'], [M + 17, 44, 'start', 'Cable'], [M + 64, 46, 'start', 'Metros'], [M + 113, 38, 'start', 'Marca y referencia'], [M + 154, 26, 'start', 'Circuitos']]
      : [[M, 14, 'end', 'Tramos'], [M + 17, 56, 'start', 'Cable'], [M + 76, 62, 'start', 'Metros'], [M + 141, 39, 'start', 'Circuitos']];
    cc.forEach(([x, w, a, l]) => T(a === 'end' ? x + w : x, y, l, 2.8, true, a, '#555')); y += 2; L(M, y, W - M, y, 0.35, '#222'); y += 4.6;
    B.cables.forEach(c => row(hasMk ? [String(c.n), c.spec, bomMeters(c), mkT(c.key), c.circ.join(', ')] : [String(c.n), c.spec, bomMeters(c), c.circ.join(', ')], 3.1));
  }
  pages.forEach((p, i) => p.push({t:'x', x:W - M, y:H - 10, s:'Lista de materiales · ' + (d.name || '') + ' · ' + (i + 1) + ' / ' + pages.length, size:2.6, bold:false, anchor:'end', base:'alpha', rot:0, c:'#777'}));
  return pdfOf(pages, W, H, {title:'Lista de materiales · ' + (d.name || '')});
}
function bomOpen(){
  commit();
  /* En un proyecto, la lista es de todas sus hojas: KM1 en la hoja de potencia y su bobina en la de mando cuentan una vez. */
  const p = projOf(doc), hojas = p ? projSheets(p.id) : [doc];
  const tgt = p ? {name:p.name, info:{titulo:p.name}, els:[].concat(...hojas.map(d => d.els))} : doc;
  let B;
  try { B = bomOf(tgt); } catch (er) { toast('No se pudo hacer la lista de materiales.'); return; }
  bomOpen.target = tgt; bomOpen.hojas = hojas;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]));
  const body = $('#bom-body');
  if (!B.items.length && !B.cables.length) {
    body.innerHTML = '<p class="hint">Este esquema todavía no tiene aparatos. Pon símbolos o genera un cuadro y vuelve aquí.</p>';
  } else {
    body.innerHTML = `<p class="hint" style="margin-top:0">${B.total} ${B.total === 1 ? 'aparato' : 'aparatos'} ${p ? 'del proyecto «' + esc(p.name) + '» (' + hojas.length + ' hojas)' : 'de «' + esc(doc.name) + '»'}. Cada aparato cuenta una vez aunque salga en potencia y en mando (por su referencia). Pon la marca y la referencia del fabricante una vez: la app se acuerda para los esquemas siguientes.</p>
      <div class="bom-wrap"><table class="bom"><thead><tr><th class="n">Cant.</th><th>Aparato</th><th>Características</th><th class="mk">Marca y referencia</th><th>Referencias</th></tr></thead><tbody>
      ${B.items.map(r => `<tr><td class="n">${r.n}</td><td><b>${esc(r.name)}</b></td><td>${esc(r.chars) || '<span class="mute">—</span>'}</td><td class="mk">${bomCell(r.key, hojas)}</td><td>${esc(bomRefs(r)) || '<span class="mute">—</span>'}</td></tr>`).join('')}
      </tbody></table></div>
      ${B.cables.length ? `<h3 class="bom-h">Cables</h3><div class="bom-wrap"><table class="bom"><thead><tr><th class="n">Tramos</th><th>Cable</th><th>Metros</th><th class="mk">Marca y referencia</th><th>Circuitos</th></tr></thead><tbody>
      ${B.cables.map(c => `<tr><td class="n">${c.n}</td><td><b>${esc(c.spec)}</b></td><td>${esc(bomMeters(c)) || '<span class="mute">—</span>'}</td><td class="mk">${bomCell(c.key, hojas)}</td><td>${esc(c.circ.join(', ')) || '<span class="mute">—</span>'}</td></tr>`).join('')}
      </tbody></table></div>` : ''}`;
  }
  const has = B.items.length || B.cables.length;
  ['#bom-copy', '#bom-csv', '#bom-pdf'].forEach(s => { $(s).disabled = !has; });
  bomOpen.last = B;
  closeModals(); openModal('#m-bom');
}
/* Guardar la marca de una fila: en tu catálogo y en el esquema abierto; las demás hojas del proyecto dejan la suya. */
function mkSet(key, m, r, hojas){
  m = mkClean(m); r = mkClean(r);
  if (m || r) MARCAS[key] = {m, r, t:Date.now()}; else delete MARCAS[key];
  mkTrim(); mkSave();
  (hojas || [doc]).forEach(d => {
    if (!d) return;
    const o = Object.assign({}, d.marcas || {});
    if (d === doc && (m || r)) o[key] = {m, r}; else delete o[key];
    const had = !!(d.marcas && d.marcas[key]);
    if (Object.keys(o).length) d.marcas = o; else delete d.marcas;
    if (d !== doc && had) Store.save(d);
  });
  commit();
}
function bomCell(key, hojas){
  const v = mkGet(key, hojas), e = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]));
  return v ? `<button class="bom-mk has" type="button" data-mk="${e(key)}"><b>${e(v.m)}</b>${v.m && v.r ? '<br>' : ''}<span>${e(v.r)}</span></button>`
    : `<button class="bom-mk" type="button" data-mk="${e(key)}">+ Añadir</button>`;
}
function bomEdit(btn){
  const key = btn.dataset.mk, td = btn.closest('td'), v = mkGet(key, bomOpen.hojas) || {m:'', r:''}, e = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]));
  /* Las marcas que ya has usado, para elegirlas sin escribir */
  const used = [...new Set(Object.values(MARCAS).map(x => x.m).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')).slice(0, 60);
  let dl = $('#mk-list'); if (!dl) { dl = document.createElement('datalist'); dl.id = 'mk-list'; document.body.appendChild(dl); }
  dl.innerHTML = used.map(x => `<option value="${e(x)}">`).join('');
  td.innerHTML = `<div class="bom-ed" data-key="${e(key)}"><input type="text" data-f="m" list="mk-list" placeholder="Marca" value="${e(v.m)}" autocomplete="off" maxlength="80" aria-label="Marca"><input type="text" data-f="r" placeholder="Referencia" value="${e(v.r)}" autocomplete="off" maxlength="80" aria-label="Referencia del fabricante"><button class="btn sm pri" type="button" data-mkok>Listo</button></div>`;
  const i = td.querySelector('input'); try { i.focus({preventScroll:true}); } catch (er) { i.focus(); }
}
function bomEditDone(ed){
  if (!ed || !ed.isConnected) return;
  const key = ed.dataset.key, m = ed.querySelector('[data-f="m"]').value, r = ed.querySelector('[data-f="r"]').value, td = ed.closest('td');
  mkSet(key, m, r, bomOpen.hojas);
  td.innerHTML = bomCell(key, bomOpen.hojas);
}

$('#bom-body').addEventListener('click', e => {
  const ok = e.target.closest('[data-mkok]'); if (ok) { bomEditDone(ok.closest('.bom-ed')); return; }
  const b = e.target.closest('[data-mk]'); if (b) { $('#bom-body').querySelectorAll('.bom-ed').forEach(bomEditDone); bomEdit(b); }
});
$('#bom-body').addEventListener('keydown', e => {
  const ed = e.target.closest && e.target.closest('.bom-ed'); if (!ed) return;
  if (e.key === 'Enter') { e.preventDefault(); if (e.target.dataset.f === 'm') ed.querySelector('[data-f="r"]').focus(); else bomEditDone(ed); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); const td = ed.closest('td'); td.innerHTML = bomCell(ed.dataset.key, bomOpen.hojas); }
});
/* Al tocar fuera de una fila que se está escribiendo, se guarda */
$('#bom-body').addEventListener('focusout', e => {
  const ed = e.target.closest && e.target.closest('.bom-ed'); if (!ed) return;
  setTimeout(() => { if (ed.isConnected && !ed.contains(document.activeElement)) bomEditDone(ed); }, 0);
});

$('#x-bom').addEventListener('click', bomOpen);
$('#bom-csv').addEventListener('click', () => { const B = bomOpen.last; if (!B) return; const t = bomOpen.target || doc; deliver(bomCSV(t, B), safeName(t.name) + ' - materiales.csv', 'text/csv', 'Lista de materiales'); });
$('#bom-pdf').addEventListener('click', () => {
  const B = bomOpen.last; if (!B) return;
  const t = bomOpen.target || doc;
  let blob; try { blob = bomPDF(t, B); } catch (er) { toast('No se pudo crear el PDF de la lista.'); return; }
  deliver(blob, safeName(t.name) + ' - materiales.pdf', 'application/pdf', 'Lista de materiales');
});
$('#bom-copy').addEventListener('click', async () => {
  const B = bomOpen.last; if (!B) return;
  const hj = bomOpen.hojas || [doc], mk = k => mkGet(k, hj) || {m:'', r:''};
  const txt = ['Cant.\tAparato\tCaracterísticas\tMarca\tRef. fabricante\tReferencias'].concat(B.items.map(r => [r.n, r.name, r.chars, mk(r.key).m, mk(r.key).r, bomRefs(r)].join('\t')))
    .concat(B.cables.length ? ['', 'Tramos\tCable\tMetros\tMarca\tRef. fabricante\tCircuitos'].concat(B.cables.map(c => [c.n, c.spec, bomMeters(c), mk(c.key).m, mk(c.key).r, c.circ.join(', ')].join('\t'))) : []).join('\n');
  let ok = false;
  try { await navigator.clipboard.writeText(txt); ok = true; } catch (e) {
    try { const ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (e2) { ok = false; }
  }
  toast(ok ? 'Lista copiada: pégala en Excel, Numbers o un correo.' : 'No se ha podido copiar.', 3500);
});

const closeModals = () => document.querySelectorAll('.modal').forEach(m => { m.hidden = true; });
document.querySelectorAll('.modal').forEach(m => m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) m.hidden = true; }));
$('#b-export').addEventListener('click', () => { if (sim) setSim(false); if (wireDraft) finishDraft(); openModal('#m-export'); });
$('#x-pdf').addEventListener('click', () => { closeModals(); exportPDF(); });
$('#x-png').addEventListener('click', () => { closeModals(); exportPNG(); });
$('#x-dxf').addEventListener('click', () => { closeModals(); exportDXF(); });
$('#x-json').addEventListener('click', () => { closeModals(); commit(); exportJSON(doc); });
$('#b-name').addEventListener('click', () => {
  const n = prompt('Nombre del esquema', doc.name);
  if (n != null && n.trim()) { doc.name = n.trim().slice(0, 120); commit(); updateHeader(); renderSheet(); renderProps(); }
});


/* ---------- Revisar REBT (viviendas, ITC-BT-25) ----------
   Recorre el esquema siguiendo los cables: de cada circuito busca hacia arriba su magnetotérmico y su diferencial,
   y de cada diferencial cuenta los circuitos que cuelgan de él. Solo revisa lo que está dibujado. */
/* ---------- Reglamento con el que se revisa (REBT) ----------
   Las cifras de la revisión, de la tabla de circuitos y del generador (IGA, diferenciales, Tabla 1 de la ITC-BT-25…)
   son datos, no código. La app trae estas de fábrica. «Actualizar reglamento» descarga las más nuevas
   (reglamento.json, en GitHub), mira en el BOE si el REBT ha cambiado después y lo guarda en la tableta
   para seguir usándolo sin conexión. */
const REG0 = {"formato":1,"version":"2026-12-10","titulo":"REBT · Real Decreto 842/2002 y sus ITC","boe":"BOE-A-2002-18099","boeUrl":"https://www.boe.es/buscar/act.php?id=BOE-A-2002-18099","boeVersion":"20250903","iga":{"minA":25,"omnipolar":true},"dif":{"maxmA":30,"maxCircuitos":5,"tiposNoValidos":[],"tiposRef":"ITC-BT-17"},"sobretensiones":{"obligatoria":false,"ref":"ITC-BT-23"},"recarga":{"circuito":"C13","difPropio":true},"minimos":["C1","C2","C3","C4","C5"],"circuitos":{"C1":{"A":10,"mm2":1.5},"C2":{"A":16,"mm2":2.5},"C3":{"A":25,"mm2":6},"C4":{"A":20,"mm2":4},"C4.1":{"A":16,"mm2":2.5},"C4.2":{"A":16,"mm2":2.5},"C4.3":{"A":16,"mm2":2.5},"C5":{"A":16,"mm2":2.5},"C6":{"A":10,"mm2":1.5},"C7":{"A":16,"mm2":2.5},"C8":{"A":25,"mm2":6},"C9":{"A":25,"mm2":6},"C10":{"A":16,"mm2":2.5},"C11":{"A":10,"mm2":1.5},"C13":{"A":null,"mm2":2.5}},"tabla":[["Electrificación básica · en todas las viviendas"],["C1","Iluminación","10 A","1,5 mm²","16 mm","30 puntos de luz"],["C2","Tomas de uso general y frigorífico","16 A","2,5 mm²","20 mm","20 tomas"],["C3","Cocina y horno","25 A","6 mm²","25 mm","2 tomas"],["C4","Lavadora, lavavajillas y termo eléctrico","20 A","4 mm² ¹","20 mm","3 tomas"],["C4.1","Lavadora (C4 desdoblado) ²","16 A","2,5 mm²","20 mm","1 toma"],["C4.2","Lavavajillas (C4 desdoblado) ²","16 A","2,5 mm²","20 mm","1 toma"],["C4.3","Termo eléctrico (C4 desdoblado) ²","16 A","2,5 mm²","20 mm","1 toma"],["C5","Tomas del baño y auxiliares de la cocina","16 A","2,5 mm²","20 mm","6 tomas"],["Electrificación elevada · además, los que hagan falta ³"],["C6","Iluminación adicional (tipo C1), por cada 30 puntos de luz","10 A","1,5 mm²","16 mm","30 puntos de luz"],["C7","Tomas adicionales (tipo C2), por cada 20 tomas o si la vivienda pasa de 160 m²","16 A","2,5 mm²","20 mm","20 tomas"],["C8","Calefacción eléctrica","25 A","6 mm²","25 mm","Hasta 5.750 W"],["C9","Aire acondicionado","25 A","6 mm²","25 mm","Hasta 5.750 W"],["C10","Secadora independiente","16 A","2,5 mm²","20 mm","1 toma"],["C11","Automatización, gestión de la energía y seguridad","10 A","1,5 mm²","16 mm","Hasta 2.300 W"],["C12","Adicional del tipo C3 o C4, o del tipo C5 si este pasa de 6 tomas","Según el tipo","Según el tipo","Según el tipo","Según el tipo"],["C13","Recarga del vehículo eléctrico ⁴","Según ITC-BT-52","2,5 mm²","20 mm","3 tomas"]],"notas":["C4 va en 4 mm²; desde la caja de derivación, cada toma puede ir en 2,5 mm². Sus tomas llevan fusible o magnetotérmico de 16 A, salvo que se desdoble.","Desdoblado: un circuito por aparato, cada uno con su magnetotérmico de 16 A. No hace la vivienda de electrificación elevada ni pide otro diferencial.","Elevada: más de 160 m², o con calefacción eléctrica, aire acondicionado, automatización o recarga del coche, o con más aparatos de los que caben en la básica.","C13: potencia, tomas y magnetotérmico según la ITC-BT-52, y con un diferencial solo para él."],"comprobacion":{"fecha":"2026-12-10","texto":"en el BOE sigue vigente el REBT de 2002 (Real Decreto 842/2002), con su última versión del 03/09/2025."},"avisos":["En trámite y sin publicar en el BOE: una modificación del REBT que dejaría de admitir diferenciales tipo AC en viviendas y haría obligatoria la protección contra sobretensiones en las instalaciones nuevas. Mientras no se publique, vale el REBT de 2002."]};
const K_REG = 'unifilar:reglamento', K_REGST = 'unifilar:reglamento:estado';
const REG_URLS = ['https://raw.githubusercontent.com/jimmytrademarck/All-repositories/main/unifilar/reglamento.json', './reglamento.json'];
const BOE_API = 'https://www.boe.es/datosabiertos/api/legislacion-consolidada/id/BOE-A-2002-18099';
const REG_ITC = ['ITC-BT-17', 'ITC-BT-23', 'ITC-BT-25', 'ITC-BT-52'];   /* las que usa la revisión de viviendas */
const RE_ITC = /ITC[\s\-‐-―]*BT[\s\-‐-―]*0*(\d{1,2})\b/i;
const DIF_TIPOS = ['AC', 'A', 'A-SI', 'F', 'B'];
/* Comprueba que unas reglas descargadas están completas y tienen cifras razonables. Devuelve qué falla ('' si nada). */
function regValid(o){
  const num = (v, a, b) => typeof v === 'number' && isFinite(v) && v >= a && v <= b;
  const strs = a => Array.isArray(a) && a.every(v => typeof v === 'string');
  if (!o || typeof o !== 'object' || o.formato !== 1) return 'no es un archivo de reglas de esta app';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(o.version || '') || !/^\d{8}$/.test(o.boeVersion || '')) return 'falta la versión';
  if (typeof o.titulo !== 'string' || !o.titulo.trim()) return 'falta el título';
  if (!/^https:\/\/(www\.)?boe\.es\//.test(o.boeUrl || '')) return 'enlace al BOE';
  if (!o.iga || !num(o.iga.minA, 6, 250) || typeof o.iga.omnipolar !== 'boolean') return 'IGA';
  const d = o.dif;
  if (!d || !num(d.maxmA, 10, 1000) || !num(d.maxCircuitos, 1, 30) || !strs(d.tiposNoValidos) || !d.tiposNoValidos.every(t => DIF_TIPOS.includes(t))) return 'diferenciales';
  if (!o.sobretensiones || typeof o.sobretensiones.obligatoria !== 'boolean') return 'sobretensiones';
  if (!o.recarga || typeof o.recarga.difPropio !== 'boolean' || !/^C\d+(\.\d+)?$/.test(o.recarga.circuito || '')) return 'recarga del vehículo';
  if (!strs(o.minimos) || !o.minimos.every(c => /^C\d+(\.\d+)?$/.test(c))) return 'circuitos mínimos';
  const cs = o.circuitos;
  if (!cs || typeof cs !== 'object' || !Object.keys(cs).length) return 'circuitos';
  for (const k of Object.keys(cs)) { const c = cs[k]; if (!/^C\d+(\.\d+)?$/.test(k) || !c || !(c.A === null || num(c.A, 2, 125)) || !num(c.mm2, 0.5, 50)) return 'circuito ' + k; }
  if (!Array.isArray(o.tabla) || !o.tabla.length || !o.tabla.every(r => strs(r) && (r.length === 1 || r.length === 6))) return 'tabla';
  if ((o.notas && !strs(o.notas)) || (o.avisos && !strs(o.avisos))) return 'notas';
  if (o.comprobacion && (typeof o.comprobacion.texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.comprobacion.fecha || ''))) return 'comprobación';
  return '';
}
const lsJSON = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
/* Las descargadas valen si están bien y no son más viejas que las que trae la app. */
let REG = (() => { const o = lsJSON(K_REG); return o && !regValid(o) && o.version >= REG0.version ? o : REG0; })();
let regSt = (() => { const o = lsJSON(K_REGST); return o && typeof o === 'object' && Array.isArray(o.msgs) ? o : null; })();
let regBusy = false;
const ymd = s => { const m = /^(\d{4})-?(\d{2})-?(\d{2})/.exec(String(s || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
/* Tabla 1 para la revisión: circuito → [magnetotérmico máximo (A), sección mínima (mm²)]. */
const tab1 = () => { const o = {}; Object.keys(REG.circuitos).forEach(k => { o[k] = [REG.circuitos[k].A, REG.circuitos[k].mm2]; }); return o; };
async function regGet(url, opt, ms){
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  const t = ac ? setTimeout(() => ac.abort(), ms || 12000) : 0;
  try { return await fetch(url, Object.assign({cache:'no-store', signal:ac ? ac.signal : undefined}, opt || {})); }
  finally { clearTimeout(t); }
}
async function regFetchRules(){
  let bad = '';
  for (const u of REG_URLS) {
    try {
      const r = await regGet(u + '?t=' + Date.now());
      if (!r.ok) continue;
      const o = await r.json();
      if (o && typeof o.formato === 'number' && o.formato > 1) return {err:'Hay reglas nuevas que necesitan la versión nueva de la app: ciérrala y vuelve a abrirla con internet para que se actualice.'};
      const e = regValid(o);
      if (e) { bad = 'Las reglas descargadas no están bien (' + e + ') y no se han usado.'; continue; }
      return {rules:o, src:u === REG_URLS[0] ? 'github' : 'app', note:bad};
    } catch (e) { /* sin conexión, no responde o no es un archivo de reglas: se prueba el siguiente sitio */ }
  }
  return {err:(bad ? bad + ' ' : '') + 'No se han podido descargar las reglas (sin conexión o no responde el servidor): se siguen usando las que había.'};
}
async function boeXml(path){
  const r = await regGet(BOE_API + path, {headers:{Accept:'application/xml'}}, 15000);
  if (!r.ok) throw new Error('el BOE responde ' + r.status);
  const x = new DOMParser().parseFromString(await r.text(), 'application/xml');
  if (x.getElementsByTagName('parsererror').length) throw new Error('respuesta no válida');
  return x;
}
const xv = (x, n) => { const e = x.getElementsByTagName(n)[0]; return e ? e.textContent.trim() : ''; };
/* Lo que dice el BOE hoy del REBT: fecha de su última versión, si sigue vigente, fecha de cada ITC y quién lo ha modificado. */
async function regFetchBoe(){
  const meta = await boeXml('/metadatos');
  const fecha = xv(meta, 'fecha_actualizacion').slice(0, 8);
  if (!/^\d{8}$/.test(fecha)) throw new Error('respuesta sin fecha');
  const b = {fecha, derogado:xv(meta, 'estatus_derogacion') === 'S' || xv(meta, 'vigencia_agotada') === 'S', fechaDerog:xv(meta, 'fecha_derogacion'), itc:{}, mods:[]};
  const [ana, idx] = await Promise.all([boeXml('/analisis').catch(() => null), boeXml('/texto/indice').catch(() => boeXml('/indice').catch(() => null))]);
  if (ana) b.mods = [...ana.getElementsByTagName('posterior')].map(p => ({id:xv(p, 'id_norma'), rel:xv(p, 'relacion'), txt:xv(p, 'texto')})).filter(m => m.id);
  if (idx) [...idx.getElementsByTagName('bloque')].forEach(bl => {
    const m = RE_ITC.exec(xv(bl, 'titulo')), f = xv(bl, 'fecha_actualizacion').slice(0, 8);
    if (m && /^\d{8}$/.test(f)) { const k = 'ITC-BT-' + m[1].padStart(2, '0'); if (!b.itc[k] || f > b.itc[k]) b.itc[k] = f; }
  });
  return b;
}
/* Compara lo que dice el BOE con la versión del REBT que recogen las reglas. */
function regJudge(b){
  const base = REG.boeVersion;
  if (b.derogado) return {lvl:'ko', msgs:['En el BOE, el Real Decreto 842/2002 (REBT) figura como derogado' + (b.fechaDerog ? ' desde el ' + ymd(b.fechaDerog) : '') + '. Las reglas de la app son de ese reglamento: para instalaciones nuevas vale el que lo sustituye.']};
  if (b.fecha <= base) return {lvl:'ok', msgs:['Al día con el BOE: el REBT vigente es el de 2002, en su versión del ' + ymd(b.fecha) + ', que es la que recogen las reglas.']};
  const msgs = ['El BOE tiene una versión del REBT del ' + ymd(b.fecha) + ', más nueva que la que recogen las reglas de la app (' + ymd(base) + ').'];
  const read = Object.keys(b.itc).length > 0, ch = Object.keys(b.itc).filter(k => b.itc[k] > base).sort();
  const rel = ch.filter(k => REG_ITC.includes(k)), other = ch.filter(k => !REG_ITC.includes(k));
  let lvl = 'warn';
  if (rel.length) msgs.push('Han cambiado ITC que usa la revisión: ' + rel.map(k => k + ' (' + ymd(b.itc[k]) + ')').join(', ') + '. Mientras no lleguen reglas nuevas, la revisión sigue con las de antes.');
  else if (read && other.length) { msgs.push('Los cambios son en ITC que la revisión de viviendas no usa (' + other.join(', ') + '): la revisión no cambia.'); lvl = 'ok'; }
  else if (read) { msgs.push('Los cambios son en los artículos del reglamento, no en las ITC: la revisión de viviendas no cambia.'); lvl = 'ok'; }
  const y = +base.slice(0, 4);
  b.mods.filter(m => { const z = /^BOE-A-(\d{4})-/.exec(m.id); return z && +z[1] > y; }).slice(-6)
    .forEach(m => msgs.push((m.rel ? m.rel.charAt(0) + m.rel.slice(1).toLowerCase() + ' ' : '') + m.txt + ' (' + m.id + ').'));
  return {lvl, msgs};
}
const REG_LV = {ok:0, info:1, warn:2, ko:3};
const worse = (a, b) => (REG_LV[b] > REG_LV[a] ? b : a);
async function regUpdate(){
  if (regBusy) return;
  regBusy = true; regRenderBars();
  const before = REG.version;
  const [rr, bb] = await Promise.all([regFetchRules(), regFetchBoe().then(b => ({b}), e => ({err:(e && e.message) || 'sin respuesta'}))]);
  const msgs = []; let lvl = 'ok';
  if (rr.rules) {
    if (rr.note) { msgs.push(rr.note); lvl = 'warn'; }
    if (rr.rules.version > REG.version) {
      REG = rr.rules;
      try { localStorage.setItem(K_REG, JSON.stringify(REG)); } catch (e) { /* sin almacenamiento: valen hasta cerrar la app */ }
      msgs.push('Reglas actualizadas: versión del ' + ymd(REG.version) + ' (antes, del ' + ymd(before) + ').');
    } else if (rr.src === 'github') msgs.push('Las reglas ya eran las más nuevas (versión del ' + ymd(REG.version) + ').');
    else { msgs.push('No se ha podido comprobar en GitHub si hay reglas más nuevas: se siguen usando las del ' + ymd(REG.version) + '.'); lvl = worse(lvl, 'info'); }
  } else { msgs.push(rr.err); lvl = 'warn'; }
  if (bb.b) { const j = regJudge(bb.b); msgs.push(...j.msgs); lvl = worse(lvl, j.lvl); }
  else {
    msgs.push('No se ha podido consultar el BOE desde esta tableta.' + (REG.comprobacion ? ' Según la última comprobación de las reglas (' + ymd(REG.comprobacion.fecha) + '), ' + REG.comprobacion.texto : ''));
    lvl = worse(lvl, REG.comprobacion && rr.rules && !rr.note ? 'info' : 'warn');
  }
  regSt = {t:Date.now(), lvl, msgs, boe:bb.b ? bb.b.fecha : ''};
  try { localStorage.setItem(K_REGST, JSON.stringify(regSt)); } catch (e) { /* sin almacenamiento */ }
  regBusy = false;
  regRenderBars();
  if (!$('#m-rebt').hidden) showRebt();
  if (!$('#m-circ').hidden) $('#ct-body').innerHTML = rebtTableHTML();
  toast(lvl === 'ok' ? 'Reglamento al día' : lvl === 'info' ? 'Reglamento comprobado' : 'Reglamento: mira los avisos', 3200);
}
function regBarHTML(){
  const st = regSt, busy = regBusy;
  const sub = busy ? 'Buscando en internet…' : st ? 'Comprobado el ' + fmtDate(st.t) : 'Sin comprobar en esta tableta: pulsa «Actualizar reglamento» con internet.';
  const msgs = !busy && st && st.msgs.length ? '<ul class="regm">' + st.msgs.map(m => '<li>' + hesc(m) + '</li>').join('') + '</ul>' : '';
  const av = (REG.avisos || []).map(a => '<p class="hint">' + hesc(a) + '</p>').join('');
  return '<div class="regbar ' + (st && !busy ? st.lvl : '') + '"><div class="regtx"><b>' + hesc(REG.titulo) + '</b><span>Reglas del ' + ymd(REG.version) + ' · versión del BOE del ' + ymd(REG.boeVersion) + '</span><small>' + hesc(sub) + '</small></div>'
    + '<button class="btn" type="button" data-regup' + (busy ? ' disabled' : '') + '>' + (busy ? 'Buscando…' : 'Actualizar reglamento') + '</button></div>'
    + msgs + av + '<a class="reglink" href="' + hesc(REG.boeUrl) + '" target="_blank" rel="noopener">Ver el REBT en el BOE</a>';
}
function regRenderBars(){ document.querySelectorAll('[data-regbar]').forEach(el => { el.innerHTML = regBarHTML(); }); }
document.addEventListener('click', e => { if (e.target.closest('[data-regup]')) regUpdate(); });
const PROT = new Set(['iga', 'pia', 'icp', 'mtdif', 'magnetico', 'mccb', 'guardamotor', 'fusible', 'fusec']);
const DIFS = new Set(['dif', 'mtdif', 'difrearme', 'reledif']);
const numOf = v => { const m = /(\d+(?:[.,]\d+)?)/.exec(String(v == null ? '' : v)); return m ? parseFloat(m[1].replace(',', '.')) : NaN; };
function secOf(t){
  t = String(t || '');
  let m = /\d+\s*[x×G]\s*(\d+(?:[.,]\d+)?)/i.exec(t);
  if (!m) m = /(\d+(?:[.,]\d+)?)\s*mm/i.exec(t);
  return m ? parseFloat(m[1].replace(',', '.')) : NaN;
}
const fmtN = v => String(v).replace('.', ',');
const NOVIV_KS = new Set(['motor', 'bomba', 'ventilador', 've', 'gpresion', 'piscina']);
const isIGA = s => s.k === 'iga' || ((s.k === 'pia' || s.k === 'icp') && /IGA/i.test(s.p.tipo || ''));
const nameOf = s => {
  const base = SYM[s.k].n.replace(/ \(.*\)$/, '');
  if (s.p.ref) return s.p.ref + ' (' + base.toLowerCase() + ')';
  const same = doc.els.filter(e => e.type === 'sym' && e.k === s.k && !e.p.ref);
  return same.length > 1 ? base + ' ' + (same.indexOf(s) + 1) : base;
};
function rebtCheck(){
  const out = [], TAB1 = tab1();
  const add = (lvl, msg, ref, ids) => out.push({lvl, msg, ref:ref || '', ids:ids || []});
  const syms = doc.els.filter(e => e.type === 'sym' && SYM[e.k]), wires = doc.els.filter(e => e.type === 'wire');
  /* Los aparatos 2D (el cuadro visto de frente) se revisan aparte, por el orden en que van montados. */
  const s2 = syms.filter(s => SYM[s.k].d2), only2 = s2.length && s2.length === syms.length;
  if (only2 || s2.some(s => D2_KS.has(s.k))) rebtCheck2d(s2, add, only2 ? '' : 'Cuadro 2D · ');
  if (only2) return out;
  const par = {};
  const find = x => { if (par[x] === undefined) par[x] = x; while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  const uni = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) par[ra] = rb; };
  const T = [];
  syms.forEach(s => symTerms(s).forEach((t, i) => T.push({k:'t:' + s.id + ':' + i, p:[t.x, t.y]})));
  const byKey = {};
  T.forEach(t => { const key = t.p[0].toFixed(2) + ',' + t.p[1].toFixed(2); find(t.k); if (byKey[key]) uni(t.k, byKey[key]); else byKey[key] = t.k; });
  const atR = wireIndex(wires);
  T.forEach(t => atR(t.p).forEach(w => { if (onWire(t.p, w.pts)) uni(t.k, 'w:' + w.id); }));
  wires.forEach(w1 => { find('w:' + w1.id); [w1.pts[0], w1.pts[w1.pts.length - 1]].forEach(p => atR(p).forEach(w2 => { if (w2 !== w1 && onWire(p, w2.pts)) uni('w:' + w1.id, 'w:' + w2.id); })); });
  const rem = {};
  syms.forEach(s => {
    if (s.k === 'remision' || SYM[s.k].rem) { const k = String(s.p.txt || '').trim().toUpperCase(); if (k) { if (rem[k]) uni('t:' + s.id + ':0', rem[k]); else rem[k] = 't:' + s.id + ':0'; } }
    if (s.k === 'derivacion' || s.k === 'borne') SYM[s.k].t.forEach((_, i) => uni('t:' + s.id + ':0', 't:' + s.id + ':' + i));
  });
  const tn = (s, i) => find('t:' + s.id + ':' + i);
  const ins = s => SYM[s.k].t.map((t, i) => t[2] === 'n' ? tn(s, i) : null).filter(Boolean);
  const outs = s => SYM[s.k].t.map((t, i) => t[2] === 's' ? tn(s, i) : null).filter(Boolean);
  const upOf = {}, downOf = {};
  syms.forEach(s => { if (SYM[s.k].t.length < 2 || s.k === 'derivacion' || s.k === 'borne') return; outs(s).forEach(n => (upOf[n] = upOf[n] || []).push(s)); ins(s).forEach(n => (downOf[n] = downOf[n] || []).push(s)); });
  const loadsOf = {};
  syms.forEach(s => { if (SYM[s.k].t.length === 1 && SYM[s.k].t[0][2] === 'n') (loadsOf[tn(s, 0)] = loadsOf[tn(s, 0)] || []).push(s); });
  /* Sube por los cables hasta el primer aparato que cumpla stop (null si llega a la red sin encontrarlo). */
  const up = (nets, stop) => {
    const seen = new Set(), q = nets.slice();
    while (q.length) { const n = q.shift(); if (seen.has(n)) continue; seen.add(n); for (const s of upOf[n] || []) { if (stop(s)) return s; ins(s).forEach(x => q.push(x)); } }
    return null;
  };
  /* Baja desde un aparato y devuelve los circuitos que cuelgan de él (protecciones o salidas directas). */
  const down = (d) => {
    const seen = new Set(), q = outs(d), found = [];
    while (q.length) {
      const n = q.shift(); if (seen.has(n)) continue; seen.add(n);
      for (const s of downOf[n] || []) { if (PROT.has(s.k) || DIFS.has(s.k)) found.push(s); else outs(s).forEach(x => q.push(x)); }
      for (const s of loadsOf[n] || []) if (s.k === 'salida') found.push(s);
    }
    return found;
  };
  const salidas = syms.filter(s => s.k === 'salida');
  const breakers = syms.filter(s => (s.k === 'pia' || s.k === 'mtdif' || s.k === 'magnetico' || s.k === 'mccb') && !isIGA(s));
  const igas = syms.filter(isIGA), difs = syms.filter(s => DIFS.has(s.k));
  if (!salidas.length && !breakers.length) add('info', 'No hay circuitos que revisar. Esta revisión es para cuadros de vivienda: pon magnetotérmicos y «Salidas a circuito» (o genera un cuadro desde «Esquemas»).', 'ITC-BT-25');

  /* IGA */
  /* Sin salidas de vivienda y con un motor, una bomba o una recarga: es un cuadro que cuelga de otro (ITC-BT-47 o 52), no el general de una vivienda */
  const noViv = !salidas.length && syms.some(s => NOVIV_KS.has(s.k));
  if (!igas.length) { if (noViv) add('info', 'Este cuadro alimenta un motor, una bomba o una recarga y cuelga de otro cuadro: el IGA es el del cuadro general del que sale.', 'ITC-BT-25, 2.1'); else if (breakers.length || salidas.length) add('ko', 'No hay interruptor general automático (IGA). Pon el símbolo «IGA» o escribe IGA en el nombre del magnetotérmico general.', 'ITC-BT-25, 2.1'); }
  igas.forEach(g => {
    const In = numOf(g.p.In);
    if (isNaN(In)) add('warn', `${nameOf(g)}: no tiene intensidad indicada (mínimo ${REG.iga.minA} A).`, 'ITC-BT-25, 2.1', [g.id]);
    else if (In < REG.iga.minA && calcSet(doc).uso !== 'viv') add('info', `${nameOf(g)}: ${fmtN(In)} A. El mínimo de ${REG.iga.minA} A es para viviendas; en un local o un garaje manda su potencia prevista.`, 'ITC-BT-10', [g.id]);
    else if (In < REG.iga.minA) add('ko', `${nameOf(g)}: ${fmtN(In)} A. El IGA tiene que ser de ${REG.iga.minA} A como mínimo.`, 'ITC-BT-25, 2.1', [g.id]);
    else add('ok', `${nameOf(g)}: ${fmtN(In)} A, por encima del mínimo de ${REG.iga.minA} A.`, 'ITC-BT-25, 2.1', [g.id]);
    if (REG.iga.omnipolar && String(g.p.polos || '').toUpperCase().replace(/\s/g, '') === '1P') add('ko', `${nameOf(g)}: es de 1 polo. El IGA tiene que ser de corte omnipolar (fase y neutro).`, 'ITC-BT-25, 2.1', [g.id]);
  });

  /* Diferenciales */
  const cname = s => circKey(String(s.p.circ || '').trim().toUpperCase().replace(/\s/g, ''));
  /* Nombre del circuito que protege cada aparato (por las «Salidas a circuito» que cuelgan de él). */
  const salProt = new Map(salidas.map(s => [s, up([tn(s, 0)], x => PROT.has(x.k))]));
  const circOf = f => f.k === 'salida' ? [cname(f)] : salidas.filter(s => salProt.get(s) === f).map(cname);
  difs.forEach(d => {
    const sens = numOf(d.p.sens), sTxt = sensTxt(String(d.p.sens || '').trim());
    const circ = d.k === 'mtdif' ? [] : down(d);
    if (!isNaN(sens) && sens > REG.dif.maxmA) {
      /* Un diferencial de más de 30 mA (o lo que diga el reglamento) vale en cabecera si cada circuito de debajo lleva otro de 30 mA o menos. */
      const allLow = circ.length && circ.every(c => DIFS.has(c.k) && numOf(c.p.sens) <= REG.dif.maxmA);
      if (allLow) add('ok', `${nameOf(d)}: ${sTxt}, de cabecera; debajo, cada circuito lleva un diferencial de ${REG.dif.maxmA} mA o menos.`, 'ITC-BT-25, 2.1', [d.id]);
      else if (noViv) add('warn', `${nameOf(d)}: ${sTxt}. Fuera de una vivienda vale si la resistencia de tierra lo permite (ITC-BT-24); en viviendas, ${REG.dif.maxmA} mA como máximo.`, 'ITC-BT-24', [d.id]);
      else add('ko', `${nameOf(d)}: ${sTxt}. En viviendas, todos los circuitos con diferencial de ${REG.dif.maxmA} mA como máximo.`, 'ITC-BT-25, 2.1', [d.id]);
    }
    if (d.k === 'mtdif') return;
    /* C4 desdoblado (C4.1, C4.2, C4.3) cuenta como un solo circuito: no pide un diferencial más (Tabla 1, nota 8). */
    const keys = new Set(circ.map(c => { const n = circOf(c); return n.length && n.every(x => /^C4\.\d+$/.test(x)) ? 'C4' : c.id; }));
    const n = keys.size, split = keys.size < circ.length;
    if (n > REG.dif.maxCircuitos) add('ko', `${nameOf(d)}: tiene ${n} circuitos${split ? ' (C4 desdoblado cuenta como uno)' : ''}. Hace falta un diferencial por cada ${REG.dif.maxCircuitos} circuitos como máximo.`, 'ITC-BT-25, 2.1', [d.id].concat(circ.map(c => c.id)));
    else if (n) add('ok', `${nameOf(d)}: ${n} circuito${n > 1 ? 's' : ''} (máximo ${REG.dif.maxCircuitos})${split ? '; C4.1, C4.2 y C4.3 cuentan como uno' : ''}.`, split ? 'ITC-BT-25, 2.1 y Tabla 1, nota 8' : 'ITC-BT-25, 2.1', [d.id]);
    if (!isNaN(sens) && sens <= REG.dif.maxmA) add('ok', `${nameOf(d)}: ${sTxt}.`, 'ITC-BT-25, 2.1', [d.id]);
  });
  const unprot = breakers.filter(b => !DIFS.has(b.k) && !up(ins(b), s => DIFS.has(s.k)));
  if (unprot.length) add('ko', `${unprot.length === 1 ? 'Un magnetotérmico no tiene' : unprot.length + ' magnetotérmicos no tienen'} diferencial por encima: ${unprot.map(nameOf).join(', ')}.`, 'ITC-BT-25, 2.1', unprot.map(b => b.id));
  else if (breakers.length && difs.length) add('ok', 'Todos los magnetotérmicos tienen un diferencial por encima.', 'ITC-BT-25, 2.1');

  /* Circuitos: calibre y sección según la Tabla 1 */
  salidas.forEach(s => {
    const c = cname(s), lab = sp(s.p.circ, s.p.desc) || 'Salida sin nombre';
    const b = up([tn(s, 0)], x => PROT.has(x.k));
    if (!b) { add('ko', `${lab}: no tiene magnetotérmico (ni fusible) que lo proteja.`, 'ITC-BT-25, 2.3', [s.id]); return; }
    const tab = TAB1[c];
    if (!tab) return;
    const In = numOf(b.p.In), sec = secOf(s.p.cable), errs = [], ids = [s.id, b.id];
    if (tab[0] && !isNaN(In) && In > tab[0]) errs.push(`magnetotérmico de ${fmtN(In)} A y la tabla da ${tab[0]} A`);
    if (tab[0] && isNaN(In)) add('warn', `${lab}: el magnetotérmico no tiene intensidad indicada (la tabla da ${tab[0]} A).`, 'ITC-BT-25, Tabla 1', ids);
    if (!isNaN(sec) && sec < tab[1]) errs.push(`cable de ${fmtN(sec)} mm² y el mínimo es ${fmtN(tab[1])} mm²`);
    if (isNaN(sec)) add('warn', `${lab}: no se indica la sección del cable (mínimo ${fmtN(tab[1])} mm²).`, 'ITC-BT-25, Tabla 1', ids);
    if (errs.length) add('ko', `${lab}: ${errs.join('; ')}.`, 'ITC-BT-25, Tabla 1', ids);
    else if (!isNaN(sec) && (!tab[0] || !isNaN(In))) add('ok', `${lab}: ${tab[0] ? fmtN(In) + ' A y ' : ''}${fmtN(sec)} mm², cumple la tabla.`, 'ITC-BT-25, Tabla 1', ids);
    if (REG.recarga.difPropio && c === REG.recarga.circuito) {
      const d = DIFS.has(b.k) ? b : up(ins(b), x => DIFS.has(x.k));
      if (d && d.k !== 'mtdif' && down(d).length > 1) add('ko', `${lab}: la recarga del vehículo tiene que llevar su propio diferencial, y ${nameOf(d)} protege más circuitos.`, 'ITC-BT-52', [s.id, d.id]);
    }
  });
  const named = salidas.map(cname).filter(c => /^C\d+(\.\d+)?$/.test(c));
  if (named.length) {
    /* El C4 puede estar como C4 o desdoblado en C4.1, C4.2 y C4.3. */
    const base = named.map(c => c.replace(/\.\d+$/, ''));
    const miss = REG.minimos.filter(c => !base.includes(c.replace(/\.\d+$/, '')));
    if (miss.length) add('warn', `Faltan circuitos de la electrificación básica: ${miss.join(', ')}. Si están, pon su nombre en la «Salida a circuito».`, 'ITC-BT-25, 2.3.1');
    else add('ok', `Están los circuitos mínimos ${REG.minimos[0]} a ${REG.minimos[REG.minimos.length - 1]}.`, 'ITC-BT-25, 2.3.1');
    const dup = named.filter((c, i) => named.indexOf(c) !== i && c !== 'C12');
    if (dup.length) add('warn', `Hay circuitos con el mismo nombre: ${[...new Set(dup)].join(', ')}.`, '');
  }

  /* Reglas que solo se revisan si el reglamento las pide */
  rebtTipos(difs, add, nameOf);
  rebtSob(syms.some(s => s.k === 'sobret'), breakers.length + salidas.length > 0, add);

  /* Dibujo: cables sueltos */
  const loose = [];
  wires.forEach(w => [w.pts[0], w.pts[w.pts.length - 1]].forEach(p => {
    const onT = T.some(t => eqp(t.p, p)), onW = atR(p).some(v => v !== w && onWire(p, v.pts));
    if (!onT && !onW) loose.push(w.id);
  }));
  if (loose.length) add('warn', `Hay ${loose.length} extremo${loose.length > 1 ? 's' : ''} de cable sin conectar a nada. Revisa que el cable llegue al borne.`, 'Dibujo', [...new Set(loose)]);
  return out;
}
