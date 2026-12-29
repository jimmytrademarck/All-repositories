/* ---------- Revisar REBT de un cuadro en 2D ----------
   En el 2D no hay cables que seguir: el cuadro se lee como se monta, fila a fila y de izquierda a derecha.
   Cada diferencial protege los magnetotérmicos que van detrás de él hasta el siguiente diferencial;
   un bloque diferencial adosable protege el magnetotérmico que tiene a su izquierda. */
const D2_KS = new Set(['d2iga', 'd2icp', 'd2pia', 'd2dif', 'd2rearme', 'd2mtd', 'd2bloqdif', 'd2sobret']);
const D2_DIF = new Set(['d2dif', 'd2rearme']);
function rebtCheck2d(syms, add, pre){
  pre = pre || '';
  const A = (lvl, msg, ref, ids) => add(lvl, pre + msg, ref, ids);
  const list = syms.filter(s => D2_KS.has(s.k));
  if (!list.length) { A('info', 'No hay aparatos de protección que revisar en el cuadro 2D (IGA, diferenciales, magnetotérmicos).', 'ITC-BT-25'); return; }
  /* Filas: aparatos que se solapan en vertical van en la misma fila. */
  const bx = new Map(list.map(s => [s, symBox(s)]));
  const rows = [];
  list.slice().sort((a, b) => (bx.get(a)[1] + bx.get(a)[3]) - (bx.get(b)[1] + bx.get(b)[3])).forEach(s => {
    const b = bx.get(s), cy = (b[1] + b[3]) / 2, r = rows[rows.length - 1];
    if (r && cy - r.cy < Math.max(4, (b[3] - b[1]) * 0.5)) r.items.push(s); else rows.push({cy, items:[s]});
  });
  const seq = rows.flatMap(r => r.items.sort((a, b) => bx.get(a)[0] - bx.get(b)[0]));
  const nm = s => s.p.ref ? s.p.ref + ' (' + SYM[s.k].n.toLowerCase().replace(/ \(.*\)$/, '') + ')' : SYM[s.k].n;
  const circ = s => { const c = circKey(String(s.p.ref || '').trim().toUpperCase().replace(/\s/g, '')); return /^C\d+(\.\d+)?$/.test(c) ? c : ''; };
  const isIGA2 = s => s.k === 'd2iga' || (s.k === 'd2pia' && /IGA/i.test(s.p.ref || ''));
  const igas = seq.filter(isIGA2), difs = [], groups = new Map(), own = new Map(), unprot = [], pias = [];
  let cur = null, lastPia = null;
  seq.forEach(s => {
    if (isIGA2(s) || s.k === 'd2icp' || s.k === 'd2sobret') return;
    if (D2_DIF.has(s.k)) { cur = s; difs.push(s); groups.set(s, []); lastPia = null; return; }
    if (s.k === 'd2bloqdif') { difs.push(s); if (lastPia && !own.has(lastPia)) own.set(lastPia, s); return; }
    if (s.k === 'd2mtd') { difs.push(s); own.set(s, s); pias.push(s); lastPia = null; return; }
    if (s.k === 'd2pia') { pias.push(s); lastPia = s; if (cur) groups.get(cur).push(s); else unprot.push(s); }
  });
  /* Un magnetotérmico con su bloque diferencial adosado tiene su propia protección. */
  groups.forEach((g, d) => groups.set(d, g.filter(p => !own.has(p))));
  const free = unprot.filter(p => !own.has(p));

  /* IGA */
  if (!igas.length) { if (pias.length || difs.length) A('ko', 'No hay interruptor general automático (IGA). Pon el aparato «IGA» o escribe IGA en la referencia del magnetotérmico general.', 'ITC-BT-25, 2.1'); }
  igas.forEach(g => {
    const In = numOf(g.p.In), mn = REG.iga.minA;
    if (isNaN(In)) A('warn', `${nm(g)}: no tiene intensidad indicada (mínimo ${mn} A).`, 'ITC-BT-25, 2.1', [g.id]);
    else if (In < mn) A('ko', `${nm(g)}: ${fmtN(In)} A. El IGA tiene que ser de ${mn} A como mínimo.`, 'ITC-BT-25, 2.1', [g.id]);
    else A('ok', `${nm(g)}: ${fmtN(In)} A, por encima del mínimo de ${mn} A.`, 'ITC-BT-25, 2.1', [g.id]);
    if (REG.iga.omnipolar && String(g.p.polos || '').toUpperCase().replace(/\s/g, '') === '1P') A('ko', `${nm(g)}: es de 1 polo. El IGA tiene que ser de corte omnipolar (fase y neutro).`, 'ITC-BT-25, 2.1', [g.id]);
  });

  /* Diferenciales: sensibilidad, tipo y circuitos que protege cada uno */
  const mx = REG.dif.maxmA;
  const lowAfter = d => difs.slice(difs.indexOf(d) + 1).some(x => numOf(x.p.sens) <= mx);
  difs.forEach(d => {
    const sens = numOf(d.p.sens), sTxt = sensTxt(String(d.p.sens || '').trim()), g = groups.get(d) || [];
    if (!isNaN(sens) && sens > mx) {
      if (D2_DIF.has(d.k) && !g.length && lowAfter(d)) A('ok', `${nm(d)}: ${sTxt}, de cabecera; detrás van diferenciales de ${mx} mA o menos.`, 'ITC-BT-25, 2.1', [d.id]);
      else A('ko', `${nm(d)}: ${sTxt}. En viviendas, todos los circuitos con diferencial de ${mx} mA como máximo.`, 'ITC-BT-25, 2.1', [d.id]);
    } else if (!isNaN(sens)) A('ok', `${nm(d)}: ${sTxt}.`, 'ITC-BT-25, 2.1', [d.id]);
    else A('warn', `${nm(d)}: no tiene la sensibilidad indicada (máximo ${mx} mA).`, 'ITC-BT-25, 2.1', [d.id]);
    if (D2_DIF.has(d.k)) {
      const keys = new Set(g.map(p => /^C4\.\d+$/.test(circ(p)) ? 'C4' : p.id)), n = keys.size, split = keys.size < g.length;
      if (n > REG.dif.maxCircuitos) A('ko', `${nm(d)}: lleva detrás ${n} circuitos${split ? ' (C4 desdoblado cuenta como uno)' : ''}. Hace falta un diferencial por cada ${REG.dif.maxCircuitos} circuitos como máximo.`, 'ITC-BT-25, 2.1', [d.id].concat(g.map(p => p.id)));
      else if (n) A('ok', `${nm(d)}: ${n} circuito${n > 1 ? 's' : ''} detrás (máximo ${REG.dif.maxCircuitos})${split ? '; C4.1, C4.2 y C4.3 cuentan como uno' : ''}.`, split ? 'ITC-BT-25, 2.1 y Tabla 1, nota 8' : 'ITC-BT-25, 2.1', [d.id]);
    }
  });
  if (free.length) A('ko', `${free.length === 1 ? 'Un magnetotérmico no tiene' : free.length + ' magnetotérmicos no tienen'} diferencial delante en el cuadro: ${free.map(nm).join(', ')}.`, 'ITC-BT-25, 2.1', free.map(p => p.id));
  else if (pias.length && difs.length) A('ok', 'Todos los magnetotérmicos tienen un diferencial delante.', 'ITC-BT-25, 2.1');

  /* Calibre de cada circuito según la Tabla 1 (la sección del cable no se ve en el 2D). */
  const TAB1 = tab1(), named = [];
  pias.forEach(p => {
    const c = circ(p); if (!c) return;
    named.push(c);
    const tab = TAB1[c]; if (!tab || !tab[0]) return;
    const In = numOf(p.p.In);
    if (isNaN(In)) A('warn', `${c}: el magnetotérmico no tiene intensidad indicada (la tabla da ${tab[0]} A).`, 'ITC-BT-25, Tabla 1', [p.id]);
    else if (In > tab[0]) A('ko', `${c}: magnetotérmico de ${fmtN(In)} A y la tabla da ${tab[0]} A.`, 'ITC-BT-25, Tabla 1', [p.id]);
    else A('ok', `${c}: ${fmtN(In)} A, cumple la tabla.`, 'ITC-BT-25, Tabla 1', [p.id]);
  });
  if (REG.recarga.difPropio) pias.filter(p => circ(p) === REG.recarga.circuito).forEach(p => {
    if (own.has(p)) return;
    const d = [...groups.keys()].find(k => groups.get(k).includes(p));
    if (d && groups.get(d).length > 1) A('ko', `${REG.recarga.circuito}: la recarga del vehículo tiene que llevar su propio diferencial, y ${nm(d)} protege más circuitos.`, 'ITC-BT-52', [p.id, d.id]);
  });
  if (named.length) {
    const base = named.map(c => c.replace(/\.\d+$/, ''));
    const miss = REG.minimos.filter(c => !base.includes(c.replace(/\.\d+$/, '')));
    if (miss.length) A('warn', `Faltan circuitos de la electrificación básica: ${miss.join(', ')}. Si están, pon su nombre (C1, C2…) en la referencia del magnetotérmico.`, 'ITC-BT-25, 2.3.1');
    else A('ok', `Están los circuitos mínimos ${REG.minimos[0]} a ${REG.minimos[REG.minimos.length - 1]}.`, 'ITC-BT-25, 2.3.1');
  } else if (pias.length) A('info', 'Los magnetotérmicos no tienen el nombre del circuito (C1, C2…) en su referencia: así no se pueden revisar los calibres de la Tabla 1.', 'ITC-BT-25, Tabla 1');
  rebtTipos(difs, A, nm);
  rebtSob(seq.some(s => s.k === 'd2sobret'), pias.length + difs.length > 0, A);
}
/* Reglas que solo se aplican si el reglamento las pide (por ejemplo, cuando entre en vigor la modificación en trámite). */
function rebtTipos(difs, A, nm){
  const no = REG.dif.tiposNoValidos;
  if (!no.length) return;
  difs.forEach(d => {
    const t = String(d.p.clase || '').trim().toUpperCase();
    if (!t) A('warn', `${nm(d)}: no indica el tipo de diferencial (no valen: ${no.join(', ')}).`, REG.dif.tiposRef || '', [d.id]);
    else if (no.includes(t)) A('ko', `${nm(d)}: es de tipo ${t}, que el reglamento ya no admite (no valen: ${no.join(', ')}).`, REG.dif.tiposRef || '', [d.id]);
    else A('ok', `${nm(d)}: tipo ${t}.`, REG.dif.tiposRef || '', [d.id]);
  });
}
function rebtSob(has, any, A){
  if (!REG.sobretensiones.obligatoria || !any) return;
  if (has) A('ok', 'Hay protección contra sobretensiones.', REG.sobretensiones.ref || '');
  else A('ko', 'No hay protección contra sobretensiones, y el reglamento la pide.', REG.sobretensiones.ref || '');
}
function focusEls(ids){
  const els = ids.map(byId).filter(Boolean); if (!els.length) return;
  const b = els.map(elBox).reduce((a, c) => [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[2], c[2]), Math.max(a[3], c[3])]);
  const r = stage.getBoundingClientRect(), pad = 30;
  const s = clamp(Math.min((r.width - 2 * pad) / Math.max(20, b[2] - b[0]), (r.height - 2 * pad) / Math.max(20, b[3] - b[1])), 1.5, 9);
  view.s = s; view.x = (b[0] + b[2]) / 2 - r.width / 2 / s; view.y = (b[1] + b[3]) / 2 - r.height / 2 / s;
  sel = new Set(els.map(e => e.id)); renderProps(); applyView();
}
let rebtRes = [];
function showRebt(){
  if (sim) setSim(false);
  if (wireDraft) finishDraft();
  rebtRes = rebtCheck();
  regRenderBars();
  const n = l => rebtRes.filter(r => r.lvl === l).length, ko = n('ko'), wa = n('warn'), ok = n('ok');
  const ico = {ko:'✕', warn:'!', ok:'✓', info:'i'};
  const grp = (l, t) => { const it = rebtRes.map((r, i) => [r, i]).filter(([r]) => r.lvl === l); return it.length ? `<p class="sect">${t}</p><ul class="rl">${it.map(([r, i]) => `<li class="ri ${l}"><span class="rico">${ico[l]}</span><div><p>${hesc(r.msg)}</p>${r.ref ? `<small>${hesc(r.ref)}</small>` : ''}</div>${r.ids.length ? `<button class="btn" type="button" data-ri="${i}">Ver</button>` : ''}</li>`).join('')}</ul>` : ''; };
  const head = ko ? `<p class="rsum ko">${ko} cosa${ko > 1 ? 's' : ''} no cumple${ko > 1 ? 'n' : ''}</p>` : (wa ? '<p class="rsum warn">Nada incumple, pero hay cosas que revisar</p>' : (ok ? '<p class="rsum ok">Todo lo revisado cumple</p>' : ''));
  $('#rebt-body').innerHTML = head + `<div class="row"><span class="rchip ko">✕ ${ko} no cumple${ko === 1 ? '' : 'n'}</span><span class="rchip warn">! ${wa} a revisar</span><span class="rchip ok">✓ ${ok} cumple${ok === 1 ? '' : 'n'}</span></div>`
    + '<div class="row"><button class="btn grow1" type="button" data-calc>Caída de tensión y cortocircuito de cada circuito</button></div>'
    + (plOf(doc).nPts ? '<div class="row"><button class="btn grow1" type="button" data-plano>Pasar este plano a unifilar (ITC-BT-25)</button></div>' : '')
    + grp('ko', 'No cumple') + grp('warn', 'Revisar') + grp('info', 'Aviso') + grp('ok', 'Cumple')
    + '<p class="hint">Revisa lo dibujado según la ITC-BT-25 (viviendas): IGA, diferenciales, circuitos, calibres y secciones de la Tabla 1, y el diferencial propio de la recarga del vehículo (ITC-BT-52). No sustituye al cálculo de secciones por caída de tensión ni a la documentación de la instalación.</p>'
    + (doc.els.some(e => e.type === 'sym' && SYM[e.k] && SYM[e.k].d2) ? '<p class="hint">En el cuadro 2D se revisa por el orden de montaje: cada diferencial protege los magnetotérmicos que van detrás de él hasta el siguiente, y el nombre del circuito (C1, C2…) se lee en la referencia de cada magnetotérmico. Las secciones de cable no se ven en el 2D: revísalas en su unifilar.</p>' : '');
  openModal('#m-rebt');
}
$('#b-rebt').addEventListener('click', showRebt);
$('#rebt-body').addEventListener('click', e => {
  const b = e.target.closest('[data-ri]'); if (!b) return;
  const r = rebtRes[+b.dataset.ri]; closeModals(); setTool('sel');
  requestAnimationFrame(() => focusEls(r.ids));
});

/* ---------- Mis esquemas ---------- */
function openDoc(d){
  if (doc && doc.id !== d.id) commit();
  doc = d; sel.clear(); undoS = []; redoS = []; undoChars = 0; lastSnap = snapOf(); wireDraft = null; simReset();
  if (sim) setSim(false);
  setTool('sel');
  try { localStorage.setItem(K_LAST, d.id); } catch (e) {}
  $('#home').hidden = true;
  renderAll(); renderProps(); updateUndo(); refreshLib(); renderHojas();
  requestAnimationFrame(fit);
}
function fmtDate(t){ const d = new Date(t); return d.toLocaleDateString('es-ES', {day:'numeric', month:'short', year:'numeric'}) + ', ' + d.toLocaleTimeString('es-ES', {hour:'2-digit', minute:'2-digit'}); }
const persist = () => { if (doc && (doc.els.length || Store.load(doc.id))) { commit(); Store.save(doc); } };
function showHome(){
  edClose(true); ddClose();
  persist();
  if (sim) setSim(false);
  const docs = Store.all().sort((a, b) => b.updated - a.updated);
  $('#docs').innerHTML = docs.length ? homeCards(docs)
    : '<p class="empty">Todavía no hay esquemas. Empieza generando el cuadro de una vivienda o con un esquema en blanco.</p>';
  $('#h-back').hidden = !doc || !docs.some(d => d.id === doc.id);
  $('#home').hidden = false;
  $('#home').scrollTop = 0;
}

/* Mis esquemas: los esquemas sueltos y, de cada proyecto, una sola tarjeta con sus hojas */
const cardOf = d => `<div class="dcard" data-id="${d.id}"><button class="thumb" type="button" data-h="open" aria-label="Abrir ${hesc(d.name)}">${docSVG(d)}</button><div><b>${hesc(d.name)}</b><br><small>${fmtDate(d.updated)} · ${d.els.filter(e => e.type === 'sym').length} símbolos</small></div><div class="row"><button class="btn dark" type="button" data-h="open">Abrir</button><button class="btn" type="button" data-h="dup">Duplicar</button><button class="btn" type="button" data-h="send">Enviar</button><button class="btn del" type="button" data-h="del">Borrar</button></div></div>`;
function homeCards(docs){
  const groups = new Map(), items = [];
  docs.forEach(d => {
    const p = projOf(d);
    if (!p) { items.push({t:d.updated, html:cardOf(d)}); return; }
    if (!groups.has(p.id)) { const g = {p, list:[]}; groups.set(p.id, g); items.push({g}); }
    groups.get(p.id).list.push(d);
  });
  items.forEach(it => {
    if (!it.g) return;
    const list = it.g.list.sort((a, b) => (a.hoja || 0) - (b.hoja || 0) || a.created - b.created), first = list[0];
    const up = Math.max(...list.map(d => d.updated || 0)), nsym = list.reduce((t, d) => t + d.els.filter(e => e.type === 'sym').length, 0);
    it.t = up;
    it.html = `<div class="dcard" data-proj="${hesc(it.g.p.id)}"><button class="thumb" type="button" data-hp="open" aria-label="Abrir ${hesc(it.g.p.name)}">${docSVG(first)}</button><div><b><span class="pj">Proyecto</span>${hesc(it.g.p.name)}</b><br><small>${list.length} hojas · ${fmtDate(up)} · ${nsym} símbolos</small><small class="pjs">${list.map((d, i) => (i + 1) + '. ' + hesc(d.name)).join(' · ')}</small></div><div class="row"><button class="btn dark" type="button" data-hp="open">Abrir</button><button class="btn" type="button" data-hp="pdf">PDF</button><button class="btn" type="button" data-hp="dup">Duplicar</button><button class="btn" type="button" data-hp="send">Enviar</button><button class="btn del" type="button" data-hp="del">Borrar</button></div></div>`;
  });
  return items.sort((a, b) => b.t - a.t).map(it => it.html).join('');
}
$('#docs').addEventListener('click', e => {
  const b = e.target.closest('[data-hp]'), card = e.target.closest('.dcard[data-proj]'); if (!b || !card) return;
  const pid = card.dataset.proj, list = projSheets(pid); if (!list.length) return;
  const h = b.dataset.hp, name = list[0].proj.name;
  if (h === 'open') openDoc(normDoc(clone(list[0])));
  else if (h === 'pdf') projPDF(pid);
  else if (h === 'send') projFile(pid);
  else if (h === 'dup') { projDup(pid); showHome(); }
  else if (h === 'del') { if (!confirm('¿Borrar el proyecto «' + name + '» con sus ' + list.length + ' hojas? No se puede deshacer.')) return; projDel(pid); showHome(); }
});
$('#b-home').addEventListener('click', showHome);
$('#h-back').addEventListener('click', () => { $('#home').hidden = true; requestAnimationFrame(applyView); });
$('#h-new').addEventListener('click', () => { const d = newDoc('Esquema ' + (Store.idx().length + 1)); Store.save(d); openDoc(d); });
$('#docs').addEventListener('click', e => {
  const b = e.target.closest('[data-h]'), card = e.target.closest('.dcard'); if (!b || !card) return;
  const d = Store.load(card.dataset.id); if (!d) return;
  const h = b.dataset.h;
  if (h === 'open') openDoc(normDoc(d));
  else if (h === 'dup') { const n = clone(d); n.id = uid(); n.name = d.name + ' (copia)'; n.created = n.updated = Date.now(); Store.save(n); showHome(); }
  else if (h === 'send') exportJSON(d);
  else if (h === 'del') {
    if (!confirm('¿Borrar «' + d.name + '»? No se puede deshacer.')) return;
    Store.del(d.id);
    if (doc && doc.id === d.id) { doc = null; }
    showHome();
  }
});
$('#h-backup').addEventListener('click', () => {
  const all = Store.all();
  if (!all.length) { toast('No hay esquemas que copiar.'); return; }
  const d = new Date(), p2 = v => String(v).padStart(2, '0');
  /* La copia lleva también «Mis símbolos», para no perder la paleta si se borra la app. */
  const blob = new Blob([JSON.stringify({app:'unifilar', v:1, backup:true, date:d.toISOString(), docs:all, mis:IMP.lib.MIS, marcas:MARCAS})], {type:'application/json'});
  deliver(blob, `Esquemas unifilares - copia ${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}.json`, 'application/json', 'Copia');
});
$('#h-import').addEventListener('click', () => { c2File = false; const f = $('#file-in'); f.value = ''; f.click(); });
/* ---------- Abrir archivos: los de esta app y planos de otros programas ----------
   PDF (de cualquier programa: AutoCAD, CADe SIMU impreso a PDF, EPLAN, dmELECT, QElectroTech…), DXF, SVG y
   QElectroTech (.qet) se convierten en un esquema de la app con todo editable. */
const IMP_MSG = {
  enc:'Ese PDF está protegido. Ábrelo en el iPad o el Mac y guárdalo otra vez como PDF (Compartir → Imprimir → Guardar en Archivos) y ábrelo aquí.',
  vacio:'No se ha encontrado ningún dibujo en ese archivo.',
  dxfbin:'Ese DXF está guardado en binario. Guárdalo como DXF de texto (ASCII) y ábrelo aquí.',
  svg:'Ese SVG está dañado y no se puede leer.', qet:'Ese archivo de QElectroTech está dañado y no se puede leer.',
  dwg:'Los archivos DWG no se pueden leer directamente. En AutoCAD (o el programa que uses) guárdalo como DXF o expórtalo a PDF, y ábrelo aquí.',
  cad:'Los archivos de CADe SIMU no se pueden leer directamente. En CADe SIMU imprime el esquema a PDF y abre ese PDF aquí.',
  img:'Es una imagen (foto o escaneado): no tiene líneas que se puedan editar. Si tienes el plano original, ábrelo en PDF, DXF o SVG.',
  roto:'No se pudo leer ese archivo: parece dañado. Si es un PDF, imprímelo otra vez a PDF desde el programa con el que se hizo.',
  otro:'No se reconoce ese archivo. Se pueden abrir: PDF, DXF, SVG, QElectroTech (.qet) y los esquemas de esta app.'
};
const NOIMP = ['dwg', 'cad', 'img', 'otro'];
function bytesText(u8){
  const t = new TextDecoder('utf-8').decode(u8);
  return /�/.test(t.slice(0, 200000)) ? new TextDecoder('windows-1252').decode(u8) : t;
}
/* Qué es el archivo: por lo que lleva dentro, y si no, por su extensión. */
function sniff(u8, name){
  const head = IMP.bstr(u8.subarray(0, 1024)), ext = (/\.([a-z0-9]+)$/i.exec(name || '') || [])[1] || '';
  const e = ext.toLowerCase();
  if (head.indexOf('%PDF') >= 0) return 'pdf';
  if (/^AC10\d\d/.test(head)) return 'dwg';
  if (/^\x89PNG|^\xFF\xD8\xFF|^GIF8|^RIFF....WEBP|^....ftyp(heic|heix|mif1)|^II\*\0|^MM\0\*/.test(head)) return 'img';
  if (/^AutoCAD Binary DXF/.test(head)) return 'dxf';
  const t = head.replace(/^﻿|^\xEF\xBB\xBF/, '').trimStart();
  if (t[0] === '{' || t[0] === '[') return 'json';
  if (/^0\s*\r?\n\s*SECTION/.test(t) || /^999\s*\r?\n/.test(t)) return 'dxf';
  if (/<svg[\s>]/i.test(head)) return 'svg';
  if (/<project[\s>]|<diagram[\s>]/i.test(head)) return 'qet';
  return {pdf:'pdf', dxf:'dxf', svg:'svg', qet:'qet', json:'json', dwg:'dwg', cad:'cad', png:'img', jpg:'img', jpeg:'img', heic:'img', gif:'img', webp:'img', tif:'img', tiff:'img', bmp:'img'}[e] || 'otro';
}
function openSchemaFile(o){
  /* «Mis símbolos» de una copia de seguridad: se añaden los que no estén (los tuyos no se tocan). */
  let nm = 0;
  if (o && o.mis && typeof o.mis === 'object') Object.keys(o.mis).slice(0, 2000).forEach(k => { if (IMP.lib.MIS[k] || k.slice(0, 2) !== 'u:') return; const d = IMP.lib.clean(o.mis[k]); if (d && IMP.lib.register(k, d) && IMP.lib.addMis(k, d.n)) nm++; });
  if (nm) refreshLib();
  const list = (o && Array.isArray(o.docs)) ? o.docs : (o && o.doc) ? [o.doc] : (o && Array.isArray(o.els)) ? [o] : [];
  try { if (o && o.marcas) mkLearn(o.marcas); list.slice(0, 500).forEach(x => { if (x && x.marcas) mkLearn(x.marcas); }); } catch (e) {}
  let added = 0, upd = 0, last = null;
  list.forEach(raw => {
    const d = normDoc(clone(raw)); if (!d) return;
    const ex = Store.load(d.id);
    if (ex && list.length > 1) { if ((d.updated || 0) > (ex.updated || 0)) { Store.save(d); upd++; } return; }
    if (ex) { d.id = uid(); d.name = d.name + ' (recibido)'; }
    Store.save(d); added++; last = d;
  });
  const misN = nm === 1 ? '1 símbolo añadido a Mis símbolos' : nm + ' símbolos añadidos a Mis símbolos';
  const misTxt = nm ? ' y ' + misN : '';
  const hasMis = !!(o && o.mis && typeof o.mis === 'object' && Object.keys(o.mis).length);
  if (!added && !upd) { toast(list.length ? 'Esos esquemas ya estaban en ' + DEVN + (nm ? '. ' + misN : '') + '.' : nm ? misN.charAt(0).toUpperCase() + misN.slice(1) + '.' : hasMis ? 'Esos símbolos ya estaban en Mis símbolos.' : IMP_MSG.otro, 4500); return; }
  if (list.length === 1 && last) { openDoc(last); if (nm) toast(misN.charAt(0).toUpperCase() + misN.slice(1) + '.', 4000); }
  else { toast(`${added} esquemas añadidos${upd ? ', ' + upd + ' actualizados' : ''}${misTxt}.`, 4000); showHome(); }
}
/* Convierte el archivo en uno o varios esquemas (uno por hoja) y abre el primero. */
function importDrawing(kind, u8, fname){
  const base = String(fname || 'Plano').replace(/\.[a-z0-9]+$/i, '').slice(0, 90) || 'Plano';
  let res;
  try {
    if (kind === 'pdf') res = IMP.pdf(u8);
    else if (kind === 'dxf') res = IMP.dxf(bytesText(u8));
    else if (kind === 'svg') res = IMP.svg(bytesText(u8));
    else if (kind === 'qet') res = IMP.qet(bytesText(u8));
  } catch (er) { res = {error:'roto'}; }
  if (!res) { toast(IMP_MSG.otro, 5000); return; }
  if (res.native) { openSchemaFile(res.native); return doc ? [doc] : null; }
  if (res.error) { toast(IMP_MSG[res.error] || IMP_MSG.otro, 6500); return; }
  const pages = res.pages || [res];
  const made = [], tot = {sym:0, wire:0, text:0, img:0, cut:false};
  pages.forEach((pg, i) => {
    if (!pg) return;
    let r = null;
    try { r = IMP.convert(pg, pages.length > 1 ? base + ' – ' + (pg.title || 'hoja ' + (i + 1)) : base); } catch (er) { r = null; }
    tot.img += (pg.notes && pg.notes.img) || 0; if (pg.notes && pg.notes.cut) tot.cut = true;
    if (!r || !r.doc || !r.doc.els.length) return;
    const raw = Object.assign(r.doc, {id:uid(), created:Date.now(), updated:Date.now()});
    const d = normDoc(raw); if (!d) return;
    tot.sym += r.stats.sym; tot.wire += r.stats.wire; tot.text += r.stats.text; if (r.stats.cut) tot.cut = true;
    made.push(d);
  });
  if (!made.length) { toast(tot.img ? IMP_MSG.img : IMP_MSG.vacio, 6500); return; }
  let failed = 0;
  made.forEach(d => { if (!Store.save(d)) failed++; });
  openDoc(made[0]);
  const parts = [];
  if (tot.sym) parts.push(tot.sym + (tot.sym === 1 ? ' símbolo' : ' símbolos'));
  if (tot.wire) parts.push(tot.wire + (tot.wire === 1 ? ' cable' : ' cables'));
  if (tot.text) parts.push(tot.text + (tot.text === 1 ? ' texto' : ' textos'));
  let msg = (made.length > 1 ? made.length + ' hojas abiertas como esquemas. ' : '') + (parts.length ? 'Pasado a editable: ' + parts.join(', ') + '.' : 'Abierto.')
    + ' Toca un símbolo para cambiar sus textos; con «Añadir símbolos» guardas los que quieras en tu paleta.';
  if (tot.img) msg += ' Las imágenes del archivo no se pasan.';
  if (res.total > pages.length) msg += ' Solo se han abierto las primeras ' + pages.length + ' hojas.';
  if (tot.cut) msg += ' El plano era enorme: se ha abierto una parte.';
  if (failed) msg = 'Abierto, pero no cabe todo en ' + DEVN + ': borra esquemas viejos o guarda una copia antes de seguir. ' + msg;
  toast(msg, 7000);
  return made;
}
$('#file-in').addEventListener('change', e => {
  const f = e.target.files && e.target.files[0], a2d = c2File; c2File = false; if (!f) return;
  const tras = L => { if (!a2d) return; if (L && L.length) { $('#toast').hidden = true; conv2d(L); } };
  if (f.size > 40 * 1024 * 1024) { toast('Ese archivo es demasiado grande (más de 40 MB).', 5000); return; }
  if (!f.size) { toast('Ese archivo está vacío.', 4000); return; }
  const rd = new FileReader();
  rd.onerror = () => toast('No se pudo leer el archivo.', 4000);
  rd.onload = () => {
    const u8 = new Uint8Array(rd.result);
    const kind = sniff(u8, f.name);
    if (kind === 'json') { let o; try { o = JSON.parse(bytesText(u8).replace(/^﻿/, '')); } catch (er) { toast('Ese archivo no es un esquema de esta app.', 4000); return; } const antes = doc; openSchemaFile(o); if (doc && doc !== antes) tras([doc]); return; }
    if (NOIMP.includes(kind)) { toast(IMP_MSG[kind], 6500); return; }
    toast('Leyendo el plano…', 20000);
    /* Se deja pintar el aviso antes de ponerse a trabajar. */
    setTimeout(() => {
      let L = null;
      try { L = importDrawing(kind, u8, f.name); }
      catch (er) { toast('No se pudo convertir ese archivo. Si es un PDF, prueba a imprimirlo otra vez a PDF desde el programa original.', 7000); }
      try { tras(L); } catch (er) { toast('No se pudo leer ese unifilar para pasarlo a 2D. El plano queda abierto como esquema.', 6500); }
    }, 60);
  };
  rd.readAsArrayBuffer(f);
});
window.__unifilarImport = (u8, name) => { const k = sniff(u8, name); if (k === 'json') { let o = null; try { o = JSON.parse(bytesText(u8).replace(/^\uFEFF/, '')); } catch (er) { toast('Ese archivo no es un esquema de esta app.', 4000); return 'json'; } openSchemaFile(o); return 'json'; } if (NOIMP.includes(k)) { toast(IMP_MSG[k], 6500); return k; } importDrawing(k, u8, name); return k; };

/* ---------- Generador de cuadro de vivienda (ITC-BT-25) ---------- */
const CIRC = {
  C1:['Iluminación', '10', '2×1,5+T mm²'], C2:['Tomas de uso general', '16', '2×2,5+T mm²'], C3:['Cocina y horno', '25', '2×6+T mm²'],
  C4:['Lavadora, lavavajillas y termo', '20', '2×4+T mm²'], C5:['Baño y cuarto de cocina', '16', '2×2,5+T mm²'], C6:['Iluminación adicional', '10', '2×1,5+T mm²'],
  C7:['Tomas adicionales', '16', '2×2,5+T mm²'], C8:['Calefacción', '25', '2×6+T mm²'], C9:['Aire acondicionado', '25', '2×6+T mm²'],
  C10:['Secadora', '16', '2×2,5+T mm²'], C11:['Automatización', '10', '2×1,5+T mm²'], C12:['Circuito adicional', '16', '2×2,5+T mm²'], C13:['Recarga vehículo eléctrico', '', '2×2,5+T mm²']
};
/* C4 desdoblado en un circuito por aparato (ITC-BT-25, Tabla 1, nota 8): 16 A y 2,5 mm² cada uno. */
const CIRC_X = {'C4.1':['Lavadora', '16', '2×2,5+T mm²'], 'C4.2':['Lavavajillas', '16', '2×2,5+T mm²'], 'C4.3':['Termo eléctrico', '16', '2×2,5+T mm²']};
const circInfo = c => {
  const k = circKey(c), i = CIRC_X[k] || CIRC[k]; if (!i) return null;
  const r = REG.circuitos[k];
  return r ? [i[0], r.A == null ? i[1] : String(r.A), '2×' + fmtN(r.mm2) + '+T mm²'] : i;
};
/* Nombre de circuito normalizado: «c4.1», «C4-1» o «C 4,1» → «C4.1». Lo que no se reconoce se deja tal cual. */
function circKey(c){
  const t = String(c == null ? '' : c).trim().toUpperCase().replace(/\s+/g, '').replace(/[,\-_]/g, '.');
  return /^C\d+(\.\d+)?$/.test(t) ? t : String(c == null ? '' : c).trim();
}
const mkc = c => { const i = circInfo(c) || ['Circuito', '16', '2×2,5+T mm²']; return {c:circKey(c), d:i[0], In:i[1], cable:i[2]}; };
/* Por defecto, los diferenciales del generador son de tipo A y el C4 sale desdoblado en C4.1, C4.2 y C4.3
   (un circuito por aparato, que cuenta como uno solo para el límite de 5 por diferencial). */
const DIF_TIPO = 'A';
const C_BAS = ['C1', 'C2', 'C3', 'C4.1', 'C4.2', 'C4.3', 'C5'];
const mkGrp = cs => ({In:'40', sens:'30', clase:DIF_TIPO, circ:cs.map(mkc)});
const PRESETS = {
  basica:{label:'Básica (C1–C5)', iga:'25', grupos:[mkGrp(C_BAS)]},
  elevada:{label:'Elevada (C1–C10)', iga:'40', grupos:[mkGrp(C_BAS), mkGrp(['C6', 'C7', 'C8', 'C9', 'C10'])]},
  ve:{label:'Básica + recarga VE', iga:'40', grupos:[mkGrp(C_BAS), mkGrp(['C13'])]},
  c4u:{label:'Básica con C4 sin desdoblar', iga:'25', grupos:[mkGrp(['C1', 'C2', 'C3', 'C4', 'C5'])]}
};
/* Derivación individual según el IGA (ITC-BT-15): la menor sección cuya Iz llega a la intensidad del IGA, con 6 mm²
   como mínimo. Cobre unipolar ES07Z1-K (AS) bajo tubo empotrado: método B1, PVC, 40 °C (UNE-HD 60364-5-52, tabla
   C.52.1 bis, la misma que usa la calculadora Iz), con 2 conductores cargados en monofásico y 3 en trifásico.
   Conductor de protección según la ITC-BT-18, tabla 2: igual a la fase hasta 16 mm², 16 mm² hasta 35 mm² y la mitad por encima. */
const DI_TAB = {2:[[6, 34], [10, 46], [16, 63], [25, 82], [35, 101], [50, 122]], 3:[[6, 31], [10, 43], [16, 59], [25, 77], [35, 95], [50, 116]]};
function diSec(iga, tri){
  const In = parseFloat(String(iga == null ? '' : iga).replace(',', '.'));
  if (!isFinite(In) || In <= 0) return null;
  const r = DI_TAB[tri ? 3 : 2].find(x => x[1] >= In);
  return r ? r[0] : null;
}
function diTxt(iga, tri){
  const s = diSec(iga, tri); if (!s) return '';
  const pe = s <= 16 ? '' : s <= 35 ? '16' : String(s / 2);
  return `DI ${tri ? 4 : 2}×${s}+T${pe} mm²`;
}
/* Si la DI va sola (o está vacía), se pone la del IGA; si coincide con la del IGA, vuelve a ir sola. */
function diFollow(){
  if (!G) return;
  const a = diTxt(G.iga, G.tri);
  if (!a) return;
  if (G.diAuto || !String(G.di || '').trim()) { G.di = a; G.diAuto = true; }
  else if (String(G.di).trim() === a) G.diAuto = true;
}
/* Debajo de la DI: de dónde sale la sección o, si está escrita a mano, cuál daría el IGA. */
function diHint(){
  const box = $('#g-di-h'); if (!box || !G) return;
  const s = diSec(G.iga, G.tri), a = diTxt(G.iga, G.tri);
  if (!s) { box.innerHTML = `<p class="hint">Con un IGA de ${hesc(G.iga)} A no hay sección en la tabla: escríbela a mano.</p>`; return; }
  if (G.diAuto) { box.innerHTML = `<p class="hint">IGA de ${hesc(G.iga)} A → ${s} mm² de cobre ES07Z1-K bajo tubo (mínimo 6 mm²). Si la línea es larga, comprueba la caída de tensión.</p>`; return; }
  const now = String(G.di || '').trim();
  box.innerHTML = `<p class="hint">${now ? 'Escrita a mano.' : 'Sin texto: el cable de entrada sale sin rótulo.'} Con el IGA de ${hesc(G.iga)} A sería ${hesc(a.replace(/^DI /, ''))}.</p><button class="chip" type="button" data-gdi>Usar la del IGA</button>`;
}
/* Tabla de circuitos de vivienda del REBT: ITC-BT-25, Tabla 1 (el C13 lo añadió el RD 1053/2014).
   Secciones para dos conductores y tierra, aislamiento de PVC, bajo tubo empotrado. */
/* Las filas, las notas y las cifras salen de las reglas (REG). */
/* Las cifras de la fila (magnetotérmico y cable) salen de los circuitos de las reglas; el texto, de la tabla. */
function regRow(r){
  const c = r.length > 1 && REG.circuitos[r[0]]; if (!c) return r;
  const o = r.slice();
  if (c.A != null) o[2] = o[2].replace(/^\d+(?:[.,]\d+)? A/, c.A + ' A');
  o[3] = o[3].replace(/^\d+(?:[.,]\d+)? mm²/, fmtN(c.mm2) + ' mm²');
  return o;
}
function rebtTableHTML(){
  return `<div class="ctab-w"><table class="ctab"><thead><tr><th scope="col">Circuito</th><th scope="col">A qué corresponde</th><th scope="col">Magnetotérmico</th><th scope="col">Cable</th><th scope="col">Tubo</th><th scope="col">Máximo</th></tr></thead><tbody>`
    + REG.tabla.map(regRow).map(r => r.length === 1 ? `<tr class="ctab-g"><th colspan="6" scope="rowgroup">${hesc(r[0])}</th></tr>`
      : `<tr><th scope="row">${hesc(r[0])}</th>${r.slice(1).map(v => `<td>${hesc(v)}</td>`).join('')}</tr>`).join('')
    + `</tbody></table></div>`
    + ((REG.notas || []).length ? `<ol class="ctab-n">${REG.notas.map(n => `<li>${hesc(n)}</li>`).join('')}</ol>` : '')
    + `<p class="hint">Además: IGA de ${REG.iga.minA} A como mínimo${REG.iga.omnipolar ? ', de corte omnipolar' : ''}, y un diferencial de ${REG.dif.maxmA} mA por cada ${REG.dif.maxCircuitos} circuitos como máximo.`
    + (REG.dif.tiposNoValidos.length ? ` Diferenciales: no valen los de tipo ${REG.dif.tiposNoValidos.join(', ')}.` : '')
    + (REG.sobretensiones.obligatoria ? ' Protección contra sobretensiones obligatoria.' : '')
    + ` En el generador, al escribir el número del circuito se ponen solos su descripción, su magnetotérmico y su cable.</p>`;
}
function openRebtTable(){ $('#ct-body').innerHTML = rebtTableHTML(); regRenderBars(); openModal('#m-circ'); const b = $('#m-circ .mbox'); if (b) b.scrollTop = 0; }
/* Sensibilidades para el generador (mA) y cómo se leen. */
const GSENS = ['10', '30', '100', '300', '500', '1000', '3000'];
const sensLab = v => sensTxt(v);
let G = null;
function genReset(p){
  const key = Object.prototype.hasOwnProperty.call(PRESETS, p) ? p : 'basica', P = PRESETS[key];
  /* La DI escrita a mano se respeta al cambiar de cuadro; si iba sola, sale la del IGA del cuadro nuevo. */
  G = {preset:key, name:G && G.name ? G.name : 'Vivienda', di:G && G.diAuto === false ? String(G.di || '') : '', diAuto:!(G && G.diAuto === false), tri:G ? !!G.tri : false, iga:P.iga, sob:G ? G.sob : true, grupos:clone(P.grupos),
    dib:G && G.dib ? G.dib : 'uni', vista:G && G.vista ? G.vista : 'Interior (sin tapa)', cab:G && G.cab ? G.cab : 'si'};
  diFollow();
}
/* Al rehacer la lista, el campo que tenía el foco desaparece; se suelta antes para que el navegador no dispare
   otro «change» a mitad del cambio (y nunca se rehace dos veces a la vez). */
let genBusy = false;
function genRender(){
  if (genBusy) return;
  genBusy = true;
  try {
    const ae = document.activeElement;
    if (ae && ae !== document.body && $('#m-gen').contains(ae) && ae.blur) ae.blur();
    genRender0();
  } finally { genBusy = false; }
}
function genRender0(){
  $('#g-presets').innerHTML = Object.keys(PRESETS).map(k => `<button class="chip" type="button" data-gp="${k}" aria-pressed="${G.preset === k}">${PRESETS[k].label}</button>`).join('');
  $('#g-name').value = G.name; $('#g-di').value = G.di; diHint();
  $('#g-sum').innerHTML = `<button class="chip" type="button" data-gs="0" aria-pressed="${!G.tri}">Monofásico 230 V</button><button class="chip" type="button" data-gs="1" aria-pressed="${G.tri}">Trifásico 400 V</button>`;
  $('#g-iga').innerHTML = ['25','32','40','50','63'].map(v => `<button class="chip" type="button" data-gi="${v}" aria-pressed="${G.iga === v}">${v}</button>`).join('');
  $('#g-sob').innerHTML = `<button class="chip" type="button" data-gb="1" aria-pressed="${G.sob}">Sí</button><button class="chip" type="button" data-gb="0" aria-pressed="${!G.sob}">No</button>`;
  const dib = G.dib || 'uni';
  $('#g-dib').innerHTML = [['uni', 'Unifilar'], ['2d', 'Cuadro en 2D'], ['ambos', 'Los dos']].map(([v, t]) => `<button class="chip" type="button" data-gd="${v}" aria-pressed="${dib === v}">${t}</button>`).join('');
  $('#g-vista').innerHTML = [['Interior (sin tapa)', 'Interior (sin tapa)'], ['Con tapa', 'Con tapa (solo frontales)']].map(([v, t]) => `<button class="chip" type="button" data-gv="${v}" aria-pressed="${G.vista === v}">${t}</button>`).join('');
  $('#g-vista-f').hidden = dib === 'uni';
  $('#g-cab').innerHTML = [['si', 'Con cables de colores'], ['no', 'Sin cables']].map(([v, t]) => `<button class="chip" type="button" data-gc="${v}" aria-pressed="${(G.cab || 'si') === v}">${t}</button>`).join('');
  $('#g-cab-f').hidden = dib === 'uni' || /^con tapa/i.test(G.vista || '');
  $('#g-go').textContent = dib === '2d' ? 'Crear cuadro en 2D' : dib === 'ambos' ? 'Crear unifilar y cuadro en 2D' : 'Crear esquema';
  const opts = (vals, v, labs) => vals.map((x, i) => `<option value="${hesc(x)}"${String(x) === String(v) ? ' selected' : ''}>${x === '' ? '—' : hesc(labs ? labs[i] : x)}</option>`).join('');
  /* Si el valor guardado no está en la lista (por ejemplo, de un archivo), se añade para no perderlo. */
  const withV = (vals, v) => v != null && String(v) !== '' && !vals.includes(String(v)) ? vals.concat([String(v)]) : vals;
  $('#g-groups').innerHTML = G.grupos.map((g, gi) => `<div class="grp" data-g="${gi}">
    <div class="grp-h"><b>Diferencial ${gi + 1}</b>
      <label class="f"><span class="fl">Intensidad <small>A</small></span><select data-gf="In">${opts(withV(['25','40','63','80','100','125'], g.In), g.In)}</select></label>
      <label class="f"><span class="fl">Sensibilidad</span><select data-gf="sens">${(() => { const v = withV(GSENS, g.sens); return opts(v, g.sens, v.map(sensLab)); })()}</select></label>
      <label class="f"><span class="fl">Tipo</span><select data-gf="clase">${opts(withV(['AC','A','A-SI','F','B','B+'], g.clase), g.clase)}</select></label>
      ${G.grupos.length > 1 ? '<button class="btn del" type="button" data-grm>Quitar</button>' : ''}</div>
    <div class="crow crow-h"><span>Circuito</span><span>Descripción</span><span>PIA (A)</span><span>Cable</span><span></span></div>
    ${g.circ.map((c, ci) => `<div class="crow${c.nuevo ? ' nuevo' : ''}" data-c="${ci}"><input type="text" class="c-c" data-cf="c" list="g-circs" value="${hesc(c.c)}" placeholder="C4.1" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Circuito"><input type="text" data-cf="d" value="${hesc(c.d)}" aria-label="Descripción"><select class="c-in" data-cf="In">${opts(withV(['','2','4','6','10','13','16','20','25','32','40','50','63'], c.In), c.In)}</select><input class="c-cable" type="text" data-cf="cable" value="${hesc(c.cable)}" aria-label="Cable"><button class="rm" type="button" data-crm aria-label="Quitar circuito">×</button><div class="c-okrow"><span class="hint">Escribe el circuito (C4.1, C14, Piscina…) y pulsa OK.</span><button class="btn pri c-ok" type="button" data-cok>OK</button></div></div>`).join('')}
    <div class="row"><button class="btn" type="button" data-cadd>+ Añadir circuito</button></div></div>`).join('');
}
function genOpen(){ if (!G) genReset('basica'); genRender(); openModal('#m-gen'); }
$('#h-gen').addEventListener('click', genOpen);
$('#h-rebt').addEventListener('click', openRebtTable);
$('#g-rebt').addEventListener('click', openRebtTable);
$('#m-gen').addEventListener('click', e => {
  const t = e.target; if (!G || !t || !t.closest) return;
  const gp = t.closest('[data-gp]'); if (gp) { genReset(gp.dataset.gp); genRender(); return; }
  const gs = t.closest('[data-gs]'); if (gs) {
    G.tri = gs.dataset.gs === '1';
    /* Escrita a mano: solo se cambia el número de conductores (2 en monofásico, 4 en trifásico). */
    if (!G.diAuto) G.di = String(G.di || '').replace(/^(\s*DI\s*)[24](\s*[x×])/i, (m, a, b) => a + (G.tri ? '4' : '2') + b);
    diFollow(); genRender(); return;
  }
  const gi = t.closest('[data-gi]'); if (gi) { G.iga = gi.dataset.gi; diFollow(); genRender(); return; }
  if (t.closest('[data-gdi]')) { const a = diTxt(G.iga, G.tri); if (a) { G.di = a; G.diAuto = true; } genRender(); return; }
  const gb = t.closest('[data-gb]'); if (gb) { G.sob = gb.dataset.gb === '1'; genRender(); return; }
  const gd = t.closest('[data-gd]'); if (gd) { G.dib = gd.dataset.gd; genRender(); return; }
  const gv = t.closest('[data-gv]'); if (gv) { G.vista = gv.dataset.gv; genRender(); return; }
  const gc = t.closest('[data-gc]'); if (gc) { G.cab = gc.dataset.gc === 'no' ? 'no' : 'si'; genRender(); return; }
  const grp = t.closest('[data-g]'); const g = grp ? G.grupos[+grp.dataset.g] : null;
  if (t.closest('[data-grm]') && g) { G.grupos.splice(+grp.dataset.g, 1); genRender(); return; }
  if (t.closest('[data-crm]') && g) { g.circ.splice(+t.closest('[data-c]').dataset.c, 1); genRender(); return; }
  if (t.closest('[data-cadd]') && g) {
    const used = new Set(G.grupos.flatMap(x => x.circ.map(c => circKey(c.c))));
    /* Con el C4 desdoblado (C4.1, C4.2, C4.3) no se propone otro C4. */
    if ([...used].some(k => /^C4\.\d+$/.test(k))) used.add('C4');
    const next = Object.keys(CIRC).find(k => !used.has(k) && k !== 'C12');
    g.circ.push(Object.assign(next ? mkc(next) : {c:'C12', d:'Circuito adicional', In:'16', cable:'2×2,5+T mm²'}, {nuevo:true}));
    genRender();
    /* El nombre del circuito nuevo queda listo para escribirlo (C4.1, C14, Piscina…). */
    const rows = $('#m-gen').querySelectorAll(`[data-g="${G.grupos.indexOf(g)}"] [data-cf="c"]`); const last = rows[rows.length - 1];
    if (last && window.matchMedia('(hover:hover) and (pointer:fine)').matches) { last.focus(); last.select(); }
    return;
  }
});
$('#g-addgrp').addEventListener('click', () => { if (!G) return; G.grupos.push({In:'40', sens:'30', clase:DIF_TIPO, circ:[]}); genRender(); });
$('#m-gen').addEventListener('input', e => {
  const t = e.target; if (!G) return;
  if (t.id === 'g-name') G.name = t.value;
  else if (t.id === 'g-di') { G.di = t.value.slice(0, 80); G.diAuto = !!G.di.trim() && G.di.trim() === diTxt(G.iga, G.tri); diHint(); }
  else if (t.dataset.cf === 'd' || t.dataset.cf === 'cable') { const grp = t.closest('[data-g]'), row = t.closest('[data-c]'), g = grp && G.grupos[+grp.dataset.g], c = g && row && g.circ[+row.dataset.c]; if (c) c[t.dataset.cf] = t.value.slice(0, 120); }
});
$('#m-gen').addEventListener('change', e => {
  const t = e.target, grp = t.closest('[data-g]'); if (!grp || !G) return;
  const g = G.grupos[+grp.dataset.g]; if (!g) return;
  if (t.dataset.gf) { g[t.dataset.gf] = t.value; return; }
  const row = t.closest('[data-c]'); if (!row) return;
  const c = g.circ[+row.dataset.c], f = t.dataset.cf; if (!c || !f) return;
  if (f === 'c') {
    setCirc(c, t.value);
    /* Solo se cambia esta fila (sin rehacer la lista): así el foco sigue donde iba, por ejemplo al «OK» con el tabulador. */
    t.value = c.c;
    const put = (k, v) => { const x = row.querySelector(`[data-cf="${k}"]`); if (x && x.value !== String(v == null ? '' : v)) x.value = v == null ? '' : v; };
    put('d', c.d); put('cable', c.cable);
    const si = row.querySelector('[data-cf="In"]');
    if (si) { const v = String(c.In == null ? '' : c.In); if (![...si.options].some(o => o.value === v)) si.add(new Option(v || '—', v)); si.value = v; }
  }
  else c[f] = t.value;
});
/* Se escribe el circuito que se quiera. Si es uno de la ITC-BT-25 (C1…C13, C4.1, C4.2, C4.3), se rellenan su
   descripción, magnetotérmico y cable, salvo que ya se hubieran cambiado a mano. */
function setCirc(c, v){
  const prev = circInfo(c.c), info = circInfo(v);
  const untouched = fld => !String(c[fld] || '').trim() || (prev && String(c[fld]) === prev[fld === 'd' ? 0 : fld === 'In' ? 1 : 2]) || String(c[fld]) === 'Circuito';
  c.c = circKey(v).slice(0, 40);
  if (info) { if (untouched('d')) c.d = info[0]; if (untouched('In')) c.In = info[1]; if (untouched('cable')) c.cable = info[2]; }
}
/* «OK» de un circuito: se queda con lo escrito en su fila (y se rellena si es de la ITC-BT-25), se cierra el
   teclado y la fila queda lista. Va al apoyar el dedo, el Pencil o el ratón, antes de que el campo suelte el foco:
   así el botón no desaparece a medio toque al rehacerse la lista. */
function genOk(row){
  const grp = row && row.closest('[data-g]'); if (!grp || !G) return;
  const g = G.grupos[+grp.dataset.g], c = g && g.circ[+row.dataset.c]; if (!c) return;
  const val = f => { const x = row.querySelector(`[data-cf="${f}"]`); return x ? x.value : null; };
  const d = val('d'), cab = val('cable'), In = val('In'), cc = val('c');
  if (d != null) c.d = d.slice(0, 120);
  if (cab != null) c.cable = cab.slice(0, 120);
  if (In != null) c.In = In;
  if (cc != null) setCirc(c, cc);
  delete c.nuevo;
  genRender();
  const gi = G.grupos.indexOf(g), ci = g.circ.indexOf(c);
  const r = $('#m-gen').querySelector(`[data-g="${gi}"] [data-c="${ci}"]`);
  if (r) { r.classList.add('ok-flash'); setTimeout(() => r.classList.remove('ok-flash'), 900); }
}
/* El clic que sigue a ese mismo toque no cuenta: la lista ya se ha rehecho y debajo del dedo puede haber quedado
   otro botón (por ejemplo, «+ Añadir circuito»). Un toque nuevo sí cuenta siempre, por rápido que sea. */
let genOkTap = 0, genOkT = 0;
document.addEventListener('pointerdown', () => { genOkTap = 0; }, true);
$('#m-gen').addEventListener('pointerdown', e => {
  const b = e.target.closest('[data-cok]'); if (!b || e.button > 0) return;
  e.preventDefault(); genOk(b.closest('[data-c]'));
  const id = ++genOkT; genOkTap = id; setTimeout(() => { if (genOkTap === id) genOkTap = 0; }, 1000);
});
document.addEventListener('click', e => { if (genOkTap) { genOkTap = 0; e.preventDefault(); e.stopPropagation(); } }, true);
/* Con teclado (Tab y espacio) no hay toque: el «OK» va con el clic. */
$('#m-gen').addEventListener('click', e => { const b = e.target.closest('[data-cok]'); if (b) genOk(b.closest('[data-c]')); });
/* En el Mac, Enter en una fila de circuito es lo mismo que «OK». */
$('#m-gen').addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
  const row = e.target.closest && e.target.closest('.crow[data-c]'); if (!row) return;
  e.preventDefault(); genOk(row);
});
$('#g-go').addEventListener('click', () => {
  if (!G) return;
  G.grupos.forEach(g => g.circ.forEach(c => { delete c.nuevo; }));
  const mode = G.dib === '2d' || G.dib === 'ambos' ? G.dib : 'uni';
  /* Primero se dibuja todo: si algo fallara, no se guarda nada a medias y se avisa. */
  let d = null, d2 = null, warn = '';
  try {
    if (mode !== '2d') d = generate(G);
    if (mode !== 'uni') { d2 = generate2d(G); warn = d2.warn || ''; delete d2.warn; }
  } catch (er) { toast('No se pudo crear el cuadro. Revisa los circuitos y vuelve a probar.', 6000); return; }
  const saved = [d, d2].filter(Boolean).map(x => Store.save(x)).every(Boolean);
  closeModals(); openDoc(d2 || d);
  if (!saved) toast('El cuadro está creado, pero no cabe en ' + DEVN + ': borra esquemas viejos o guarda una copia antes de seguir.', 8000);
  else toast(mode === 'ambos' ? 'Creados el unifilar «' + d.name + '» y el cuadro en 2D. Los dos están en Mis esquemas.' : mode === '2d' ? 'Cuadro en 2D creado.' : 'Cuadro creado.', mode === 'ambos' ? 5000 : 2500);
  if (warn) setTimeout(() => toast(warn, 7000), saved ? 2600 : 8200);
});
