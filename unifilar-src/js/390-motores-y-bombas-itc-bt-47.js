/* =============================== Motores y bombas (ITC-BT-47) =============================== */
const MOTK = [0.25, 0.37, 0.55, 0.75, 1.1, 1.5, 2.2, 3, 4, 5.5, 7.5, 11, 15, 18.5, 22, 30, 37, 45, 55, 75];
/* Intensidad a plena carga orientativa (motor de 4 polos): manda la placa del motor. */
const MOT_I3 = {0.25:0.8, 0.37:1.1, 0.55:1.5, 0.75:2, 1.1:2.7, 1.5:3.5, 2.2:5, 3:6.6, 4:8.5, 5.5:11.5, 7.5:15.5, 11:22, 15:29, 18.5:35, 22:42, 30:57, 37:69, 45:81, 55:100, 75:135};
const MOT_I1 = {0.25:2, 0.37:2.8, 0.55:3.9, 0.75:5, 1.1:7, 1.5:9.5, 2.2:14, 3:18};
const motCos = kW => kW < 1 ? 0.75 : kW < 4 ? 0.81 : kW < 15 ? 0.85 : 0.86;
function motIn(kW, tri){
  const t = tri ? MOT_I3 : MOT_I1; if (t[kW] != null) return t[kW];
  const eta = kW < 1 ? 0.7 : kW < 7.5 ? 0.82 : 0.9;
  return kW * 1000 / ((tri ? Math.sqrt(3) * 400 : 230) * motCos(kW) * eta);
}
const GM_R = [[0.1, 0.16], [0.16, 0.25], [0.25, 0.4], [0.4, 0.63], [0.63, 1], [1, 1.6], [1.6, 2.5], [2.5, 4], [4, 6.3], [6, 10], [9, 14], [13, 18], [17, 23], [20, 25], [24, 32], [30, 40], [37, 50], [48, 65], [56, 80], [70, 100], [90, 125], [110, 150]];
const TER_R = [[0.1, 0.16], [0.16, 0.25], [0.25, 0.4], [0.4, 0.63], [0.63, 1], [1, 1.7], [1.6, 2.5], [2.5, 4], [4, 6], [5.5, 8], [7, 10], [9, 13], [12, 18], [16, 24], [23, 32], [30, 38], [37, 50], [48, 65], [55, 70], [63, 80], [80, 104], [95, 120], [110, 140]];
const KM_AC3 = [9, 12, 18, 25, 32, 38, 50, 65, 80, 95, 115, 150, 185, 225];
const PIA_STD = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125];
const FUS_AM = [2, 4, 6, 8, 10, 12, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160];
const DIF_STD = [25, 40, 63, 80, 100, 125];
/* El rango donde cae la intensidad, sin dejarla pegada al tope */
const rangoDe = (R, I) => R.find(r => I >= r[0] && I <= r[1] * 0.92) || R.find(r => I >= r[0] && I <= r[1]) || R[R.length - 1];
const rangoTxt = r => fmt2(r[0]) + '–' + fmt2(r[1]) + ' A';
const kmDe = I => KM_AC3.find(v => v >= I) || KM_AC3[KM_AC3.length - 1];
/* prot: gm guardamotor · pia magnetotérmico curva D · fus fusibles aM; ter: relé térmico aparte; arr: dir, inv, yd, soft, vf, none;
   mando: tipo de circuito de mando; carga: símbolo del receptor; tri: true / false / null (se elige) */
const MOT_PRE = {
  dir:{grp:'Motores', lab:'Arranque directo con guardamotor', prot:'gm', arr:'dir', mando:'dir', carga:'motor', tri:null, name:'Motor · arranque directo'},
  dirT:{grp:'Motores', lab:'Arranque directo con magnetotérmico, contactor y relé térmico', prot:'pia', ter:true, arr:'dir', mando:'dir', carga:'motor', tri:null, name:'Motor · arranque directo con térmico'},
  dirF:{grp:'Motores', lab:'Arranque directo con fusibles aM, contactor y relé térmico', prot:'fus', ter:true, arr:'dir', mando:'dir', carga:'motor', tri:true, name:'Motor · arranque directo con fusibles'},
  inv:{grp:'Motores', lab:'Inversión de giro', prot:'gm', arr:'inv', mando:'inv', carga:'motor', tri:true, name:'Motor · inversión de giro'},
  yd:{grp:'Motores', lab:'Arranque estrella-triángulo', prot:'pia', ter:true, arr:'yd', mando:'yd', carga:'motor', tri:true, kw:11, name:'Motor · estrella-triángulo'},
  soft:{grp:'Motores', lab:'Arrancador suave', prot:'pia', arr:'soft', mando:'dir', carga:'motor', tri:true, kw:15, name:'Motor · arrancador suave'},
  vf:{grp:'Motores', lab:'Variador de frecuencia', prot:'pia', arr:'vf', mando:'vf', carga:'motor', tri:null, kw:5.5, name:'Motor · variador de frecuencia'},
  mono:{grp:'Motores', lab:'Motor monofásico con condensador', prot:'gm', arr:'dir', mando:'dir', carga:'motor', tri:false, kw:1.1, name:'Motor monofásico'},
  comp:{grp:'Motores', lab:'Compresor con presostato', prot:'gm', arr:'dir', mando:'comp', carga:'motor', tri:null, kw:2.2, cargaN:'Compresor', name:'Compresor'},
  ach:{grp:'Bombas', lab:'Bomba de achique con boya', prot:'gm', arr:'dir', mando:'boya', carga:'bomba', tri:null, kw:1.1, cargaN:'Bomba de achique', name:'Bomba de achique'},
  gp:{grp:'Bombas', lab:'Grupo de presión con presostato', prot:'gm', arr:'dir', mando:'pres', carga:'bomba', tri:null, kw:1.5, cargaN:'Bomba del grupo de presión', name:'Grupo de presión'},
  gp2:{grp:'Bombas', lab:'Grupo de presión con dos bombas (principal y de apoyo)', prot:'gm', arr:'dir', mando:'pres2', carga:'bomba', tri:null, kw:2.2, dos:true, cargaN:'Bomba', name:'Grupo de presión con dos bombas'},
  pisc:{grp:'Bombas', lab:'Depuradora de piscina con reloj (ITC-BT-31)', prot:'gm', arr:'dir', mando:'reloj', carga:'bomba', tri:false, kw:0.75, focos:true, cargaN:'Depuradora', name:'Depuradora de piscina'},
  pozo:{grp:'Bombas', lab:'Bomba sumergible de pozo', prot:'gm', arr:'dir', mando:'pozo', carga:'bomba', tri:null, kw:1.5, cargaN:'Bomba sumergible', name:'Bomba de pozo'},
  acs:{grp:'Bombas', lab:'Bomba de recirculación de ACS con reloj', prot:'pia', arr:'none', mando:'', carga:'bomba', tri:false, kw:0.25, horario:'Horario', cargaN:'Recirculación ACS', name:'Recirculación de ACS'},
  ext:{grp:'Ventilación', lab:'Extractor o ventilador con reloj', prot:'pia', arr:'none', mando:'', carga:'ventilador', tri:false, kw:0.37, horario:'Minutero', cargaN:'Extractor', name:'Extractor'}
};
let MG = null;
function motReset(key){
  const k = Object.prototype.hasOwnProperty.call(MOT_PRE, key) ? key : 'dir', P = MOT_PRE[k], old = MG || {};
  const tri = P.tri == null ? (old.tri != null ? old.tri : P.grp === 'Motores') : P.tri;
  let kw = P.kw || (old.preset && MOT_PRE[old.preset] && !MOT_PRE[old.preset].kw ? old.kw : 4);
  if (!tri && kw > 3) kw = 3;
  MG = {preset:k, name:P.name, kw, tri, inMan:'', L:old.L != null ? old.L : 20, met:old.met || 'B1', ins:old.ins || 'PVC', sens:old.sens || '30', mando:old.mando != null ? old.mando : true, focos:true,
    uso:P.grp === 'Motores' ? 'ind' : 'viv'};
}
/* Aparatos y cable de un motor, con los avisos de la ITC-BT-47 */
function motCalc(M){
  const P = MOT_PRE[M.preset], tri = P.tri == null ? !!M.tri : P.tri;
  const kw = MOTK.includes(+M.kw) ? +M.kw : 4, cosf = motCos(kw);
  const man = parseFloat(String(M.inMan == null ? '' : M.inMan).replace(',', '.'));
  const In = isFinite(man) && man > 0 && man < 2000 ? man : motIn(kw, tri);
  const L = isFinite(+M.L) ? clamp(+M.L, 0, 500) : 0;
  const r = {P, tri, kw, In, cosf, L, warn:[], info:[], nc:tri ? 3 : 2};
  const Iv = P.arr === 'yd' ? In / Math.sqrt(3) : In;           /* lo que pasa por KM1, KM2 y el térmico en estrella-triángulo */
  if (P.prot === 'gm') r.gm = rangoDe(GM_R, In);
  if (P.prot === 'pia') r.piaA = PIA_STD.find(v => v >= In * (P.arr === 'none' ? 1 : 1.05)) || PIA_STD[PIA_STD.length - 1];
  if (P.prot === 'fus') r.fus = FUS_AM.find(v => v >= In) || FUS_AM[FUS_AM.length - 1];
  if (P.ter) r.ter = rangoDe(TER_R, Iv);
  if (P.arr !== 'none' && P.arr !== 'vf') { r.km1 = kmDe(Iv); if (P.arr === 'yd') r.km3 = kmDe(In / 3); }
  const nm = P.dos ? 2 : 1;
  r.difA = DIF_STD.find(v => v >= In * nm + (P.focos && M.focos ? 10 : 0) && (!r.piaA || v >= r.piaA)) || 125;
  r.difClase = P.arr === 'vf' ? (tri ? 'B' : 'F') : 'A';
  r.sens = P.mando === 'reloj' || P.focos ? '30' : String(M.sens || '30');
  /* Cable al motor: Iz ≥ 125 % de la intensidad a plena carga (ITC-BT-47, 3.1), Iz ≥ la protección que lo cubre y
     caída ≤ 5 % (ITC-BT-19). En estrella-triángulo van dos mangueras al motor, cada una con In/√3. */
  const Ib = 1.25 * Iv;
  r.dumax = M.uso === 'viv' ? 3 : 5;
  r.cab = CAB.elegir({Ib, In:r.piaA && P.arr !== 'yd' ? r.piaA : r.fus && P.arr !== 'yd' ? r.fus : 0, I:Iv, L, tri, cosf, met:M.met, ins:M.ins, min:2.5, dumax:r.dumax});
  r.Ib = Ib;
  if (P.dos) { r.Ibl = 1.25 * In + In; r.cabL = CAB.elegir({Ib:r.Ibl, I:2 * In, L:0, tri, cosf, met:M.met, ins:M.ins, min:2.5}); }
  if (!r.cab) r.warn.push('Con esa longitud no sale ninguna sección de la tabla: acorta la línea o pon el cuadro más cerca del motor.');
  /* Arranque (ITC-BT-47, apartado 6, tabla 1): relación máxima entre la intensidad de arranque y la de plena carga */
  const lim = kw <= 0.75 ? null : kw <= 1.5 ? 4.5 : kw <= 5 ? 3 : kw <= 15 ? 2 : 1.5;
  const ratio = {dir:7, inv:7, yd:2.3, soft:3, vf:1.5, none:7}[P.arr];
  r.lim = lim; r.ratio = ratio;
  if (lim && ratio > lim) {
    r.warn.push(P.arr === 'yd' || P.arr === 'soft'
      ? `Con ${P.arr === 'yd' ? 'estrella-triángulo' : 'arrancador suave'} la punta de arranque queda en unas ${fmt1(ratio)} veces la nominal, y para ${fmt1(kw)} kW la tabla 1 de la ITC-BT-47 pide ${fmt1(lim)} como máximo: si va a la red de distribución, la distribuidora debe aceptarlo; un variador la deja en ${fmt1(1.5)}.`
      : `El arranque directo da una punta de 6 a 8 veces la nominal, y para ${fmt1(kw)} kW la tabla 1 de la ITC-BT-47 pide ${fmt1(lim)} como máximo: vale si la distribuidora lo acepta (es lo habitual en motores pequeños); si no, estrella-triángulo, arrancador suave o variador.`);
  }
  if (P.arr === 'yd' && kw < 4) r.info.push('Para motores tan pequeños, el estrella-triángulo no compensa: el arranque directo o un arrancador suave son lo normal.');
  if (!tri && kw > 3) r.warn.push('Un motor monofásico de más de 3 kW es raro: comprueba la placa o usa uno trifásico.');
  if (P.arr === 'vf') r.info.push(tri ? 'Variador trifásico: diferencial tipo B (las fugas pueden llevar continua) y cable al motor apantallado.' : 'Variador monofásico: diferencial tipo F (o B) y cable al motor apantallado.');
  return r;
}
function motGenerate(M){
  const R = motCalc(M), P = R.P, tri = R.tri;
  const name = String(M.name || P.name).trim().slice(0, 120) || P.name;
  const d = newDoc(name); d.page.fmt = 'a3'; d.info.titulo = name;
  const D = esqDraw(d), X = 50;
  const potT = fmt2(R.kw) + ' kW';
  const cabT = R.cab ? (P.arr === 'yd' ? '2 × ' + CAB.txt(R.cab.s, 3) : CAB.txt(R.cab.s, R.nc)) + ' · ' + fmt1(R.L) + ' m' : '';
  const dif = {In:String(R.difA), sens:R.sens, clase:R.difClase, polos:tri ? '4P' : '2P'};
  const prot = (q, km, t, carga, i) => {
    const out = [];
    if (P.prot === 'gm') out.push({k:'guardamotor', p:{ref:'Q' + (i + 1), In:rangoTxt(R.gm) + ' · a ' + fmt2(R.In) + ' A', polos:tri ? '3P' : '2P'}});
    if (P.prot === 'pia') out.push({k:'pia', p:{ref:'Q' + (i + 1), In:String(R.piaA), curva:P.arr === 'none' ? 'C' : 'D', polos:tri ? '3P' : '1P+N'}});
    if (P.prot === 'fus') out.push({k:'fusible', p:{ref:'F1', In:String(R.fus), tipo:'aM'}});
    if (P.horario) out.push({k:'horario', p:{ref:'KT1', tipo:P.horario}});
    if (km) out.push({k:'contactor', p:{ref:km, In:R.km1 + ' A AC-3', bobina:'230', polos:tri ? '3P' : '2P'}});
    if (t) out.push({k:'termico', p:{ref:'F2', In:rangoTxt(R.ter) + ' · a ' + fmt2(P.arr === 'yd' ? R.In / Math.sqrt(3) : R.In) + ' A'}});
    return out;
  };
  const cargaP = (i, nom) => Object.assign({ref:P.carga === 'motor' ? 'M' + (i + 1) : P.carga === 'bomba' ? 'M' + (i + 1) : 'M' + (i + 1), pot:potT}, P.carga === 'motor' ? {fases:tri ? '3~' : '1~'} : {});
  D.S('red', X, 22, {nombre:'Llegada del cuadro general', tension:tri ? '400/230 V ~ 50 Hz' : '230 V ~ 50 Hz', sistema:tri ? '3L+N+PE' : 'L+N+PE'});
  let y = D.chain(X, 32, [{k:'dif', p:dif, gap:10, w:P.dos && R.cabL ? CAB.txt(R.cabL.s, R.nc) : ''}]);
  const fTop = 40; let fRight = X + 30, fBot = y;
  const km = P.arr === 'none' || P.arr === 'vf' ? '' : 'KM1';
  if (P.dos) {
    const xs = [X, X + 44]; y = D.drop(X, y, 6); D.bus(y, xs);
    const ybs = xs.map((x, i) => D.chain(x, y, prot(null, 'KM' + (i + 1), P.ter, null, i)));
    fBot = Math.max(...ybs); fRight = xs[1] + 30;
    xs.forEach((x, i) => D.chain(x, ybs[i], [{k:P.carga, p:Object.assign(cargaP(i), {ref:'M' + (i + 1)}), w:cabT, gap:18}]));
  } else if (P.focos && M.focos) {
    const xs = [X, X + 44]; y = D.drop(X, y, 6); D.bus(y, xs);
    const yb = D.chain(X, y, prot(null, km, P.ter, null, 0));
    const yf = D.chain(xs[1], y, [{k:'pia', p:{ref:'Q2', In:'10', curva:'C', polos:'1P+N'}}, {k:'trafoseg', p:{ref:'T1', pot:'', rel:'230/12 V'}}]);
    fBot = Math.max(yb, yf); fRight = xs[1] + 30;
    D.chain(X, yb, [{k:P.carga, p:cargaP(0), w:cabT, gap:18}]);
    D.chain(xs[1], yf, [{k:'carga', p:{sigla:'12 V', nombre:'Focos del vaso (MBTS)', pot:''}, w:'2×2,5 mm²', gap:18}]);
  } else if (P.arr === 'inv') {
    y = D.chain(X, y, prot(null, null, false, null, 0));
    const xs = [X, X + 34]; y = D.drop(X, y, 5); D.bus(y, xs);
    const ya = D.chain(X, y, [{k:'contactor', p:{ref:'KM1', In:R.km1 + ' A AC-3', bobina:'230', polos:'3P'}}]);
    const yb2 = D.chain(xs[1], y, [{k:'contactor', p:{ref:'KM2', In:R.km1 + ' A AC-3 · cambia L1-L3', bobina:'230', polos:'3P'}}]);
    const yj = Math.max(ya, yb2) + 5; D.W([[X, ya], [X, yj]]); D.W([[xs[1], yb2], [xs[1], yj], [X, yj]]);
    fBot = yj + 2; fRight = xs[1] + 34;
    D.chain(X, yj, [{k:'motor', p:cargaP(0), w:cabT, gap:18}]);
  } else {
    const items = prot(null, km, P.ter, null, 0);
    if (P.arr === 'yd') items.push({k:'estrella', p:{ref:'KM2 Δ / KM3 Y', pot:R.km1 + ' A / ' + R.km3 + ' A AC-3'}});
    if (P.arr === 'soft') items.push({k:'arrsuave', p:{ref:'A1', pot:potT}});
    if (P.arr === 'vf') items.push({k:'variador', p:{ref:'U1', pot:potT}});
    y = D.chain(X, y, items); fBot = y;
    D.chain(X, y, [{k:P.carga, p:cargaP(0), w:cabT + (P.arr === 'vf' ? ' · apantallado' : ''), gap:18}]);
  }
  D.F(X - 14, fTop, fRight, fBot + 4, P.carga === 'bomba' ? (P.dos ? 'Cuadro de las bombas' : 'Cuadro de la bomba') : P.carga === 'ventilador' ? 'Cuadro del extractor' : 'Cuadro del motor', X);
  /* Circuito de mando */
  if (M.mando && P.mando) {
    const ref = (k, ref, nombre, extra) => Object.assign({k, p:Object.assign({ref, nombre}, extra || {})});
    const S0 = ref('seta', 'S0', 'Emergencia'), S1 = ref('pulNC', 'S1', 'Paro');
    const F2 = P.ter ? [ref('cNC', 'F2', '95-96')] : [];
    const coil = (r, n) => ({end:{k:'bobina', p:{ref:r, nombre:n || '', tension:'230'}}});
    const pil = (r, col, n, c) => [ref('cNA', r, c || '23-24'), {end:{k:'piloto', p:{ref:'H' + n, color:col, nombre:''}}}];
    const hold = (km, s, txt) => ({par:[[ref('pulNA', s, txt || 'Marcha')], [ref('cNA', km, '13-14')]]});
    const auto = (...xs) => [ref('selector', 'S1', 'Automático')].concat(xs);
    let rungs = [];
    if (P.mando === 'dir') rungs = [[S0, S1, hold('KM1', 'S2')].concat(F2, [coil('KM1')]), pil('KM1', 'verde', 1)];
    if (P.mando === 'inv') rungs = [[S0, S1].concat(F2, [{bus:[[hold('KM1', 'S2', 'Derecha'), ref('cNC', 'KM2', '21-22'), coil('KM1', 'Derecha')], [hold('KM2', 'S3', 'Izquierda'), ref('cNC', 'KM1', '21-22'), coil('KM2', 'Izquierda')]]}]), pil('KM1', 'verde', 1), pil('KM2', 'verde', 2)];
    if (P.mando === 'yd') rungs = [[S0, S1, hold('KM1', 'S2')].concat(F2, [{bus:[[coil('KM1', 'Línea')], [{end:{k:'bobinaT', p:{ref:'KT1', tiempo:'5', modo:'A la conexión'}}}], [ref('ctNC', 'KT1', '55-56'), ref('cNC', 'KM2', '21-22'), coil('KM3', 'Estrella')], [ref('ctNA', 'KT1', '67-68'), ref('cNC', 'KM3', '21-22'), coil('KM2', 'Triángulo')]]}]), pil('KM2', 'verde', 1)];
    if (P.mando === 'vf') rungs = [[S0, S1, hold('KA1', 'S2'), coil('KA1', 'Marcha del variador')], [ref('cNA', 'KA1', '13-14 → DI1 del variador'), {end:{k:'piloto', p:{ref:'H1', color:'verde', nombre:''}}}]];
    if (P.mando === 'comp') rungs = [[S0].concat(auto(ref('presostato', 'B1', 'Presostato del calderín')), [coil('KM1')]), pil('KM1', 'verde', 1)];
    if (P.mando === 'boya') rungs = [[{par:[auto(ref('flotador', 'B1', 'Boya: nivel alto')), [ref('pulNA', 'S2', 'Marcha manual')]]}, coil('KM1')], pil('KM1', 'verde', 1), [ref('flotador', 'B2', 'Boya: nivel máximo'), {end:{k:'piloto', p:{ref:'H2', color:'rojo', nombre:''}}}]];
    if (P.mando === 'pres') rungs = [auto(ref('flotador', 'B1', 'Nivel mínimo del aljibe'), ref('presostato', 'B2', 'Presostato (baja presión)'), coil('KM1')), pil('KM1', 'verde', 1)];
    if (P.mando === 'pres2') rungs = [auto(ref('flotador', 'B1', 'Nivel mínimo del aljibe'), {bus:[[ref('presostato', 'B2', 'Presostato bomba 1'), coil('KM1', 'Bomba 1')], [ref('presostato', 'B3', 'Presostato apoyo (más bajo)'), coil('KM2', 'Bomba 2')]]}), pil('KM1', 'verde', 1), pil('KM2', 'verde', 2)];
    if (P.mando === 'reloj') rungs = [[{par:[[ref('selector', 'S1', 'Manual')], [ref('selector', 'S2', 'Automático'), {k:'horario', p:{ref:'KT1', tipo:'Horario'}}]]}].concat(F2, [coil('KM1')]), pil('KM1', 'verde', 1)];
    if (P.mando === 'pozo') rungs = [auto(ref('flotador', 'B1', 'Nivel del pozo (marcha en seco)'), ref('flotador', 'B2', 'Depósito: pide agua'), coil('KM1')), pil('KM1', 'verde', 1)];
    if (rungs.length) esqMando(D, Math.max(fRight + 50, 170), 62, rungs);
  }
  esqNotas(D, motNotas(M, R));
  return d;
}
function motNotas(M, R){
  const P = R.P, out = [];
  out.push(`${P.carga === 'bomba' ? (P.dos ? 'Cada bomba' : 'Bomba') : P.carga === 'ventilador' ? 'Extractor' : 'Motor'} de ${fmt2(R.kw)} kW a ${R.tri ? '400 V trifásico' : '230 V monofásico'}: intensidad a plena carga ${fmt2(R.In)} A${M.inMan ? ' (de la placa)' : ' (orientativa: pon la de la placa)'}.`);
  if (R.cab) out.push(`Cable al ${P.carga === 'bomba' ? 'equipo' : 'motor'} para el 125 % de esa intensidad (ITC-BT-47, 3.1): ${fmt2(R.Ib)} A → ${fmtN(R.cab.s)} mm² (Iz ${fmt1(R.cab.iz)} A, ${CAB.metLab(M.met)}); caída ${fmt2(R.cab.du)} % (≤ ${R.dumax} %, ITC-BT-19).`);
  const hold = ['dir', 'inv', 'yd', 'vf'].includes(P.mando) && M.mando;
  out.push('Protección contra cortocircuitos y sobrecargas en todas las fases, también la falta de una fase (ITC-BT-47, 4)'
    + (hold ? '; el contactor con realimentación evita que arranque solo al volver la tensión (5).' : P.mando && M.mando ? '; con el mando automático vuelve a arrancar solo al volver la tensión: que eso no pueda ser peligroso (5).' : '.'));
  if (R.lim) out.push(`Arranque: tabla 1 de la ITC-BT-47, ${fmt1(R.lim)} veces la nominal como máximo para ${fmt1(R.kw)} kW (si va a la red de distribución, la distribuidora puede aceptar más).`);
  if (P.focos) out.push('Piscina (ITC-BT-31): diferencial de 30 mA; los focos del vaso a 12 V (MBTS) con el transformador fuera de los volúmenes 0, 1 y 2.');
  if (P.arr === 'vf') out.push(R.tri ? 'Variador: diferencial tipo B y cable apantallado al motor.' : 'Variador: diferencial tipo F (o B) y cable apantallado al motor.');
  return out;
}

