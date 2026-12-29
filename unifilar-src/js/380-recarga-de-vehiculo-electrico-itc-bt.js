/* =============================== Recarga de vehículo eléctrico (ITC-BT-52) =============================== */
const VE_POT = [{k:'3.7', kW:3.7, A:16, tri:false, lab:'3,7 kW · 16 A'}, {k:'7.4', kW:7.4, A:32, tri:false, lab:'7,4 kW · 32 A'}, {k:'11', kW:11, A:16, tri:true, lab:'11 kW · 16 A trifásico'}, {k:'22', kW:22, A:32, tri:true, lab:'22 kW · 32 A trifásico'}];
/* esq: esquema de la ITC-BT-52 · multi: varias plazas · di: la línea larga es una derivación individual (ITC-BT-15) */
const VE_PRE = {
  u4a:{grp:'Vivienda unifamiliar', lab:'Circuito C13 desde el cuadro de la vivienda', esq:'4a', name:'Recarga VE · vivienda unifamiliar',
    txt:'Circuito propio para la recarga (C13) que sale del cuadro general de la vivienda, con el mismo contador. Es lo más habitual en una casa.'},
  u2:{grp:'Vivienda unifamiliar', lab:'Contador común y derivación nueva', esq:'2', di:true, name:'Recarga VE · contador común',
    txt:'El contador de la vivienda alimenta, además de la derivación de la casa, una derivación nueva hasta el cuadro de la recarga.'},
  e4a:{grp:'Edificio de viviendas (plaza de cada vecino)', lab:'Desde el cuadro de la vivienda hasta su plaza', esq:'4a', name:'Recarga VE · plaza desde la vivienda',
    txt:'Circuito adicional que sale del cuadro de la vivienda y llega a su plaza de garaje por zonas comunes; la canalización se hace como una derivación individual (ITC-BT-15).'},
  e3a:{grp:'Edificio de viviendas (plaza de cada vecino)', lab:'Contador propio en la centralización existente', esq:'3a', di:true, name:'Recarga VE · contador propio (3a)',
    txt:'Un contador solo para la recarga, en la centralización de contadores que ya hay, y una derivación individual hasta el cuadro de la plaza.'},
  e3b:{grp:'Edificio de viviendas (plaza de cada vecino)', lab:'Contador propio en una centralización nueva', esq:'3b', di:true, name:'Recarga VE · contador propio (3b)',
    txt:'Igual que el 3a, pero el contador de la recarga va en una centralización nueva, solo para la recarga.'},
  c1a:{grp:'Garaje comunitario', lab:'Troncal con contador secundario en cada plaza', esq:'1a', multi:true, spl:true, name:'Recarga VE · garaje comunitario (1a)',
    txt:'Contador principal en el origen y una línea troncal por el garaje; en cada estación de recarga, su contador secundario y sus protecciones.'},
  c1b:{grp:'Garaje comunitario', lab:'Troncal con contadores secundarios en centralización nueva', esq:'1b', multi:true, spl:true, name:'Recarga VE · garaje comunitario (1b)',
    txt:'Contador principal en el origen; los contadores secundarios van juntos en una centralización nueva para la recarga y de ahí sale un circuito a cada plaza.'},
  c1c:{grp:'Garaje comunitario', lab:'Cuadro con un contador secundario por plaza', esq:'1c', multi:true, spl:true, name:'Recarga VE · garaje comunitario (1c)',
    txt:'Contador principal y un cuadro con los contadores secundarios y las protecciones de cada plaza; de él sale un circuito a cada estación.'},
  c4b:{grp:'Garaje comunitario', lab:'Circuitos desde los servicios generales del garaje', esq:'4b', multi:true, name:'Recarga VE · servicios generales (4b)',
    txt:'Los circuitos de recarga salen del cuadro de servicios generales del garaje (la recarga la paga la comunidad).'},
  emp:{grp:'Empresa, hotel o aparcamiento', lab:'Cuadro de recarga con varios puntos', esq:'', multi:true, name:'Recarga VE · cuadro de recarga',
    txt:'Cuadro propio para la recarga con un circuito para cada punto (aparcamientos de empresas, hoteles, comercios o públicos).'}
};
let VG = null;
function veReset(key){
  const k = Object.prototype.hasOwnProperty.call(VE_PRE, key) ? key : 'u4a', P = VE_PRE[k], old = VG || {};
  VG = {preset:k, name:P.name, pot:old.pot || (P.multi && k === 'emp' ? '22' : '7.4'), n:old.n || (P.multi ? 4 : 1), dif:old.dif || 'A', spl:old.spl != null ? old.spl : true,
    L:old.L != null ? old.L : (P.multi ? 40 : 15), met:old.met || 'B1', ins:old.ins || 'PVC', iga:old.iga || '40', viv:old.viv != null ? old.viv : true};
}
/* Lo que lleva cada punto, cable y previsión de cargas */
function veCalc(E){
  const P = VE_PRE[E.preset], pw = VE_POT.find(q => q.k === E.pot) || VE_POT[1], tri = pw.tri, A = pw.A;
  const n = P.multi ? clamp(Math.round(+E.n || 1), 1, 10) : 1, L = isFinite(+E.L) ? clamp(+E.L, 0, 500) : 0;
  const nc = tri ? 4 : 2, polos = tri ? '4P' : '2P';
  const r = {P, pw, tri, A, n, L, nc, polos, warn:[], info:[]};
  r.pia = {In:String(A), curva:'C', polos:tri ? '4P' : '1P+N'};
  r.dif = {In:A <= 25 ? '25' : '40', sens:'30', clase:E.dif === 'B' ? 'B' : 'A', polos};
  /* Línea del punto: Iz ≥ magnetotérmico y caída ≤ 5 % (ITC-BT-52); la derivación individual, 6 mm² como mínimo y
     caída ≤ 1 % con contadores centralizados (ITC-BT-15). */
  const base = {met:E.met, ins:E.ins, tri, cosf:1};
  if (P.di) {
    r.diC = CAB.elegir(Object.assign({Ib:A, In:A, I:A, L, min:6, dumax:1}, base));
    r.circ = CAB.elegir(Object.assign({Ib:A, In:A, I:A, L:3, min:2.5}, base));
  } else if (P.esq === '1a' || P.esq === '1b' || P.esq === '1c') {
    const f = E.spl ? 0.3 : 1;
    r.It = Math.max(A, n * pw.kW * 1000 * f / (Math.sqrt(3) * 400));
    r.troncal = CAB.elegir(Object.assign({}, base, {tri:true, Ib:r.It, In:r.It, I:r.It, L, min:6, dumax:3}));
    r.igaG = String([25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250].find(v => v >= r.It) || 250);
    r.circ = CAB.elegir(Object.assign({Ib:A, In:A, I:A, L:P.esq === '1a' ? 3 : 15, min:2.5, dumax:2}, base));
  } else {
    r.circ = CAB.elegir(Object.assign({Ib:A, In:A, I:A, L, min:2.5, dumax:5}, base));
  }
  if (!r.circ || (P.di && !r.diC) || ((P.esq === '1a' || P.esq === '1b' || P.esq === '1c') && !r.troncal)) r.warn.push('Con esa longitud no sale ninguna sección de la tabla: acorta la línea o divide la instalación.');
  r.kwTot = n * pw.kW * ((P.esq === '1a' || P.esq === '1b' || P.esq === '1c') && E.spl ? 0.3 : 1);
  r.Itot = tri ? n * A : Math.ceil(n / 3) * A;
  if ((P.esq === '4b' || P.esq === '') && r.Itot > 250) r.warn.push(`Todos los puntos a la vez son ${fmt1(r.Itot)} A por fase: pon un sistema de gestión de cargas que reparta la potencia.`);
  if (P.multi && !tri && n > 1) r.info.push('Los puntos monofásicos se reparten entre las tres fases del cuadro.');
  if (P.esq === '4a' || P.esq === '2') {
    const igaA = +E.iga || 40, kwIga = (tri ? Math.sqrt(3) * 400 : 230) * igaA / 1000;
    if (pw.kW > kwIga * 0.8) r.warn.push(`La recarga de ${fmt1(pw.kW)} kW se come casi toda la potencia del IGA de ${igaA} A (${fmt1(kwIga)} kW): pon un IGA mayor o un gestor de carga que baje la recarga cuando la casa consume.`);
  }
  if (tri && P.esq === '4a' && P.grp.startsWith('Vivienda')) r.info.push('Una recarga trifásica necesita que la vivienda tenga suministro trifásico.');
  return r;
}
const veCab = (c, nc) => c ? CAB.txt(c.s, nc) : '—';
function veGenerate(E){
  const R = veCalc(E), P = R.P, pw = R.pw, tri = R.tri;
  const name = String(E.name || P.name).trim().slice(0, 120) || P.name;
  const tri3 = tri || P.multi;
  const sis = tri3 ? '3L+N+PE' : 'L+N+PE', ten = tri3 ? '400/230 V ~ 50 Hz' : '230 V ~ 50 Hz';
  const veP = i => ({ref:R.n > 1 ? 'Plaza ' + (i + 1) : '', sigla:'VE', nombre:'SAVE modo 3', pot:fmt1(pw.kW) + ' kW' + (pw.kW > 3.7 ? ' · tipo 2' : '')});
  const sob = {tipo:'Trans. + perm.'};
  const circTxt = veCab(R.circ, R.nc) + (R.L && !P.di && !/^1[abc]$/.test(P.esq) ? ' · ' + fmt1(R.L) + ' m' : '');
  let d;
  /* Vivienda unifamiliar con sus circuitos: el mismo cuadro del generador de vivienda, con el C13 y su punto de recarga. */
  if (E.preset === 'u4a' && E.viv) {
    const cfg = {name, tri, iga:String(E.iga || '40'), sob:true, di:diTxt(E.iga || '40', tri), grupos:[mkGrp(C_BAS), {In:R.dif.In, sens:'30', clase:R.dif.clase, circ:[{c:'C13', d:'Recarga del vehículo eléctrico', In:R.pia.In, cable:circTxt}]}]};
    d = generate(cfg);
    const o = d.els.find(e => e.type === 'sym' && e.k === 'salida' && e.p.circ === 'C13');
    if (o) {
      /* El cable va en la etiqueta del punto de recarga (como lo llevaba la salida del circuito) */
      o.k = 've'; o.p = Object.assign(defaults('ve'), veP(0), {ref:'C13'});
      o.p.pot = o.p.pot + ' · ' + circTxt;
      const pia = d.els.find(e => e.type === 'sym' && e.k === 'pia' && Math.abs(e.x - o.x) < 0.01 && e.y < o.y && e.p.In === R.pia.In);
      if (pia) pia.p.polos = R.pia.polos;
    }
    d.page.fmt = 'a3';
  } else {
    d = newDoc(name); d.page.fmt = 'a3';
    const D = esqDraw(d), X = 50;
    const red = (x, y, nombre) => D.S('red', x, y, {nombre, tension:ten, sistema:sis});
    const punto = (x, y, i, extra) => D.chain(x, y, (extra || []).concat([{k:'dif', p:R.dif}, {k:'pia', p:R.pia}, {k:'ve', p:veP(i), w:circTxt, gap:10}]));
    const plazas = (y, xs, extraOf) => { D.bus(y, xs); xs.forEach((x, i) => punto(x, y, i, extraOf ? extraOf(i) : null)); };
    const xsOf = (x, n, pitch) => Array.from({length:n}, (_, i) => x + i * (pitch || 32));
    if (P.esq === '4a') {
      /* Cuadro de la vivienda con el C13 y, en un edificio, la plaza con su propia protección contra sobretensiones */
      red(X, 22, 'Derivación individual de la vivienda');
      let y = D.chain(X, 32, [{k:'iga', p:{tipo:'IGA', In:String(E.iga || '40'), polos:tri ? '4P' : '2P', curva:'C'}, w:diTxt(E.iga || '40', tri), gap:10}]);
      const xs = [X, X + 34, X + 68]; y = D.drop(X, y, 6); D.bus(y, xs);
      D.chain(xs[0], y, [{k:'sobret', p:sob}]);
      D.chain(xs[1], y, [{k:'salida', p:{circ:'C1…C12', desc:'Circuitos de la vivienda', cable:'', pot:'', extra:''}}]);
      if (E.preset === 'e4a') {
        const yb = D.chain(xs[2], y, [{k:'dif', p:R.dif}, {k:'pia', p:R.pia}]);
        D.F(X - 14, 42, xs[2] + 26, yb + 6, 'Cuadro de la vivienda (CGMP)', X);
        /* Por zonas comunes hasta la plaza; allí, otra protección contra sobretensiones junto a la estación */
        const yp = yb + 34;
        D.W([[xs[2], yb], [xs[2], yp]], circTxt + ' · por zonas comunes (ITC-BT-15)');
        D.bus(yp, [xs[2], xs[2] + 30]);
        D.chain(xs[2] + 30, yp, [{k:'sobret', p:sob}]);
        D.chain(xs[2], yp, [{k:'ve', p:Object.assign(veP(0), {ref:'C13'}), gap:10}]);
        D.F(xs[2] - 14, yp - 6, xs[2] + 54, yp + 30, 'Plaza de garaje', xs[2]);
      } else {
        const yb = D.chain(xs[2], y, [{k:'dif', p:R.dif}, {k:'pia', p:R.pia}]);
        D.F(X - 14, 42, xs[2] + 26, yb + 6, 'Cuadro de la vivienda (CGMP)', X);
        D.chain(xs[2], yb, [{k:'ve', p:Object.assign(veP(0), {ref:'C13'}), w:circTxt, gap:16}]);
      }
    } else if (P.esq === '2') {
      red(X, 22, 'Línea general de alimentación');
      let y = D.chain(X, 32, [{k:'fusible', p:{ref:'', In:R.pia.In, tipo:'gG'}, gap:8}, {k:'contador', p:{nombre:'Contador de la vivienda'}}]);
      D.F(X - 14, 38, X + 54, y + 4, 'Centralización de contadores', X);
      const xs = [X, X + 40]; y = D.drop(X, y, 8); D.bus(y, xs);
      D.chain(xs[0], y, [{k:'salida', p:{circ:'DI', desc:'Derivación existente a la vivienda', cable:'', pot:'', extra:''}, gap:10}]);
      const yb = D.chain(xs[1], y, [{k:'iga', p:{tipo:'IGA', In:R.pia.In, polos:R.polos, curva:'C'}, w:'DI nueva ' + veCab(R.diC, R.nc) + ' · ' + fmt1(R.L) + ' m', gap:26}]);
      const xs2 = [xs[1], xs[1] + 30], y2 = D.drop(xs[1], yb, 6); D.bus(y2, xs2);
      D.chain(xs2[1], y2, [{k:'sobret', p:sob}]);
      const yv = D.chain(xs2[0], y2, [{k:'dif', p:R.dif}, {k:'pia', p:R.pia}]);
      D.F(xs[1] - 14, yb - 26, xs2[1] + 24, yv + 6, 'Cuadro de la recarga', xs[1]);
      D.chain(xs2[0], yv, [{k:'ve', p:veP(0), w:circTxt, gap:12}]);
    } else if (P.esq === '3a' || P.esq === '3b') {
      red(X, 22, 'Línea general de alimentación');
      let y = D.chain(X, 32, [{k:'fusible', p:{ref:'', In:R.pia.In, tipo:'gG'}, gap:8}, {k:'contador', p:{nombre:'Contador de la recarga'}}]);
      D.F(X - 14, 38, X + 54, y + 4, P.esq === '3b' ? 'Centralización nueva para la recarga' : 'Centralización de contadores (la que ya hay)', X);
      const yb = D.chain(X, y, [{k:'iga', p:{tipo:'IGA', In:R.pia.In, polos:R.polos, curva:'C'}, w:'DI ' + veCab(R.diC, R.nc) + ' · ' + fmt1(R.L) + ' m', gap:28}]);
      const xs = [X, X + 30], y2 = D.drop(X, yb, 6); D.bus(y2, xs);
      D.chain(xs[1], y2, [{k:'sobret', p:sob}]);
      const yv = D.chain(X, y2, [{k:'dif', p:R.dif}, {k:'pia', p:R.pia}]);
      D.F(X - 14, yb - 26, xs[1] + 24, yv + 6, 'Cuadro de la plaza', X);
      D.chain(X, yv, [{k:'ve', p:veP(0), w:circTxt, gap:12}]);
    } else if (/^1[abc]$/.test(P.esq)) {
      red(X, 20, 'Línea general de alimentación');
      let y = D.chain(X, 30, [{k:'fusible', p:{ref:'', In:R.igaG, tipo:'gG'}, gap:5}, {k:'contador', p:{nombre:'Contador principal de la recarga'}}]);
      D.F(X - 14, 32, X + 54, y + 3, 'Centralización de contadores', X);
      const yi = D.chain(X, y, [{k:'iga', p:{tipo:'IGA', In:R.igaG, polos:'4P', curva:'C'}, w:'Línea ' + veCab(R.troncal, 4), gap:8}]);
      const side = [X, X + 30].concat(E.spl ? [X + 82] : []), ys = D.drop(X, yi, 5); D.bus(ys, side);
      D.chain(side[1], ys, [{k:'sobret', p:sob}]);
      if (E.spl) D.chain(side[2], ys, [{k:'carga', p:{sigla:'SPL', nombre:'Protección de la LGA', pot:''}}]);
      const yd = D.chain(X, ys, [{k:'dif', p:{In:String(Math.max(40, +R.igaG)), sens:'300', clase:'A', polos:'4P', ref:'Selectivo S'}}]);
      D.F(X - 14, y + 6, side[side.length - 1] + 40, yd + 3, 'Cuadro general de la recarga', X);
      const xs = xsOf(X, R.n), yt = yd + 16;
      if (P.esq === '1a') {
        D.W([[X, yd], [X, yt]], 'Troncal ' + veCab(R.troncal, 4) + ' · ' + fmt1(R.L) + ' m');
        plazas(yt, xs, () => [{k:'contador', p:{nombre:'Secundario'}, gap:6}]);
        D.F(X - 14, yt - 6, xs[xs.length - 1] + 24, yt + 100, 'Estaciones de recarga (en cada plaza)', X);
      } else {
        /* 1b: contadores secundarios en una centralización nueva; 1c: en el cuadro de la recarga, con sus protecciones */
        D.W([[X, yd], [X, yt]], P.esq === '1b' ? 'Troncal ' + veCab(R.troncal, 4) : '');
        D.bus(yt, xs);
        const yc = Math.max(...xs.map(x => P.esq === '1b' ? D.chain(x, yt, [{k:'contador', p:{nombre:'Secundario'}, gap:6}]) : D.chain(x, yt, [{k:'contador', p:{nombre:'Secundario'}, gap:6}, {k:'dif', p:R.dif}, {k:'pia', p:R.pia}])));
        D.F(X - 14, yt - 6, xs[xs.length - 1] + 24, yc + 4, P.esq === '1b' ? 'Centralización de contadores secundarios' : 'Cuadro con los contadores secundarios', X);
        xs.forEach((x, i) => D.chain(x, yc, P.esq === '1b' ? [{k:'dif', p:R.dif, gap:12, w:veCab(R.circ, R.nc)}, {k:'pia', p:R.pia}, {k:'ve', p:veP(i), gap:8}] : [{k:'ve', p:veP(i), w:veCab(R.circ, R.nc), gap:16}]));
      }
    } else {
      /* 4b y cuadro de recarga: un circuito con su diferencial y su magnetotérmico para cada punto */
      red(X, 22, P.esq === '4b' ? 'Derivación de servicios generales' : 'Línea de alimentación');
      const igaA = String([25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250].find(v => v >= R.Itot) || 250);
      const yi = D.chain(X, 32, [{k:'iga', p:{tipo:'IGA', In:igaA, polos:'4P', curva:'C'}, gap:10}]);
      const xs = xsOf(X, R.n), side = xs[xs.length - 1] + 32, ys = D.drop(X, yi, 6);
      D.bus(ys, xs.concat([side]));
      D.chain(side, ys, [{k:'sobret', p:sob}]);
      const yb = Math.max(...xs.map(x => D.chain(x, ys, [{k:'dif', p:R.dif}, {k:'pia', p:R.pia}])));
      D.F(X - 14, 34, side + 24, yb + 5, P.esq === '4b' ? 'Cuadro de servicios generales del garaje' : 'Cuadro de recarga', X);
      xs.forEach((x, i) => D.chain(x, yb, [{k:'ve', p:veP(i), w:circTxt, gap:16}]));
    }
    esqNotas(D, veNotas(E, R));
  }
  d.info.titulo = name;
  if (E.preset === 'u4a' && E.viv) esqNotas(esqDraw(d), veNotas(E, R));
  return d;
}
function veNotas(E, R){
  const P = R.P, out = [];
  out.push(`${P.esq ? 'Esquema ' + P.esq + ' de la ITC-BT-52' : 'Instalación de recarga (ITC-BT-52)'}. Cada punto: magnetotérmico curva C de ${R.A} A y diferencial de 30 mA ${R.dif.clase === 'B' ? 'tipo B' : 'tipo A'} propios (apartados 6.1 y 6.3).`);
  if (R.dif.clase !== 'B') out.push('Diferencial tipo A: el cargador debe detectar las fugas de continua de 6 mA; si no, tipo B o tipo A con detector RDC-DD (UNE-HD 60364-7-722).');
  out.push('Protección contra sobretensiones transitorias y temporales (apartado 6.4); si la estación está lejos del cuadro, otra junto a ella.');
  out.push(`Cable de cobre de 2,5 mm² como mínimo, 450/750 V (0,6/1 kV en exterior); caída de tensión ≤ 5 % hasta el punto de recarga${R.circ ? ' (este circuito: ' + fmt2(R.circ.du) + ' %)' : ''}.`);
  if (P.di && R.diC) out.push(`Derivación individual de ${fmtN(R.diC.s)} mm² (mínimo 6 mm²; caída ≤ 1 % con contadores centralizados, ITC-BT-15): ${fmt2(R.diC.du)} %.`);
  if (/^1[abc]$/.test(P.esq)) out.push(`Previsión: ${R.n} × ${fmt1(R.pw.kW)} kW × ${E.spl ? '0,3 (con SPL)' : '1 (sin SPL)'} = ${fmt1(R.kwTot)} kW. Diferencial del origen selectivo o retardado.`);
  if (!/^1[abc]$/.test(P.esq) && P.multi && R.Itot > 250) out.push(`Todos los puntos a la vez suman ${fmt1(R.Itot)} A por fase: hace falta un sistema de gestión de cargas que limite la potencia a la del IGA.`);
  out.push(`Tomas y conectores a 0,6 m del suelo como mínimo${R.pw.kW > 3.7 ? '; con más de 3,7 kW, base o conector tipo 2 dentro del SAVE (modo 3)' : ''}.`);
  return out;
}

