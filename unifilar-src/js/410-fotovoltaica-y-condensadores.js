/* =============================== Fotovoltaica y condensadores ===============================
   · Autoconsumo fotovoltaico (ITC-BT-40 y RD 244/2019): del generador a las cajas de corriente continua (fusibles gPV
     por string a partir de 3 strings, seccionador y protector de sobretensiones de continua), el inversor y su
     cuadro de alterna (magnetotérmico y diferencial) hasta el cuadro general. Los cables de alterna, al 125 % de la
     intensidad del inversor, con caída ≤ 1,5 % hasta el punto de conexión (ITC-BT-40, 5).
   · Batería de condensadores (ITC-BT-48, 2.3): Q = P·(tg φ1 − tg φ2); protección y cables para 1,5 veces la
     intensidad del condensador (la ITC pide que aguanten de 1,5 a 1,8 por los armónicos), en escalones con su
     contactor y sus fusibles, y regulador de reactiva. */
const FV_PRE = {
  ac1:{grp:'Fotovoltaica', lab:'Autoconsumo sin excedentes (monofásico)', tri:false, exc:false, name:'Autoconsumo FV sin excedentes'},
  ac2:{grp:'Fotovoltaica', lab:'Autoconsumo con excedentes (monofásico)', tri:false, exc:true, name:'Autoconsumo FV con excedentes'},
  ac3:{grp:'Fotovoltaica', lab:'Autoconsumo con excedentes (trifásico)', tri:true, exc:true, name:'Autoconsumo FV trifásico'},
  bat:{grp:'Fotovoltaica', lab:'Autoconsumo con baterías (inversor híbrido)', tri:false, exc:false, bat:true, name:'Autoconsumo FV con baterías'},
  cond:{grp:'Condensadores', lab:'Batería de condensadores automática', cond:true, tri:true, name:'Batería de condensadores'}
};
const FV_KWP = [1.5, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 30], FV_INV = [1.5, 2, 3, 3.6, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30];
const FUS_GPV = [10, 12, 15, 16, 20, 25, 32], SECC_DC = [16, 25, 32, 40, 63], KM_CAP = [12, 18, 25, 32, 40, 50, 65, 80, 95];
let FG = null;
function fvReset(key){
  const k = Object.prototype.hasOwnProperty.call(FV_PRE, key) ? key : 'ac1', P = FV_PRE[k], o = FG || {};
  FG = {preset:k, name:P.name, kwp:o.kwp || 4, inv:o.inv || 3.6, str:o.str || 1, isc:o.isc || '14', voc:o.voc || '1000', Ldc:o.Ldc != null ? o.Ldc : 20, Lac:o.Lac != null ? o.Lac : 15,
    met:o.met || 'B1', ins:o.ins || 'PVC', bat:o.bat || '5', P:o.P || 50, cos1:o.cos1 || '0.8', cos2:o.cos2 || '0.95', esc:o.esc || 5};
  if (P.tri && FG.inv < 5) FG.inv = 5;
}
const fvN = (v, d) => { const x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(x) && x >= 0 ? x : d; };
function fvCalc(G){
  const P = FV_PRE[G.preset], r = {P, warn:[], info:[]};
  if (P.cond) {
    const Pk = clamp(fvN(G.P, 50), 1, 5000), c1 = clamp(fvN(G.cos1, 0.8), 0.3, 0.99), c2 = clamp(fvN(G.cos2, 0.95), c1, 1);
    const tg = c => Math.tan(Math.acos(c)), Q = Math.max(0, Pk * (tg(c1) - tg(c2)));
    const n = [1, 3, 5, 6].indexOf(+G.esc) >= 0 ? +G.esc : 5;
    const step = Math.max(2.5, Math.ceil(Q / n / 2.5) * 2.5), Qt = step * n;
    const Ic = Qt * 1000 / (Math.sqrt(3) * 400), Is = step * 1000 / (Math.sqrt(3) * 400);
    Object.assign(r, {Pk, c1, c2, Q, n, step, Qt, Ic, Is});
    r.piaA = PIA_STD.find(v => v >= 1.5 * Ic) || PIA_STD[PIA_STD.length - 1];
    r.fus = FUS_AM.find(v => v >= 1.6 * Is) || FUS_AM[FUS_AM.length - 1];
    r.km = KM_CAP.find(v => v >= 1.5 * Is) || KM_CAP[KM_CAP.length - 1];
    r.cab = CAB.elegir({Ib:1.5 * Ic, In:r.piaA, I:Ic, L:clamp(fvN(G.Lac, 10), 0, 500), tri:true, cosf:0, met:G.met, ins:G.ins, min:2.5});
    if (!r.cab) r.warn.push('Con esa intensidad no sale ninguna sección de la tabla: divide la batería en dos o pon cable en paralelo.');
    if (Q <= 0) r.warn.push('Con esos cos φ no hace falta compensar.');
    return r;
  }
  const tri = !!P.tri, inv = clamp(fvN(G.inv, 3.6), 0.5, 100), kwp = clamp(fvN(G.kwp, 4), 0.3, 200);
  const str = clamp(Math.round(fvN(G.str, 1)), 1, 8), isc = clamp(fvN(G.isc, 14), 1, 30), Ldc = clamp(fvN(G.Ldc, 20), 0, 300), Lac = clamp(fvN(G.Lac, 15), 0, 500);
  const Iac = inv * 1000 / (tri ? Math.sqrt(3) * 400 : 230), Ib = 1.25 * Iac;
  Object.assign(r, {tri, inv, kwp, str, isc, Ldc, Lac, Iac, Ib, nc:tri ? 4 : 2});
  r.piaA = PIA_STD.find(v => v >= Ib) || PIA_STD[PIA_STD.length - 1];
  r.difA = DIF_STD.find(v => v >= r.piaA) || 125;
  r.cab = CAB.elegir({Ib, In:r.piaA, I:Iac, L:Lac, tri, cosf:1, met:G.met, ins:G.ins, min:2.5, dumax:1.5});
  if (!r.cab) r.warn.push('Con esa longitud no sale ninguna sección con caída ≤ 1,5 %: acorta la línea o acerca el inversor al cuadro.');
  r.dcS = Ldc > 30 ? 6 : 4;
  r.gpv = str >= 3 ? (FUS_GPV.find(v => v >= 1.5 * isc) || FUS_GPV[FUS_GPV.length - 1]) : 0;
  r.secc = SECC_DC.find(v => v >= 1.25 * isc * str) || SECC_DC[SECC_DC.length - 1];
  r.voc = ['600', '1000', '1500'].indexOf(String(G.voc)) >= 0 ? String(G.voc) : '1000';
  if (kwp / inv > 1.35) r.warn.push('Hay mucha más potencia de paneles que de inversor (' + fmt2(kwp / inv) + ' veces): comprueba que el inversor lo admite.');
  if (!tri && inv > 6) r.info.push('En monofásico los inversores suelen llegar a 6 kW; para más, lo normal es trifásico (y la distribuidora puede pedirlo).');
  if (r.gpv && r.gpv > 2 * isc) r.warn.push('El fusible gPV pasa de 2 veces la Isc del módulo: mira el fusible máximo en serie que admite el módulo.');
  return r;
}
function fvGenerate(G){
  const R = fvCalc(G), P = R.P;
  const name = String(G.name || P.name).trim().slice(0, 120) || P.name;
  const d = newDoc(name); d.page.fmt = 'a3'; d.info.titulo = name;
  const D = esqDraw(d), X = 60;
  if (P.cond) {
    D.S('red', X, 22, {nombre:'Embarrado del cuadro general', tension:'400/230 V ~ 50 Hz', sistema:'3L+PE'});
    let y = D.chain(X, 32, [{k:'pia', p:{ref:'Q1', In:String(R.piaA), curva:'D', polos:'3P'}, gap:10, w:R.cab ? CAB.txt(R.cab.s, 3) + ' · ' + fmt1(clamp(fvN(G.Lac, 10), 0, 500)) + ' m' : ''}]);
    y = D.drop(X, y, 6);
    const xs = Array.from({length:R.n}, (_, i) => X + i * 40); D.bus(y, xs);
    xs.forEach((x, i) => D.chain(x, y, [
      {k:'fusible', p:{ref:'F' + (i + 1), In:String(R.fus), tipo:'gG'}, gap:i ? 4 : 4},
      {k:'contactor', p:{ref:'KM' + (i + 1), In:R.km + ' A · para condensadores', bobina:'230', polos:'3P'}},
      {k:'batcond', p:{ref:'C' + (i + 1), kvar:fmt1(R.step)}, gap:6}]));
    D.S('carga', xs[xs.length - 1] + 60, 70, {sigla:'cos φ', nombre:'Regulador de energía reactiva (' + R.n + ' escalones, TI en la acometida)', pot:''});
    D.F(X - 20, 40, xs[xs.length - 1] + 48, y + 92, 'Batería de condensadores · ' + fmt1(R.Qt) + ' kvar', X);
    esqNotas(D, fvNotas(G, R));
    return d;
  }
  D.S('fv', X, 26, {ref:'G1', pot:fmt2(R.kwp)});
  const dcTxt = (R.str > 1 ? R.str + ' × ' : '') + '2×' + R.dcS + ' mm² H1Z2Z2-K · ' + fmt1(R.Ldc) + ' m';
  const dc = [];
  if (R.gpv) dc.push({k:'fusible', p:{ref:'F1', In:String(R.gpv), tipo:'gPV'}, w:dcTxt, gap:10});
  dc.push({k:'seccionador', p:{ref:'Q1', In:R.secc + ' A · ' + R.voc + ' V CC', polos:'2P'}, w:R.gpv ? '' : dcTxt, gap:R.gpv ? 4 : 10});
  let y = D.chain(X, 36, dc);
  y = D.drop(X, y, 6); D.bus(y, [X, X + 34]);
  D.chain(X + 34, y, [{k:'sobret', p:{ref:'F2', tipo:'Transitorias', up:'', imax:'', nombre:''}, gap:4}]);
  const yDCbot = y;
  if (P.bat) {
    const xb = X + 70;
    D.S('bateria', xb, y - 16, {ref:'G2', cap:fmt1(fvN(G.bat, 5)), tension:'Según el inversor'});
    const yb = D.chain(xb, y - 6, [{k:'fusible', p:{ref:'F3', In:'Según el fabricante', tipo:'gG CC'}, gap:4}]);
    D.W([[xb, yb], [xb, yb + 6], [X, yb + 6]]);
    y = Math.max(y, yb + 6);
  }
  const dif = {ref:'Q3', In:String(R.difA), sens:'30', clase:'A', polos:R.tri ? '4P' : '2P'};
  /* La caja de continua abarca el protector de sobretensiones (con su tierra) y la batería; el inversor va debajo, fuera de ella. */
  const yBox = Math.max(yDCbot + 26, P.bat ? y + 4 : 0), gInv = Math.max(6, yBox - y + 6);
  const ac = [{k:'inversor', p:{ref:'U1', pot:fmt2(R.inv)}, gap:gInv},
    {k:'pia', p:{ref:'Q2', In:String(R.piaA), curva:'C', polos:R.tri ? '4P' : '2P'}, gap:10},
    {k:'dif', p:dif}];
  const yInvTop = y;
  y = D.chain(X, y, ac);
  const acTxt = R.cab ? CAB.txt(R.cab.s, R.nc) + ' · ' + fmt1(R.Lac) + ' m' : '';
  D.chain(X, y, [{k:'carga', p:{sigla:'CGMP', nombre:'Al cuadro general, aguas abajo del IGA', pot:''}, w:acTxt, gap:18}]);
  if (!P.exc) D.S('carga', X + 60, y + 28, {sigla:'AV', nombre:'Antivertido (vatímetro en la acometida)', pot:''});
  else D.S('contador', X + 60, y + 28, {ref:'P1', nombre:'Contador bidireccional (de la distribuidora)'});
  D.F(X - 22, 44, X + 62 + (P.bat ? 56 : 0), yBox, 'Caja de corriente continua', X);
  D.F(X - 22, yInvTop + gInv + 22, X + 40, y + 4, 'Protecciones de alterna (CA)', X);
  esqNotas(D, fvNotas(G, R));
  return d;
}
function fvNotas(G, R){
  const P = R.P, out = [];
  if (P.cond) {
    out.push(`Compensación de ${fmt2(R.Pk)} kW de cos φ ${fmt2(R.c1)} a ${fmt2(R.c2)}: Q = P·(tg φ1 − tg φ2) = ${fmt1(R.Q)} kvar → ${R.n} escalones de ${fmt1(R.step)} kvar (${fmt1(R.Qt)} kvar).`);
    out.push(`Intensidad de la batería ${fmt1(R.Ic)} A; aparatos y cables para 1,5 veces (ITC-BT-48, 2.3: de 1,5 a 1,8 veces por los armónicos): magnetotérmico ${R.piaA} A curva D${R.cab ? ', cable ' + CAB.txt(R.cab.s, 3) : ''}.`);
    out.push(`Cada escalón: fusibles ${R.fus} A gG y contactor para condensadores de ${R.km} A (con resistencias de preinserción). Los condensadores, con su resistencia de descarga.`);
    out.push('Regulador de reactiva con su transformador de intensidad en la acometida, aguas arriba de todas las cargas. Con muchos armónicos (variadores, rectificadores), batería con filtros.');
    return out;
  }
  out.push(`Generador de ${fmt2(R.kwp)} kWp en ${R.str} string${R.str > 1 ? 's' : ''} (Isc ${fmt1(R.isc)} A); inversor de ${fmt2(R.inv)} kW a ${R.tri ? '400 V trifásico' : '230 V monofásico'}: ${fmt1(R.Iac)} A.`);
  out.push(`Corriente continua: cable solar H1Z2Z2-K de ${R.dcS} mm² para 1,25·Isc = ${fmt1(1.25 * R.isc)} A${R.gpv ? '; fusibles ' + R.gpv + ' A gPV en cada string (a partir de 3 strings)' : ''}; seccionador ${R.secc} A ${R.voc} V CC y protector de sobretensiones de continua.`);
  out.push(`Corriente alterna (ITC-BT-40, 5): cables para el 125 % = ${fmt1(R.Ib)} A${R.cab ? ' → ' + CAB.txt(R.cab.s, R.nc) + ', Iz ' + fmt1(R.cab.iz) + ' A, caída ' + fmt2(R.cab.du) + ' % (≤ 1,5 %)' : ''}; magnetotérmico ${R.piaA} A y diferencial ${R.difA} A 30 mA tipo A (o el que pida el fabricante del inversor).`);
  out.push(P.exc ? 'Con excedentes (RD 244/2019): contador bidireccional de la distribuidora y contrato de compensación o venta de los excedentes.' : 'Sin excedentes (RD 244/2019): sistema antivertido que impide verter a la red, con su medidor en la acometida.');
  if (P.bat) out.push('Baterías: inversor híbrido; fusible y seccionador de la batería según el fabricante; la batería, en un sitio ventilado y fuera del alcance.');
  out.push('El inversor lleva las protecciones de conexión a la red (anti-isla, tensión y frecuencia). Puesta a tierra de las estructuras y marcos de los módulos (ITC-BT-40, 8).');
  return out;
}
function fvOpen(){ if (!FG) fvReset('ac1'); fvRender(); openModal('#m-fv'); const b = $('#m-fv .mbox'); if (b) b.scrollTop = 0; }
function fvRender(){
  const G = FG, P = FV_PRE[G.preset];
  const inp = (id, l, v, u) => `<label class="f"><span class="fl">${hesc(l)}${u ? ` <small>${hesc(u)}</small>` : ''}</span><input type="text" inputmode="decimal" id="${id}" value="${hesc(String(v))}" maxlength="8"></label>`;
  let h = gtabsHTML('fv')
    + `<p class="hint">Elige la instalación y pulsa «Crear esquema». Sale el unifilar con los aparatos y los cables calculados según ${P.cond ? 'la ITC-BT-48' : 'la ITC-BT-40'}.</p>`
    + preHTML(FV_PRE, G.preset, 'data-fp')
    + `<label class="f"><span class="fl">Nombre del esquema</span><input type="text" id="fv-name" value="${hesc(G.name)}" maxlength="120"></label>`;
  if (P.cond) {
    h += `<div class="two">${inp('fv-P', 'Potencia de la instalación', G.P, 'kW')}<div class="f"><span class="fl">Escalones</span><div class="chips">${chipsOf('data-fesc', [[1, 'Fija'], [3, '3'], [5, '5'], [6, '6']], G.esc)}</div></div></div>`
      + `<div class="two"><div class="f"><span class="fl">cos φ ahora</span><div class="chips">${chipsOf('data-fc1', [['0.7', '0,70'], ['0.75', '0,75'], ['0.8', '0,80'], ['0.85', '0,85'], ['0.9', '0,90']], G.cos1)}</div></div>`
      + `<div class="f"><span class="fl">cos φ que quieres</span><div class="chips">${chipsOf('data-fc2', [['0.95', '0,95'], ['0.98', '0,98'], ['1', '1']], G.cos2)}</div></div></div>`
      + `<div class="two">${inp('fv-Lac', 'Longitud del cable al cuadro', G.Lac, 'm')}<label class="f"><span class="fl">Cómo va el cable</span>${metSel('id="fv-met"', G.met)}</label></div>`;
  } else {
    h += `<div class="f"><span class="fl">Potencia de los paneles <small>kWp</small></span><div class="chips">${chipsOf('data-fkwp', FV_KWP.map(k => [k, fmt2(k)]), G.kwp)}</div></div>`
      + `<div class="f"><span class="fl">Potencia del inversor <small>kW</small></span><div class="chips">${chipsOf('data-finv', FV_INV.filter(k => P.tri ? k >= 3 : k <= 10).map(k => [k, fmt2(k)]), G.inv)}</div></div>`
      + `<div class="two"><div class="f"><span class="fl">Strings</span><div class="chips">${chipsOf('data-fstr', [1, 2, 3, 4, 6].map(k => [k, String(k)]), G.str)}</div></div>${inp('fv-isc', 'Isc del módulo', G.isc, 'A')}</div>`
      + `<div class="two"><div class="f"><span class="fl">Tensión máxima de los strings</span><div class="chips">${chipsOf('data-fvoc', [['600', '600 V'], ['1000', '1000 V'], ['1500', '1500 V']], G.voc)}</div></div>${P.bat ? inp('fv-bat', 'Capacidad de la batería', G.bat, 'kWh') : ''}</div>`
      + `<div class="two">${inp('fv-Ldc', 'Cable de los paneles al inversor', G.Ldc, 'm')}${inp('fv-Lac', 'Cable del inversor al cuadro', G.Lac, 'm')}</div>`
      + `<div class="two"><label class="f"><span class="fl">Cómo va el cable de alterna</span>${metSel('id="fv-met"', G.met)}</label><div class="f"><span class="fl">Aislamiento</span><div class="chips">${chipsOf('data-fins', [['PVC', 'PVC'], ['XLPE', 'XLPE (RZ1-K)']], G.ins)}</div></div></div>`;
  }
  h += `<ul class="gres" id="fv-res"></ul><div class="row"><button class="btn pri grow1" type="button" id="fv-go">Crear esquema</button></div>`;
  $('#fv-body').innerHTML = h;
  fvRes();
}
function fvRes(){
  const box = $('#fv-res'); if (!box) return;
  let R; try { R = fvCalc(FG); } catch (er) { box.innerHTML = ''; return; }
  const li = [];
  if (R.P.cond) {
    li.push(resLi('Potencia reactiva', `${fmt1(R.Q)} kvar → ${R.n} × ${fmt1(R.step)} kvar = ${fmt1(R.Qt)} kvar`));
    li.push(resLi('Intensidad de la batería', `${fmt1(R.Ic)} A · aparatos para 1,5 veces = ${fmt1(1.5 * R.Ic)} A`));
    li.push(resLi('Magnetotérmico general', `${R.piaA} A curva D`));
    if (R.cab) li.push(resLi('Cable', `${CAB.txt(R.cab.s, 3)} · Iz ${fmt1(R.cab.iz)} A`));
    li.push(resLi('Cada escalón', `fusibles ${R.fus} A gG · contactor para condensadores ${R.km} A`));
  } else {
    li.push(resLi('Inversor', `${fmt2(R.inv)} kW · ${fmt1(R.Iac)} A (${R.tri ? 'trifásico' : 'monofásico'})`));
    li.push(resLi('Corriente continua', `${R.dcS} mm² H1Z2Z2-K${R.gpv ? ' · fusibles ' + R.gpv + ' A gPV' : ''} · seccionador ${R.secc} A ${R.voc} V`));
    li.push(resLi('Magnetotérmico de alterna', `${R.piaA} A curva C (125 % = ${fmt1(R.Ib)} A)`));
    li.push(resLi('Diferencial', `${R.difA} A · 30 mA tipo A`));
    if (R.cab) li.push(resLi('Cable de alterna', `${CAB.txt(R.cab.s, R.nc)} · Iz ${fmt1(R.cab.iz)} A · caída ${fmt2(R.cab.du)} % (≤ 1,5 %)`));
  }
  box.innerHTML = li.join('') + R.warn.map(w => `<li class="warn"><span>Aviso</span><b>${hesc(w)}</b></li>`).join('') + R.info.map(w => `<li class="inf"><span>Nota</span><b>${hesc(w)}</b></li>`).join('');
}
$('#m-fv').addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t || !FG) return;
  const set = (k, v) => { FG[k] = v; fvRender(); };
  if (t.dataset.fp) { fvReset(t.dataset.fp); fvRender(); return; }
  if (t.dataset.fkwp) { FG.kwp = +t.dataset.fkwp; const lim = FV_INV.filter(v => v <= FG.kwp * 1.05 && (!FV_PRE[FG.preset].tri || v >= 3)); FG.inv = lim.length ? lim[lim.length - 1] : FG.inv; fvRender(); return; }
  if (t.dataset.finv) return set('inv', +t.dataset.finv);
  if (t.dataset.fstr) return set('str', +t.dataset.fstr);
  if (t.dataset.fvoc) return set('voc', t.dataset.fvoc);
  if (t.dataset.fins) return set('ins', t.dataset.fins);
  if (t.dataset.fesc) return set('esc', +t.dataset.fesc);
  if (t.dataset.fc1) return set('cos1', t.dataset.fc1);
  if (t.dataset.fc2) return set('cos2', t.dataset.fc2);
  if (t.id === 'fv-go') esqCrear(() => fvGenerate(FG), 'Esquema creado.');
});
$('#m-fv').addEventListener('input', e => {
  if (!FG) return;
  const map = {'fv-name':'name', 'fv-P':'P', 'fv-isc':'isc', 'fv-Ldc':'Ldc', 'fv-Lac':'Lac', 'fv-bat':'bat'}, k = map[e.target.id];
  if (k) { FG[k] = String(e.target.value).slice(0, k === 'name' ? 120 : 8); if (k !== 'name') fvRes(); }
});
$('#m-fv').addEventListener('change', e => { if (FG && e.target.id === 'fv-met') { FG.met = e.target.value; fvRes(); } });
$('#h-fv').addEventListener('click', fvOpen);


/* Crear: primero se dibuja todo; si algo fallara, no se guarda nada a medias y se avisa. */
function esqCrear(fn, msg){
  let d = null;
  try { d = fn(); d = normDoc(clone(d)); } catch (er) { toast('No se pudo crear el esquema. Revisa los datos y vuelve a probar.', 6000); return; }
  const ok = Store.save(d);
  closeModals(); openDoc(d);
  toast(ok ? msg : 'El esquema está creado, pero no cabe en ' + DEVN + ': borra esquemas viejos o guarda una copia antes de seguir.', ok ? 4500 : 8000);
}

/* ---------- Normativa de cada sección ---------- */
const NORMA = {
  ve:{t:'Recarga de vehículo eléctrico · ITC-BT-52', items:[
    ['Esquemas (apartado 3)', '1a, 1b y 1c: colectivos con contador principal en el origen y contadores secundarios. 2: contador común para la vivienda y la recarga. 3a y 3b: un contador para cada estación (en la centralización que hay o en una nueva). 4a y 4b: circuitos adicionales (desde el cuadro de la vivienda o desde los servicios generales del garaje).'],
    ['Previsión de cargas (4)', 'En los esquemas colectivos, simultaneidad 0,3 con SPL y 1 sin SPL; en los esquemas 2, 3 y 4, 1. El SPL es opcional y solo sirve en 1a, 1b y 1c.'],
    ['Cables (5.3)', 'Tensión asignada mínima 450/750 V, cobre clase 5 o 6; en exterior, 0,6/1 kV. Sección mínima 2,5 mm² de cobre. Caída de tensión ≤ 5 % desde el origen hasta el punto de recarga.'],
    ['Punto de conexión (5.4)', 'Tomas y conectores a 0,6 m del suelo como mínimo; en uso público, 1,2 m como máximo; en plazas para personas con movilidad reducida, entre 0,7 y 1,2 m. Más de 3,7 kW en alterna: base o conector tipo 2. En los modos 3 y 4, dentro de un SAVE.'],
    ['Diferencial (6.1)', 'Uno para cada punto de conexión, de 30 mA como máximo y clase A como mínimo. Si el cargador no detecta fugas de continua de 6 mA: tipo B, o tipo A con detector RDC-DD (UNE-HD 60364-7-722). El del origen de un circuito colectivo, selectivo o retardado.'],
    ['Sobreintensidades (6.3)', 'Cada punto de conexión, protegido individualmente con un magnetotérmico omnipolar de curva C.'],
    ['Sobretensiones (6.4)', 'Todos los circuitos, contra sobretensiones temporales (hasta 440 V entre fase y neutro) y transitorias, cerca del origen; si la estación está lejos, otro protector junto a ella, coordinado con el primero.']]},
  mot:{t:'Motores y bombas · ITC-BT-47 (y ITC-BT-31 en piscinas)', items:[
    ['Cables (3)', 'Un solo motor: para el 125 % de su intensidad a plena carga. Varios motores: 125 % del mayor más el 100 % de los demás. Con otros receptores, se suman sus intensidades.'],
    ['Sobreintensidades (4)', 'Protección contra cortocircuitos y sobrecargas en todas las fases; en trifásicos, que cubra también la falta de tensión en una fase. En estrella-triángulo, protegidos en estrella y en triángulo.'],
    ['Falta de tensión (5)', 'Corte automático si el arranque solo al volver la tensión puede causar accidentes o daños (lo hace el contactor con su realimentación). Un solo aparato puede servir para varios motores del mismo local si no pasan de 10 kW en total.'],
    ['Arranque (6, tabla 1)', 'En general, los motores de más de 0,75 kW llevan un arranque que no pase de esta relación entre la intensidad de arranque y la de plena carga: de 0,75 a 1,5 kW, 4,5; de 1,5 a 5 kW, 3; de 5 a 15 kW, 2; de más de 15 kW, 1,5. Las distribuidoras pueden aceptar más cuando no perturba su red.'],
    ['Ascensores y grúas (6)', 'La intensidad a plena carga es la de subir la carga normal a su velocidad, multiplicada por 1,3.'],
    ['Caída de tensión (ITC-BT-19)', '5 % como máximo en los circuitos de fuerza de instalaciones interiores (3 % en las viviendas).'],
    ['Piscinas (ITC-BT-31)', 'Diferencial de 30 mA. En el volumen 0, muy baja tensión de seguridad a 12 V en alterna, con el transformador de seguridad fuera de los volúmenes 0, 1 y 2.'],
    ['Variadores', 'Las fugas pueden llevar continua: diferencial tipo B en los trifásicos (F o B en los monofásicos) y cable apantallado al motor, como dice el fabricante.']]},
  bl:{t:'Edificios, locales y garajes · ITC-BT-10, 14, 15, 16 y 28', items:[
    ['Viviendas (ITC-BT-10, 2 y 3.1)', 'Electrificación básica, 5750 W como mínimo; elevada, 9200 W (más electrodomésticos, calefacción o aire acondicionado, más de 160 m², o recarga en una unifamiliar). La carga es la media de las viviendas por el coeficiente de la tabla 1: 1, 2, 3, 3,8, 4,6, 5,4, 6,2, 7, 7,8, 8,5 … 15,3 con 21, y 15,3 + (n − 21)·0,5 con más. Con tarifa nocturna, el número de viviendas.'],
    ['Servicios generales (3.2)', 'Ascensores, grupos de presión, calefacción o frío centrales, alumbrado de portal, escalera y zonas comunes y el resto del servicio general, sumados sin simultaneidad.'],
    ['Locales y oficinas (3.3)', '100 W por m² y planta como mínimo, con un mínimo de 3450 W a 230 V por local, simultaneidad 1. En una concentración de industrias, 125 W/m² y 10350 W por local (4.2).'],
    ['Garajes (3.4)', '10 W por m² y planta con ventilación natural y 20 W con ventilación forzada, con un mínimo de 3450 W a 230 V, simultaneidad 1.'],
    ['Recarga del vehículo eléctrico (5.2 e ITC-BT-52, 4)', 'En aparcamientos de propiedad horizontal, 3680 W por el 10 % de las plazas construidas. En los esquemas colectivos (1a, 1b y 1c), simultaneidad 0,3 con SPL y 1 sin SPL; en los demás, 1.'],
    ['Línea general (ITC-BT-14)', 'Conductores unipolares de cobre o aluminio, 0,6/1 kV, no propagadores del incendio y con emisión de humos y opacidad reducida; mínimo 10 mm² de cobre o 16 mm² de aluminio, sin empalmes. Caída máxima del 0,5 % con los contadores totalmente concentrados y del 1 % con concentración parcial. Neutro y diámetro del tubo según la tabla 1.'],
    ['Derivaciones individuales (ITC-BT-15)', 'Mínimo 6 mm² de cobre y un hilo de mando de 1,5 mm². Caída máxima del 1 % con los contadores totalmente concentrados, 0,5 % con concentración parcial y 1,5 % con un solo usuario sin línea general.'],
    ['Centralización (ITC-BT-16)', 'Interruptor general de maniobra, obligatorio con más de dos usuarios: 160 A como mínimo hasta 90 kW y 250 A hasta 150 kW. Fusibles de seguridad de cada suministro en la unidad de embarrado. Con más de 16 contadores, en un local.'],
    ['Pública concurrencia (ITC-BT-28, 1)', 'Garajes cerrados y cubiertos para más de 5 vehículos, bares, restaurantes, hoteles, etc., sea cual sea su ocupación. Comercios, oficinas con presencia de público, gimnasios, consultorios y otros, con más de 50 personas, a 1 persona por cada 0,8 m² útiles (sin pasillos, vestíbulos ni servicios).'],
    ['Instalación (ITC-BT-28, 2 a 4)', 'Alumbrado de emergencia en todos. Alumbrado repartido para que un circuito no deje sin luz más de la tercera parte de las lámparas. Cuadro cerca de la entrada, fuera del alcance del público. Cables no propagadores del incendio y con emisión de humos y opacidad reducida. Suministro de reserva, entre otros, en aparcamientos subterráneos de más de 100 vehículos y comercios de más de 2000 m².']]}
};
function openNorma(k){
  const N = NORMA[k]; if (!N) return;
  $('#mn-t').textContent = N.t;
  $('#mn-body').innerHTML = `<dl class="norma">${N.items.map(([a, b]) => `<dt>${hesc(a)}</dt><dd>${hesc(b)}</dd>`).join('')}</dl><p class="hint">Resumen para el trabajo diario: ante la duda, manda el texto del REBT y su guía técnica.</p>`;
  openModal('#m-norma'); const b = $('#m-norma .mbox'); if (b) b.scrollTop = 0;
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-norma]'); if (t) openNorma(t.dataset.norma); });
$('#h-ve').addEventListener('click', veOpen);
$('#h-mot').addEventListener('click', motOpen);

/* ---------- Generador del cuadro de vivienda en 2D (vista frontal con los aparatos 2D) ----------
   Por dentro y con cableado, el cuadro sale como se monta de verdad en un CGMP de vivienda (ITC-BT-17 e ITC-BT-25):
   la derivación individual entra por arriba al IGA (fase y neutro) y su tierra baja a la pletina; el IGA alimenta la
   protección contra sobretensiones y los diferenciales; cada diferencial alimenta su peine de magnetotérmicos; y cada
   circuito sale por abajo con su fase y su neutro desde su magnetotérmico y su tierra desde la pletina, con su nombre
   y su sección. Colores de la ITC-BT-19: marrón, negro y gris fases, azul neutro, amarillo-verde tierra. */
const PHCOL = ['marron', 'negro', 'gris'];
function generate2d(cfg){
  const name = cfg.name || 'Vivienda';
  const d = newDoc(name + ' · cuadro 2D');
  d.info.titulo = name + ' · cuadro en 2D';
  const tri = !!cfg.tri, tapa = /^con tapa/i.test(cfg.vista || ''), vista = tapa ? 'Frontal (con tapa)' : 'Completa';
  const groups = cfg.grupos.length ? cfg.grupos : [{In:'40', sens:'30', clase:DIF_TIPO, circ:[]}];
  /* Aparatos en orden, en bloques: cabecera (IGA y sobretensiones) y cada diferencial con sus circuitos. */
  const head = [{k:'d2iga', p:{ref:'IGA', In:cfg.iga || '40', polos:tri ? '4P' : '2P', curva:'C', pdc:'6'}, role:'iga'}];
  if (cfg.sob) head.push({k:'d2sobret', p:{ref:'SPD', polos:tri ? '3P+N' : '1P+N'}, role:'spd'});
  const blocks = [head], circs = [];
  groups.forEach((g, i) => {
    const b = [{k:'d2dif', p:{ref:'ID' + (i + 1), In:g.In || '40', sens:g.sens || '30', clase:g.clase || DIF_TIPO, polos:tri ? '4P' : '2P'}, grp:i, role:'id'}];
    g.circ.forEach(c => {
      const it = {k:'d2pia', p:{ref:String(c.c || '').trim().slice(0, 8), In:c.In || '16', curva:'C', polos:'1P+N', pdc:'6'}, grp:i, pia:true, role:'pia'};
      b.push(it); circs.push({it, name:String(c.c || '').trim().slice(0, 6) || '—', sec:secTxt(c.cable), grp:i});
    });
    blocks.push(b);
  });
  blocks.forEach(b => b.forEach(it => { it.p = Object.assign(defaults(it.k), it.p, {vista}); const bb = SYM[it.k].bbf(it.p); it.m = Math.max(1, Math.round((bb[2] - bb[0]) / MOD)); it.w = it.m * MOD; }));
  const pack = mods => {
    const rows = [[]]; let used = 0;
    blocks.forEach(b => {
      const bm = b.reduce((n, it) => n + it.m, 0);
      if (used && used + bm > mods) { rows.push([]); used = 0; }
      b.forEach(it => { if (used && used + it.m > mods) { rows.push([]); used = 0; } rows[rows.length - 1].push(it); used += it.m; });
    });
    return rows;
  };
  const total = blocks.flat().reduce((n, it) => n + it.m, 0), biggest = Math.max(...blocks.map(b => b.reduce((n, it) => n + it.m, 0)));
  let mods = total <= 12 ? 12 : biggest <= 18 ? 18 : biggest <= 24 ? 24 : 36;
  let rows = pack(mods);
  while (rows.length > 4 && mods < 36) { mods = mods === 12 ? 18 : mods === 18 ? 24 : 36; rows = pack(mods); }
  const R = rows.length, F = Math.min(8, R);
  if (R > 8) d.warn = 'Son muchos aparatos: no caben en un cuadro de 8 filas. Los que sobran quedan debajo; repártelos en otro cuadro.';
  const wiring = !tapa && cfg.cab !== 'no' && R <= 8;
  /* Posición de cada aparato dentro del cuadro (mm reales desde el borde izquierdo del cuadro). */
  rows.forEach((row, r) => { let x = 30; row.forEach(it => { it.row = r; it.lx = x; x += it.w; }); });
  const runs = [];
  rows.forEach((row, r) => {
    let run = null;
    row.forEach(it => {
      if (it.pia) { if (!run || run.grp !== it.grp) { run = {lx:it.lx, m:0, grp:it.grp, row:r, first:it}; runs.push(run); } run.m += it.m; }
      else run = null;
    });
  });
  const cpBase = Object.assign(defaults('d2cuadro'), {filas:String(F), mods:String(mods), vista:tapa ? 'Con tapa' : 'Interior (sin tapa)', nombre:'CGMP'});
  /* Pletina de tierra abajo, a lo ancho del carril, con un tornillo encima de cada salida. */
  const pletina = {k:'d2pletina', lx:30, L:mods * MOD, p:null};
  /* Cableado: se planea dos veces, la primera para saber cuánto sitio hace falta entre filas. */
  let plan2 = wiring ? planWires(125) : null, paso = 125;
  if (plan2) { paso = clamp(Math.ceil(plan2.need / 25) * 25, 125, 250); if (paso !== 125) plan2 = planWires(paso); }
  const cp = Object.assign({}, cpBase, {paso:String(paso)});
  const geo = cuadroGeom(cp);
  pletina.p = Object.assign(defaults('d2pletina'), {L:String(pletina.L), n:'8'}, plan2 ? {tor:plan2.tor} : {L:'120'});

  function planWires(pitch){
    const geo = cuadroGeom(Object.assign({}, cpBase, {paso:String(pitch)}));
    const AX = r => geo.axes[Math.min(r, geo.axes.length - 1)], last = R - 1;
    const pletY = geo.H / 2 - 16, exitY = geo.H / 2 + 14;
    const yTop = c => c === 0 ? -geo.H / 2 + 26 : AX(c - 1) + 47.5 + 2;
    const yBot = c => c >= F ? pletY - 9 - 2 : AX(c) - 45 - 2;
    const T = it => SYM[it.k].tf(it.p).map(t => ({x:it.lx + t[0], y:AX(it.row) + t[1]}));
    const tops = it => T(it).filter(t => t.y < AX(it.row)).sort((a, b) => a.x - b.x);
    const bots = it => T(it).filter(t => t.y > AX(it.row)).sort((a, b) => a.x - b.x);
    const chans = {}, margins = {L:[], R:[]}, routes = [], exits = [];
    const req = (c, g, key) => { const o = {key, y:0}; ((chans[c] = chans[c] || {topU:[], botU:[], Z:[]})[g]).push(o); return o; };
    const mreq = (side, key) => { const o = {key, x:0}; margins[side].push(o); return o; };
    const zkey = (x1, x2) => x2 < x1 ? x1 : 2e5 - x1;
    const mL = 15, mR = 30 + mods * MOD + 15, sideOf = x => x < (mL + mR) / 2 ? 'L' : 'R';
    const items = rows.flat(), iga = items.find(it => it.role === 'iga'), spd = items.find(it => it.role === 'spd');
    const ids = items.filter(it => it.role === 'id');
    const poleCol = i => tri ? (i < 3 ? PHCOL[i] : 'azul') : (i === 0 ? 'marron' : 'azul');
    /* Tornillos de la pletina: encima de cada salida de la última fila y, los demás, en huecos libres. */
    const busy = [], screws = [];
    rows[last].forEach(it => { if (it.pia) { const b = bots(it); b.forEach(t => busy.push(t.x)); busy.push(it.lx + it.w / 2); } });
    if (spd && spd.row === last) { const pe = bots(spd).slice(-1)[0]; if (pe) busy.push(pe.x); }
    const pl0 = pletina.lx + 14, pl1 = pletina.lx + pletina.L - 14;
    /* Hueco libre más cercano a «want»: lejos de las salidas que bajan por delante y de otros tornillos. */
    const freeAt = want => {
      for (let dx = 0; dx <= pletina.L; dx += 1) for (const x of [want - dx, want + dx]) {
        if (x < pl0 || x > pl1) continue;
        if (busy.some(b => Math.abs(b - x) < 4.5) || screws.some(s => Math.abs(s - x) < 7)) continue;
        return x;
      }
      return null;
    };
    const screw = (want, exact) => { const x = exact ? want : freeAt(want); if (x == null) return null; screws.push(x); return {x, y:pletY + 0.4}; };
    /* Conexiones de la salida (abajo) de un aparato a la entrada (arriba) de otro. */
    const conns = [];
    const con = (a, ra, b, rb, col, src) => { if (a && b) conns.push({a, ra, b, rb, col, src}); };
    if (spd) { const t = tops(spd); bots(iga).forEach((a, i) => con(a, iga.row, t[i], spd.row, poleCol(i), iga)); }
    ids.forEach(id => { const t = tops(id); bots(iga).forEach((a, i) => con(a, iga.row, t[i], id.row, poleCol(i), iga)); });
    runs.forEach(run => {
      const id = ids.find(x => x.grp === run.grp); if (!id) return;
      const ob = bots(id), ph = tri ? run.grp % 3 : 0, t = tops(run.first);
      con(ob[ph], id.row, t[0], run.row, tri ? PHCOL[ph] : 'marron', id);
      con(ob[ob.length - 1], id.row, t[t.length - 1], run.row, 'azul', id);
    });
    /* Los puentes entre aparatos de la misma fila suben por la junta que hay a la derecha del aparato de salida. */
    const bySrc = new Map();
    conns.filter(c => c.ra === c.rb).forEach(c => { if (!bySrc.has(c.src)) bySrc.set(c.src, []); bySrc.get(c.src).push(c); });
    bySrc.forEach((list, src) => {
      list.sort((p, q) => (p.a.x - q.a.x) || (p.b.x - q.b.x));
      const k = list.length, seam = src.lx + src.w;
      list.forEach((c, j) => { c.rx = seam + ((k - 1) / 2 - j) * 2.3; });
    });
    conns.forEach(c => {
      const {a, b} = c;
      if (c.rb === c.ra) {
        const L1 = req(c.ra + 1, 'topU', Math.abs(c.rx - a.x)), L2 = req(c.ra, 'botU', Math.abs(b.x - c.rx));
        routes.push({col:c.col, f:() => [[a.x, a.y], [a.x, L1.y], [c.rx, L1.y], [c.rx, L2.y], [b.x, L2.y], [b.x, b.y]]});
      } else if (c.rb === c.ra + 1) {
        const L = req(c.rb, 'Z', zkey(a.x, b.x));
        routes.push({col:c.col, f:() => [[a.x, a.y], [a.x, L.y], [b.x, L.y], [b.x, b.y]]});
      } else if (c.rb > c.ra) {
        const side = sideOf((a.x + b.x) / 2), mx = side === 'L' ? mL : mR;
        const L1 = req(c.ra + 1, 'Z', zkey(a.x, mx)), M = mreq(side, (side === 'L' ? -b.x : b.x) - 5e5), L2 = req(c.rb, 'Z', zkey(mx, b.x));
        routes.push({col:c.col, f:() => [[a.x, a.y], [a.x, L1.y], [M.x, L1.y], [M.x, L2.y], [b.x, L2.y], [b.x, b.y]]});
      }
    });
    /* Derivación individual: fase y neutro bajan derechos al IGA; la tierra baja por el lado hasta la pletina. */
    const yIn = -geo.H / 2 - 16;
    tops(iga).forEach((t, i) => routes.push({col:poleCol(i), f:() => [[t.x, yIn], [t.x, t.y]]}));
    const sDI = screw(pletina.lx + 20);
    if (sDI) { const M = mreq('L', -9e5), L = req(F, 'Z', zkey(mL, sDI.x)); routes.push({col:'pe', f:() => [[M.x, yIn], [M.x, L.y], [sDI.x, L.y], [sDI.x, sDI.y]]}); }
    /* Tierra de la protección contra sobretensiones. */
    if (spd) {
      const pe = bots(spd).slice(-1)[0];
      if (pe && spd.row === last) { const s = screw(pe.x, true); routes.push({col:'pe', f:() => [[pe.x, pe.y], [s.x, s.y]]}); }
      else if (pe) {
        const side = sideOf(pe.x), mx = side === 'L' ? mL : mR, s = screw(side === 'L' ? pl0 : pl1);
        if (s) { const L1 = req(spd.row + 1, 'Z', zkey(pe.x, mx)), M = mreq(side, (side === 'L' ? -pe.x : pe.x) - 4e5), L2 = req(F, 'Z', zkey(mx, s.x)); routes.push({col:'pe', f:() => [[pe.x, pe.y], [pe.x, L1.y], [M.x, L1.y], [M.x, L2.y], [s.x, L2.y], [s.x, s.y]]}); }
      }
    }
    /* Salida de cada circuito por abajo: fase y neutro desde su magnetotérmico y tierra desde la pletina. */
    circs.forEach(c => {
      const it = c.it, b = bots(it), ph = tri ? c.grp % 3 : 0, colL = tri ? PHCOL[ph] : 'marron';
      if (b.length < 2) return;
      const [tl, tn] = [b[0], b[b.length - 1]];
      if (it.row === last) {
        const s = screw(it.lx + it.w / 2, true);
        routes.push({col:colL, f:() => [[tl.x, tl.y], [tl.x, exitY]]});
        routes.push({col:'azul', f:() => [[tn.x, tn.y], [tn.x, exitY]]});
        routes.push({col:'pe', f:() => [[s.x, s.y], [s.x, exitY]]});
        exits.push({name:c.name, sec:c.sec, x:s.x});
      } else {
        const side = sideOf(it.lx + it.w / 2), mx = side === 'L' ? mL : mR;
        const key = (R - it.row) * 1e4 + (side === 'L' ? -it.lx : it.lx);
        const ML = mreq(side, key + 0.1), MN = mreq(side, key + 0.2), MP = mreq(side, key + 0.3);
        const L1 = req(it.row + 1, 'Z', zkey(tl.x, mx)), L2 = req(it.row + 1, 'Z', zkey(tn.x, mx));
        const s = screw(side === 'L' ? pl0 : pl1), L3 = s ? req(F, 'botU', Math.abs(s.x - mx)) : null;
        routes.push({col:colL, f:() => [[tl.x, tl.y], [tl.x, L1.y], [ML.x, L1.y], [ML.x, exitY]]});
        routes.push({col:'azul', f:() => [[tn.x, tn.y], [tn.x, L2.y], [MN.x, L2.y], [MN.x, exitY]]});
        if (s) routes.push({col:'pe', f:() => [[s.x, s.y], [s.x, L3.y], [MP.x, L3.y], [MP.x, exitY]]});
        exits.push({name:c.name, sec:c.sec, side, M:[ML, MN, MP]});
      }
    });
    /* Carriles de cada hueco: los puentes pegados a su fila y los demás en medio. */
    let need = 0, minS = 2.6;
    Object.keys(chans).forEach(cs => {
      const c = +cs, ch = chans[c], y0 = yTop(c), y1 = yBot(c), H = y1 - y0;
      const n = ch.topU.length + ch.botU.length + ch.Z.length;
      if (c > 0) need = Math.max(need, (n + 1) * 2.6 + (pitch - H));
      const s = Math.max(0.6, Math.min(2.6, H / (n + 1)));
      ch.topU.sort((p, q) => p.key - q.key).forEach((o, k) => { o.y = y0 + (k + 0.8) * s; });
      ch.botU.sort((p, q) => p.key - q.key).forEach((o, k) => { o.y = y1 - (k + 0.8) * s; });
      const z0 = y0 + (ch.topU.length + 0.8) * s, z1 = y1 - (ch.botU.length + 0.8) * s, nz = ch.Z.length;
      const zs = nz > 1 ? Math.min(s * 1.25, (z1 - z0) / (nz - 1)) : 0, st = (z0 + z1) / 2 - zs * (nz - 1) / 2;
      ch.Z.sort((p, q) => p.key - q.key).forEach((o, k) => { o.y = st + k * zs; });
      minS = Math.min(minS, s, nz > 1 ? zs : 9);
    });
    ['L', 'R'].forEach(side => {
      const list = margins[side].sort((p, q) => p.key - q.key), sm = Math.max(0.6, Math.min(2.6, 12 / Math.max(1, list.length)));
      list.forEach((o, k) => { o.x = side === 'L' ? 26 - k * sm : 30 + mods * MOD + 4 + k * sm; });
      if (list.length) minS = Math.min(minS, sm);
    });
    exits.forEach(e => { if (e.M) e.x = (e.M[0].x + e.M[2].x) / 2; });
    const tor = screws.map(x => Math.round((x - pletina.lx) * 100) / 100).sort((a, b) => a - b).join('; ');
    return {need, minS, tor, exitY, exits, wires:routes.map(r => ({col:r.col, pts:r.f()}))};
  }

  /* Leyenda con lo que hay en el cuadro. */
  const legend = ['IGA  ·  Interruptor general automático ' + (cfg.iga || '40') + ' A, ' + (tri ? '4P' : '2P')];
  if (cfg.sob) legend.push('SPD  ·  Protección contra sobretensiones');
  groups.forEach((g, i) => {
    legend.push('ID' + (i + 1) + '  ·  Diferencial ' + (g.In || '40') + ' A, ' + sensTxt(g.sens || '30') + ', tipo ' + (g.clase || DIF_TIPO) + (tri ? '  ·  peine en L' + (i % 3 + 1) : ''));
    g.circ.forEach(c => legend.push('      ' + [String(c.c || '').trim() || '—', c.d, c.In ? 'PIA ' + c.In + ' A' : '', c.cable].filter(Boolean).join('  ·  ')));
  });
  if (plan2) {
    legend.push('');
    legend.push('Cables (ITC-BT-19)  ·  ' + (tri ? 'marrón L1, negro L2, gris L3' : 'marrón fase') + ', azul neutro, amarillo-verde tierra');
    legend.push('Cada circuito sale por abajo: fase y neutro de su PIA, tierra de la pletina');
  }
  const LS = 2.4, lw = Math.max(textW('Cuadro general de mando y protección', 3.2, true), ...legend.map(t => textW(t, LS, false))) + 2, lh = 3.2 * 1.25 + 2 + legend.length * LS * 1.25;
  /* Se busca la hoja y la escala en las que el cuadro y la leyenda caben sin pisar el cajetín.
     Escalas con tres decimales como mucho (1:3 = 0,333): así, al guardar y volver a abrir, los cables siguen en sus bornes. */
  const cands = [['a4', 'l', 0.5], ['a4', 'p', 0.5], ['a4', 'l', 0.4], ['a4', 'p', 0.4], ['a3', 'l', 0.5], ['a3', 'p', 0.5], ['a3', 'l', 0.4], ['a3', 'p', 0.4], ['a3', 'l', 0.333], ['a3', 'p', 0.333], ['a3', 'l', 0.25], ['a3', 'p', 0.25], ['a3', 'l', 0.2]];
  const hit = (a, b) => a[0] < b[2] + 3 && a[2] > b[0] - 3 && a[1] < b[3] + 3 && a[3] > b[1] - 3;
  const inTop = plan2 ? 18 : 0;
  /* Etiquetas de las salidas a una escala dada: cada una en la primera altura donde no pisa a otra. */
  const exitLabels = sc => {
    const fs = clamp(Math.round(4.4 * sc * 100) / 100, 1.2, 3.2), fs2 = clamp(Math.round(3.4 * sc * 100) / 100, 1, 2.6), lev = [], out = [];
    if (!plan2) return {fs, fs2, out, ext:0};
    plan2.exits.slice().sort((a, b) => a.x - b.x).forEach(e => {
      const cx = e.x * sc, t1 = e.name, t2 = e.sec, w1 = textW(t1, fs, true), w2 = t2 ? textW(t2, fs2, false) : 0, hw = Math.max(w1, w2) / 2;
      let k = lev.findIndex(r => cx - hw > r + 0.8); if (k < 0) { lev.push(0); k = lev.length - 1; }
      lev[k] = cx + hw;
      out.push({cx, t1, t2, w1, w2, k});
    });
    const lh = (fs + fs2) * 1.35;
    return {fs, fs2, out, lh, ext:(plan2.exitY - geoH2()) * sc + 1 + Math.max(1, lev.length) * lh};
  };
  const geoH2 = () => geo.H / 2;
  let plan = null;
  for (const [fmt, orient, sc] of cands) {
    const [W, H] = pageSize({fmt, orient}), cw = geo.W * sc, ch = geo.H * sc, X0 = 20, Y0 = 20 + inTop * sc;
    const cb = [W - 10 - Math.min(170, W - 20), H - 36, W - 10, H - 10], qb = [X0, Y0, X0 + cw, Y0 + ch + exitLabels(sc).ext];
    if (qb[2] > W - 12 || qb[3] > H - 12 || hit(qb, cb)) continue;
    const right = [qb[2] + 10, 20, qb[2] + 10 + lw, 20 + lh], below = [X0, qb[3] + 8, X0 + lw, qb[3] + 8 + lh];
    const ok = L => L[2] <= W - 12 && L[3] <= H - 12 && !hit(L, cb);
    const lb = ok(right) ? right : ok(below) ? below : null;
    if (!lb) continue;
    plan = {fmt, orient, sc, X0, Y0, lb}; break;
  }
  if (!plan) { plan = {fmt:'a3', orient:'l', sc:0.2, X0:20, Y0:20 + inTop * 0.2, lb:[20 + geo.W * 0.2 + 10, 20, 0, 0]}; d.warn = d.warn || 'El cuadro es muy grande: revisa que la leyenda no pise el cajetín.'; }
  const sc = plan.sc;
  d.page.fmt = plan.fmt; d.page.orient = plan.orient;
  d.info.escala = '1:' + String(Math.round(10 / sc) / 10).replace('.', ',');
  const els = d.els;
  const r2 = v => Math.round(v * 100) / 100;
  const put = (k, x, y, p) => { const e = {type:'sym', id:uid(), k, x:r2(x), y:r2(y), r:0, p}; if (sc !== 1) e.sc = sc; els.push(e); return e; };
  const cq = put('d2cuadro', plan.X0, plan.Y0 + geo.H * sc / 2, cp);
  const lf = exitLabels(sc), labs = lf.out.map(l => Object.assign(l, {cx:cq.x + l.cx, y:cq.y + ((plan2 ? plan2.exitY : 0) * sc) + 1 + l.k * (lf.lh || 0)}));
  const SX = lx => cq.x + lx * sc, SY = ly => cq.y + ly * sc, AXs = r => SY(geo.axes[Math.min(r, geo.axes.length - 1)] + (r >= geo.axes.length ? (r - geo.axes.length + 1) * geo.paso : 0));
  rows.forEach((row, i) => {
    const ay = AXs(i);
    let x = 0, used = 0;
    row.forEach(it => { put(it.k, SX(it.lx), ay, it.p); x = it.lx + it.w; used += it.m; });
    if (tapa && used < mods) put('d2tapa', SX(x), ay, Object.assign(defaults('d2tapa'), {mods:String(mods - used)}));
  });
  if (!tapa) runs.forEach(run => put('d2peine', SX(run.lx), AXs(run.row) - 33 * sc, Object.assign(defaults('d2peine'), {polos:'1P+N', mods:String(run.m)})));
  if (!tapa) put('d2pletina', SX(plan2 ? pletina.lx : geo.x0), cq.y + (geo.H / 2 - (plan2 ? 16 : 30)) * sc, pletina.p);
  if (plan2) {
    /* Cada extremo de cable queda justo en el tornillo de su borne. */
    const TS = els.filter(e => e.type === 'sym').flatMap(e => symTerms(e));
    const cw = Math.max(0.15, r2(clamp(0.75 * plan2.minS, 0.6, 2.2) * sc));
    plan2.wires.forEach(w => {
      let pts = w.pts.map(q => [Math.round(SX(q[0]) * 1000) / 1000, Math.round(SY(q[1]) * 1000) / 1000]);
      [0, pts.length - 1].forEach(i => { const q = pts[i], t = TS.find(t => Math.abs(t.x - q[0]) < 0.05 && Math.abs(t.y - q[1]) < 0.05); if (t) pts[i] = [t.x, t.y]; });
      pts = simplify(pts);
      if (pts.length >= 2) els.push({type:'wire', id:uid(), pts, k:'cable', n:'', txt:'', col:w.col, cw});
    });
    /* Nombre y sección de cada salida, debajo del cuadro; si están muy juntas, en varias alturas sin pisarse. */
    labs.forEach(l => {
      els.push({type:'text', id:uid(), x:r2(l.cx - l.w1 / 2), y:r2(l.y), s:l.t1, size:lf.fs, b:true});
      if (l.t2) els.push({type:'text', id:uid(), x:r2(l.cx - l.w2 / 2), y:r2(l.y + lf.fs * 1.2), s:l.t2, size:lf.fs2, b:false});
    });
  }
  const lb = plan.lb;
  els.push({type:'text', id:uid(), x:lb[0], y:lb[1], s:'Cuadro general de mando y protección', size:3.2, b:true});
  els.push({type:'text', id:uid(), x:lb[0], y:lb[1] + 3.2 * 1.25 + 2, s:legend.join('\n'), size:LS, b:false});
  return d;
}
/* Sección de la salida a partir del cable del circuito («2×2,5+T mm²» → «2,5 mm²»). */
function secTxt(cable){
  const m = /[x×]\s*([\d]+(?:[.,]\d+)?)/i.exec(String(cable || ''));
  return m ? m[1].replace('.', ',') + ' mm²' : '';
}
function generate(cfg){
  const d = newDoc(cfg.name || 'Vivienda');
  d.info.titulo = cfg.name || '';
  const els = d.els, P = 25;
  const Y = {red:20, iga:50, bus:65, id:80, gbus:95, pia:110, out:135};
  const tri = !!cfg.tri;
  const sym = (k, x, y, p) => { const e = {type:'sym', id:uid(), k, x, y, r:0, p:Object.assign(defaults(k), p || {})}; els.push(e); return e; };
  const wire = (pts, txt) => { els.push({type:'wire', id:uid(), pts, k:'linea', n:'', txt:txt || ''}); };
  const groups = cfg.grupos.length ? cfg.grupos : [{In:'40', sens:'30', clase:DIF_TIPO, circ:[]}];
  let x = 40, sx = null;
  if (cfg.sob) { sx = x; x += 30; }
  const gx = groups.map(g => { const at = x; x += Math.max(1, g.circ.length) * P + 10; return at; });
  const lastCx = groups.reduce((m, g, i) => Math.max(m, gx[i] + Math.max(0, g.circ.length - 1) * P), gx[0]);
  const needW = lastCx + 45;
  d.page.fmt = needW <= 297 ? 'a4' : 'a3';
  if (needW > 420) setTimeout(() => toast('Hay tantos circuitos que el cuadro se sale de la hoja A3. Muévelo o repártelo en dos esquemas.', 7000), 3800);
  const ix = gx[0];
  sym('red', ix, Y.red, {tension: tri ? '400/230 V ~ 50 Hz' : '230 V ~ 50 Hz', sistema: tri ? '3L+N+PE' : 'L+N+PE'});
  wire([[ix, Y.red + 10], [ix, Y.iga - 10]], cfg.di || '');
  const left = (sx != null ? sx : ix) - 14;
  els.unshift({type:'frame', id:uid(), x:left, y:38, w:snapG(lastCx + 22 - left), h:85, s:'CGMP', dash:true});
  sym('iga', ix, Y.iga, {tipo:'IGA', In:cfg.iga || '40', polos: tri ? '4P' : '2P', curva:'C'});
  const busL = Math.min(sx != null ? sx : ix, ix), busR = gx[gx.length - 1];
  if (busR > busL) { wire([[ix, Y.iga + 10], [ix, Y.bus]]); wire([[busL, Y.bus], [busR, Y.bus]]); }
  if (sx != null) { wire([[sx, Y.bus], [sx, Y.id - 10]]); sym('sobret', sx, Y.id, {tipo:'Sobretensiones'}); }
  groups.forEach((g, i) => {
    const X = gx[i];
    if (busR > busL) wire([[X, Y.bus], [X, Y.id - 10]]); else wire([[ix, Y.iga + 10], [X, Y.id - 10]]);
    sym('dif', X, Y.id, {In:g.In || '40', sens:g.sens || '30', clase:g.clase || DIF_TIPO, polos: tri ? '4P' : '2P'});
    const n = g.circ.length; if (!n) return;
    const cx = g.circ.map((_, j) => X + j * P);
    if (n > 1) { wire([[X, Y.id + 10], [X, Y.gbus]]); wire([[cx[0], Y.gbus], [cx[n - 1], Y.gbus]]); g.circ.forEach((c, j) => wire([[cx[j], Y.gbus], [cx[j], Y.pia - 10]]));
    } else wire([[X, Y.id + 10], [X, Y.pia - 10]]);
    g.circ.forEach((c, j) => {
      sym('pia', cx[j], Y.pia, {In:c.In || '', curva:c.curva || 'C', polos:c.polos || '1P+N', tipo:''});
      wire([[cx[j], Y.pia + 10], [cx[j], Y.out - 10]]);
      const sp0 = {circ: c.c === 'Otro' ? '' : String(c.c || '').trim(), desc:c.d || '', cable:c.cable || '', pot:c.pot || '', extra:''};
      if (c.fase) sp0.fase = c.fase;
      sym('salida', cx[j], Y.out, sp0);
    });
  });
  return d;
}

