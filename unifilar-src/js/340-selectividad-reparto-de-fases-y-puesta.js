/* ---------- Selectividad, reparto de fases y puesta a tierra ----------
   · Selectividad entre magnetotérmicos en serie: amperimétrica si el de abajo es de menos intensidad; total si el
     cortocircuito en el cuadro no llega al disparo instantáneo del de arriba (curva B 3·In, C 5·In, D 10·In), y si no,
     parcial hasta ese valor. Entre diferenciales en serie: el de arriba tiene que ser selectivo (S) y de al menos 3
     veces la sensibilidad del de abajo.
   · Reparto de fases: los circuitos monofásicos de una instalación trifásica, con su potencia (o la de su protección).
   · Puesta a tierra (ITC-BT-18, tabla 5): pica R = ρ/L (varias en paralelo, ρ/(n·L)), conductor enterrado R = 2·ρ/L,
     placa R = 0,8·ρ/P. La resistencia no debe dar más de 50 V (24 V en local conductor) con la sensibilidad del
     diferencial (ITC-BT-18, 9), y la Guía técnica (anexo 4) recomienda menos de 37 Ω (15 Ω con pararrayos). */
const CALC_RHO = [['50', 'Cultivable, húmedo y compacto (50 Ω·m)'], ['500', 'Terraplén poco fértil (500 Ω·m)'], ['3000', 'Pedregoso o arena seca (3000 Ω·m)']];
const difSel = x => /\bS\b|selec|retard/i.test([x.p && x.p.sel, x.p && x.p.clase, x.p && x.p.tipo].filter(Boolean).join(' '));
const difSens = x => { const v = cNum(x.p && x.p.sens); return isFinite(v) ? (v < 5 ? v * 1000 : v) : NaN; };
function calcMore(d, C){
  const T = topoOf(d), S = C.S, c = d.calc || {};
  /* Cadena de protecciones de cada circuito, del receptor hacia arriba */
  const chain = s => { const out = []; let nets = T.ins(s), k = 0; while (nets.length && k++ < 12) { const x = T.up(nets, y => PROT.has(y.k) || DIFS.has(y.k)); if (!x || out.indexOf(x) >= 0) break; out.push(x); nets = T.ins(x); } return out; };
  const seen = new Set(), pairs = [];
  C.rows.forEach(r => {
    const s = d.els.find(e => e.id === r.id); if (!s) return;
    const ch = chain(s), mag = ch.filter(x => PROT.has(x.k)), dif = ch.filter(x => DIFS.has(x.k));
    for (let i = 0; i + 1 < mag.length; i++) { const k = 'm' + mag[i].id + mag[i + 1].id; if (!seen.has(k)) { seen.add(k); pairs.push({t:'mag', dn:mag[i], up:mag[i + 1], circ:[r.code]}); } else pairs.find(p => p.t === 'mag' && p.dn === mag[i] && p.up === mag[i + 1]).circ.push(r.code); }
    for (let i = 0; i + 1 < dif.length; i++) { const k = 'd' + dif[i].id + dif[i + 1].id; if (!seen.has(k)) { seen.add(k); pairs.push({t:'dif', dn:dif[i], up:dif[i + 1], circ:[r.code]}); } }
  });
  const nm = x => { const p = x.p || {}; const ref = String(p.ref || '').trim(); const P = calcProt(x); return (ref ? ref + ' ' : '') + (DIFS.has(x.k) && !PROT.has(x.k) ? 'Diferencial ' + (p.In ? cTxt(cNum(p.In), 0) + ' A ' : '') + (isFinite(difSens(x)) ? cTxt(difSens(x), 0) + ' mA' : '') + (difSel(x) ? ' S' : '') : (P ? (P.tipo === 'IGA' ? 'IGA ' : '') + (P.txt || P.tipo) : SYM[x.k].n)); };
  pairs.forEach(p => {
    if (p.t === 'mag') {
      const a = calcProt(p.dn), b = calcProt(p.up);
      const low = {B:3, C:5, D:10}[b.curva] || (b.k === 'mccb' ? 5 : NaN), lim = low * b.In;
      if (!(a.In > 0) || !(b.In > 0)) { p.lvl = 'warn'; p.msg = 'Falta la intensidad de alguna de las dos protecciones.'; }
      else if (a.k === 'fusible' || a.k === 'fusec' || b.k === 'fusible' || b.k === 'fusec') { p.lvl = a.In < b.In ? 'info' : 'ko'; p.msg = a.In < b.In ? 'Con fusibles, compruébalo con sus curvas (el de arriba suele necesitar 1,6 veces la intensidad del de abajo).' : 'El de abajo es igual o mayor que el de arriba: no hay selectividad.'; }
      else if (a.In >= b.In) { p.lvl = 'ko'; p.msg = 'El de abajo (' + cTxt(a.In, 1) + ' A) es igual o mayor que el de arriba (' + cTxt(b.In, 1) + ' A): pueden saltar los dos o antes el de arriba.'; }
      else if (isFinite(lim) && isFinite(C.iccQ) && C.iccQ <= lim) { p.lvl = 'ok'; p.msg = 'Selectividad total: el cortocircuito en el cuadro (' + kA(C.iccQ) + ') no llega al disparo instantáneo del de arriba (' + cTxt(lim, 0) + ' A).'; }
      else if (isFinite(lim)) { p.lvl = 'info'; p.msg = 'Selectividad amperimétrica, y ante un cortocircuito, parcial hasta ' + cTxt(lim, 0) + ' A: por encima pueden saltar los dos (lo normal entre IGA y magnetotérmicos de un mismo cuadro).'; }
      else { p.lvl = 'ok'; p.msg = 'Selectividad amperimétrica (' + cTxt(a.In, 1) + ' A < ' + cTxt(b.In, 1) + ' A).'; }
    } else {
      const sa = difSens(p.dn), sb = difSens(p.up), selB = difSel(p.up);
      if (!selB) { p.lvl = 'ko'; p.msg = 'Dos diferenciales en serie sin selectividad: con un defecto pueden saltar los dos. El de arriba tiene que ser selectivo (S) y de al menos 3 veces la sensibilidad del de abajo.'; }
      else if (isFinite(sa) && isFinite(sb) && sb < 3 * sa) { p.lvl = 'ko'; p.msg = 'El de arriba es selectivo, pero su sensibilidad (' + cTxt(sb, 0) + ' mA) tiene que ser al menos 3 veces la del de abajo (' + cTxt(sa, 0) + ' mA).'; }
      else { p.lvl = 'ok'; p.msg = 'Selectivos: el de arriba es S y de ' + (isFinite(sb) ? cTxt(sb, 0) : '?') + ' mA frente a ' + (isFinite(sa) ? cTxt(sa, 0) : '?') + ' mA.'; }
    }
    p.dnN = nm(p.dn); p.upN = nm(p.up);
  });
  const sel = {pairs, n:{ko:pairs.filter(p => p.lvl === 'ko').length, warn:pairs.filter(p => p.lvl === 'warn').length, ok:pairs.filter(p => p.lvl === 'ok').length}};
  /* Reparto de fases */
  const triInst = T.syms.some(s => /4P|3P/.test(String(s.p && s.p.polos || '')) || (s.k === 'red' && /3L/.test(String(s.p.sistema || '')))) || C.rows.some(r => r.tri);
  const F = c.fase && typeof c.fase === 'object' ? c.fase : {};
  const items = C.rows.map(r => {
    const el = d.els.find(e => e.id === r.id) || {};
    const P = r.P > 0 ? r.P : (r.Ib > 0 ? r.Ib * (r.tri ? Math.sqrt(3) * 400 : 230) * (r.cosf || 1) : 0);
    const f = r.tri ? 'L123' : String((el.k === 'salida' ? el.p && el.p.fase : F[r.id]) || '').toUpperCase();
    return {id:r.id, code:r.code, desc:r.desc, tri:r.tri, P, real:r.P > 0, fase:/^L[123]$/.test(f) ? f : r.tri ? 'L123' : ''};
  });
  const tot = {L1:0, L2:0, L3:0};
  items.forEach(it => { if (it.tri) { tot.L1 += it.P / 3; tot.L2 += it.P / 3; tot.L3 += it.P / 3; } else if (tot[it.fase] != null) tot[it.fase] += it.P; });
  const vals = [tot.L1, tot.L2, tot.L3], mx = Math.max(...vals), mn = Math.min(...vals);
  const fases = {tri:triInst, items, tot, des:mx > 0 ? (mx - mn) / mx * 100 : 0, sin:items.filter(i => !i.tri && !i.fase).length};
  /* Puesta a tierra */
  const t = c.t && typeof c.t === 'object' ? c.t : {};
  const rho = cNum(t.rho) || 500, np = isFinite(cNum(t.np)) ? cNum(t.np) : 1, lp = cNum(t.lp) || 2, lc = cNum(t.lc) || 0, pp = cNum(t.pp) || 0;
  const Rs = [];
  if (np > 0 && lp > 0) Rs.push(['Picas', rho / (np * lp), np + ' × ' + cTxt(lp, 1) + ' m']);
  if (lc > 0) Rs.push(['Conductor enterrado', 2 * rho / lc, cTxt(lc, 1) + ' m']);
  if (pp > 0) Rs.push(['Placa', 0.8 * rho / pp, cTxt(pp, 1) + ' m de perímetro']);
  const R = Rs.length ? 1 / Rs.reduce((a, x) => a + 1 / x[1], 0) : NaN;
  const sens = T.syms.filter(x => DIFS.has(x.k)).map(difSens).filter(isFinite);
  const Ia = (sens.length ? Math.max(...sens) : 30) / 1000, Uc = t.u24 ? 24 : 50, Rmax = Uc / Ia, Rrec = t.rayo ? 15 : 37;
  const tierra = {rho, np, lp, lc, pp, Rs, R, Ia, Uc, Rmax, Rrec, rayo:!!t.rayo, u24:!!t.u24, sens:sens.length};
  tierra.ok = isFinite(R) ? R <= Rmax : null;
  tierra.rec = isFinite(R) ? R <= Rrec : null;
  tierra.lvl = tierra.ok === false ? 'ko' : tierra.rec === false ? 'warn' : isFinite(R) ? 'ok' : 'warn';
  tierra.need = lp > 0 ? Math.max(1, Math.ceil(rho / (lp * Rrec))) : NaN;
  return {sel, fases, tierra};
}
function calcHtmlSel(C, X){
  const e = calcEsc, P = X.sel.pairs;
  if (!P.length) return '<p class="hint">No hay protecciones en serie que comparar (por ejemplo, un IGA con magnetotérmicos debajo, o dos diferenciales uno detrás de otro).</p>';
  return `<div class="row"><span class="rchip ko">✕ ${X.sel.n.ko} no cumple${X.sel.n.ko === 1 ? '' : 'n'}</span><span class="rchip ok">✓ ${X.sel.n.ok} cumple${X.sel.n.ok === 1 ? '' : 'n'}</span></div>
    <div class="bom-wrap"><table class="bom calc"><thead><tr><th>Arriba</th><th>Abajo</th><th>Circuitos</th><th>Resultado</th></tr></thead><tbody>
    ${P.map(p => `<tr class="${p.lvl === 'info' ? 'ok' : p.lvl}"><td><b>${e(p.upN)}</b></td><td>${e(p.dnN)}</td><td>${e(p.circ.filter(Boolean).join(', ')) || '<span class="mute">—</span>'}</td><td>${p.lvl === 'info' ? '<span class="cbad info">Parcial</span>' : calcBadge(p.lvl)}<ul class="cmsg"><li class="${p.lvl}">${e(p.msg)}</li></ul></td></tr>`).join('')}
    </tbody></table></div>
    <p class="hint">Magnetotérmicos: el de abajo tiene que ser de menos intensidad; ante un cortocircuito la selectividad es total si no llega al disparo instantáneo del de arriba (curva B 3·In, C 5·In, D 10·In)${isFinite(C.iccQ) ? ', con ' + kA(C.iccQ) + ' en el cuadro' : ' (escribe la derivación individual en «Caída y cortocircuito» para saberlo)'}. Diferenciales en serie: el de arriba selectivo (S, se marca en el propio diferencial) y de al menos 3 veces la sensibilidad.</p>`;
}
function calcHtmlFases(C, X){
  const F = X.fases, e = calcEsc;
  if (!F.tri) return '<p class="hint">El reparto de fases es para instalaciones trifásicas. Esta es monofásica (o no tiene aparatos de 3 o 4 polos).</p>';
  const mono = F.items.filter(i => !i.tri);
  if (!mono.length) return '<p class="hint">No hay circuitos monofásicos que repartir: todos son trifásicos.</p>';
  const mx = Math.max(F.tot.L1, F.tot.L2, F.tot.L3, 1);
  const bar = k => `<div class="cfb"><b>${k}</b><span class="cfbar"><i style="width:${Math.round(F.tot[k] / mx * 100)}%"></i></span><span>${cTxt(F.tot[k] / 1000, 2)} kW · ${cTxt(F.tot[k] / 230, 1)} A</span></div>`;
  return `<div class="cfbs">${bar('L1')}${bar('L2')}${bar('L3')}</div>
    <p class="cres">${calcBadge(F.sin ? 'warn' : F.des <= 15 ? 'ok' : 'warn')} ${F.sin ? F.sin + (F.sin === 1 ? ' circuito sin fase.' : ' circuitos sin fase.') + ' ' : ''}Diferencia entre la fase más cargada y la menos cargada: <b>${cTxt(F.des, 0)} %</b>.</p>
    <div class="row"><button class="btn pri grow1" type="button" data-crep>Repartir solo (lo más igualado posible)</button></div>
    <div class="bom-wrap"><table class="bom calc"><thead><tr><th>Circuito</th><th class="n">Potencia</th><th>Fase</th></tr></thead><tbody>
    ${mono.map(i => `<tr><td><b>${e(i.code || '—')}</b><br><span class="mute">${e(i.desc)}</span></td><td class="n">${cTxt(i.P / 1000, 2)} kW<br><span class="mute">${i.real ? 'su potencia' : 'su protección'}</span></td><td><div class="chips">${['L1', 'L2', 'L3'].map(f => `<button class="chip" type="button" data-cfase="${e(i.id)}" data-f="${f}" aria-pressed="${String(i.fase === f)}">${f}</button>`).join('')}</div></td></tr>`).join('')}
    </tbody></table></div>
    <p class="hint">Los trifásicos cargan las tres fases por igual. Sin potencia se cuenta la de su protección (lo más desfavorable). La fase se ve en cada salida del esquema y se guarda con él.</p>`;
}
function calcHtmlTierra(C, X){
  const t = X.tierra, e = calcEsc, c = (doc.calc && doc.calc.t) || {};
  const tn = (k, v, l, u) => `<label class="f cf"><span class="fl">${e(l)}${u ? `<small>${e(u)}</small>` : ''}</span><input type="number" inputmode="decimal" min="0" step="any" data-ct="${k}" value="${e(v)}"></label>`;
  const rhoK = CALC_RHO.find(r => +r[0] === t.rho) ? String(t.rho) : '';
  return `<div class="f"><span class="fl">Terreno</span><div class="chips">${CALC_RHO.map(([v, l]) => `<button class="chip" type="button" data-ctrho="${v}" aria-pressed="${String(v === rhoK)}">${e(l)}</button>`).join('')}</div></div>
    <div class="cgrid">${tn('rho', c.rho || '', 'Otra resistividad', 'Ω·m')}${tn('np', c.np != null ? c.np : '1', 'Número de picas', '')}${tn('lp', c.lp || '2', 'Largo de cada pica', 'm')}${tn('lc', c.lc || '', 'Conductor enterrado', 'm')}${tn('pp', c.pp || '', 'Placa (perímetro)', 'm')}</div>
    <div class="f"><span class="fl">Edificio</span><div class="chips">${calcChip('data-ctb="rayo"', t.rayo ? '1' : '', '1', 'Con pararrayos (15 Ω)')}${calcChip('data-ctb="u24"', t.u24 ? '1' : '', '1', 'Local húmedo o conductor (24 V)')}</div></div>
    ${t.Rs.map(x => `<p class="cres">${e(x[0])} (${e(x[2])}): ${cTxt(x[1], 1)} Ω</p>`).join('')}
    <p class="cres">${calcBadge(t.ok === false ? 'ko' : t.ok ? 'ok' : 'warn')} Resistencia de tierra: <b>${isFinite(t.R) ? cTxt(t.R, 1) + ' Ω' : '—'}</b>. Con ${cTxt(t.Ia * 1000, 0)} mA${t.sens ? ' (el diferencial menos sensible del esquema)' : ' (no hay diferenciales en el esquema: se toma 30 mA)'} no debe pasar de ${cTxt(t.Uc, 0)} V / ${cTxt(t.Ia, 3)} A = <b>${cTxt(t.Rmax, 0)} Ω</b> (ITC-BT-18).</p>
    <p class="cres">${calcBadge(t.rec === false ? 'warn' : t.rec ? 'ok' : 'warn')} La Guía técnica (anexo 4) recomienda menos de <b>${t.Rrec} Ω</b>${t.rayo ? ' con pararrayos' : ' en edificios sin pararrayos'}.${t.rec === false && isFinite(t.need) ? ' Con picas de ' + cTxt(t.lp, 1) + ' m harían falta unas ' + t.need + ', o más conductor enterrado.' : ''}</p>
    <p class="hint">Fórmulas de la ITC-BT-18 (tabla 5): pica R = ρ/L, varias picas separadas ρ/(n·L), conductor enterrado R = 2·ρ/L, placa R = 0,8·ρ/P; todo junto, en paralelo. Son valores aproximados: la resistencia de verdad hay que medirla con el telurómetro.</p>`;
}
/* Reparto automático: de más a menos potencia, cada circuito a la fase menos cargada */
function calcRepartir(){
  const X = calcOpen.more; if (!doc || !X) return 0;
  const tot = {L1:0, L2:0, L3:0}; X.fases.items.filter(i => i.tri).forEach(i => { tot.L1 += i.P / 3; tot.L2 += i.P / 3; tot.L3 += i.P / 3; });
  let n = 0;
  X.fases.items.filter(i => !i.tri).sort((a, b) => b.P - a.P).forEach(i => { const f = ['L1', 'L2', 'L3'].sort((a, b) => tot[a] - tot[b])[0]; tot[f] += i.P; if (calcSetFase(i.id, f)) n++; });
  return n;
}
function calcSetFase(id, f){
  const el = byId(id); if (!el) return false;
  if (el.k === 'salida') { if (el.p.fase === f) return false; el.p.fase = f; return true; }
  if (!doc.calc || typeof doc.calc !== 'object') doc.calc = {};
  const F = Object.assign({}, doc.calc.fase || {}); if (F[id] === f) return false; F[id] = f; doc.calc.fase = F; return true;
}

$('#calc-body').addEventListener('change', e => {
  const t = e.target; if (!doc || !t || !t.dataset) return;
  const v = String(t.value || '').trim().replace('.', ',');
  if (t.dataset.cset) { calcSave(t.dataset.cset, v); calcRefresh(); return; }
  if (t.dataset.ct) { calcSetT(t.dataset.ct, v); calcRefresh(); return; }
  if (t.dataset.clen) {
    const el = byId(t.dataset.clen); if (!el) return;
    /* En una salida, la longitud va en la propia salida (se ve en el esquema); en los demás, con los cálculos */
    if (el.k === 'salida') { if (v) el.p.len = v; else delete el.p.len; }
    else { if (!doc.calc || typeof doc.calc !== 'object') doc.calc = {}; const L = Object.assign({}, doc.calc.len || {}); if (v) L[el.id] = v; else delete L[el.id]; doc.calc.len = L; }
    commit(); renderEls(); calcRefresh();
  }
});
$('#calc-body').addEventListener('click', e => {
  const tb = e.target.closest('[data-ctab]'); if (tb) { calcOpen.tab = tb.dataset.ctab; calcRefresh(); return; }
  if (e.target.closest('[data-crep]')) { const n = calcRepartir(); commit(); renderEls(); calcRefresh(); toast(n ? 'Circuitos repartidos entre L1, L2 y L3.' : 'Ya estaban repartidos así.', 3000, n ? {label:'Deshacer', fn:() => { undo(); calcRefresh(); }} : null); return; }
  const cf = e.target.closest('[data-cfase]'); if (cf) { if (calcSetFase(cf.dataset.cfase, cf.dataset.f)) { commit(); renderEls(); } calcRefresh(); return; }
  const tr = e.target.closest('[data-ctrho]'); if (tr) { calcSetT('rho', tr.dataset.ctrho); calcRefresh(); return; }
  const tbk = e.target.closest('[data-ctb]'); if (tbk) { const k = tbk.dataset.ctb, c = (doc.calc && doc.calc.t) || {}; calcSetT(k, c[k] ? '' : '1'); calcRefresh(); return; }
  const c = e.target.closest('[data-cuso],[data-cdi]'); if (!c) return;
  if (c.dataset.cuso) calcSave('uso', c.dataset.cuso); else calcSave('diLim', c.dataset.cdi);
  calcRefresh();
});
function calcSetT(k, v){
  if (!doc) return;
  if (!doc.calc || typeof doc.calc !== 'object') doc.calc = {};
  const t = Object.assign({}, doc.calc.t || {}); if (v === '' || v == null) delete t[k]; else t[k] = String(v).slice(0, 12);
  if (Object.keys(t).length) doc.calc.t = t; else delete doc.calc.t;
  commit();
}
$('#calc-csv').addEventListener('click', () => { const C = calcOpen.last; if (!C) return; deliver(calcCSV(doc, C), safeName(doc.name) + ' - caída de tensión y cortocircuito.csv', 'text/csv', 'Cálculos'); });
$('#calc-pdf').addEventListener('click', () => {
  const C = calcOpen.last; if (!C) return;
  let blob; try { blob = calcPDF(doc, C, calcOpen.more); } catch (er) { toast('No se pudo crear el PDF de los cálculos.'); return; }
  deliver(blob, safeName(doc.name) + ' - caída de tensión y cortocircuito.pdf', 'application/pdf', 'Cálculos');
});
$('#calc-copy').addEventListener('click', async () => {
  const C = calcOpen.last; if (!C) return;
  const txt = [CALC_HEAD.join('\t')].concat(C.rows.map(r => calcCells(r).join('\t'))).join('\n');
  let ok = false;
  try { await navigator.clipboard.writeText(txt); ok = true; } catch (er) {
    try { const ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (e2) { ok = false; }
  }
  toast(ok ? 'Cálculos copiados: pégalos en Excel, Numbers o un correo.' : 'No se ha podido copiar.', 3500);
});
$('#x-calc').addEventListener('click', calcOpen);
$('#rebt-body').addEventListener('click', e => { if (e.target.closest('[data-calc]')) calcOpen(); });

$('#reg-num').addEventListener('click', () => {
  if (!doc) return;
  commit();
  const sheets = regSheets();
  let r; try { r = regNumber(sheets); } catch (er) { toast('No se pudieron numerar los bornes.'); return; }
  if (!r.changed.size) { toast('Los bornes ya estaban numerados.', 3000); return; }
  r.changed.forEach(d => { if (d !== doc) { d.updated = Date.now(); Store.save(d); } });
  if (r.changed.has(doc)) { renderAll(); commit(); }
  regOpen();
  toast(r.n + (r.n === 1 ? ' borne numerado.' : ' bornes numerados.'), 4000, r.changed.has(doc) && r.changed.size === 1 ? {label:'Deshacer', fn:() => { undo(); regOpen(); }} : null);
});
$('#reg-csv').addEventListener('click', () => { const R = regOpen.last; if (!R) return; const t = regOpen.target || doc; deliver(regCSV(t, R), safeName(t.name) + ' - regleta de bornes.csv', 'text/csv', 'Regleta de bornes'); });
$('#reg-pdf').addEventListener('click', () => {
  const R = regOpen.last; if (!R) return;
  const t = regOpen.target || doc;
  let blob; try { blob = regPDF(t, R); } catch (er) { toast('No se pudo crear el PDF de la regleta.'); return; }
  deliver(blob, safeName(t.name) + ' - regleta de bornes.pdf', 'application/pdf', 'Regleta de bornes');
});
$('#reg-copy').addEventListener('click', async () => {
  const R = regOpen.last; if (!R) return;
  const txt = [regHead(R).join('\t')].concat(regRows(R).map(r => r.join('\t'))).join('\n');
  let ok = false;
  try { await navigator.clipboard.writeText(txt); ok = true; } catch (e) {
    try { const ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (e2) { ok = false; }
  }
  toast(ok ? 'Regleta copiada: pégala en Excel, Numbers o un correo.' : 'No se ha podido copiar.', 3500);
});
$('#x-reg').addEventListener('click', regOpen);

/* ---------- Datos para el Boletín ----------
   Del esquema salen los datos del cuadro que pide el boletín (CIE): tensión, IGA, derivación individual,
   protección contra sobretensiones, diferenciales y circuitos (con su magnetotérmico, sección, longitud y a qué
   diferencial van). Se guardan en un archivo que la app «Boletín eléctrico» abre con «Importar copia o esquema»,
   y queda un boletín nuevo con eso ya puesto: solo falta el titular, el emplazamiento y lo demás. */
function topoOf(d){
  const syms = d.els.filter(e => e.type === 'sym' && SYM[e.k]), wires = d.els.filter(e => e.type === 'wire');
  const par = {};
  const find = x => { if (par[x] === undefined) par[x] = x; while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  const uni = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) par[ra] = rb; };
  const T = [], byKey = {};
  syms.forEach(s => symTerms(s).forEach((t, i) => T.push({k:'t:' + s.id + ':' + i, p:[t.x, t.y]})));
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
  const upOf = {};
  syms.forEach(s => { if (SYM[s.k].t.length < 2 || s.k === 'derivacion' || s.k === 'borne') return; outs(s).forEach(n => (upOf[n] = upOf[n] || []).push(s)); });
  const up = (nets, stop) => {
    const seen = new Set(), q = nets.slice();
    while (q.length) { const n = q.shift(); if (seen.has(n)) continue; seen.add(n); for (const s of upOf[n] || []) { if (stop(s)) return s; ins(s).forEach(x => q.push(x)); } }
    return null;
  };
  /* Texto de los cables que llegan a un punto (p. ej. «2×6+T mm² · 15 m») */
  const wireTxt = nets => { const set = new Set(nets); const w = wires.find(w => w.txt && /mm²/.test(w.txt) && set.has(find('w:' + w.id))); return w ? w.txt : ''; };
  return {syms, wires, up, ins, outs, tn, wireTxt};
}
const BOL_LOADS = new Set(['salida', 'motor', 'bomba', 've', 'carga', 'toma', 'termo', 'clima', 'resistencia', 'ventilador', 'piscina', 'gpresion', 'lampara', 'cs', 'horno', 'placa', 'lavadora', 'lavavajillas', 'secadora', 'aerotermia', 'ascensor', 'persiana']);
const bolNum = v => { const m = /(\d+(?:[.,]\d+)?)/.exec(String(v || '')); return m ? m[1].replace('.', ',') : ''; };
function bolCable(txt){
  const m = /(\d+)\s*[×x]\s*(\d+(?:[.,]\d+)?)(?:\s*\+\s*T[\d,.]*)?\s*mm²/i.exec(String(txt || ''));
  const l = /(?:·|,|\s)\s*(\d+(?:[.,]\d+)?)\s*m(?![m²\w])/i.exec(String(txt || '').slice(m ? m.index + m[0].length : 0));
  return {n:m ? +m[1] : 0, sec:m ? m[2].replace('.', ',') : '', len:l ? l[1].replace('.', ',') : ''};
}
function bolPot(v){
  const s = String(v || ''), m = /(\d+(?:[.,]\d+)?)\s*(kW|W)?/i.exec(s); if (!m) return '';
  const x = parseFloat(m[1].replace(',', '.')); if (!isFinite(x)) return '';
  return String(Math.round(/kw/i.test(m[2] || '') || (x < 100 && !m[2]) ? x * 1000 : x));
}
function bolOf(docs){
  const now = new Date().toISOString(), id = 'u' + uid();
  const difs = [], circs = [], seenDif = new Map();
  let iga = null, di = null, sob = null, tri = false, nIn = 0;
  docs.forEach(d => {
    let T; try { T = topoOf(d); } catch (e) { return; }
    T.syms.forEach(s => {
      if (isIGA(s) && !iga) iga = s;
      if (s.k === 'sobret' && !sob) sob = s;
      if (/4P|3P/.test(String(s.p && s.p.polos || '')) || s.k === 'csL3' || s.k === 'csL3N' || (s.k === 'red' && /3L/.test(String(s.p.sistema || '')))) tri = true;
    });
    if (!di) { const w = T.wires.find(w => /\bDI\b|derivaci[oó]n individual/i.test(w.txt || '') && /mm²/.test(w.txt || '')); if (w) di = bolCable(w.txt); }
    const difRec = s => {
      if (!s) return '';
      if (!seenDif.has(s.id)) { const r = {id:'d' + (difs.length + 1) + Math.random().toString(36).slice(2, 5), in:bolNum(s.p.In), sens:bolNum(s.p.sens) || '30', tipo:String(s.p.clase || '').replace(/^tipo\s*/i, '').toUpperCase(), polos:String(s.p.polos || '')}; difs.push(r); seenDif.set(s.id, r.id); }
      return seenDif.get(s.id);
    };
    T.syms.filter(s => DIFS.has(s.k)).forEach(difRec);
    T.syms.filter(s => BOL_LOADS.has(s.k) && !(s.k === 'carga' && /^SPL$/i.test(String(s.p && s.p.sigla || '')))).forEach(s => {
      const nets = T.ins(s); if (!nets.length) return;
      const prot = T.up(nets, x => PROT.has(x.k) && !isIGA(x));
      const dif = prot && DIFS.has(prot.k) ? prot : T.up(prot ? T.ins(prot) : nets, x => DIFS.has(x.k));
      const p = s.p || {};
      /* La sección y la longitud: de la salida, del texto del cable o, si no, de la propia etiqueta del aparato */
      const cab = bolCable(s.k === 'salida' ? [p.cable, p.len ? p.len + ' m' : '', p.extra].filter(Boolean).join(' · ') : T.wireTxt(nets) || [p.pot, p.nombre].filter(Boolean).join(' · '));
      const name = s.k === 'salida' ? '' : s.k === 've' ? 'Recarga del vehículo eléctrico' + (p.ref && !/^C13$/i.test(p.ref) ? ' (' + p.ref + ')' : '') : (p.nombre || SYM[s.k].n) + (p.ref ? ' ' + p.ref : '');
      const code = s.k === 'salida' ? String(p.circ || '') : s.k === 've' && /^C13$/i.test(String(p.ref || '')) ? 'C13' : '';
      let piaIn = '';
      if (prot) {
        const pin = String(prot.p.In || '');
        piaIn = prot.k === 'guardamotor' ? (bolNum((/a\s*(\d+(?:[.,]\d+)?)/.exec(pin) || [])[1]) || bolNum(pin.split(/[–-]/).pop())) : bolNum(pin);
      }
      circs.push({id:'c' + Math.random().toString(36).slice(2, 8), code, desc:s.k === 'salida' ? String(p.desc || '') : name, pia:piaIn, sec:cab.sec, puntos:'',
        pot:bolPot(p.pot), len:cab.len, tubo:'', fases:cab.n >= 3 || /3~/.test(String(p.fases || '')) ? 'tri' : 'mono', dif:difRec(dif), con:''});
      nIn++;
    });
  });
  const igaIn = iga ? bolNum(iga.p.In) : '';
  const b = {v:1, id, creado:now, actualizado:now, tension:tri ? '400' : '230',
    iga:{in:igaIn, polos:iga ? String(iga.p.polos || '') : '', curva:iga ? String(iga.p.curva || 'C') : 'C', pdc:iga ? bolNum(iga.p.pdc) : ''},
    di:{cable:'', metodo:'B1', sec:di ? di.sec : '', len:di ? di.len : '', tubo:'', lim:''},
    sobret:{transit:!!sob, perm:!!sob && /perm|temp|ambas|\+/i.test(String(sob.p.tipo || ''))},
    difs, circs,
    obs:'Datos del cuadro traídos del esquema unifilar «' + (docs[0].proj ? docs[0].proj.name : docs[0].name) + '».'};
  if (igaIn) { const In = parseFloat(igaIn.replace(',', '.')); if (isFinite(In)) b.potencia = String(Math.round(tri ? Math.sqrt(3) * 400 * In : 230 * In)); }
  return {b, n:circs.length, difs:difs.length, iga:!!iga};
}
function exportBol(){
  commit();
  const p = projOf(doc), list = p ? projSheets(p.id) : [doc];
  let r;
  try { r = bolOf(list); } catch (er) { toast('No se pudieron sacar los datos para el Boletín.'); return; }
  if (!r.n && !r.iga) { toast('Este esquema no tiene IGA ni circuitos que pasar al Boletín.', 4500); return; }
  const name = p ? p.name : doc.name;
  const blob = new Blob([JSON.stringify({app:'boletin-electrico', v:1, exportado:new Date().toISOString(), origen:'unifilar', esquema:name, boletines:[r.b]})], {type:'application/json'});
  deliver(blob, safeName(name) + ' - para el Boletín.json', 'application/json', 'Datos para el Boletín');
  setTimeout(() => toast(`Para el Boletín: ${r.iga ? 'IGA, ' : ''}${r.difs} diferencial${r.difs === 1 ? '' : 'es'} y ${r.n} circuito${r.n === 1 ? '' : 's'}. En la app Boletín: Guardados → «Importar copia o esquema».`, 6500), 3600);
}
$('#x-bol').addEventListener('click', () => { closeModals(); exportBol(); });

/* ---------- Proyectos con varias hojas ----------
   Un proyecto junta varias hojas (cada una es un esquema como siempre, con su cajetín). Las hojas se numeran solas
   («Hoja 2/3» en el cajetín), se pasa de una a otra con la barra de abajo y el proyecto entero sale en un solo PDF
   de varias páginas, en un solo archivo y en una sola lista de materiales. */
function projOf(d){ return d && d.proj && typeof d.proj.id === 'string' && d.proj.id ? d.proj : null; }
function projSheets(pid){
  /* Solo se leen las hojas de ese proyecto (el índice lo dice); si el índice no lo sabe, se miran todas. */
  const ids = Store.idx().filter(x => x.pj === pid).map(x => x.id);
  const list = (ids.length ? ids.map(id => Store.load(id)).filter(Boolean) : Store.all()).filter(x => projOf(x) && x.proj.id === pid);
  /* El esquema abierto puede tener cambios más nuevos que el guardado */
  if (doc && projOf(doc) && doc.proj.id === pid) { const i = list.findIndex(x => x.id === doc.id); if (i >= 0) list[i] = doc; else list.push(doc); }
  return list.sort((a, b) => (a.hoja || 0) - (b.hoja || 0) || (a.created || 0) - (b.created || 0));
}
const HOJA_AUTO = /^\s*(\d+\s*\/\s*\d+)?\s*$/;
/* Vuelve a numerar las hojas 1, 2, 3… y pone «n/N» en el cajetín (si no se ha escrito otra cosa a mano). */
function projRenumber(pid){
  const list = projSheets(pid), N = list.length;
  list.forEach((d, i) => {
    const auto = HOJA_AUTO.test(d.info.hoja || ''), h = (i + 1) + '/' + N;
    if (d.hoja !== i + 1 || (auto && d.info.hoja !== h)) { d.hoja = i + 1; if (auto) d.info.hoja = h; if (d !== doc) Store.save(d); }
  });
  if (doc && list.indexOf(doc) >= 0) { Store.save(doc); renderAll(); }
  return list;
}
function goSheet(id){
  if (!id || (doc && doc.id === id)) return;
  persist();
  const d = Store.load(id); if (d) openDoc(d);
}
function addSheet(){
  if (!doc) return;
  commit();
  if (!projOf(doc)) { doc.proj = {id:uid(), name:doc.name}; doc.hoja = 1; }
  const list = projSheets(doc.proj.id);
  const d = newDoc('Hoja ' + (list.length + 1));
  d.page = clone(doc.page); d.info = Object.assign({}, doc.info);
  d.proj = clone(doc.proj); d.hoja = list.length + 1;
  Store.save(doc); Store.save(d);
  projRenumber(d.proj.id);
  goSheet(d.id);
  toast('Hoja ' + d.hoja + ' añadida al proyecto «' + d.proj.name + '».', 3000);
}
function renderHojas(){
  const bar = $('#hojas'); if (!bar) return;
  if (!doc) { bar.hidden = true; return; }
  const p = projOf(doc);
  const list = p ? projSheets(p.id) : [doc], i = Math.max(0, list.findIndex(d => d.id === doc.id)), N = list.length;
  $('#hj-prev').disabled = i <= 0; $('#hj-next').disabled = i >= N - 1;
  $('#hj-prev').hidden = $('#hj-next').hidden = N < 2;
  $('#hj-cur').innerHTML = `<b>Hoja ${i + 1}/${N}</b><span class="hj-name">${hesc(doc.name)}</span>`;
  $('#hj-cur').title = p ? 'Hojas del proyecto «' + p.name + '»' : 'Hojas: añade más para hacer un proyecto';
  bar.hidden = false;
}
const hojaStep = k => { if (!doc) return; const p = projOf(doc); if (!p) return; const list = projSheets(p.id), i = list.findIndex(d => d.id === doc.id), t = list[i + k]; if (t) goSheet(t.id); };
$('#hj-prev').addEventListener('click', () => hojaStep(-1));
$('#hj-next').addEventListener('click', () => hojaStep(1));
$('#hj-add').addEventListener('click', addSheet);
$('#hj-cur').addEventListener('click', () => { if (sim) setSim(false); openHojas(); });
/* Ventana «Hojas del proyecto» */
function openHojas(){
  if (!doc) return;
  commit();
  const p = projOf(doc), list = p ? projSheets(p.id) : [doc];
  $('#hj-body').innerHTML = `
    ${p ? `<label class="f"><span class="fl">Nombre del proyecto</span><input id="pj-name" type="text" maxlength="120" value="${hesc(p.name)}"></label>` : '<p class="hint" style="margin-top:0">Añade una hoja y este esquema pasa a ser un proyecto con varias hojas: cada una con su cajetín, numeradas solas, y todas en un solo PDF.</p>'}
    <ol class="hj-list">${list.map((d, i) => `<li class="${d.id === doc.id ? 'on' : ''}" data-hid="${d.id}">
      <button class="hj-go" type="button" data-hh="go" title="Abrir esta hoja">${i + 1}</button>
      <input type="text" maxlength="120" value="${hesc(d.name)}" data-hh="name" aria-label="Nombre de la hoja ${i + 1}">
      <span class="hj-acts">
        <button class="btn" type="button" data-hh="up" ${i ? '' : 'disabled'} aria-label="Subir">↑</button>
        <button class="btn" type="button" data-hh="down" ${i < list.length - 1 ? '' : 'disabled'} aria-label="Bajar">↓</button>
        ${p ? `<button class="btn" type="button" data-hh="dup">Duplicar</button>` : ''}
        ${p && list.length > 1 ? `<button class="btn" type="button" data-hh="out">Sacar</button><button class="btn del" type="button" data-hh="del">Borrar</button>` : ''}
      </span></li>`).join('')}</ol>
    <div class="hj-foot"><button class="btn pri" type="button" data-hh="add">+ Hoja nueva</button>
      ${p ? `<button class="btn" type="button" data-hh="pdf">PDF del proyecto (${list.length} ${list.length === 1 ? 'hoja' : 'hojas'})</button><button class="btn" type="button" data-hh="send">Archivo del proyecto</button>` : ''}</div>`;
  closeModals(); openModal('#m-hojas');
}
$('#hj-body').addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'pj-name') {
    const p = projOf(doc); if (!p) return;
    const nm = String(t.value || '').trim().slice(0, 120) || p.name;
    projSheets(p.id).forEach(d => { d.proj = {id:p.id, name:nm}; Store.save(d); });
    toast('Proyecto: «' + nm + '».', 2500); renderHojas();
    return;
  }
  if (t.dataset.hh === 'name') {
    const li = t.closest('[data-hid]'), id = li && li.dataset.hid; if (!id) return;
    const nm = String(t.value || '').trim().slice(0, 120); if (!nm) { t.value = (id === doc.id ? doc : Store.load(id) || {}).name || ''; return; }
    if (id === doc.id) { doc.name = nm; commit(); updateHeader(); Store.save(doc); }
    else { const d = Store.load(id); if (d) { d.name = nm; d.updated = Date.now(); Store.save(d); } }
    renderHojas();
  }
});
$('#hj-body').addEventListener('click', e => {
  const b = e.target.closest('[data-hh]'); if (!b || b.tagName === 'INPUT') return;
  const h = b.dataset.hh, li = b.closest('[data-hid]'), id = li && li.dataset.hid;
  const p = projOf(doc);
  if (h === 'add') { closeModals(); addSheet(); return; }
  if (h === 'pdf' && p) { closeModals(); projPDF(p.id); return; }
  if (h === 'send' && p) { closeModals(); projFile(p.id); return; }
  if (h === 'go') { closeModals(); goSheet(id); return; }
  if (!p) return;
  const list = projSheets(p.id), i = list.findIndex(d => d.id === id); if (i < 0) return;
  if (h === 'up' || h === 'down') {
    const j = h === 'up' ? i - 1 : i + 1; if (j < 0 || j >= list.length) return;
    const a = list[i].hoja; list[i].hoja = list[j].hoja; list[j].hoja = a;
    [list[i], list[j]].forEach(d => { if (d !== doc) Store.save(d); });
    projRenumber(p.id); renderHojas(); openHojas();
  } else if (h === 'dup') {
    const src = list[i] === doc ? (commit(), doc) : list[i];
    const n = clone(src); n.id = uid(); n.name = src.name + ' (copia)'; n.created = n.updated = Date.now(); n.hoja = src.hoja + 0.5;
    Store.save(n); projRenumber(p.id); renderHojas(); openHojas();
  } else if (h === 'out' || h === 'del') {
    const d = list[i];
    if (h === 'del' && !confirm('¿Borrar la hoja «' + d.name + '»? No se puede deshacer.')) return;
    if (h === 'out' && !confirm('¿Sacar «' + d.name + '» del proyecto? Queda como un esquema aparte.')) return;
    const rest = list.filter(x => x !== d);
    if (h === 'del') Store.del(d.id);
    else { delete d.proj; delete d.hoja; if (HOJA_AUTO.test(d.info.hoja || '')) d.info.hoja = '1/1'; Store.save(d); }
    /* Si queda una sola hoja, vuelve a ser un esquema normal */
    if (rest.length === 1) { const r = rest[0]; delete r.proj; delete r.hoja; if (HOJA_AUTO.test(r.info.hoja || '')) r.info.hoja = '1/1'; Store.save(r); }
    else projRenumber(p.id);
    if (d === doc) {
      if (h === 'del') { const nx = rest[Math.min(i, rest.length - 1)]; doc = null; if (nx) openDoc(Store.load(nx.id) || nx); }
      else { renderAll(); renderHojas(); }
    } else { if (rest.length === 1 && rest[0] === doc) renderAll(); renderHojas(); }
    if (doc) openHojas(); else { closeModals(); showHome(); }
  }
});
/* El proyecto entero en un PDF de varias páginas (cada hoja con su tamaño); al abrirlo en la app sale editable. */
function projPDF(pid){
  persist();
  const list = projSheets(pid); if (!list.length) return;
  const name = list[0].proj.name || list[0].name;
  let blob;
  try {
    const pages = list.map(d => docPrims(d)), sizes = list.map(d => pageSize(d.page));
    let data = ''; try { data = JSON.stringify({app:'unifilar', v:1, proyecto:name, docs:list.map(d => Object.assign(clone(d), {lib:IMP.lib.forDoc(d.els)}))}); } catch (er) {}
    blob = pdfOf(pages, sizes[0][0], sizes[0][1], {title:name, data, sizes});
  } catch (er) { toast('No se pudo crear el PDF del proyecto.'); return; }
  deliver(blob, safeName(name) + '.pdf', 'application/pdf', 'PDF del proyecto');
}
function projFile(pid){
  persist();
  const list = projSheets(pid); if (!list.length) return;
  const name = list[0].proj.name || list[0].name;
  const blob = new Blob([JSON.stringify({app:'unifilar', v:1, proyecto:name, docs:list.map(d => Object.assign(clone(d), {lib:IMP.lib.forDoc(d.els)}))})], {type:'application/json'});
  deliver(blob, safeName(name) + '.json', 'application/json', 'Archivo del proyecto');
}
function projDup(pid){
  const list = projSheets(pid); if (!list.length) return;
  const np = {id:uid(), name:(list[0].proj.name || 'Proyecto') + ' (copia)'}, t = Date.now();
  list.forEach((d, i) => { const n = clone(d); n.id = uid(); n.proj = clone(np); n.created = n.updated = t + i; Store.save(n); });
}
function projDel(pid){
  const list = projSheets(pid);
  list.forEach(d => Store.del(d.id));
  if (doc && projOf(doc) && doc.proj.id === pid) doc = null;
}
/* Exportar: las opciones del proyecto solo si la hoja es de un proyecto */
$('#b-export').addEventListener('click', () => {
  const p = doc && projOf(doc), n = p ? projSheets(p.id).length : 0;
  $('#x-pdfp').hidden = $('#x-jsonp').hidden = !p;
  if (p) { $('#x-pdfp-n').textContent = n + ' hojas en un solo PDF, cada una con su cajetín.'; $('#x-jsonp-n').textContent = 'Las ' + n + ' hojas en un archivo, para seguir en otro aparato.'; }
});
$('#x-pdfp').addEventListener('click', () => { const p = projOf(doc); closeModals(); if (p) projPDF(p.id); });
$('#x-jsonp').addEventListener('click', () => { const p = projOf(doc); closeModals(); if (p) projFile(p.id); });

