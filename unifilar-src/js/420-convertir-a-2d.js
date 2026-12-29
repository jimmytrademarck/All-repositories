/* ---------- Convertir a 2D ----------
   Lee el unifilar que está abierto (dibujado aquí o abierto de un PDF), enseña lo que ha leído para revisarlo y
   crea el cuadro en 2D en un esquema nuevo. Antes de darlo por bueno, el 2D se vuelve a leer cable a cable y se
   compara con el unifilar (U2D.comprobar): si algo no coincide, no se guarda. El unifilar no se toca. */
let C2 = null, c2File = false;
const c2Body = $('#v2-body');
/* Un aviso deja de salir cuando se corrige o cuando se dice que está bien: hasta entonces no se crea el 2D. */
const c2Ok = a => !!(C2 && C2.m.okav && C2.m.okav.has(a.msg));
const c2Opt = {
  curva:['', 'B', 'C', 'D'], polos:['', '1P', '1P+N', '2P', '3P', '3P+N', '4P'], sens:['', '10', '30', '100', '300', '500', '1000', '3000'], clase:['', 'AC', 'A', 'A-SI', 'F', 'B', 'B+'],
  tipo:{hora:['Horario', 'Astronómico', 'Minutero', 'Crepuscular'], sob:['', '1', '1+2', '2', '3'], fus:['', 'gG', 'aM', 'gPV']}
};
const c2Lab = {ref:'Referencia', In:'Intensidad (A)', curva:'Curva', polos:'Polos', pdc:'Corte (kA)', sens:'Sensibilidad', clase:'Tipo', icu:'Corte (kA)', tipo:'Tipo', rango:'Regulación (A)', bob:'Bobina (V)', nombre:'Qué es', va:'Potencia (VA)', us:'Tensiones', v:'Salida', kw:'Potencia (kW)', rel:'Relación', imax:'Imax (kA)', up:'Up (kV)', color:'Color', circ:'Circuito', desc:'Descripción', cable:'Cable', pot:'Potencia', ph:'Fase', par:'Cuelga de'};
const c2W = {ref:84, In:92, curva:76, polos:96, pdc:84, sens:112, clase:86, icu:84, tipo:128, rango:112, bob:84, nombre:190, circ:84, desc:190, cable:140, pot:92, ph:78, par:170};
/* Trocito del plano original donde está cada cosa */
function c2Crop(bb, w, h){
  if (!bb || !C2) return '';
  const g = 7, b = [bb[0] - g, bb[1] - g, bb[2] + g * 2.2, bb[3] + g], k = w / h; let W = b[2] - b[0], H = b[3] - b[1];
  if (W / H < k) { const n = H * k; b[0] -= (n - W) / 2; W = n; } else { const n = W / k; b[1] -= (n - H) / 2; H = n; }
  const pr = []; C2.doc.els.forEach(e => { const q = elBox(e); if (q[0] > b[0] + W || q[2] < b[0] || q[1] > b[1] + H || q[3] < b[1] || (q[2] - q[0]) * (q[3] - q[1]) > 9e4) return; if (pr.length < 900) elPrims(e, null, pr); });
  return `<svg class="v2crop" viewBox="${f2(b[0])} ${f2(b[1])} ${f2(W)} ${f2(H)}" width="${w}" height="${h}" font-family="Helvetica,Arial,sans-serif" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${svgOf(pr)}<rect x="${f2(bb[0] - 1.2)}" y="${f2(bb[1] - 1.2)}" width="${f2(bb[2] - bb[0] + 2.4)}" height="${f2(bb[3] - bb[1] + 2.4)}" fill="none" stroke="#1F6FEB" stroke-width="0.5" stroke-dasharray="1.6 1"/></svg>`;
}
function c2Field(nd, f, warnF){
  const T = U2D.TY[nd.k], v = String(nd.p[f] == null ? '' : nd.p[f]), id = nd.id;
  const op = f === 'tipo' ? c2Opt.tipo[nd.k] : c2Opt[f], sup = f === 'polos' && nd.sup && nd.sup.polos, falta = !v.trim() && (T.req || []).includes(f), cls = falta ? ' falta' : sup || warnF ? ' sup' : '';
  const lab = `<span>${hesc(c2Lab[f] || f)}${falta ? ' · falta' : sup ? ' · supuesto' : ''}</span>`;
  if (op) { const vals = v && !op.includes(v) ? op.concat([v]) : op; return `<label class="v2f${cls}" style="width:${c2W[f] || 100}px">${lab}<select data-v2="${id}" data-f="${f}">${vals.map(x => `<option value="${hesc(x)}"${x === v ? ' selected' : ''}>${x === '' ? (sup ? hesc(nd.pol) : '—') : f === 'sens' ? hesc(sensTxt(x)) : hesc(x)}</option>`).join('')}</select></label>`; }
  return `<label class="v2f${cls}" style="width:${c2W[f] || 100}px"><span>${hesc(c2Lab[f] || f)}${falta ? ' · falta' : ''}</span><input type="text" data-v2="${id}" data-f="${f}" value="${hesc(v)}" autocomplete="off" autocorrect="off" spellcheck="false"${/^(In|pdc|icu|va|kw|imax|up|bob)$/.test(f) ? ' inputmode="decimal"' : ''}></label>`;
}
function c2Row(nd, dep, C){
  const m = C2.m, T = U2D.TY[nd.k], tri = m.sys.tri, mal = m.av.filter(a => a.id === nd.id && (a.lvl === 'ko' || a.lvl === 'warn') && !c2Ok(a));
  const dud = mal.some(a => a.tag === 'duda' || a.tag === 'k'), ko = mal.some(a => a.lvl === 'ko');
  const grupos = [['Aparatos del cuadro', Object.keys(U2D.TY).filter(k => !U2D.TY[k].load && k !== 'no')], ['Final de línea', ['circ', 'tt']], ['', ['no']]];
  const sel = `<select class="v2k" data-v2="${nd.id}" data-f="k" aria-label="Qué aparato es">${nd.nose ? '<option value="" selected>¿Qué es? Elige…</option>' : ''}${grupos.map(([t, ks]) => { const o = ks.map(k => `<option value="${k}"${!nd.nose && nd.k === k ? ' selected' : ''}>${hesc(U2D.TY[k].n)}</option>`).join(''); return t ? `<optgroup label="${t}">${o}</optgroup>` : o; }).join('')}</select>`;
  const padres = m.nodes.filter(x => !U2D.TY[x.k].load && !U2D.TY[x.k].leaf && x.id !== nd.id && !U2D.desciende(m, x.id, nd.id));
  const par = `<label class="v2f" style="width:${c2W.par}px"><span>${c2Lab.par}</span><select data-v2="${nd.id}" data-f="par"><option value=""${!nd.par ? ' selected' : ''}>La entrada</option>${padres.map(x => `<option value="${x.id}"${x.id === nd.par ? ' selected' : ''}>${hesc(jn(x.et, x.k === 'iga' ? 'interruptor general' : (x.k === 'ext' ? x.p.nombre || 'aparato' : U2D.nomTipo(x).toLowerCase())).slice(0, 42))}</option>`).join('')}</select></label>`;
  const fase = tri && nd.phE && (nd.cs || []).filter(c => /^L\d/.test(c)).length === 1 && nd.cin.filter(c => /^L\d/.test(c)).length > 1 ? `<label class="v2f" style="width:${c2W.ph}px"><span>Fase</span><select data-v2="${nd.id}" data-f="ph">${['L1', 'L2', 'L3'].map(x => `<option${x === nd.phE ? ' selected' : ''}>${x}</option>`).join('')}</select></label>` : '';
  const datos = T.f.map(f => c2Field(nd, f)).join('');
  const circ = C ? `<div class="v2c">${['circ', 'desc', 'cable', 'pot'].map(f => c2Field(C, f)).join('')}</div>` : '';
  return `<div class="v2r${ko ? ' ko' : mal.length ? ' warn' : ''}" data-row="${nd.id}" style="--d:${Math.min(dep, 6)}">${nd.bb ? `<div class="v2t">${c2Crop(nd.bb, 92, 74)}</div>` : ''}<div class="v2m"><div class="v2h">${sel}<b>${hesc(nd.et || '')}</b><button class="v2x" type="button" data-v2del="${nd.id}" title="Quitarlo de la lista" aria-label="Quitar">×</button></div><div class="v2c">${datos}${fase}${par}</div>${circ}${dud ? `<div class="row"><button class="btn" type="button" data-v2ok="${nd.id}">Está bien así</button></div>` : ''}</div></div>`;
}
/* Pase lo que pase al leer o al pintar, ni se pierde nada ni se queda la app a medias. */
function c2Render(){ try { c2Pinta(); } catch (er) { $('#v2-go').disabled = true; toast('Ese cambio no se ha podido aplicar. Cierra esta ventana y vuelve a pulsar «Convertir unifilar a 2D»: tu unifilar está intacto.', 7000); } }
function c2Pinta(){
  if (!C2) return;
  const m = C2.m, top = c2Body.parentElement ? $('#m-conv .mbox').scrollTop : 0;
  if (!m) { c2Body.innerHTML = c2Vacio(); $('#v2-go').disabled = true; $('#v2-foot').hidden = true; return; }
  U2D.resolver(m);
  const lect = m.issues.map((x, i) => Object.assign({li:i}, x)), av = lect.concat(m.av).filter(a => !c2Ok(a)), ko = av.filter(a => a.lvl === 'ko'), wa = av.filter(a => a.lvl === 'warn'), inf = av.filter(a => a.lvl === 'info');
  const nA = m.nodes.filter(n => !U2D.TY[n.k].load).length, nC = m.nodes.filter(n => n.k === 'circ').length;
  const ico = {ko:'✕', warn:'!', info:'i'};
  const li = a => { const nd = a.li == null && a.id ? m.nodes.find(n => n.id === a.id) : null, el = a.li != null && a.id ? C2.doc.els.find(e => e.id === a.id) || null : null, box = a.en || (el ? elBox(el) : null);
    return `<li class="ri ${a.lvl === 'info' ? '' : a.lvl}"><span class="rico">${ico[a.lvl]}</span><div><p>${hesc(a.msg)}</p>${box ? c2Crop(box, 150, 84) : ''}</div><div class="v2b">${nd ? `<button class="btn" type="button" data-v2go="${nd.id}">Ver</button>` : ''}${a.lvl === 'warn' || a.li != null ? `<button class="btn" type="button" data-v2is="${hesc(a.msg)}">Vale así</button>` : ''}</div></li>`; };
  const filas = [];
  U2D.recorrer(m, (nd, d) => {
    if (U2D.TY[nd.k].load) { const h = nd.par ? U2D.hijosDe(m, nd.par) : []; if (h.length === 1 && nd.k === 'circ') return; }
    const H = U2D.hijosDe(m, nd.id), C = H.length === 1 && H[0].k === 'circ' ? H[0] : null;
    filas.push(c2Row(nd, d, C));
  });
  const hojas = C2.docs.length > 1 ? `<div class="f"><span class="fl">Hoja del plano</span><div class="chips">${C2.docs.map((d, i) => `<button class="chip" type="button" data-v2hoja="${i}" aria-pressed="${d.id === C2.doc.id}">${hesc(d.name.slice(-28))}</button>`).join('')}</div></div>` : '';
  c2Body.innerHTML = `<div class="regbar info"><div class="regtx"><span>Leído de «${hesc(C2.doc.name)}»</span><small>El unifilar se queda como está: el 2D se crea en un esquema nuevo.</small></div><button class="btn" type="button" data-v2file>Leer un PDF u otro plano</button></div>${hojas}
    <p class="rsum ${ko.length ? 'ko' : wa.length ? '' : 'ok'}">${nA === 1 ? '1 aparato' : nA + ' aparatos'} y ${nC === 1 ? '1 circuito' : nC + ' circuitos'} leídos${ko.length ? ' · hay que corregir ' + (ko.length === 1 ? 'una cosa' : ko.length + ' cosas') : wa.length ? ' · revisa ' + (wa.length === 1 ? 'un aviso' : wa.length + ' avisos') : ' · todo cuadra'}</p>
    <div class="f"><span class="fl">Red</span><div class="chips"><button class="chip" type="button" data-v2red="1" aria-pressed="${!m.sys.tri}">Monofásica (fase y neutro)</button><button class="chip" type="button" data-v2red="3" aria-pressed="${m.sys.tri && m.sys.n !== false}">Trifásica con neutro</button><button class="chip" type="button" data-v2red="0" aria-pressed="${m.sys.tri && m.sys.n === false}">Trifásica sin neutro</button></div></div>
    ${av.length ? `<ul class="rl">${ko.concat(wa, inf).map(li).join('')}</ul>` : ''}${wa.length > 2 && !ko.length ? `<div class="row"><button class="btn" type="button" data-v2todo>Lo he revisado: los ${wa.length} avisos están bien</button></div>` : ''}
    <p class="sect">Comprueba que coincide con tu unifilar</p><div class="v2l">${filas.join('')}</div>
    <div class="row"><button class="btn" type="button" data-v2add>+ Añadir un aparato que falte</button></div>
    ${m.sobran && m.sobran.length ? `<p class="hint">Textos del plano que no se han usado: ${m.sobran.map(s => '«' + hesc(s) + '»').join(', ')}.</p>` : ''}${m.notes.length ? `<p class="hint">${m.notes.map(hesc).join(' ')}</p>` : ''}`;
  $('#v2-foot').hidden = false; $('#v2-go').disabled = !!(ko.length || wa.length);
  $('#v2-hint').textContent = ko.length ? 'Corrige lo que está en rojo para poder crear el 2D.' : wa.length ? 'Antes de crearlo, corrige cada aviso o di «Vale así».' : 'Al crearlo se comprueba cable a cable que el 2D es igual que el unifilar.';
  $('#m-conv .mbox').scrollTop = top;
}
function c2Vacio(){
  const d = C2.doc, m = C2.vacio || {}, foto = d && d.els.some(e => e.type === 'sym' && e.k.slice(0, 2) === 'u:' && IMP.lib.ULIB[e.k] && IMP.lib.ULIB[e.k].g.some(q => q[0] === 'i')) && d.els.filter(e => e.type === 'wire').length < 3;
  const msg = !d || !d.els.length ? 'Este esquema está en blanco. Dibuja el unifilar o lee uno de un PDF.'
    : m.d2 && !d.els.some(e => e.type === 'sym' && SYM[e.k] && !SYM[e.k].d2) ? 'Este esquema ya está en 2D. Abre un unifilar o lee uno de un PDF.'
    : foto ? 'Ese plano es una foto o un escaneado: no lleva dentro líneas ni letras que se puedan leer. Hace falta el PDF original, el que guarda el programa con el que se dibujó.'
    : 'No se han encontrado aparatos unidos por cables en este esquema. Comprueba que los cables llegan a los bornes, o lee el unifilar de un PDF.';
  return `<p class="note" style="max-width:none">${msg}</p><div class="row"><button class="btn pri" type="button" data-v2file>Leer un PDF u otro plano</button></div>`;
}
function c2Leer(d){ let m = null; try { m = U2D.leer(d); U2D.resolver(m); } catch (er) { m = null; } const ok = m && m.nodes.some(n => !U2D.TY[n.k].load); return {m:ok ? m : null, vacio:ok ? null : m || {}}; }
/* docs: las hojas leídas de un archivo; sin nada, el esquema que está abierto. */
function conv2d(docs){
  if (sim) setSim(false); if (wireDraft) finishDraft(); edClose(true); ddClose();
  const L = docs && docs.length ? docs : doc ? [doc] : []; if (doc) commit();
  let best = null; L.forEach(d => { const r = c2Leer(d), n = r.m ? r.m.nodes.length : 0; if (!best || n > best.n) best = Object.assign({d, n}, r); });
  C2 = {docs:L, doc:best ? best.d : null, m:best ? best.m : null, vacio:best ? best.vacio : null};
  const m = C2.m;
  /* Dibujado con los símbolos de la app y sin ninguna duda: se crea directamente. */
  if (m && !m.imp && !docs && !m.issues.length && !m.av.some(a => a.lvl !== 'info')) { c2Crear(); return; }
  closeModals(); openModal('#m-conv'); c2Render(); $('#m-conv .mbox').scrollTop = 0;
}
function c2Nombre(base){ const L = new Set(Store.all().map(d => d.name)); let n = base, i = 2; while (L.has(n)) n = base + ' (' + i++ + ')'; return n; }
function c2Crear(){
  if (!C2 || !C2.m) return;
  const src = C2.doc, hechos = [], tot = {a:0, c:0, w:0}; let fallo = '';
  try {
    const P = U2D.partir(C2.m);
    P.forEach(m => {
      const nom = src.name + (P.length > 1 ? ' · ' + (m.cuadro || 'cuadro') : '') + ' · 2D'; m.titulo = 'Cuadro en 2D · ' + src.name + (P.length > 1 && m.cuadro ? ' · ' + m.cuadro : '');
      const sin = []; let r = null, d = null, c = null;
      /* Si con un ancho de cuadro la comprobación no saliera perfecta, se prueba con otro. */
      for (let i = 0; i < 5; i++) {
        r = U2D.montar(m, {sinMods:sin}, uid);
        const n = newDoc(nom), I = src.info || {}; n.page = r.page; n.els = r.els;
        n.info = Object.assign({}, n.info, {titulo:(I.titulo || src.name) + ' · ' + (P.length > 1 && m.cuadro ? m.cuadro + ' en 2D' : 'cuadro en 2D'), emplazamiento:I.emplazamiento || '', titular:I.titular || '', autor:I.autor || '', plano:I.plano || '', escala:r.escala, hoja:(hechos.length + 1) + '/' + P.length});
        d = normDoc(clone(n)); c = U2D.comprobar(m, r, d); if (c.ok) break; sin.push(r.D.mods); d = null;
      }
      if (!d) throw Object.assign(new Error('no cuadra'), {mal:c && c.mal});
      tot.a += c.aparatos; tot.c += c.circuitos; tot.w += c.cables; hechos.push(d);
    });
  } catch (er) { fallo = er && er.grande ? 'Son demasiados aparatos para un solo cuadro. Rodéalos con recuadros en el unifilar (uno por cuadro) y saldrá un 2D de cada uno.' : er && er.ko ? 'Falta corregir lo que está en rojo.' : 'El 2D no ha pasado la comprobación' + (er && er.mal && er.mal.length ? ' (' + er.mal[0] + ')' : '') + ', así que no se ha creado. Tu unifilar está intacto.'; }
  if (fallo) { if ($('#m-conv').hidden) { openModal('#m-conv'); c2Render(); } toast(fallo, 9000); return; }
  let bien = true; hechos.forEach(d => { d.name = c2Nombre(d.name); if (!Store.save(d)) bien = false; });
  const m0 = C2; closeModals(); openDoc(hechos[0]);
  if (!bien) { toast('El 2D está creado, pero no cabe en ' + DEVN + ': borra esquemas viejos o guarda una copia antes de seguir.', 8000); return; }
  toast(`${hechos.length > 1 ? hechos.length + ' cuadros en 2D creados y comprobados' : 'Cuadro en 2D creado y comprobado'} cable a cable: ${tot.a === 1 ? '1 aparato' : tot.a + ' aparatos'}, ${tot.c === 1 ? '1 circuito' : tot.c + ' circuitos'} y ${tot.w} cables, igual que el unifilar.`, 9000, {label:'Ver lo leído', fn:() => { C2 = m0; closeModals(); openModal('#m-conv'); c2Render(); }});
}
$('#b-conv2d').addEventListener('click', () => conv2d());
$('#h-conv2d').addEventListener('click', () => { c2File = true; const f = $('#file-in'); f.value = ''; f.click(); });
$('#v2-go').addEventListener('click', c2Crear);
c2Body.addEventListener('change', e => {
  const t = e.target, id = t.dataset && t.dataset.v2; if (!id || !C2 || !C2.m) return;
  const m = C2.m, nd = m.nodes.find(n => n.id === id), f = t.dataset.f, v = String(t.value).trim().slice(0, 120); if (!nd) return;
  if (f === 'k') {
    if (!v) return; if (v === 'no') { U2D.quitar(m, id); c2Render(); return; }
    const T = U2D.TY[v]; nd.k = v; nd.nose = false; nd.duda = [];
    /* De un final de línea no puede colgar nada: lo que hubiera pasa al de arriba. */
    if (T.load || T.leaf) m.nodes.forEach(n => { if (n.par === id) n.par = nd.par; });
    T.f.forEach(q => { if (nd.p[q] == null) nd.p[q] = ''; }); if (v === 'hora' && !nd.p.tipo) nd.p.tipo = 'Horario';
    if (v === 'gm' || v === 'term') nd.p.rango = nd.p.rango || nd.p.In || ''; if (v === 'circ' && !nd.p.desc) nd.p.desc = nd.p.nombre || '';
  } else if (f === 'par') { const p = m.nodes.find(n => n.id === v); nd.par = p ? p.id : null; const r = p ? p.raiz : 0; const baja = x => { x.raiz = r; U2D.hijosDe(m, x.id).forEach(baja); }; baja(nd); if (nd.e1) nd.e1 = {par:nd.par, raiz:r}; }
  else if (f === 'ph') nd.ph = v;
  else { nd.p[f] = /^(In|pdc|sens|icu|va|kw|imax|up)$/.test(f) ? v.replace(/\s*(k?A|mA|kW|VA|kV)$/i, '').replace('.', ',') : v; }
  c2Render();
});
c2Body.addEventListener('click', e => {
  const t = e.target, q = s => t.closest && t.closest(s); if (!C2) return; const m = C2.m;
  if (q('[data-v2file]')) { c2File = true; const f = $('#file-in'); f.value = ''; f.click(); return; }
  if (!m) return; let b;
  if ((b = q('[data-v2hoja]'))) { const d = C2.docs[+b.dataset.v2hoja]; if (d) { const r = c2Leer(d); C2.doc = d; C2.m = r.m; C2.vacio = r.vacio; c2Render(); } return; }
  if ((b = q('[data-v2red]'))) { const v = b.dataset.v2red; m.sys.tri = v !== '1'; m.sys.n = v !== '0'; m.sys.sup = false; c2Render(); return; }
  if ((b = q('[data-v2del]'))) { const nd = m.nodes.find(n => n.id === b.dataset.v2del); if (nd) { const h = U2D.hijosDe(m, nd.id); if (h.length === 1 && h[0].k === 'circ') U2D.quitar(m, h[0].id); U2D.quitar(m, nd.id); c2Render(); } return; }
  if ((b = q('[data-v2ok]'))) { const nd = m.nodes.find(n => n.id === b.dataset.v2ok); if (nd) { nd.visto = true; c2Render(); } return; }
  if ((b = q('[data-v2is]'))) { (m.okav = m.okav || new Set()).add(b.dataset.v2is); c2Render(); return; }
  if (q('[data-v2todo]')) { m.okav = m.okav || new Set(); m.issues.concat(m.av).forEach(a => { if (a.lvl === 'warn') m.okav.add(a.msg); }); c2Render(); return; }
  if ((b = q('[data-v2go]'))) { const nd = m.nodes.find(n => n.id === b.dataset.v2go), r = c2Body.querySelector(`[data-row="${b.dataset.v2go}"]`) || (nd && c2Body.querySelector(`[data-row="${nd.par}"]`)); if (r) { r.scrollIntoView({block:'center', behavior:'smooth'}); r.classList.remove('flash'); void r.offsetWidth; r.classList.add('flash'); } return; }
  if (q('[data-v2add]')) { const p = m.nodes.find(n => /^(dif|difr|iga)$/.test(n.k)), id = 'x' + uid(); m.nodes.push({id, k:'pia', par:p ? p.id : null, raiz:p ? p.raiz : 0, p:{ref:'', In:'', curva:'', polos:'', pdc:'', nombre:''}, sup:{}, duda:[], el:[], cable:'', fases:0}, {id:id + 'c', k:'circ', par:id, raiz:p ? p.raiz : 0, p:{circ:'', desc:'', cable:'', pot:'', extra:''}, sup:{}, duda:[], el:[], cable:'', fases:0}); c2Render(); const r = c2Body.querySelector(`[data-row="${id}"]`); if (r) { r.scrollIntoView({block:'center'}); r.classList.add('flash'); } }
});

/* ---------- Versión nueva de la app ---------- */
try {
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.addEventListener('controllerchange', () => toast('Hay una versión nueva de la app.', 30000, {label:'Actualizar', fn:() => { persist(); location.reload(); }}));
  }
} catch (e) {}

/* ---------- Arranque ---------- */
new ResizeObserver(() => { svgW = 0; applyView(); }).observe(stage);
window.addEventListener('pagehide', persist);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') persist(); });
buildLib('');
$('#docsave').textContent = 'Guardado en ' + DEVN;
$('#home .note').textContent = NATIVE
  ? 'Los esquemas se guardan solos en ' + DEVN + '. Para pasarlos a otro aparato (iPad, Mac o PC), ábrelo y pulsa «Exportar» → «Archivo del esquema»; en el otro pulsa «Abrir archivo». Los del iPad pasan igual: expórtalos allí y ábrelos aquí. Haz de vez en cuando una «Copia de seguridad» y guárdala en otro sitio: si cambias de ordenador o se borran los datos de la app, es lo que te salva los esquemas.'
  : 'Los esquemas se guardan solos en ' + DEVN + '. Para pasarlos a otro aparato, ábrelo y pulsa «Exportar» → «Archivo del esquema» y mándalo (por AirDrop, por ejemplo); en el otro pulsa «Abrir archivo». Haz de vez en cuando una «Copia de seguridad»: si borras el icono de la app o los datos del navegador, se borran sus esquemas.';
updatePanels();
const lastId = (() => { try { return localStorage.getItem(K_LAST); } catch (e) { return null; } })();
const first = lastId && Store.load(lastId);
if (first && normDoc(first)) openDoc(first);
else {
  const any = Store.all()[0];
  if (any && normDoc(any)) openDoc(any);
  else { doc = newDoc('Esquema 1'); lastSnap = snapOf(); renderAll(); renderProps(); showHome(); }
}
window.__unifilar = {conv2d, c2Crear, get c2(){ return C2; }, get doc(){ return doc; }, get sel(){ return [...sel]; }, toScreen(x, y){ const r = stage.getBoundingClientRect(); return [r.left + (x - view.x) * view.s, r.top + (y - view.y) * view.s]; }, generate, generate2d, normDoc, Store, simulate, junctions, exportPDF, docSVG, pdfOf, docPrims, pageSize,
  get view(){ return Object.assign({}, view); }, get editing(){ return ed ? Object.assign({}, ed) : null; }, edOpen, edClose, insertSym, onlyCajetin, ddShow, ddClose, cajetinFields, symScale, symTerms, elBox,
  esq:{VE_PRE, MOT_PRE, veReset, motReset, veGenerate, motGenerate, veCalc, motCalc, get VG(){ return VG; }, get MG(){ return MG; }, clone, openDoc, onWire, cajetinBox, simAct, simPress, get simOut(){ return Object.assign({}, simOut); }, simReset(){ simAct.clear(); simPress.clear(); simOut = {}; simT = {}; simLatch = {}; simPrevE = {}; simBi = {}; }, labelOf, wireTextBox, textW, frameTx, symBox, textBox, rebtCheck, dxfOf, dxfColor, dxfTriangles, bomOf, bomCSV, bomPDF, projSheets, projRenumber, addSheet, goSheet, projPDF, projOf, bolOf, mandoNets, mandoNumbers, mandoXref, annoFor, regOf, regNumber, regCSV, regPDF, xcols, xcolOf, mandoSet, get ANNO(){ return ANNO; }, calcOf, calcSet, calcPDF, calcCSV, calcMore, FV_PRE, fvReset, fvCalc, fvGenerate, get FG(){ return FG; }, BL_PRE, blReset, blCalc, blDoc, blEdif, blCuadro, fasesAuto, get BG(){ return BG; }, etiCuadro, etiAparatos, etiCables, etiBornes, etiPDF, findFields, findOpen, logoLoad, hasLogo, docData, docMemoria, docPliego, docPDFOf, docOpen, plOf, plCfg, plOpen, plCreate, mkGet, mkSet, mkLearn, MARCAS:() => MARCAS},
  select(ids){ sel = new Set((ids || []).filter(id => byId(id))); renderOverlay(); renderProps(); }, redraw(){ commit(); renderAll(); renderProps(); }};
})();

