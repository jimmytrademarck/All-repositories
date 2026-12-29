/* =============================== Ventanas de las dos secciones =============================== */
/* Pestañas comunes: cuadro de vivienda, recarga y motores */
const GTABS = [['gen', 'Vivienda'], ['ve', 'Recarga de vehículo eléctrico'], ['mot', 'Motores y bombas'], ['fv', 'Fotovoltaica y condensadores'], ['bl', 'Edificios, locales y garajes']];
const gtabsHTML = cur => `<div class="gtabs" role="tablist">${GTABS.map(([k, t]) => `<button class="gtab" type="button" role="tab" data-gtab="${k}" aria-selected="${k === cur}">${t}</button>`).join('')}</div>`;
function openSec(k){
  closeModals();
  if (k === 'gen') genOpen(); else if (k === 've') veOpen(); else if (k === 'mot') motOpen(); else if (k === 'fv') fvOpen(); else if (k === 'bl') blOpen();
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-gtab]'); if (t && t.getAttribute('aria-selected') !== 'true') openSec(t.dataset.gtab); });
const chipsOf = (attr, vals, cur) => vals.map(([v, t]) => `<button class="chip" type="button" ${attr}="${hesc(String(v))}" aria-pressed="${String(v) === String(cur)}">${t}</button>`).join('');
const preHTML = (PRE, cur, attr) => {
  const grps = [];
  Object.keys(PRE).forEach(k => { const g = PRE[k].grp; let G0 = grps.find(x => x.g === g); if (!G0) grps.push(G0 = {g, ks:[]}); G0.ks.push(k); });
  return grps.map(G0 => `<div class="f"><span class="fl">${hesc(G0.g)}</span><div class="chips">${G0.ks.map(k => `<button class="chip" type="button" ${attr}="${k}" aria-pressed="${k === cur}">${hesc(PRE[k].lab)}${PRE[k].esq ? ' <small>' + PRE[k].esq + '</small>' : ''}</button>`).join('')}</div></div>`).join('');
};
const metSel = (attr, cur) => `<select ${attr}>${CAB.MET.map(([v, t]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${hesc(t)}</option>`).join('')}</select>`;
const resLi = (lab, val) => `<li><span>${hesc(lab)}</span><b>${val}</b></li>`;

/* ---------- Recarga de vehículo eléctrico ---------- */
function veOpen(){ if (!VG) veReset('u4a'); veRender(); openModal('#m-ve'); const b = $('#m-ve .mbox'); if (b) b.scrollTop = 0; }
function veRender(){
  const E = VG, P = VE_PRE[E.preset];
  $('#ve-body').innerHTML = gtabsHTML('ve')
    + `<p class="hint">Elige la instalación, ajusta sus datos y pulsa «Crear esquema». Los aparatos y los cables se calculan según la ITC-BT-52.</p>`
    + preHTML(VE_PRE, E.preset, 'data-vp')
    + `<div class="esq-d"><b>${P.esq ? 'Esquema ' + P.esq + ' · ' : ''}${hesc(P.lab)}</b><span>${hesc(P.txt)}</span></div>`
    + `<div class="two"><label class="f"><span class="fl">Nombre del esquema</span><input type="text" id="ve-name" value="${hesc(E.name)}" maxlength="120"></label>`
    + `<div class="f"><span class="fl">Potencia de cada punto</span><div class="chips">${chipsOf('data-vpot', VE_POT.map(q => [q.k, q.lab]), E.pot)}</div></div></div>`
    + `<div class="two">`
    + (P.multi ? `<div class="f"><span class="fl">Puntos de recarga</span><div class="stepper"><button class="btn" type="button" data-vn="-1" aria-label="Uno menos">−</button><b id="ve-n">${E.n}</b><button class="btn" type="button" data-vn="1" aria-label="Uno más">+</button></div></div>` : '')
    + (P.spl ? `<div class="f"><span class="fl">SPL (protección de la línea general)</span><div class="chips">${chipsOf('data-vspl', [['1', 'Con SPL'], ['0', 'Sin SPL']], E.spl ? '1' : '0')}</div></div>` : '')
    + (P.esq === '4a' || P.esq === '2' ? `<div class="f"><span class="fl">IGA de la vivienda <small>A</small></span><div class="chips">${chipsOf('data-viga', ['25', '32', '40', '50', '63'].map(v => [v, v]), E.iga)}</div></div>` : '')
    + (E.preset === 'u4a' ? `<div class="f"><span class="fl">Cuadro de la vivienda</span><div class="chips">${chipsOf('data-vviv', [['1', 'Con sus circuitos C1–C5'], ['0', 'Solo la recarga']], E.viv ? '1' : '0')}</div></div>` : '')
    + `<div class="f"><span class="fl">Diferencial de cada punto</span><div class="chips">${chipsOf('data-vdif', [['A', '30 mA tipo A (el cargador detecta continua de 6 mA)'], ['B', '30 mA tipo B']], E.dif)}</div></div>`
    + `</div><div class="two">`
    + `<label class="f"><span class="fl">${P.di ? 'Longitud de la derivación individual' : /^1[abc]$/.test(P.esq) ? 'Longitud de la línea troncal' : 'Longitud de la línea hasta el punto'} <small>m</small></span><input type="text" inputmode="decimal" id="ve-L" value="${hesc(String(E.L))}" maxlength="6"></label>`
    + `<label class="f"><span class="fl">Cómo va el cable</span>${metSel('id="ve-met"', E.met)}</label>`
    + `<div class="f"><span class="fl">Aislamiento</span><div class="chips">${chipsOf('data-vins', [['PVC', 'PVC (ES07Z1-K, H07V-K)'], ['XLPE', 'XLPE (RZ1-K)']], E.ins)}</div></div>`
    + `</div><ul class="gres" id="ve-res"></ul>`
    + `<div class="row"><button class="btn" type="button" data-norma="ve">Normativa de la recarga</button><button class="btn pri grow1" type="button" id="ve-go">Crear esquema</button></div>`;
  veRes();
}
function veRes(){
  const box = $('#ve-res'); if (!box) return;
  let R; try { R = veCalc(VG); } catch (er) { box.innerHTML = ''; return; }
  const P = R.P, li = [];
  li.push(resLi('Cada punto', `Magnetotérmico C ${R.A} A ${R.pia.polos} · diferencial ${R.dif.In} A 30 mA tipo ${R.dif.clase} ${R.dif.polos}`));
  if (R.circ) li.push(resLi(P.di ? 'Circuito del cuadro al punto' : 'Cable de cada punto', `${CAB.txt(R.circ.s, R.nc)} · Iz ${fmt1(R.circ.iz)} A${P.di || /^1[abc]$/.test(P.esq) ? '' : ' · caída ' + fmt2(R.circ.du) + ' % en ' + fmt1(R.L) + ' m'}`));
  if (P.di && R.diC) li.push(resLi('Derivación individual', `${CAB.txt(R.diC.s, R.nc)} · caída ${fmt2(R.diC.du)} % en ${fmt1(R.L)} m (≤ 1 %)`));
  if (R.troncal) li.push(resLi('Línea troncal y cuadro general', `${CAB.txt(R.troncal.s, 4)} · ${fmt1(R.It)} A · caída ${fmt2(R.troncal.du)} % · IGA ${R.igaG} A`));
  li.push(resLi('Previsión de cargas', `${R.n > 1 ? R.n + ' × ' : ''}${fmt1(R.pw.kW)} kW${/^1[abc]$/.test(P.esq) ? ' × ' + (VG.spl ? '0,3' : '1') : ''} = ${fmt1(R.kwTot)} kW`));
  li.push(resLi('Sobretensiones', 'Transitorias y permanentes (obligatorias)'));
  box.innerHTML = li.join('') + R.warn.map(w => `<li class="warn"><span>Aviso</span><b>${hesc(w)}</b></li>`).join('') + R.info.map(w => `<li class="inf"><span>Nota</span><b>${hesc(w)}</b></li>`).join('');
}
$('#m-ve').addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t || !VG) return;
  if (t.dataset.vp) { veReset(t.dataset.vp); veRender(); return; }
  if (t.dataset.vpot) { VG.pot = t.dataset.vpot; veRender(); return; }
  if (t.dataset.vn) { VG.n = clamp((+VG.n || 1) + (+t.dataset.vn), 1, 10); const b = $('#ve-n'); if (b) b.textContent = VG.n; veRes(); return; }
  if (t.dataset.vspl) { VG.spl = t.dataset.vspl === '1'; veRender(); return; }
  if (t.dataset.viga) { VG.iga = t.dataset.viga; veRender(); return; }
  if (t.dataset.vviv) { VG.viv = t.dataset.vviv === '1'; veRender(); return; }
  if (t.dataset.vdif) { VG.dif = t.dataset.vdif; veRender(); return; }
  if (t.dataset.vins) { VG.ins = t.dataset.vins; veRender(); return; }
  if (t.id === 've-go') { esqCrear(() => veGenerate(VG), VG.preset === 'u4a' && VG.viv ? 'Esquema de recarga creado con el cuadro de la vivienda.' : 'Esquema de recarga creado.'); }
});
$('#m-ve').addEventListener('input', e => {
  if (!VG) return;
  if (e.target.id === 've-name') VG.name = e.target.value;
  if (e.target.id === 've-L') { const v = parseFloat(String(e.target.value).replace(',', '.')); VG.L = isFinite(v) ? clamp(v, 0, 500) : 0; veRes(); }
});
$('#m-ve').addEventListener('change', e => { if (VG && e.target.id === 've-met') { VG.met = e.target.value; veRes(); } });

/* ---------- Motores y bombas ---------- */
function motOpen(){ if (!MG) motReset('dir'); motRender(); openModal('#m-mot'); const b = $('#m-mot .mbox'); if (b) b.scrollTop = 0; }
function motRender(){
  const M = MG, P = MOT_PRE[M.preset], R = motCalc(M);
  const kws = MOTK.filter(k => R.tri || k <= 3);
  $('#mot-body').innerHTML = gtabsHTML('mot')
    + `<p class="hint">Elige el motor o la bomba, pon su potencia y pulsa «Crear esquema». Sale el unifilar con los aparatos y el cable calculados según la ITC-BT-47${P.mando ? ' y el circuito de mando, que se puede probar con «Simular»' : ''}.</p>`
    + preHTML(MOT_PRE, M.preset, 'data-mp')
    + `<div class="two"><label class="f"><span class="fl">Nombre del esquema</span><input type="text" id="mot-name" value="${hesc(M.name)}" maxlength="120"></label>`
    + (P.tri == null ? `<div class="f"><span class="fl">Tensión</span><div class="chips">${chipsOf('data-mtri', [['1', 'Trifásico 400 V'], ['0', 'Monofásico 230 V']], R.tri ? '1' : '0')}</div></div>` : `<div class="f"><span class="fl">Tensión</span><p class="hint" style="margin:6px 0 0">${R.tri ? 'Trifásico 400 V' : 'Monofásico 230 V'}</p></div>`)
    + `</div><div class="f"><span class="fl">Potencia${P.dos ? ' de cada bomba' : ''} <small>kW</small></span><div class="chips">${chipsOf('data-mkw', kws.map(k => [k, fmt2(k)]), M.kw)}</div></div>`
    + `<div class="two"><label class="f"><span class="fl">Intensidad de la placa <small>A · si la dejas vacía se usa ${fmt2(motIn(R.kw, R.tri))} A</small></span><input type="text" inputmode="decimal" id="mot-in" value="${hesc(String(M.inMan || ''))}" placeholder="${fmt2(motIn(R.kw, R.tri))}" maxlength="6"></label>`
    + `<label class="f"><span class="fl">Longitud del cable al ${P.carga === 'bomba' ? 'equipo' : 'motor'} <small>m</small></span><input type="text" inputmode="decimal" id="mot-L" value="${hesc(String(M.L))}" maxlength="6"></label></div>`
    + `<div class="two"><label class="f"><span class="fl">Cómo va el cable</span>${metSel('id="mot-met"', M.met)}</label>`
    + `<div class="f"><span class="fl">Aislamiento</span><div class="chips">${chipsOf('data-mins', [['PVC', 'PVC'], ['XLPE', 'XLPE (RZ1-K)']], M.ins)}</div></div>`
    + `<div class="f"><span class="fl">Dónde está</span><div class="chips">${chipsOf('data-muso', [['viv', 'Vivienda (caída ≤ 3 %)'], ['ind', 'Local, nave o industria (≤ 5 %)']], M.uso)}</div></div>`
    + (P.focos || P.mando === 'reloj' ? '' : `<div class="f"><span class="fl">Sensibilidad del diferencial</span><div class="chips">${chipsOf('data-msens', [['30', '30 mA'], ['300', '300 mA (industria)']], M.sens)}</div></div>`)
    + `</div>`
    + (P.mando ? `<div class="f"><span class="fl">Circuito de mando</span><div class="chips">${chipsOf('data-mman', [['1', 'Dibujarlo (230 V, se puede simular)'], ['0', 'Solo el unifilar']], M.mando ? '1' : '0')}</div></div>` : '')
    + (P.focos ? `<div class="f"><span class="fl">Focos de la piscina</span><div class="chips">${chipsOf('data-mfoc', [['1', 'Con circuito de focos a 12 V'], ['0', 'Sin focos']], M.focos ? '1' : '0')}</div></div>` : '')
    + `<ul class="gres" id="mot-res"></ul>`
    + `<div class="row"><button class="btn" type="button" data-norma="mot">Normativa de motores</button><button class="btn pri grow1" type="button" id="mot-go">Crear esquema</button></div>`;
  motRes();
}
function motRes(){
  const box = $('#mot-res'); if (!box) return;
  let R; try { R = motCalc(MG); } catch (er) { box.innerHTML = ''; return; }
  const P = R.P, li = [];
  li.push(resLi('Intensidad a plena carga', `${fmt2(R.In)} A${MG.inMan ? ' (de la placa)' : ' (orientativa)'} · cos φ ${fmt2(R.cosf)}`));
  if (R.gm) li.push(resLi('Guardamotor', `${rangoTxt(R.gm)}, ajustado a ${fmt2(R.In)} A`));
  if (R.piaA) li.push(resLi('Magnetotérmico', `${R.piaA} A curva ${P.arr === 'none' ? 'C' : 'D'}`));
  if (R.fus) li.push(resLi('Fusibles', `${R.fus} A aM`));
  if (R.km1) li.push(resLi(P.arr === 'yd' ? 'Contactores' : P.arr === 'inv' ? 'Contactores KM1 y KM2' : P.dos ? 'Contactores KM1 y KM2' : 'Contactor', P.arr === 'yd' ? `KM1 y KM2 ${R.km1} A, KM3 ${R.km3} A (AC-3)` : `${R.km1} A AC-3`));
  if (R.ter) li.push(resLi('Relé térmico', `${rangoTxt(R.ter)}, ajustado a ${fmt2(P.arr === 'yd' ? R.In / Math.sqrt(3) : R.In)} A${P.arr === 'yd' ? ' (In/√3)' : ''}`));
  li.push(resLi('Diferencial', `${R.difA} A · ${R.sens} mA tipo ${R.difClase}`));
  if (R.cab) li.push(resLi('Cable', `${P.arr === 'yd' ? '2 × ' + CAB.txt(R.cab.s, 3) : CAB.txt(R.cab.s, R.nc)} · 125 % = ${fmt2(R.Ib)} A · Iz ${fmt1(R.cab.iz)} A · caída ${fmt2(R.cab.du)} % (≤ ${R.dumax} %)`));
  if (R.lim) li.push(resLi('Arranque (ITC-BT-47, tabla 1)', `máximo ${fmt1(R.lim)} veces la nominal · este: unas ${fmt1(R.ratio)}`));
  box.innerHTML = li.join('') + R.warn.map(w => `<li class="warn"><span>Aviso</span><b>${hesc(w)}</b></li>`).join('') + R.info.map(w => `<li class="inf"><span>Nota</span><b>${hesc(w)}</b></li>`).join('');
}
$('#m-mot').addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t || !MG) return;
  if (t.dataset.mp) { motReset(t.dataset.mp); motRender(); return; }
  if (t.dataset.mtri) { MG.tri = t.dataset.mtri === '1'; if (!MG.tri && MG.kw > 3) MG.kw = 3; MG.inMan = ''; motRender(); return; }
  if (t.dataset.mkw) { MG.kw = +t.dataset.mkw; MG.inMan = ''; motRender(); return; }
  if (t.dataset.mins) { MG.ins = t.dataset.mins; motRender(); return; }
  if (t.dataset.msens) { MG.sens = t.dataset.msens; motRender(); return; }
  if (t.dataset.muso) { MG.uso = t.dataset.muso; motRender(); return; }
  if (t.dataset.mman) { MG.mando = t.dataset.mman === '1'; motRender(); return; }
  if (t.dataset.mfoc) { MG.focos = t.dataset.mfoc === '1'; motRender(); return; }
  if (t.id === 'mot-go') esqCrear(() => motGenerate(MG), MOT_PRE[MG.preset].mando && MG.mando ? 'Esquema creado. Pulsa «Simular» para probar el circuito de mando.' : 'Esquema creado.');
});
$('#m-mot').addEventListener('input', e => {
  if (!MG) return;
  if (e.target.id === 'mot-name') MG.name = e.target.value;
  if (e.target.id === 'mot-in') { MG.inMan = String(e.target.value).slice(0, 6); motRes(); }
  if (e.target.id === 'mot-L') { const v = parseFloat(String(e.target.value).replace(',', '.')); MG.L = isFinite(v) ? clamp(v, 0, 500) : 0; motRes(); }
});
$('#m-mot').addEventListener('change', e => { if (MG && e.target.id === 'mot-met') { MG.met = e.target.value; motRes(); } });
