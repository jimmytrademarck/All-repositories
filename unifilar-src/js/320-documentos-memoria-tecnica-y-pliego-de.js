/* ---------- Documentos: memoria técnica y pliego de condiciones ----------
   Salen del propio esquema (cajetín, cuadro, circuitos y cálculos) en un PDF A4 con portada, con las hojas del esquema
   al final. Lo que el esquema no sabe (empresa instaladora, potencia prevista, observaciones) se escribe en la ventana y
   se guarda con él. Son la base de la documentación: revísalos y complétalos antes de presentarlos. */
const DOC_FIELDS = [['empresa', 'Empresa instaladora'], ['registro', 'Nº de registro'], ['instalador', 'Instalador autorizado'], ['potencia', 'Potencia prevista (W)'], ['obs', 'Descripción y observaciones']];
function docBuild(blocks, o){
  const W = 210, H = 297, M = 20, CW = W - 2 * M, pages = []; let pr = null, y = 0;
  const T = (x, yy, s, size, bold, anchor, c) => pr.push({t:'x', x, y:yy, s:String(s), size, bold:!!bold, anchor:anchor || 'start', base:'alpha', rot:0, c:c || '#16191B'});
  const L = (x0, y0, x1, y1, w, c) => pr.push({t:'p', pts:[[x0, y0], [x1, y1]], w:w || 0.2, c:c || '#BDBDBD', fill:'none'});
  const wrap = (s, w, size, bold) => {
    const out = [];
    String(s == null ? '' : s).split('\n').forEach(par => {
      let cur = '';
      par.split(/\s+/).filter(Boolean).forEach(wd => { const t = cur ? cur + ' ' + wd : wd; if (cur && textW(t, size, bold) > w) { out.push(cur); cur = wd; } else cur = t; });
      out.push(cur);
    });
    return out.length ? out : [''];
  };
  const np = () => { pr = []; pages.push(pr); y = M + 4; };
  const need = h => { if (!pr || y + h > H - M - 6) np(); };
  /* Portada */
  if (o.cover) {
    pr = []; pages.push(pr);
    pr.push({t:'p', pts:[[0, 0], [W, 0], [W, 92], [0, 92]], close:true, w:0, c:'#16191B', fill:'#16191B'});
    pr.push({t:'p', pts:[[0, 92], [W, 92], [W, 96], [0, 96]], close:true, w:0, c:'#F2B705', fill:'#F2B705'});
    T(M, 34, o.cover.over, 3.6, true, 'start', '#F2B705');
    wrap(o.cover.title, CW, 11, true).forEach((l, i) => T(M, 50 + i * 12, l, 11, true, 'start', '#FFFFFF'));
    T(M, 82, o.cover.sub, 4.2, false, 'start', '#D9DCD8');
    if (o.logo) { const iw = +o.logo.w || 1, ih = +o.logo.h || 1, k = Math.min(40 / iw, 24 / ih); pr.push({t:'i', m:[iw * k, 0, 0, ih * k, W - M - iw * k, 112], src:o.logo.src}); }
    y = 118;
    const rw = o.logo ? CW - 50 : CW;
    o.cover.rows.filter(r => r[1]).forEach(([k, v]) => { const ls = wrap(v, rw, 4.6, false); T(M, y, k.toUpperCase(), 2.6, true, 'start', '#6B7177'); ls.forEach((l, i) => T(M, y + 6 + i * 5.6, l, 4.6, false)); y += 8 + ls.length * 5.6 + 4; });
    T(M, H - 18, o.cover.foot, 3, false, 'start', '#6B7177');
    pr = null;
  }
  /* Alto de una tabla (para no dejar su título solo al final de la página) */
  const tabH = b => { const cols = b.cols, tot = cols.reduce((a, c) => a + c[1], 0), ws = cols.map(c => c[1] / tot * CW), size = b.size || 2.8, lh = size * 1.4; return 12 + b.rows.reduce((a, r) => a + Math.max(...r.map((x, i) => wrap(x, ws[i] - 2, size, i === 0).length)) * lh + 2.2, 0); };
  blocks.forEach((b, bi) => {
    const nx = blocks[bi + 1], nxT = nx && nx.t === 'table' ? tabH(nx) : 0, keep = nxT && nxT < 110 ? nxT : 0;
    if (b.t === 'h1') { need(Math.max(34, 20 + keep)); if (y > M + 8) y += 4; T(M, y + 6, b.s, 7, true); y += 10; L(M, y, M + 24, y, 1.2, '#F2B705'); y += 6; }
    else if (b.t === 'title') { need(30); T(M, y + 10, b.s, 9, true); y += 16; L(M, y, M + CW, y, 0.6, '#16191B'); y += 8; }
    else if (b.t === 'h2') { need(Math.max(22, 10 + keep)); y += 2; T(M, y + 4, b.s, 4.4, true); y += 8; }
    else if (b.t === 'p' || b.t === 'li' || b.t === 'small') {
      const size = b.t === 'small' ? 2.9 : 3.3, lh = size * 1.5, ind = b.t === 'li' ? 5 : 0, ls = wrap(b.s, CW - ind, size, false);
      ls.forEach((l, i) => { need(lh); if (b.t === 'li' && i === 0) T(M + 1, y + size, '•', size, true, 'start', '#8A6A00'); T(M + ind, y + size, l, size, false, 'start', b.t === 'small' ? '#555' : '#16191B'); y += lh; });
      y += b.t === 'li' ? 0.6 : 2.2;
    }
    else if (b.t === 'kv') {
      b.rows.filter(r => r[1] != null && String(r[1]) !== '').forEach(([k, v]) => {
        const ls = wrap(v, CW * 0.62, 3.2, false), h = Math.max(1, ls.length) * 4.6 + 2.4; need(h);
        T(M, y + 3.4, k, 3, true, 'start', '#444'); ls.forEach((l, i) => T(M + CW * 0.38, y + 3.4 + i * 4.6, l, 3.2, false)); y += h; L(M, y - 1, M + CW, y - 1, 0.15, '#DDD');
      });
      y += 3;
    }
    else if (b.t === 'table') {
      const cols = b.cols, tot = cols.reduce((a, c) => a + c[1], 0), ws = cols.map(c => c[1] / tot * CW), size = b.size || 2.8, lh = size * 1.4;
      const head = () => { need(10); let x = M; cols.forEach((c, i) => { T(c[2] === 'end' ? x + ws[i] - 1 : x + 1, y + 3, c[0], 2.5, true, c[2] === 'end' ? 'end' : 'start', '#555'); x += ws[i]; }); y += 5; L(M, y, M + CW, y, 0.35, '#222'); y += 2.5; };
      const rh = r => Math.max(...r.map((s, i) => wrap(s, ws[i] - 2, size, i === 0).length)) * lh + 2.2, all = b.rows.reduce((a, r) => a + rh(r), 0);
      if (all < 110) need(all + 12);
      head();
      b.rows.forEach(r => {
        const wr = r.map((s, i) => wrap(s, ws[i] - 2, size, i === 0)), n = Math.max(...wr.map(w => w.length)), h = n * lh + 2.2;
        if (y + h > H - M - 6) { np(); head(); }
        let x = M; wr.forEach((ls, i) => { ls.forEach((l, j) => T(cols[i][2] === 'end' ? x + ws[i] - 1 : x + 1, y + size + j * lh, l, size, i === 0, cols[i][2] === 'end' ? 'end' : 'start')); x += ws[i]; });
        y += h; L(M, y - 1, M + CW, y - 1, 0.15, '#DDD');
      });
      y += 4;
    }
    else if (b.t === 'sp') y += b.h || 4;
  });
  const N = pages.length;
  pages.forEach((p, i) => { if (o.cover && i === 0) return; p.push({t:'x', x:W - M, y:H - 10, s:o.foot + ' · ' + (i + 1) + ' / ' + (N + (o.extra ? o.extra.length : 0)), size:2.4, bold:false, anchor:'end', base:'alpha', rot:0, c:'#777'}); p.push({t:'p', pts:[[M, H - 14], [W - M, H - 14]], w:0.2, c:'#CCC', fill:'none'}); });
  return {pages, sizes:pages.map(() => [W, H])};
}
const docN = v => { const x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(x) ? x : NaN; };
function docData(){
  const p = projOf(doc), sheets = p ? projSheets(p.id) : [doc], d = doc, I = d.info || {}, m = d.memo || {};
  let C = null, X = null, B = null;
  try { C = calcOf(d); X = calcMore(d, C); } catch (e) { C = null; }
  try { B = bolOf(sheets).b; } catch (e) { B = null; }
  const all = [].concat(...sheets.map(s => s.els || [])).filter(e => e && e.type === 'sym' && SYM[e.k]);
  const has = ks => all.some(e => ks.indexOf(e.k) >= 0);
  const esp = [];
  if (has(['ve'])) esp.push(['ITC-BT-52', 'Infraestructura para la recarga de vehículos eléctricos']);
  if (has(['fv', 'inversor'])) esp.push(['ITC-BT-40', 'Instalaciones generadoras de baja tensión (autoconsumo fotovoltaico, RD 244/2019)']);
  if (has(['motor', 'bomba', 'gpresion', 'ventilador', 'ascensor'])) esp.push(['ITC-BT-47', 'Instalación de receptores: motores']);
  if (has(['batcond'])) esp.push(['ITC-BT-48', 'Transformadores, autotransformadores y condensadores']);
  if (has(['piscina'])) esp.push(['ITC-BT-31', 'Piscinas y fuentes']);
  const tri = B ? B.tension === '400' : false;
  const igaIn = C && C.iga ? C.iga.In : docN(B && B.iga && B.iga.in);
  const pot = docN(m.potencia) > 0 ? docN(m.potencia) : (B && docN(B.potencia) > 0 ? docN(B.potencia) : NaN);
  const viv = C ? C.S.uso === 'viv' : true;
  return {p, sheets, d, I, m, C, X, B, esp, tri, igaIn, pot, viv, name:p ? p.name : d.name};
}
const fmtW = v => isFinite(v) ? String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' W' : '';
function docMemoria(D){
  const {I, m, C, X, B, esp, tri, igaIn, pot, viv} = D, bl = [];
  const H1 = s => bl.push({t:'h1', s}), H2 = s => bl.push({t:'h2', s}), P = s => s && bl.push({t:'p', s}), LI = s => s && bl.push({t:'li', s}), SM = s => s && bl.push({t:'small', s}), KV = rows => bl.push({t:'kv', rows});
  H1('1. Datos generales');
  KV([['Titular', I.titular || '(sin escribir: complétalo en el cajetín)'], ['Emplazamiento', I.emplazamiento || '(sin escribir: complétalo en el cajetín)'], ['Uso de la instalación', C ? C.uso.n : ''],
    ['Tipo de suministro', tri ? 'Trifásico 3 × 400/230 V, 50 Hz' : 'Monofásico 230 V, 50 Hz'], ['Potencia prevista', fmtW(pot) + (docN(m.potencia) > 0 ? '' : isFinite(pot) ? ' (la del interruptor general automático)' : '')],
    viv && isFinite(pot) ? ['Grado de electrificación (ITC-BT-25)', pot > 5750 ? 'Elevada (más de 5.750 W)' : 'Básica (hasta 5.750 W)'] : ['', ''],
    ['Empresa instaladora', m.empresa], ['Nº de registro', m.registro], ['Instalador autorizado', m.instalador || I.autor], ['Fecha', I.fecha]]);
  if (m.obs) P(m.obs);
  H1('2. Instalación de enlace');
  const di = C ? C.di : null;
  KV([['Derivación individual', di && isFinite(di.sec) ? fmtN(di.sec) + ' mm² de cobre' + (isFinite(di.len) ? ', ' + fmt1(di.len) + ' m' : '') : '(sin datos: escríbelos en «Caída de tensión y cortocircuito»)'],
    ['Contadores', C ? CALC_DI[C.S.diLim] : ''], ['Caída de tensión en la DI', di && isFinite(di.du) ? fmt2(di.du) + ' % (máximo ' + fmt1(di.lim) + ' %, ITC-BT-15)' + (di.ok ? ': cumple' : ': NO cumple') : ''],
    ['Cortocircuito en el cuadro', C && isFinite(C.iccQ) ? kA(C.iccQ) + ' (método de la Guía técnica, anexo 3)' : '']]);
  H1('3. Cuadro general de mando y protección');
  const igaT = B && B.iga && B.iga.in ? 'Interruptor general automático de ' + B.iga.in + ' A' + (B.iga.polos ? ', ' + B.iga.polos : '') + (B.iga.curva ? ', curva ' + B.iga.curva : '') + (B.iga.pdc ? ', poder de corte ' + B.iga.pdc + ' kA' : '') : '';
  LI(igaT || 'Interruptor general automático: (no está en el esquema)');
  if (B && B.sobret && B.sobret.transit) LI('Protección contra sobretensiones ' + (B.sobret.perm ? 'transitorias y permanentes' : 'transitorias') + ' (ITC-BT-23).');
  (B ? B.difs : []).forEach((f, i) => LI('Interruptor diferencial ' + (i + 1) + ': ' + [f.in ? f.in + ' A' : '', f.sens ? f.sens + ' mA' : '', f.tipo ? 'tipo ' + f.tipo : '', f.polos].filter(Boolean).join(', ') + '.'));
  H1('4. Circuitos');
  if (C && C.rows.length) bl.push({t:'table', cols:[['Circuito', 1.1], ['Descripción', 2.6], ['Protección', 1.2], ['Cable', 1.6], ['L (m)', 0.8, 'end'], ['I (A)', 0.8, 'end'], ['Caída', 1, 'end'], ['Resultado', 1.2]],
    rows:C.rows.map(r => [r.code || '—', r.desc || '', r.prot ? (r.prot.txt || r.prot.tipo) : '—', r.cable || '—', isFinite(r.L) ? fmt1(r.L) : '—', isFinite(r.Ib) ? fmt1(r.Ib) : '—', isFinite(r.du) ? fmt2(r.du) + ' %' : '—', {ok:'Cumple', warn:'Revisar', ko:'NO cumple'}[r.lvl] || ''])});
  else P('El esquema no tiene circuitos.');
  H1('5. Cálculos justificativos');
  H2('Caída de tensión');
  P('ΔU = 2·L·I·cos φ/(γ·S) en monofásico y √3·L·I·cos φ/(γ·S) en trifásico, con el cobre a su temperatura de servicio (γ = 48 en PVC a 70 °C, 44 en XLPE a 90 °C). Límites: ' + (C ? (C.uso.alu === C.uso.otr ? fmt1(C.uso.alu) + ' %' : fmt1(C.uso.alu) + ' % en alumbrado y ' + fmt1(C.uso.otr) + ' % en los demás usos') : '') + ' desde el origen de la instalación interior (ITC-BT-19), 5 % hasta el punto de recarga (ITC-BT-52). Sin potencia del circuito se calcula con la intensidad de su protección, lo más desfavorable.');
  H2('Cortocircuito');
  P('Icc = 0,8·U/R (Guía técnica de aplicación, anexo 3), con U = 230 V y R la resistencia de fase y neutro desde la caja general de protección: a 20 °C (ρ = 0,018 Ω·mm²/m) para la máxima, que debe soportar el poder de corte de cada protección (y 4,5 kA como mínimo en el IGA, ITC-BT-17), y con el cobre caliente para la mínima al final de cada circuito, que debe hacer disparar al instante su magnetotérmico (curva B 5·In, C 10·In, D 20·In).');
  if (C) C.rows.filter(r => isFinite(r.iccEnd)).forEach(r => LI((r.code || r.desc) + ': Icc en el cuadro ' + kA(r.iccStart) + ', mínima al final ' + kA(r.iccEnd) + (r.prot && isFinite(r.prot.Im) ? (r.iccEnd >= r.prot.Im ? ' ≥ ' : ' < ') + fmt1(r.prot.Im) + ' A de disparo instantáneo.' : '.')));
  if (X && X.sel.pairs.length) {
    H2('Selectividad');
    const G = []; X.sel.pairs.forEach(p => { const c = (p.circ || []).filter(Boolean), dn = p.dnN + (c.length ? ' (' + c.join(', ') + ')' : ''), g = G.find(x => x.up === p.upN && x.msg === p.msg); if (g) { if (g.dn.indexOf(dn) < 0) g.dn.push(dn); } else G.push({up:p.upN, msg:p.msg, dn:[dn]}); });
    const y = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1] : a[0];
    G.forEach(g => LI(g.up + ' sobre ' + y(g.dn) + ': ' + g.msg));
  }
  if (X && X.fases.tri) { H2('Reparto de fases'); P('L1 ' + fmt2(X.fases.tot.L1 / 1000) + ' kW · L2 ' + fmt2(X.fases.tot.L2 / 1000) + ' kW · L3 ' + fmt2(X.fases.tot.L3 / 1000) + ' kW (diferencia ' + Math.round(X.fases.des) + ' %).'); }
  H1('6. Puesta a tierra');
  const t = X ? X.tierra : null;
  if (t && isFinite(t.R) && D.d.calc && D.d.calc.t) P(t.Rs.map(x => x[0] + ' (' + x[2] + ')').join(' y ') + ' en terreno de ' + fmtN(t.rho) + ' Ω·m: resistencia estimada ' + fmt1(t.R) + ' Ω (ITC-BT-18, tabla 5). Con ' + Math.round(t.Ia * 1000) + ' mA de sensibilidad no debe pasar de ' + Math.round(t.Rmax) + ' Ω (' + t.Uc + ' V de tensión de contacto): ' + (t.ok ? 'cumple' : 'NO cumple') + '. Se medirá con telurómetro antes de la puesta en servicio.');
  else P('Toma de tierra con picas de acero cobreado unidas a la línea principal de tierra y al borne de tierra del cuadro (ITC-BT-18 e ITC-BT-26). Su resistencia se medirá con telurómetro.');
  if (esp.length) { H1('7. Instalaciones especiales'); esp.forEach(e => LI(e[0] + ': ' + e[1] + '.')); }
  H1((esp.length ? '8' : '7') + '. Normativa aplicada');
  ['Reglamento electrotécnico para baja tensión (Real Decreto 842/2002) y sus instrucciones técnicas complementarias ITC-BT.', 'Guía técnica de aplicación del REBT del Ministerio.', 'Normas UNE de la serie UNE-HD 60364 citadas en las ITC.', 'Normas particulares de la empresa distribuidora.'].concat(esp.map(e => e[0] + ': ' + e[1] + '.')).forEach(LI);
  H1((esp.length ? '9' : '8') + '. Planos');
  P('Se adjunta el esquema unifilar' + (D.sheets.length > 1 ? ' (' + D.sheets.length + ' hojas)' : '') + ' a continuación.');
  SM('Documento hecho con la app Esquemas unifilares a partir del esquema. Revísalo y complétalo antes de presentarlo.');
  return bl;
}
function docPliego(D){
  const {I} = D, bl = [];
  const H1 = s => bl.push({t:'h1', s}), P = s => bl.push({t:'p', s}), LI = s => bl.push({t:'li', s});
  H1('1. Objeto');
  P('Este pliego fija las condiciones de los materiales, de la ejecución, de las pruebas y del mantenimiento de la instalación eléctrica de baja tensión' + (I.emplazamiento ? ' situada en ' + I.emplazamiento : '') + (I.titular ? ', cuyo titular es ' + I.titular : '') + ', según el esquema y la memoria técnica que lo acompañan.');
  H1('2. Normativa');
  ['Reglamento electrotécnico para baja tensión (RD 842/2002) y sus instrucciones técnicas complementarias.', 'Guía técnica de aplicación del REBT.', 'Normas UNE citadas en las ITC y normas particulares de la empresa distribuidora.', 'Ley 31/1995 de prevención de riesgos laborales y RD 614/2001 sobre el riesgo eléctrico durante los trabajos.'].forEach(LI);
  H1('3. Materiales');
  ['Todos los materiales llevarán el marcado CE y cumplirán su norma UNE; se instalarán siguiendo las instrucciones del fabricante.',
   'Conductores de cobre, aislados, de 450/750 V en el interior (ES07Z1-K o similar) y de 0,6/1 kV en derivaciones individuales, enterrados y exteriores (RZ1-K o similar), no propagadores del incendio y con baja emisión de humos donde lo pida el REBT.',
   'Colores (ITC-BT-19): fases en marrón, negro y gris; neutro en azul claro; protección en verde-amarillo.',
   'Secciones: las del esquema, y nunca menos de las mínimas de la ITC-BT-25 en viviendas (1,5 mm² en alumbrado, 2,5 mm² en tomas de uso general).',
   'Tubos y canalizaciones según la ITC-BT-21, con el diámetro de su tabla para el número y la sección de los conductores, y espacio para ampliar.',
   'Cajas de registro y de mecanismos de material aislante, con las conexiones hechas con bornes o regletas, nunca retorciendo los conductores.',
   'Aparamenta de protección (IGA, diferenciales y magnetotérmicos) del calibre, curva, sensibilidad y poder de corte del esquema; el IGA, de 4,5 kA como mínimo (ITC-BT-17).',
   'Cuadros con envolvente de material aislante o metálico con puesta a tierra, con el grado de protección adecuado al local y espacio de reserva.'].forEach(LI);
  H1('4. Ejecución');
  ['Los trabajos los hará una empresa instaladora habilitada, con la instalación sin tensión y con las cinco reglas de oro para trabajos en instalaciones eléctricas.',
   'Los tubos se colocarán en recorridos horizontales y verticales, sin cruzarse con otras instalaciones a menos de la distancia de la ITC-BT-20, y con registros cada 15 m como mucho y en cada cambio de dirección importante.',
   'En los locales con bañera o ducha se respetarán los volúmenes y las protecciones de la ITC-BT-27.',
   'Cada circuito irá protegido en el cuadro por su magnetotérmico y su diferencial, rotulados con el nombre del circuito.',
   'Todas las masas y las tomas de corriente estarán unidas al conductor de protección; la toma de tierra y la línea principal de tierra cumplirán la ITC-BT-18 y la ITC-BT-26.',
   'Al acabar se dejarán los cuadros limpios, rotulados, con sus tapas y con el esquema unifilar a mano.'].forEach(LI);
  H1('5. Pruebas y verificaciones');
  P('Antes de la puesta en servicio, el instalador hará y anotará las verificaciones de la ITC-BT-05 y de la norma UNE-HD 60364-6:');
  ['Inspección visual de toda la instalación.', 'Continuidad de los conductores de protección y de las uniones equipotenciales.', 'Resistencia de aislamiento entre conductores y con tierra (como mínimo la de la tabla de la ITC-BT-19).', 'Resistencia de la puesta a tierra con telurómetro.', 'Disparo de cada diferencial (intensidad y tiempo de disparo).', 'Polaridad y orden de fases, y funcionamiento de cada circuito.'].forEach(LI);
  H1('6. Documentación');
  ['Certificado de instalación (boletín) firmado por el instalador autorizado.', 'Memoria técnica de diseño (o proyecto, si lo pide la ITC-BT-04), con el esquema unifilar.', 'Instrucciones de uso y mantenimiento para el titular.'].forEach(LI);
  H1('7. Uso y mantenimiento');
  ['El titular no modificará la instalación sin una empresa instaladora habilitada.', 'Se pulsará el botón de prueba de los diferenciales una vez al mes.', 'Ante cualquier anomalía se cortará la corriente desde el interruptor general y se avisará a una empresa instaladora.'].forEach(LI);
  bl.push({t:'small', s:'Pliego general hecho con la app Esquemas unifilares. Adáptalo a cada obra antes de presentarlo.'});
  return bl;
}
function docPDFOf(kind){
  const D = docData(), I = D.I, logo = hasLogo(D.d) ? {src:I.logo, w:I.logoW, h:I.logoH} : null;
  const title = kind === 'pliego' ? 'Pliego de condiciones' : 'Memoria técnica de diseño';
  const blocks = kind === 'pliego' ? docPliego(D) : kind === 'ambos' ? docMemoria(D).concat([{t:'sp', h:400}, {t:'title', s:'Pliego de condiciones'}]).concat(docPliego(D)) : docMemoria(D);
  const withPlans = kind !== 'pliego' && docOpen.planos !== false;
  const extra = withPlans ? D.sheets.map(s => ({prims:docPrims(s), size:pageSize(s.page)})) : null;
  const R = docBuild(blocks, {foot:title + ' · ' + D.name, extra, logo, cover:{over:'INSTALACIÓN ELÉCTRICA DE BAJA TENSIÓN', title:kind === 'ambos' ? 'Memoria técnica y pliego de condiciones' : title, sub:D.name,
    rows:[['Titular', I.titular], ['Emplazamiento', I.emplazamiento], ['Empresa instaladora', D.m.empresa], ['Instalador', D.m.instalador || I.autor], ['Fecha', I.fecha]], foot:'Según el REBT (RD 842/2002) y sus instrucciones técnicas complementarias'}});
  const pages = R.pages.concat(extra ? extra.map(e => e.prims) : []), sizes = R.sizes.concat(extra ? extra.map(e => e.size) : []);
  return pdfOf(pages, 210, 297, {title:title + ' · ' + D.name, sizes});
}
function docOpen(){
  if (!doc) return;
  if (sim) setSim(false);
  commit();
  const m = doc.memo || {}, D = docData(), e = s => hesc(String(s == null ? '' : s));
  const fld = (k, l) => k === 'obs' ? `<label class="f"><span class="fl">${e(l)}</span><textarea data-memo="${k}" rows="3" placeholder="Qué se instala, dónde y para qué">${e(m[k])}</textarea></label>`
    : `<label class="f"><span class="fl">${e(l)}</span><input type="${k === 'potencia' ? 'number' : 'text'}" ${k === 'potencia' ? 'inputmode="decimal"' : ''} data-memo="${k}" value="${e(m[k])}" placeholder="${k === 'potencia' ? (isFinite(D.pot) ? e(Math.round(D.pot)) : '') : k === 'instalador' ? e(D.I.autor) : ''}" autocomplete="off"></label>`;
  const kind = docOpen.kind || 'memoria';
  const chip = (k, l) => `<button class="chip" type="button" data-dk="${k}" aria-pressed="${String(k === kind)}">${e(l)}</button>`;
  const falta = [!D.I.titular && 'el titular', !D.I.emplazamiento && 'el emplazamiento'].filter(Boolean);
  $('#doc-body').innerHTML = `<div class="chips">${chip('memoria', 'Memoria técnica')}${chip('pliego', 'Pliego de condiciones')}${chip('ambos', 'Los dos en un PDF')}</div>
    ${kind !== 'pliego' ? `<div class="chips"><button class="chip" type="button" data-dpl="1" aria-pressed="${String(docOpen.planos !== false)}">Con el esquema al final</button><button class="chip" type="button" data-dpl="0" aria-pressed="${String(docOpen.planos === false)}">Sin el esquema</button></div>` : ''}
    <p class="hint" style="margin:0">Salen del esquema: el cajetín (titular, emplazamiento, fecha), el cuadro, los circuitos y los cálculos de «Caída de tensión y cortocircuito»${D.p ? ', de las ' + D.sheets.length + ' hojas del proyecto' : ''}. Completa aquí lo que el esquema no sabe; se guarda con él.${falta.length ? ' <b>Falta ' + falta.join(' y ') + ' en el cajetín.</b>' : ''}</p>
    <div class="dgrid">${DOC_FIELDS.filter(f => f[0] !== 'obs').map(f => fld(f[0], f[1])).join('')}</div>
    ${fld('obs', 'Descripción y observaciones')}`;
  if ($('#m-doc').hidden) { closeModals(); openModal('#m-doc'); }
}

$('#doc-body').addEventListener('click', e => {
  const k = e.target.closest('[data-dk]'); if (k) { docOpen.kind = k.dataset.dk; docOpen(); return; }
  const pl = e.target.closest('[data-dpl]'); if (pl) { docOpen.planos = pl.dataset.dpl === '1'; docOpen(); }
});
$('#doc-body').addEventListener('change', e => {
  const t = e.target; if (!doc || !t || !t.dataset || !t.dataset.memo) return;
  const v = String(t.value || '').trim();
  const m = Object.assign({}, doc.memo || {}); if (v) m[t.dataset.memo] = v.slice(0, t.dataset.memo === 'obs' ? 2000 : 200); else delete m[t.dataset.memo];
  if (Object.keys(m).length) doc.memo = m; else delete doc.memo;
  commit();
});
$('#doc-pdf').addEventListener('click', () => {
  if (!doc) return;
  const a = document.activeElement; if (a && a.dataset && a.dataset.memo) a.blur();
  commit();
  const kind = docOpen.kind || 'memoria', p = projOf(doc), name = p ? p.name : doc.name;
  let blob; try { blob = docPDFOf(kind); } catch (er) { toast('No se pudo crear el documento.'); return; }
  deliver(blob, safeName(name) + ' - ' + ({memoria:'memoria técnica', pliego:'pliego de condiciones', ambos:'memoria y pliego'}[kind]) + '.pdf', 'application/pdf', 'Documento');
});
$('#x-doc').addEventListener('click', docOpen);

/* ---------- Etiquetas para imprimir ----------
   · Cuadro: una tira con una etiqueta por aparato del carril, del ancho de sus módulos (18 mm cada uno), en el orden
     del cuadro (IGA, sobretensiones, cada diferencial con sus magnetotérmicos…): circuito, descripción y calibre.
   · Aparatos: una etiqueta por referencia (Q1, KM1, S2…), para marcar cada aparato.
   · Cables: los números de cable (dos por cable, uno para cada extremo).
   · Bornes: X1:1, X1:2… de cada regleta. */
const ETI_RAIL = k => { const D = SYM[k]; return !!D && !D.d2 && !D.cs && (D.cat === 'prot' || D.cat === 'man'); };
const ETI_MOD = {'1P':1, '1P+N':1, '2P':2, '3P':3, '3P+N':4, '4P':4};
const ETI_DEFMOD = {iga:2, icp:2, dif:2, mtdif:2, sobret:2, contactor:2, horario:1, telerruptor:1, guardamotor:3, fusible:1, fusec:1, pia:1};
function etiCuadro(d, mod2){
  const T = topoOf(d), rail = T.syms.filter(s => ETI_RAIL(s.k));
  const parent = new Map(), kids = new Map();
  rail.forEach(s => { const up = T.up(T.ins(s), x => ETI_RAIL(x.k) && x !== s); parent.set(s, up || null); });
  rail.forEach(s => { const p = parent.get(s); if (!kids.has(p)) kids.set(p, []); kids.get(p).push(s); });
  const byPos = (a, b) => a.x - b.x || a.y - b.y;
  const loads = T.syms.filter(s => BOL_LOADS.has(s.k));
  const firstRail = s => T.up(T.ins(s), x => ETI_RAIL(x.k));
  const under = new Map(); loads.forEach(l => { const r = firstRail(l); if (!r) return; if (!under.has(r)) under.set(r, []); under.get(r).push(l); });
  const desc = s => {
    const out = []; const add = x => { const l = under.get(x) || []; l.forEach(y => out.push(y)); (kids.get(x) || []).forEach(add); };
    add(s); return out;
  };
  const code = l => l.k === 'salida' ? String(l.p.circ || '') : String(l.p.ref || '');
  const dsc = l => l.k === 'salida' ? String(l.p.desc || '') : String(l.p.nombre || (SYM[l.k] && SYM[l.k].n) || '');
  const out = [];
  const visit = s => {
    const p = s.p || {}, D = SYM[s.k], pol = String(p.polos || '').toUpperCase().replace(/\s+/g, '');
    let m = ETI_MOD[pol] || ETI_DEFMOD[s.k] || 2;
    if (pol === '1P+N' && mod2) m = 2;
    const own = under.get(s) || [], all = desc(s);
    let a = '', b = '', c = '';
    if (isIGA(s)) { a = 'IGA'; b = 'General'; c = (p.curva || '') + (p.In || '') + (p.In ? ' A' : ''); }
    else if (DIFS.has(s.k) && !PROT.has(s.k)) { a = String(p.ref || '').trim() || 'ID'; b = [...new Set(all.map(code).filter(Boolean))].join(' ') || 'Diferencial'; c = [p.In ? p.In + ' A' : '', p.sens ? p.sens + ' mA' : ''].filter(Boolean).join(' · '); }
    else if (s.k === 'sobret') { a = String(p.ref || '').trim() || 'SOB'; b = 'Sobretensiones'; c = /^sobretensi/i.test(String(p.tipo || '')) ? '' : String(p.tipo || ''); }
    else if (PROT.has(s.k)) {
      const cs = [...new Set(own.map(code).filter(Boolean))];
      a = cs.join(' ') || String(p.ref || '').trim() || D.n;
      b = [...new Set(own.map(dsc).filter(Boolean))].join(', ') || (cs.length ? '' : D.n);
      c = s.k === 'guardamotor' ? String(p.In || '') : ((p.curva || '') + (p.In || '')) + (s.k === 'mtdif' && p.sens ? ' · ' + p.sens + ' mA' : '');
    } else { a = String(p.ref || '').trim() || D.n; b = String(p.nombre || p.desc || (p.ref ? D.n : '')); c = String(p.In ? p.In + ' A' : ''); }
    out.push({m, a, b, c});
    (kids.get(s) || []).sort(byPos).forEach(visit);
  };
  (kids.get(null) || []).sort(byPos).forEach(visit);
  return out;
}
function etiAparatos(d){
  const seen = new Map();
  (d.els || []).forEach(s => {
    if (!s || s.type !== 'sym' || !SYM[s.k] || SYM[s.k].d2 || isStrip(s.k) || BOM_SKIP.has(s.k) || SYM[s.k].cat === 'csAli') return;
    const r = String(s.p && s.p.ref || '').trim(); if (!r) return;
    const key = r.toUpperCase(), rank = bomRank(s), prev = seen.get(key);
    if (!prev || rank < prev.rank) seen.set(key, {rank, a:r, b:String((s.p && (s.p.nombre || s.p.desc)) || SYM[s.k].n)});
  });
  return [...seen.values()].sort((x, y) => natCmp(x.a, y.a)).map(x => ({a:x.a, b:x.b}));
}
function etiCables(sheets, copias){
  const on = new Set(sheets.map((s, i) => i));
  let nums = [];
  try { nums = [...new Set([...mandoNumbers(sheets, on).lab.values()])].filter(v => v !== 'PE'); } catch (e) { nums = []; }
  nums.sort(natCmp);
  const out = []; nums.forEach(n => { for (let i = 0; i < copias; i++) out.push({a:n}); });
  return out;
}
function etiBornes(sheets){
  let R; try { R = regOf(sheets); } catch (e) { return []; }
  const out = []; R.strips.forEach(st => st.rows.forEach(r => out.push({a:(st.name || 'X') + (r.num ? ':' + r.num : '')})));
  return out;
}
/* PDF */
function etiPDF(t, kind, L){
  const pages = []; let pr = null;
  const T = (x, y, s, size, bold, anchor, c) => pr.push({t:'x', x, y, s:String(s), size, bold:!!bold, anchor:anchor || 'middle', base:'mid', rot:0, c:c || '#111'});
  const R = (x, y, w, h) => pr.push({t:'p', pts:[[x, y], [x + w, y], [x + w, y + h], [x, y + h]], close:true, w:0.15, c:'#8A8A8A', fill:'none'});
  const fit = (s, w, size, bold) => { s = String(s || ''); let z = size; while (z > 1.3 && textW(s, z, bold) > w) z -= 0.1; return z; };
  const wrap2 = (s, w, size) => {
    const words = String(s || '').split(/\s+/).filter(Boolean), out = []; let cur = '';
    words.forEach(wd => { const tt = cur ? cur + ' ' + wd : wd; if (cur && textW(tt, size, false) > w) { out.push(cur); cur = wd; } else cur = tt; });
    if (cur) out.push(cur);
    return out.slice(0, 2).map((x, i, a) => i === 1 && out.length > 2 ? x + '…' : x);
  };
  const title = {cuadro:'Etiquetas del cuadro', aparatos:'Etiquetas de los aparatos', cables:'Números de cable', bornes:'Etiquetas de los bornes'}[kind];
  const head = (W) => { T(12, 12, title + ' · ' + ((t.info && t.info.titulo) || t.name || ''), 3.4, true, 'start', '#333'); };
  if (kind === 'cuadro') {
    const W = 297, H = 210, M = 12, MOD = 18, LH = 15, max = Math.floor((W - 2 * M) / MOD);
    let x = M, y = 22;
    const np = () => { pr = []; pages.push(pr); head(W); x = M; y = 22; };
    np();
    L.forEach(e => {
      const w = Math.min(e.m, max) * MOD;
      if (x + w > W - M + 0.01) { x = M; y += LH + 6; }
      if (y + LH > H - 12) np();
      R(x, y, w, LH);
      const cx = x + w / 2, iw = w - 2;
      T(cx, y + 3.6, e.a, fit(e.a, iw, 3, true), true);
      const z = Math.min(2.1, fit(e.b, iw * 2, 2.1, false)), bl = wrap2(e.b, iw, z);
      bl.forEach((s, i) => T(cx, y + 7.2 + i * 2.6 - (bl.length - 1) * 1.3, s, fit(s, iw, z, false)));
      if (e.c) T(cx, y + 12.6, e.c, fit(e.c, iw, 2.2, true), true, 'middle', '#333');
      x += w;
    });
    pages.forEach((p, i) => p.push({t:'x', x:W - M, y:H - 7, s:'Recorta cada fila por las líneas · 1 módulo = 18 mm · ' + (i + 1) + ' / ' + pages.length, size:2.3, bold:false, anchor:'end', base:'alpha', rot:0, c:'#777'}));
    return pdfOf(pages, W, H, {title:title + ' · ' + (t.name || '')});
  }
  const W = 210, H = 297, M = 10;
  const small = kind === 'cables' || kind === 'bornes';
  const cw = small ? 23.75 : 47.5, ch = small ? 10 : 21, cols = Math.floor((W - 2 * M) / cw), rows = Math.floor((H - 30) / ch), per = cols * rows;
  for (let i = 0; i < L.length; i++) {
    if (i % per === 0) { pr = []; pages.push(pr); head(W); }
    const k = i % per, c = k % cols, r = Math.floor(k / cols), x = M + c * cw, y = 20 + r * ch, e = L[i];
    R(x, y, cw, ch);
    if (small) T(x + cw / 2, y + ch / 2, e.a, fit(e.a, cw - 3, 4, true), true);
    else { T(x + cw / 2, y + 7.5, e.a, fit(e.a, cw - 4, 5.4, true), true); T(x + cw / 2, y + 14.5, e.b, fit(e.b, cw - 4, 2.6, false)); }
  }
  pages.forEach((p, i) => p.push({t:'x', x:W - M, y:H - 7, s:title + ' · ' + (i + 1) + ' / ' + pages.length, size:2.3, bold:false, anchor:'end', base:'alpha', rot:0, c:'#777'}));
  return pdfOf(pages, W, H, {title:title + ' · ' + (t.name || '')});
}
function etiList(kind){
  const p = projOf(doc), sheets = p ? projSheets(p.id) : [doc];
  if (kind === 'cuadro') return etiCuadro(doc, !!etiOpen.mod2);
  if (kind === 'aparatos') return etiAparatos(doc);
  if (kind === 'cables') return etiCables(sheets, etiOpen.copias || 2);
  return etiBornes(sheets);
}
function etiOpen(){
  if (!doc) return;
  if (sim) setSim(false);
  commit();
  const kind = etiOpen.kind || 'cuadro';
  let L = []; try { L = etiList(kind); } catch (er) { L = []; }
  etiOpen.last = L;
  const e = s => hesc(String(s == null ? '' : s));
  const chip = (k, l) => `<button class="chip" type="button" data-ek="${k}" aria-pressed="${String(k === kind)}">${e(l)}</button>`;
  const prev = kind === 'cuadro'
    ? `<div class="eti-strip">${L.slice(0, 40).map(x => `<div class="eti-c" style="width:${x.m * 4.4}rem"><b>${e(x.a)}</b><span>${e(x.b)}</span><i>${e(x.c)}</i></div>`).join('')}</div>`
    : `<div class="eti-grid${kind === 'aparatos' ? '' : ' sm'}">${L.slice(0, 48).map(x => `<div class="eti-g"><b>${e(x.a)}</b>${x.b ? `<span>${e(x.b)}</span>` : ''}</div>`).join('')}</div>`;
  const empty = {cuadro:'No hay aparatos de carril en esta hoja (IGA, diferenciales, magnetotérmicos…).', aparatos:'No hay aparatos con referencia en esta hoja.', cables:'No hay cables de mando que numerar.', bornes:'No hay bornes en el esquema.'}[kind];
  const help = {cuadro:'Una etiqueta por aparato, del ancho de sus módulos (18 mm cada uno) y en el orden del cuadro: imprímela al 100 % y recórtala por filas.', aparatos:'Una etiqueta por referencia (Q1, KM1, S2…), en una hoja A4 de 4 columnas.', cables:'Los números de «Números de cable» del proyecto, para los dos extremos de cada cable.', bornes:'X1:1, X1:2… de cada regleta, en el orden de «Regleta de bornes».'}[kind];
  $('#eti-body').innerHTML = `<div class="chips">${chip('cuadro', 'Cuadro (por módulos)')}${chip('aparatos', 'Aparatos')}${chip('cables', 'Números de cable')}${chip('bornes', 'Bornes')}</div>
    ${kind === 'cuadro' ? `<div class="chips"><button class="chip" type="button" data-emod="0" aria-pressed="${String(!etiOpen.mod2)}">Magnetotérmicos 1P+N de 1 módulo</button><button class="chip" type="button" data-emod="1" aria-pressed="${String(!!etiOpen.mod2)}">de 2 módulos</button></div>` : ''}
    ${kind === 'cables' ? `<div class="chips"><button class="chip" type="button" data-ecop="2" aria-pressed="${String((etiOpen.copias || 2) === 2)}">Dos por cable</button><button class="chip" type="button" data-ecop="1" aria-pressed="${String(etiOpen.copias === 1)}">Una por cable</button></div>` : ''}
    <p class="hint" style="margin:0">${L.length ? `<b>${L.length} ${L.length === 1 ? 'etiqueta' : 'etiquetas'}.</b> ` : ''}${e(L.length ? help : empty)}</p>
    ${L.length ? prev : ''}`;
  $('#eti-pdf').disabled = !L.length;
  if ($('#m-eti').hidden) { closeModals(); openModal('#m-eti'); }
}

