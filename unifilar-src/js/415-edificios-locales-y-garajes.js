/* =============================== Edificios, locales y garajes ===============================
   · Previsión de cargas de un edificio (ITC-BT-10): viviendas por la media de sus potencias y el coeficiente de
     simultaneidad de la tabla 1 (con tarifa nocturna, el número de viviendas), servicios generales sin simultaneidad,
     locales y oficinas a 100 W/m² con un mínimo de 3450 W cada uno, garaje a 10 W/m² (ventilación natural) o 20 W/m²
     (forzada) con un mínimo de 3450 W, y recarga del vehículo eléctrico: 3680 W por el 10 % de las plazas, por 0,3
     con SPL en los esquemas colectivos (ITC-BT-52, 4.1) y por 1 en los demás casos.
   · Línea general de alimentación (ITC-BT-14): cobre 0,6/1 kV no propagador del incendio, mínimo 10 mm², caída
     ≤ 0,5 % con los contadores totalmente concentrados y ≤ 1 % con concentración parcial; neutro y tubo de la tabla 1.
     Fusibles de la CGP con Ib ≤ In e I2 = 1,6·In ≤ 1,45·Iz. Interruptor general de maniobra de 160 A hasta 90 kW y
     de 250 A hasta 150 kW (ITC-BT-16, 3). Derivaciones individuales con un mínimo de 6 mm² y caída ≤ 1 % (contadores
     totalmente concentrados) o ≤ 0,5 % (concentración parcial) (ITC-BT-15).
   · Cuadro de un local comercial, una oficina o un garaje colectivo, con lo que pide la ITC-BT-28 cuando el local es
     de pública concurrencia: ocupación de 1 persona por cada 0,8 m² útiles, alumbrado repartido para que un circuito
     no deje sin luz más de la tercera parte de las lámparas, alumbrado de emergencia y cables no propagadores. */
const BL_PRE = {
  edif:{grp:'Edificio', lab:'Previsión de cargas y línea general', name:'Edificio · instalación de enlace'},
  loc:{grp:'Cuadro', lab:'Local comercial', name:'Local comercial'},
  ofi:{grp:'Cuadro', lab:'Oficina', name:'Oficina', ofi:true},
  gar:{grp:'Cuadro', lab:'Garaje colectivo', name:'Garaje colectivo', gar:true}
};
const BL_COEF = [0, 1, 2, 3, 3.8, 4.6, 5.4, 6.2, 7, 7.8, 8.5, 9.2, 9.9, 10.6, 11.3, 11.9, 12.5, 13.1, 13.7, 14.3, 14.8, 15.3];
/* ITC-BT-10, tabla 1 (más de 21 viviendas: 15,3 + (n − 21)·0,5); con tarifa nocturna, el número de viviendas */
const blCoef = (n, noct) => n <= 0 ? 0 : noct ? n : n <= 21 ? BL_COEF[n] : 15.3 + (n - 21) * 0.5;
/* ITC-BT-14, tabla 1: sección de fase → [neutro, diámetro exterior del tubo] */
const LGA_T1 = {10:[10, 75], 16:[10, 75], 25:[16, 110], 35:[16, 110], 50:[25, 125], 70:[35, 140], 95:[50, 140], 120:[70, 160], 150:[70, 160], 185:[95, 180], 240:[120, 200]};
const FUS_CGP = [63, 80, 100, 125, 160, 200, 250, 315, 400], CGP_STD = [100, 160, 250, 400];
const BL_MONO = 14490;   /* hasta 63 A a 230 V, monofásico; por encima, trifásico */
const BL_MAXL = 8;       /* locales que se dibujan uno a uno */
let BG = null;
const blN = (v, d) => { const x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(x) && x >= 0 ? x : d; };
const blI = (v, d, a, b) => clamp(Math.round(blN(v, d)), a, b);
const kW = w => fmt2(w / 1000) + ' kW';
function blReset(key){
  const k = Object.prototype.hasOwnProperty.call(BL_PRE, key) ? key : 'edif', P = BL_PRE[k], o = BG || {};
  const keep = (f, d) => o[f] != null ? o[f] : d;
  BG = {preset:k, name:P.name,
    /* edificio */
    nb:keep('nb', '10'), ne:keep('ne', '0'), pb:keep('pb', '5750'), pe:keep('pe', '9200'), noct:keep('noct', false),
    asc:keep('asc', '1'), pasc:keep('pasc', '4,5'), alum:keep('alum', '1'), gp:keep('gp', '0'), otr:keep('otr', '0'),
    locs:Array.isArray(o.locs) ? o.locs.slice(0, BL_MAXL + 4) : ['80'], veEsq:keep('veEsq', '1'), spl:keep('spl', false),
    Llga:keep('Llga', '20'), cent:keep('cent', 'total'), metL:keep('metL', 'B1'), Ldi:keep('Ldi', '15'),
    /* garaje (también para el edificio) */
    gS:keep('gS', '500'), gVent:keep('gVent', 'for'), plazas:keep('plazas', '20'), cerr:keep('cerr', true), sub:keep('sub', true),
    ext:keep('ext', '2,2'), puerta:keep('puerta', true), achique:keep('achique', false),
    /* local u oficina */
    lS:keep('lS', '80'), pc:keep('pc', 'auto'), pub:keep('pub', false), clima:keep('clima', '0'), rot:keep('rot', true), termo:keep('termo', true),
    Pman:keep('Pman', ''), diLim:keep('diLim', '1'), Lc:keep('Lc', '25')};
  if (k === 'edif' && !o.preset) BG.gS = '0', BG.plazas = '0';
}

/* ---------- Previsión de cargas del edificio, LGA y derivaciones ---------- */
const blIb = (P, tri) => tri ? P / (Math.sqrt(3) * 400 * 0.9) : P / 230;
/* Derivación individual de un suministro: IGA, cable y caída */
function blDI(P, tri, L, dumax){
  const Ib = blIb(P, tri), iga = PIA_STD.find(v => v >= Ib && v >= 16) || 0;
  const cab = iga ? CAB.elegir({Ib, In:iga, I:Ib, L, tri, cosf:tri ? 0.9 : 1, met:'B1', ins:'PVC', min:6, dumax}) : null;
  return {P, tri, Ib, iga, cab};
}
function blEdif(G){
  const r = {warn:[], info:[], cols:[]};
  const nb = blI(G.nb, 0, 0, 999), ne = blI(G.ne, 0, 0, 999), n = nb + ne;
  const pb = clamp(blN(G.pb, 5750), 3450, 60000), pe = clamp(blN(G.pe, 9200), 3450, 60000);
  const media = n ? (nb * pb + ne * pe) / n : 0, coef = blCoef(n, !!G.noct), P1 = media * coef;
  const asc = blI(G.asc, 0, 0, 30), pasc = clamp(blN(G.pasc, 4.5), 0, 200) * 1000;
  const alum = clamp(blN(G.alum, 0), 0, 2000) * 1000, gp = clamp(blN(G.gp, 0), 0, 2000) * 1000, otr = clamp(blN(G.otr, 0), 0, 5000) * 1000;
  const P2 = asc * pasc + alum + gp + otr;
  const locS = (G.locs || []).map(v => clamp(blN(v, 0), 0, 1e5)).filter(s => s > 0);
  const locP = locS.map(s => Math.max(100 * s, 3450)), P3 = locP.reduce((a, b) => a + b, 0);
  const gS = clamp(blN(G.gS, 0), 0, 1e6), wm2 = G.gVent === 'nat' ? 10 : 20, P4 = gS > 0 ? Math.max(gS * wm2, 3450) : 0;
  const plazas = blI(G.plazas, 0, 0, 9999), Pve = 3680 * 0.1 * plazas, col = G.veEsq !== '2', fs = col && G.spl ? 0.3 : 1, P5 = Pve * fs;
  const P = P1 + P2 + P3 + P4 + P5, I = P / (Math.sqrt(3) * 400 * 0.9);
  Object.assign(r, {nb, ne, n, pb, pe, media, coef, P1, asc, pasc, alum, gp, otr, P2, locS, locP, P3, gS, wm2, P4, plazas, Pve, col, fs, P5, P, I});
  if (P <= 0) { r.warn.push('Pon al menos una vivienda, un local, el garaje o los servicios generales.'); return r; }
  /* CGP y LGA */
  const total = G.cent !== 'parcial', duL = total ? 0.5 : 1, duD = total ? 1 : 0.5;
  const L = clamp(blN(G.Llga, 20), 0, 1000), met = ['B1', 'C', 'E', 'D1'].includes(G.metL) ? G.metL : 'B1';
  r.total = total; r.duL = duL; r.duD = duD; r.L = L; r.met = met;
  r.fus = FUS_CGP.find(v => v >= I) || 0;
  r.cgp = r.fus ? CGP_STD.find(v => v >= r.fus) : 0;
  if (!r.fus) r.warn.push(`Salen ${fmt1(I)} A: pasa de los 400 A de una CGP. Reparte el edificio en varias líneas generales, cada una con su CGP, y consúltalo con la distribuidora.`);
  else {
    r.lga = CAB.elegir({Ib:I, In:r.fus * 1.6 / 1.45, I, L, tri:true, cosf:0.9, met, ins:'XLPE', min:10, dumax:duL});
    if (!r.lga) {
      const z = CAB.elegir({Ib:I, In:r.fus * 1.6 / 1.45, I, L, tri:true, cosf:0.9, met, ins:'XLPE', min:10});
      r.warn.push(z ? `Con ${fmt1(L)} m no sale ninguna sección con caída ≤ ${fmtN(duL)} %: acerca la CGP a la centralización o pon dos líneas generales.`
        : `Ninguna sección de la tabla aguanta ${fmt1(r.fus * 1.6 / 1.45)} A (1,1 veces los fusibles de ${r.fus} A) así instalada: pon dos líneas generales, cada una con su CGP, o cámbiala de forma de instalación.`);
    }
    else { const t = LGA_T1[r.lga.s]; r.neu = t ? t[0] : 0; r.tubo = t ? t[1] : 0; }
  }
  r.igm = P <= 90000 ? 160 : 250;
  if (P > 150000) r.warn.push('Más de 150 kW: la ITC-BT-16 pide el interruptor general de maniobra de 250 A hasta 150 kW. Divide la centralización o consúltalo con la distribuidora.');
  if (P > 100000) r.info.push('Más de 100 kW en suelo urbano: la distribuidora puede pedir que se reserve un local para centro de transformación (RD 1955/2000, art. 47).');
  /* Suministros (columnas de la centralización) */
  const Ldi = clamp(blN(G.Ldi, 15), 0, 500); r.Ldi = Ldi;
  const add = (sig, lab, cnt, Pc, tri, l1, l2) => {
    const d = blDI(Pc, tri, Ldi, duD); r.cols.push(Object.assign(d, {sig, lab, cnt, l1, l2:l2 || ''}));
    if (!d.iga) r.warn.push(`${lab}: pasa de 125 A; su línea necesita un automático de caja moldeada y un cálculo aparte.`);
    else if (!d.cab) r.warn.push(`${lab}: con ${fmt1(Ldi)} m no sale ninguna sección para la derivación con caída ≤ ${fmtN(duD)} %.`);
  };
  const pl = (n0, s1) => n0 > 1 ? s1 + 's' : s1;
  if (nb) add('CGMP', pl(nb, 'Vivienda') + (ne ? ' ' + pl(nb, 'básica') : ''), nb, pb, pb > BL_MONO, pl(nb, 'Vivienda'), ne ? pl(nb, 'básica') : '');
  if (ne) add('CGMP', pl(ne, 'Vivienda') + ' ' + pl(ne, 'elevada'), ne, pe, pe > BL_MONO, pl(ne, 'Vivienda'), pl(ne, 'elevada'));
  if (P2 > 0) add('SG', 'Servicios generales', 1, P2, asc > 0 || P2 > BL_MONO, 'Servicios', 'generales');
  locP.forEach((Pl, i) => { if (i < BL_MAXL) add('CGMP', 'Local ' + (i + 1) + ' · ' + fmtN(Math.round(locS[i] * 10) / 10) + ' m²', 1, Pl, Pl > BL_MONO, 'Local ' + (i + 1), fmtN(Math.round(locS[i] * 10) / 10) + ' m²'); });
  if (locP.length > BL_MAXL) { const rest = locP.slice(BL_MAXL); add('CGMP', 'Locales ' + (BL_MAXL + 1) + ' a ' + locP.length, rest.length, Math.max(...rest), Math.max(...rest) > BL_MONO, 'Locales', (BL_MAXL + 1) + ' a ' + locP.length); }
  if (P4) add('CG', 'Garaje', 1, P4, G.gVent !== 'nat' || P4 > BL_MONO, 'Garaje');
  if (Pve && col) add('VE', 'Recarga del vehículo eléctrico', 1, Pve, Pve > BL_MONO, 'Recarga', 'del vehículo');
  r.nCont = n + (P2 > 0 ? 1 : 0) + locP.length + (P4 ? 1 : 0) + (Pve && col ? 1 : 0);
  if (r.nCont > 16) r.info.push(`${r.nCont} contadores: más de 16, la centralización va en un local (ITC-BT-16, 2.2.1).`);
  if (n > 0 && coef > 0) r.info.push(`Coeficiente de simultaneidad de ${n} vivienda${n > 1 ? 's' : ''}: ${fmtN(Math.round(coef * 10) / 10)}${G.noct ? ' (tarifa nocturna: el número de viviendas)' : ''}.`);
  return r;
}
const blCabTxt = (c, tri) => c ? CAB.txt(c.s, tri ? 4 : 2) : '—';
const blLgaTxt = r => r.lga ? `3×${fmtN(r.lga.s)}+1×${fmtN(r.neu || r.lga.s)} mm² Cu` : '—';

/* ---------- Cuadro de un local, una oficina o un garaje (con el generador del cuadro de vivienda) ---------- */
function blCirc(c, d, In, sec, o){ return Object.assign({c, d, In:String(In), cable:'2×' + fmtN(sec) + '+T mm²'}, o || {}); }
/* Circuito de fuerza: magnetotérmico y cable por intensidad y caída (5 % en locales, ITC-BT-19) */
function blFuerza(c, d, P, tri, L, motor){
  const Ib0 = tri ? P / (Math.sqrt(3) * 400 * (motor ? 0.75 : 0.9)) : P / (230 * (motor ? 0.8 : 0.9)), Ib = motor ? 1.25 * Ib0 : Ib0;
  const In = PIA_STD.find(v => v >= Ib && v >= 16) || PIA_STD[PIA_STD.length - 1];
  const cab = CAB.elegir({Ib, In, I:Ib0, L, tri, cosf:0.9, met:'B1', ins:'PVC', min:2.5, dumax:5});
  return {c, d, In:String(In), cable:cab ? CAB.txt(cab.s, tri ? 4 : 2) : '', polos:tri ? '4P' : '1P+N', curva:motor ? 'D' : 'C', pot:String(Math.round(P)), cab, Ib};
}
/* Reparte los circuitos en diferenciales de 5 como máximo (ITC-BT-25, 2.1 lo pide en viviendas; aquí también ordena el cuadro) */
function blGrupos(list, In, clase){
  const out = [];
  for (let i = 0; i < list.length; i += 5) out.push({In:String(In), sens:'30', clase:clase || DIF_TIPO, circ:list.slice(i, i + 5)});
  return out;
}
function blCuadro(G){
  const P = BL_PRE[G.preset], gar = !!P.gar, ofi = !!P.ofi, r = {warn:[], info:[], notes:[]};
  const S = gar ? clamp(blN(G.gS, 500), 1, 1e6) : clamp(blN(G.lS, 80), 1, 1e5);
  const Lc = clamp(blN(G.Lc, 25), 1, 500), plazas = gar ? blI(G.plazas, 0, 0, 9999) : 0;
  /* Previsión (ITC-BT-10) y si es de pública concurrencia (ITC-BT-28) */
  const wm2 = gar ? (G.gVent === 'nat' ? 10 : 20) : 100, Pmin = Math.max(S * wm2, 3450);
  const Pman = clamp(blN(G.Pman, 0), 0, 5000) * 1000, Pp = Math.max(Pmin, Pman);
  const ocup = Math.floor(S / 0.8);
  const pcAuto = gar ? (!!G.cerr && plazas > 5) : ofi ? (!!G.pub && ocup > 50) : ocup > 50;
  const pc = G.pc === 'si' ? true : G.pc === 'no' ? false : pcAuto;
  const tri = Pp > BL_MONO || (gar && G.gVent !== 'nat');
  Object.assign(r, {P, gar, ofi, S, Lc, plazas, wm2, Pmin, Pp, ocup, pcAuto, pc, tri});
  /* IGA y derivación individual */
  const diLim = ['1.5', '1', '0.5'].includes(String(G.diLim)) ? String(G.diLim) : '1';
  r.di = blDI(Pp, tri, clamp(blN(G.Ldi, 15), 0, 500), +diLim); r.diLim = diLim;
  if (!r.di.iga) r.warn.push(`Salen ${fmt1(r.di.Ib)} A: pasa de 125 A. El general necesita un automático de caja moldeada y un cálculo aparte; el esquema sale con 125 A.`);
  else if (!r.di.cab) r.warn.push(`Con esa longitud no sale ninguna sección para la derivación individual con caída ≤ ${fmtN(+diLim)} %.`);
  const igaIn = r.di.iga || 125;
  /* Circuitos */
  const alu = [], tom = [], fza = [], inf = [];
  const wAlu = gar ? 5 : 10, Palu = S * wAlu;   /* LED, orientativo: lo ajustas después en el esquema */
  const nAlu = clamp(Math.max(pc ? 3 : 1, Math.ceil(Palu / 1600)), 1, 9);
  for (let i = 1; i <= nAlu; i++) alu.push(blCirc('A' + i, nAlu > 1 ? 'Alumbrado ' + i : 'Alumbrado', 10, 1.5, {pot:String(Math.round(Palu / nAlu))}));
  alu.push(blCirc('AE', 'Alumbrado de emergencia', 10, 1.5));
  if (gar) {
    if (G.gVent !== 'nat') {
      const kw = clamp(blN(G.ext, 2.2), 0.25, 200);
      const f = blFuerza('V1', 'Ventilación forzada (extractores)', kw * 1000, true, Lc, true);
      fza.push(f); r.vent = f;
      if (!f.cab) r.warn.push('Con esa longitud no sale sección para los extractores con caída ≤ 5 %: acerca el cuadro o pon un cuadro secundario.');
      tom.push(blCirc('CO', 'Detección de CO', 10, 1.5));
    }
    if (G.puerta) tom.push(blCirc('P1', 'Puerta automática', 16, 2.5));
    tom.push(blCirc('T1', 'Tomas de corriente', 16, 2.5));
    if (G.achique) tom.push(blCirc('B1', 'Bomba de achique', 16, 2.5));
  } else {
    const nT = clamp(Math.ceil(S / 60), ofi ? 1 : 2, 6);
    for (let i = 1; i <= nT; i++) tom.push(blCirc('T' + i, nT > 1 ? 'Tomas de corriente ' + i : 'Tomas de corriente', 16, 2.5));
    if (ofi) { const nI = clamp(Math.ceil(S / 60), 1, 5); for (let i = 1; i <= nI; i++) inf.push(blCirc('I' + i, nI > 1 ? 'Tomas de informática ' + i : 'Tomas de informática', 16, 2.5)); }
    if (!ofi && G.rot) tom.push(blCirc('R1', 'Rótulo y escaparate', 10, 1.5));
    if (G.termo) tom.push(blCirc('W1', 'Termo eléctrico (aseo)', 16, 2.5));
    const kw = clamp(blN(G.clima, 0), 0, 200);
    if (kw > 0) {
      const f = blFuerza('CL', 'Climatización', kw * 1000, tri && kw > 5, Lc, false);
      fza.push(f); r.clima = f;
      if (!f.cab) r.warn.push('Con esa longitud no sale sección para la climatización con caída ≤ 5 %.');
    }
  }
  const difIn = DIF_STD.find(v => v >= Math.max(40, igaIn)) || 125;
  const grupos = [].concat(blGrupos(alu, difIn), blGrupos(tom, difIn), blGrupos(inf, difIn, 'A-SI'),
    fza.map(f => ({In:String(DIF_STD.find(v => v >= Math.max(40, +f.In)) || 125), sens:'30', clase:DIF_TIPO, circ:[f]})));
  r.grupos = grupos; r.nAlu = nAlu; r.Palu = Palu; r.igaIn = igaIn; r.difIn = difIn;
  r.nCirc = grupos.reduce((a, g) => a + g.circ.length, 0);
  if (Pman && Pman < Pmin) r.info.push('La potencia que has puesto es menor que el mínimo de la ITC-BT-10: se usa el mínimo.');
  if (gar && plazas > 100 && G.sub && G.cerr) r.warn.push('Garaje subterráneo de más de 100 vehículos: necesita suministro de reserva (ITC-BT-28, 2.3).');
  if (!gar && Pp > BL_MONO) r.info.push(`Más de ${kW(BL_MONO)}: el suministro sale trifásico.`);
  return r;
}
function blCuadroNotas(G, R){
  const out = [], P = R.P;
  out.push(`Previsión (ITC-BT-10): ${fmtN(Math.round(R.S * 10) / 10)} m² × ${R.wm2} W/m²${R.gar ? (G.gVent === 'nat' ? ' (ventilación natural)' : ' (ventilación forzada)') : ''}, mínimo 3450 W → ${kW(R.Pmin)}${R.Pp > R.Pmin ? '; prevista ' + kW(R.Pp) : ''}. ${R.tri ? 'Trifásico 400/230 V' : 'Monofásico 230 V'}, IGA ${R.igaIn} A.`);
  if (R.di.cab) out.push(`Derivación individual: ${blCabTxt(R.di.cab, R.tri)} (mínimo 6 mm², ITC-BT-15), Iz ${fmt1(R.di.cab.iz)} A, caída ${fmt2(R.di.cab.du)} % (≤ ${fmtN(+R.diLim)} %), con hilo de mando de 1,5 mm².`);
  if (R.pc) {
    out.push(R.gar ? `Garaje cerrado y cubierto para más de 5 vehículos: local de pública concurrencia (ITC-BT-28, 1).`
      : `Ocupación: ${fmtN(Math.round(R.S * 10) / 10)} m² / 0,8 = ${R.ocup} personas (más de 50): local de pública concurrencia (ITC-BT-28, 1).`);
    out.push(`Alumbrado en ${R.nAlu} circuitos: si cae uno no se apaga más de la tercera parte de las lámparas (ITC-BT-28, 4). Alumbrado de emergencia (2.3); las luminarias autónomas toman de la red solo para cargar su batería (3.4.1).`);
    out.push('Cables no propagadores del incendio y con emisión de humos y opacidad reducida: RZ1-K (AS) o ES07Z1-K (AS) (ITC-BT-28, 4). Cuadro fuera del alcance del público (ITC-BT-28, 4).');
  } else out.push(R.gar ? 'No es de pública concurrencia (ITC-BT-28 solo para los cerrados y cubiertos de más de 5 vehículos).' : `Ocupación ${R.ocup} personas a 0,8 m² por persona${R.ofi && !G.pub ? ', sin atención al público' : ''}: no entra en la ITC-BT-28 (revísalo con la superficie útil real).`);
  out.push('Alumbrado de emergencia junto al diferencial del alumbrado: si este salta, las luminarias de emergencia se encienden.');
  if (R.vent) out.push(`Extractores: ${R.vent.pot} W, cable al 125 % (ITC-BT-47) = ${fmt1(R.vent.Ib)} A → ${R.vent.cable || '—'}; con su cuadro de mando y la detección de CO que los arranca (CTE DB HS 3).`);
  if (R.clima) out.push(`Climatización: ${R.clima.pot} W → magnetotérmico ${R.clima.In} A y ${R.clima.cable || '—'} con caída ≤ 5 % en ${fmt1(R.Lc)} m (ITC-BT-19).`);
  if (R.gar && R.plazas) out.push(`Recarga del vehículo eléctrico (ITC-BT-52): en la previsión del edificio, 3680 W × 10 % de ${R.plazas} plazas = ${kW(3680 * 0.1 * R.plazas)}. Su esquema, en «Recarga de vehículo eléctrico».`);
  if (R.ofi) out.push('Tomas de informática con diferencial superinmunizado (A-SI) para que no salte con las fugas de los equipos.');
  out.push('Caída de tensión máxima en los circuitos: 3 % en alumbrado y 5 % en los demás usos (ITC-BT-19, 2.2.2). Ajusta potencias, longitudes y circuitos a tu instalación.');
  return out;
}
/* Reparto de fases al crear un cuadro trifásico: de más a menos potencia (o intensidad), cada circuito monofásico a la
   fase menos cargada; los trifásicos cargan las tres por igual. Lo mismo que «Repartir» en «Cálculos». */
function fasesAuto(grupos){
  const tot = {L1:0, L2:0, L3:0}, mono = [];
  const est = c => { const p = blN(c.pot, 0); return p > 0 ? p : blN(c.In, 16) * 230 * 0.5; };
  grupos.forEach(g => (g.circ || []).forEach(c => { if (/[34]P/.test(String(c.polos || ''))) { const p = est(c) / 3; tot.L1 += p; tot.L2 += p; tot.L3 += p; } else mono.push(c); }));
  mono.slice().sort((a, b) => est(b) - est(a)).forEach(c => { const f = ['L1', 'L2', 'L3'].sort((x, y) => tot[x] - tot[y])[0]; tot[f] += est(c); c.fase = f; });
  return tot;
}
function blCuadroDoc(G){
  const R = blCuadro(G);
  if (R.tri) fasesAuto(R.grupos);
  const name = String(G.name || R.P.name).trim().slice(0, 120) || R.P.name;
  const d = generate({name, tri:R.tri, iga:String(R.igaIn), sob:true, di:R.di.cab ? 'DI ' + blCabTxt(R.di.cab, R.tri) : '', grupos:R.grupos});
  d.page.fmt = 'a3';
  d.calc = {uso:'otros', diLim:R.diLim, diLen:String(clamp(blN(G.Ldi, 15), 0, 500))};
  if (R.di.cab) d.calc.diSec = String(R.di.cab.s);
  blNotas(esqDraw(d), blCuadroNotas(G, R).concat(R.warn), 160);
  return d;
}

/* Notas abajo a la izquierda, al lado del cajetín: todas, de abajo arriba hasta donde haga falta (sin cortar ninguna) */
function blNotas(D, lines, yMin){
  const L = lines.filter(Boolean); if (!L.length) return;
  const wrap = (s, n) => { const out = []; let cur = ''; String(s).split(' ').forEach(w => { if (cur && (cur + ' ' + w).length > n) { out.push(cur); cur = '  ' + w; } else cur = cur ? cur + ' ' + w : w; }); if (cur) out.push(cur); return out; };
  const txt = ['Notas:'].concat(...L.map(s => wrap('· ' + s, 150))), lh = 2.2 * 1.25;
  D.T(20, Math.max(yMin || 0, 286.5 - txt.length * lh), txt.join('\n'), 2.2);
}
/* ---------- Esquema de la instalación de enlace del edificio ---------- */
function blEdifDoc(G){
  const R = blEdif(G);
  if (!R.cols.length || !R.fus) throw new Error('sin datos');
  const name = String(G.name || BL_PRE.edif.name).trim().slice(0, 120) || BL_PRE.edif.name;
  const d = newDoc(name); d.page.fmt = 'a3'; d.info.titulo = name;
  d.calc = {uso:'viv', diLim:R.total ? '1' : '0.5', lgaSec:R.lga ? String(R.lga.s) : '', lgaLen:String(R.L), diLen:String(R.Ldi)};
  const D = esqDraw(d), X = 46, nc = R.cols.length;
  const dx = nc > 1 ? clamp((372 - X) / (nc - 1), 30, 46) : 40;
  D.S('red', X, 20, {nombre:'Acometida', tension:'400/230 V ~ 50 Hz', sistema:'3L+N'});
  let y = D.chain(X, 30, [{k:'cgp', p:{nombre:'CGP-' + R.cgp, In:String(R.fus)}, gap:6}]);
  const lga = R.lga ? `LGA ${blLgaTxt(R)}\nRZ1-K (AS) 0,6/1 kV · ${fmt1(R.L)} m\nTubo Ø${R.tubo || '—'} mm` : 'LGA: no sale sección\n(mira los avisos)';
  y = D.chain(X, y, [{k:'seccionador', p:{ref:'Q0', In:String(R.igm), polos:'4P'}, w:lga, gap:30}]);
  const yTop = y - 24;
  y = D.drop(X, y, 6);
  const xs = R.cols.map((_, i) => X + i * dx); D.bus(y, xs);
  let yBot = y;
  R.cols.forEach((c, i) => {
    const n = c.cnt > 1 ? ' (×' + c.cnt + ')' : '';
    const yb = D.chain(xs[i], y, [
      {k:'fusible', p:{ref:'F' + (i + 1), In:'', tipo:'gG'}, gap:4},
      {k:'contador', p:{ref:'P' + (i + 1), nombre:'Contador' + n}, gap:4},
      {k:'cs', p:{sigla:c.sig, ref:c.l1, nombre:c.l2, pot:String(Math.round(c.P))}, w:c.cab ? `${blCabTxt(c.cab, c.tri)}\nIGA ${c.iga} A` : '', gap:26}]);
    yBot = Math.max(yBot, y + 4 + 20 + 4 + 20);
  });
  D.F(X - 18, yTop - 2, xs[xs.length - 1] + 30, yBot + 4, 'Centralización de contadores', X);
  /* Previsión de cargas a la izquierda, debajo del esquema */
  const L = [];
  if (R.n) L.push(`Viviendas: ${R.nb ? R.nb + ' × ' + kW(R.pb) : ''}${R.nb && R.ne ? ' + ' : ''}${R.ne ? R.ne + ' × ' + kW(R.pe) : ''} → media ${kW(R.media)} × ${fmtN(Math.round(R.coef * 10) / 10)} = ${kW(R.P1)}`);
  if (R.P2) L.push(`Servicios generales: ${[R.asc ? R.asc + ' ascensor' + (R.asc > 1 ? 'es' : '') + ' × ' + kW(R.pasc) : '', R.alum ? 'alumbrado ' + kW(R.alum) : '', R.gp ? 'grupo de presión ' + kW(R.gp) : '', R.otr ? 'otros ' + kW(R.otr) : ''].filter(Boolean).join(' + ')} = ${kW(R.P2)}`);
  if (R.P3) L.push(`Locales y oficinas (100 W/m², mínimo 3450 W): ${R.locS.map((s, i) => fmtN(Math.round(s * 10) / 10) + ' m² → ' + kW(R.locP[i])).join('; ')} = ${kW(R.P3)}`);
  if (R.P4) L.push(`Garaje: ${fmtN(Math.round(R.gS))} m² × ${R.wm2} W/m² (mínimo 3450 W) = ${kW(R.P4)}`);
  if (R.Pve) L.push(`Recarga del vehículo eléctrico: 3680 W × 10 % de ${R.plazas} plazas = ${kW(R.Pve)} × ${fmtN(R.fs)}${R.col ? (G.spl ? ' (con SPL)' : ' (sin SPL)') : ' (esquema individual)'} = ${kW(R.P5)}`);
  L.push(`Total: ${kW(R.P)} → ${fmt1(R.I)} A a 400 V (cos φ 0,9)`);
  if (R.lga) L.push(`LGA: ${blLgaTxt(R)}, Iz ${fmt1(R.lga.iz)} A, caída ${fmt2(R.lga.du)} % (≤ ${fmtN(R.duL)} %). CGP de ${R.cgp} A con fusibles de ${R.fus} A gG. Interruptor general de maniobra ${R.igm} A.`);
  const yP = yBot + 50;
  D.T(20, yP, 'Previsión de cargas (ITC-BT-10)', 2.8, true);
  D.T(20, yP + 4.5, L.join('\n'), 2.4);
  blNotas(D, blEdifNotas(G, R).concat(R.warn), yP + 4.5 + L.length * 3 + 4);
  return d;
}
function blEdifNotas(G, R){
  const out = [];
  out.push(`LGA (ITC-BT-14): cobre unipolar 0,6/1 kV no propagador del incendio y con emisión de humos y opacidad reducida, mínimo 10 mm²; caída ≤ ${fmtN(R.duL)} % (contadores ${R.total ? 'totalmente concentrados' : 'concentrados en más de un lugar'}); neutro y tubo de la tabla 1.`);
  out.push(`Fusibles de la CGP: Ib ${fmt1(R.I)} A ≤ In ${R.fus} A y 1,6·In ≤ 1,45·Iz (UNE-HD 60364-4-43). La CGP, del tipo que pida la distribuidora (ITC-BT-13).`);
  out.push(`Interruptor general de maniobra de ${R.igm} A (160 A hasta 90 kW, 250 A hasta 150 kW), obligatorio con más de dos usuarios (ITC-BT-16, 3).`);
  out.push(`Derivaciones individuales (ITC-BT-15): mínimo 6 mm², caída ≤ ${fmtN(R.duD)} %, ${fmt1(R.Ldi)} m, con hilo de mando de 1,5 mm². Fusibles de seguridad de cada una en la centralización, del calibre que fije la distribuidora.`);
  if (R.nCont > 16) out.push(`${R.nCont} contadores: más de 16, en un local para la centralización (ITC-BT-16, 2.2.1).`);
  if (R.Pve) out.push(R.col ? 'Recarga: esquema colectivo con contador principal (1a, 1b o 1c, ITC-BT-52); con SPL la simultaneidad es 0,3 y sin SPL, 1.' : 'Recarga: esquema individual (2, 3a o 3b, ITC-BT-52), simultaneidad 1 con el resto del edificio.');
  if (R.P > 100000) out.push('Más de 100 kW en suelo urbano: la distribuidora puede pedir local para centro de transformación (RD 1955/2000, art. 47).');
  return out;
}
function blDoc(G){ return G.preset === 'edif' ? blEdifDoc(G) : blCuadroDoc(G); }
const blCalc = G => G.preset === 'edif' ? blEdif(G) : blCuadro(G);

/* ---------- Ventana ---------- */
function blOpen(){ if (!BG) blReset('edif'); blRender(); openModal('#m-bl'); const b = $('#m-bl .mbox'); if (b) b.scrollTop = 0; }
function blRender(){
  const G = BG, P = BL_PRE[G.preset];
  const inp = (id, l, v, u, mode) => `<label class="f"><span class="fl">${hesc(l)}${u ? ` <small>${hesc(u)}</small>` : ''}</span><input type="text" inputmode="${mode || 'decimal'}" id="${id}" value="${hesc(String(v))}" maxlength="8"></label>`;
  const yn = (attr, cur, a, b) => chipsOf(attr, [['1', a || 'Sí'], ['0', b || 'No']], cur ? '1' : '0');
  let h = gtabsHTML('bl')
    + `<p class="hint">${G.preset === 'edif' ? 'Pon lo que tiene el edificio: sale la previsión de cargas (ITC-BT-10), la línea general (ITC-BT-14), las derivaciones y el esquema de la centralización.' : 'Pon la superficie y lo que lleva: sale el cuadro con sus circuitos, y con lo que pide la ITC-BT-28 si es de pública concurrencia.'}</p>`
    + preHTML(BL_PRE, G.preset, 'data-bp')
    + `<label class="f"><span class="fl">Nombre del esquema</span><input type="text" id="bl-name" value="${hesc(G.name)}" maxlength="120"></label>`;
  if (G.preset === 'edif') {
    h += `<div class="two">${inp('bl-nb', 'Viviendas de electrificación básica', G.nb, '', 'numeric')}${inp('bl-pb', 'Potencia de cada una', G.pb, 'W')}</div>`
      + `<div class="two">${inp('bl-ne', 'Viviendas de electrificación elevada', G.ne, '', 'numeric')}${inp('bl-pe', 'Potencia de cada una', G.pe, 'W')}</div>`
      + `<div class="f"><span class="fl">Tarifa nocturna en todo el edificio</span><div class="chips">${yn('data-bnoct', G.noct)}</div></div>`
      + `<div class="two">${inp('bl-asc', 'Ascensores', G.asc, '', 'numeric')}${inp('bl-pasc', 'Potencia de cada ascensor', G.pasc, 'kW')}</div>`
      + `<div class="two">${inp('bl-alum', 'Alumbrado de portal, escalera y zonas comunes', G.alum, 'kW')}${inp('bl-gp', 'Grupo de presión', G.gp, 'kW')}</div>`
      + inp('bl-otr', 'Otros servicios generales (telecomunicaciones, puertas, depuradora…)', G.otr, 'kW')
      + `<div class="f"><span class="fl">Locales y oficinas</span><div class="chips">${chipsOf('data-bnl', Array.from({length:BL_MAXL + 1}, (_, i) => [i, String(i)]), G.locs.length)}</div></div>`
      + (G.locs.length ? `<div class="two">${G.locs.map((v, i) => inp('bl-loc' + i, 'Local ' + (i + 1), v, 'm²')).join('')}</div>` : '')
      + `<div class="two">${inp('bl-gS', 'Garaje (0 si no hay)', G.gS, 'm²')}<div class="f"><span class="fl">Ventilación del garaje</span><div class="chips">${chipsOf('data-bgv', [['nat', 'Natural · 10 W/m²'], ['for', 'Forzada · 20 W/m²']], G.gVent)}</div></div></div>`
      + `<div class="two">${inp('bl-plazas', 'Plazas de aparcamiento', G.plazas, '', 'numeric')}<div class="f"><span class="fl">Recarga del vehículo eléctrico</span><div class="chips">${chipsOf('data-bve', [['1', 'Colectiva (esquema 1)'], ['2', 'Individual (esquemas 2 y 3)']], G.veEsq)}</div></div></div>`
      + (G.veEsq !== '2' ? `<div class="f"><span class="fl">Con SPL (protección de la línea general)</span><div class="chips">${yn('data-bspl', G.spl, 'Sí · 0,3', 'No · 1')}</div></div>` : '')
      + `<div class="f"><span class="fl">Contadores</span><div class="chips">${chipsOf('data-bcent', [['total', 'Todos en un sitio'], ['parcial', 'En varios sitios (por plantas)']], G.cent)}</div></div>`
      + `<div class="two">${inp('bl-Llga', 'Longitud de la línea general', G.Llga, 'm')}<label class="f"><span class="fl">Cómo va la línea general</span><select id="bl-metL">${CAB.MET.filter(m => ['B1', 'C', 'E', 'D1'].includes(m[0])).map(([v, t]) => `<option value="${v}"${v === G.metL ? ' selected' : ''}>${hesc(t)}</option>`).join('')}</select></label></div>`
      + inp('bl-Ldi', 'Longitud de las derivaciones (la más larga)', G.Ldi, 'm');
  } else {
    const gar = !!P.gar, ofi = !!P.ofi;
    if (gar) {
      h += `<div class="two">${inp('bl-gS', 'Superficie del garaje', G.gS, 'm²')}${inp('bl-plazas', 'Plazas', G.plazas, '', 'numeric')}</div>`
        + `<div class="f"><span class="fl">Ventilación</span><div class="chips">${chipsOf('data-bgv', [['nat', 'Natural · 10 W/m²'], ['for', 'Forzada · 20 W/m²']], G.gVent)}</div></div>`
        + (G.gVent !== 'nat' ? inp('bl-ext', 'Potencia de los extractores', G.ext, 'kW') : '')
        + `<div class="two"><div class="f"><span class="fl">Cerrado y cubierto</span><div class="chips">${yn('data-bcerr', G.cerr)}</div></div><div class="f"><span class="fl">Bajo rasante (subterráneo)</span><div class="chips">${yn('data-bsub', G.sub)}</div></div></div>`
        + `<div class="two"><div class="f"><span class="fl">Puerta automática</span><div class="chips">${yn('data-bpta', G.puerta)}</div></div><div class="f"><span class="fl">Bomba de achique</span><div class="chips">${yn('data-bach', G.achique)}</div></div></div>`;
    } else {
      h += `<div class="two">${inp('bl-lS', 'Superficie útil', G.lS, 'm²')}${inp('bl-clima', 'Climatización (0 si no hay)', G.clima, 'kW')}</div>`
        + `<div class="two">${ofi ? `<div class="f"><span class="fl">Con atención al público</span><div class="chips">${yn('data-bpub', G.pub)}</div></div>` : `<div class="f"><span class="fl">Rótulo y escaparate</span><div class="chips">${yn('data-brot', G.rot)}</div></div>`}<div class="f"><span class="fl">Termo eléctrico en el aseo</span><div class="chips">${yn('data-btermo', G.termo)}</div></div></div>`;
    }
    h += `<div class="f"><span class="fl">Pública concurrencia (ITC-BT-28)</span><div class="chips">${chipsOf('data-bpc', [['auto', 'Según la ocupación'], ['si', 'Sí'], ['no', 'No']], G.pc)}</div></div>`
      + `<div class="two">${inp('bl-Pman', 'Potencia prevista (vacío: la mínima)', G.Pman, 'kW')}${inp('bl-Lc', 'Longitud del circuito de fuerza', G.Lc, 'm')}</div>`
      + `<div class="two">${inp('bl-Ldi', 'Longitud de la derivación individual', G.Ldi, 'm')}<div class="f"><span class="fl">Caída en la derivación</span><div class="chips">${chipsOf('data-bdil', [['1.5', 'Un solo usuario · 1,5 %'], ['1', 'Contadores juntos · 1 %'], ['0.5', 'Por plantas · 0,5 %']], G.diLim)}</div></div></div>`;
  }
  h += `<ul class="gres" id="bl-res"></ul><div class="row"><button class="btn pri grow1" type="button" id="bl-go">Crear esquema</button></div>`;
  $('#bl-body').innerHTML = h;
  blRes();
}
function blRes(){
  const box = $('#bl-res'); if (!box) return;
  let R; try { R = blCalc(BG); } catch (er) { box.innerHTML = ''; return; }
  const li = [];
  if (BG.preset === 'edif') {
    if (R.n) li.push(resLi('Viviendas', `${kW(R.media)} de media × ${fmtN(Math.round(R.coef * 10) / 10)} = ${kW(R.P1)}`));
    if (R.P2) li.push(resLi('Servicios generales', kW(R.P2)));
    if (R.P3) li.push(resLi('Locales y oficinas', `${R.locS.length} · ${kW(R.P3)}`));
    if (R.P4) li.push(resLi('Garaje', kW(R.P4)));
    if (R.Pve) li.push(resLi('Recarga del vehículo', `${kW(R.Pve)} × ${fmtN(R.fs)} = ${kW(R.P5)}`));
    if (R.P > 0) li.push(resLi('Total del edificio', `<b>${kW(R.P)}</b> · ${fmt1(R.I)} A a 400 V`));
    if (R.fus) li.push(resLi('CGP', `${R.cgp} A con fusibles de ${R.fus} A gG`));
    if (R.lga) li.push(resLi('Línea general', `${blLgaTxt(R)} · Iz ${fmt1(R.lga.iz)} A · caída ${fmt2(R.lga.du)} % (≤ ${fmtN(R.duL)} %) · tubo Ø${R.tubo || '—'} mm`));
    if (R.P > 0) li.push(resLi('Interruptor general de maniobra', R.igm + ' A, 4 polos'));
    R.cols.forEach(c => li.push(resLi(c.lab + (c.cnt > 1 ? ' (×' + c.cnt + ')' : ''), `${kW(c.P)} · IGA ${c.iga} A · derivación ${blCabTxt(c.cab, c.tri)}${c.cab ? ' · caída ' + fmt2(c.cab.du) + ' %' : ''}`)));
  } else {
    li.push(resLi('Previsión', `${kW(R.Pp)} · ${R.tri ? 'trifásico' : 'monofásico'} · IGA ${R.igaIn} A`));
    if (R.di.cab) li.push(resLi('Derivación individual', `${blCabTxt(R.di.cab, R.tri)} · caída ${fmt2(R.di.cab.du)} %`));
    li.push(resLi('Pública concurrencia', R.pc ? (R.gar ? 'Sí: cerrado y cubierto, más de 5 vehículos' : `Sí: ${R.ocup} personas`) : (R.gar ? 'No' : `No: ${R.ocup} personas`)));
    li.push(resLi('Alumbrado', `${R.nAlu} circuito${R.nAlu > 1 ? 's' : ''} y emergencia`));
    li.push(resLi('Circuitos', `${R.nCirc} en ${R.grupos.length} diferencial${R.grupos.length > 1 ? 'es' : ''}`));
    if (R.vent) li.push(resLi('Extractores', `${R.vent.In} A curva D · ${R.vent.cable || '—'}`));
    if (R.clima) li.push(resLi('Climatización', `${R.clima.In} A · ${R.clima.cable || '—'}`));
  }
  box.innerHTML = li.join('') + R.warn.map(w => `<li class="warn"><span>Aviso</span><b>${hesc(w)}</b></li>`).join('') + R.info.map(w => `<li class="inf"><span>Nota</span><b>${hesc(w)}</b></li>`).join('');
}
$('#m-bl').addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t || !BG) return;
  const set = (k, v) => { BG[k] = v; blRender(); };
  const D = t.dataset;
  if (D.bp) { blReset(D.bp); blRender(); return; }
  if (D.bnl != null) { const n = clamp(+D.bnl || 0, 0, BL_MAXL); const a = BG.locs.slice(0, n); while (a.length < n) a.push('80'); return set('locs', a); }
  if (D.bnoct) return set('noct', D.bnoct === '1');
  if (D.bgv) return set('gVent', D.bgv === 'nat' ? 'nat' : 'for');
  if (D.bve) return set('veEsq', D.bve === '2' ? '2' : '1');
  if (D.bspl) return set('spl', D.bspl === '1');
  if (D.bcent) return set('cent', D.bcent === 'parcial' ? 'parcial' : 'total');
  if (D.bcerr) return set('cerr', D.bcerr === '1');
  if (D.bsub) return set('sub', D.bsub === '1');
  if (D.bpta) return set('puerta', D.bpta === '1');
  if (D.bach) return set('achique', D.bach === '1');
  if (D.bpub) return set('pub', D.bpub === '1');
  if (D.brot) return set('rot', D.brot === '1');
  if (D.btermo) return set('termo', D.btermo === '1');
  if (D.bpc) return set('pc', ['auto', 'si', 'no'].includes(D.bpc) ? D.bpc : 'auto');
  if (D.bdil) return set('diLim', D.bdil);
  if (t.id === 'bl-go') {
    let R = null; try { R = blCalc(BG); } catch (er) {}
    if (R && BG.preset === 'edif' && (!R.cols.length || !R.fus)) { toast(R.warn[0] || 'No hay ningún suministro con contador en la centralización: pon viviendas, locales, el garaje o los servicios generales.', 6000); return; }
    esqCrear(() => blDoc(BG), 'Esquema creado.');
  }
});
$('#m-bl').addEventListener('input', e => {
  if (!BG) return;
  const id = e.target.id || '';
  const map = {'bl-name':'name', 'bl-nb':'nb', 'bl-ne':'ne', 'bl-pb':'pb', 'bl-pe':'pe', 'bl-asc':'asc', 'bl-pasc':'pasc', 'bl-alum':'alum', 'bl-gp':'gp', 'bl-otr':'otr',
    'bl-gS':'gS', 'bl-plazas':'plazas', 'bl-Llga':'Llga', 'bl-Ldi':'Ldi', 'bl-ext':'ext', 'bl-lS':'lS', 'bl-clima':'clima', 'bl-Pman':'Pman', 'bl-Lc':'Lc'};
  const m = /^bl-loc(\d+)$/.exec(id);
  if (m) { const i = +m[1]; if (i < BG.locs.length) BG.locs[i] = String(e.target.value).slice(0, 8); blRes(); return; }
  const k = map[id];
  if (k) { BG[k] = String(e.target.value).slice(0, k === 'name' ? 120 : 8); if (k !== 'name') blRes(); }
});
$('#m-bl').addEventListener('change', e => { if (BG && e.target.id === 'bl-metL') { BG.metL = e.target.value; blRes(); } });
$('#h-bl').addEventListener('click', blOpen);
