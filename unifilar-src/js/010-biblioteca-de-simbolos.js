"use strict";
/* ===================== Biblioteca de símbolos =====================
   Unidades en mm. Cada símbolo se dibuja en vertical con el origen en su centro:
   entra por arriba (0,-10) y sale por abajo (0,10). La rejilla es de 5 mm.
   draw(g, p, c): g = lápiz en coordenadas locales, p = propiedades, c = {sim, on, live}.
   lines(p): líneas de la etiqueta [[texto, negrita?], ...].
   kind: source (alimenta), cond (deja pasar siempre), switch (abre/cierra), load (receptor), earth. */
const GRID = 5;
const LW = 0.35;
const FS = 2.5;
const LH = 3.1;
const C_LIVE = '#D7261E';
const C_LAMP = '#FFC83D';

const un = (v, u) => { v = (v == null ? '' : String(v)).trim(); if (!v) return ''; return /^[\d.,]+$/.test(v) ? v + ' ' + u : v; };
const jn = (...a) => a.filter(x => x && String(x).trim()).join(' · ');
const sp = (...a) => a.filter(x => x && String(x).trim()).join(' ');
const isNum = v => /^[\d.,]+$/.test(String(v || '').trim());
const POLOS = {'1P':1, '1P+N':2, '2P':2, '3P':3, '3P+N':4, '4P':4};

/* Piezas comunes */
function poleMarks(g, polos, y){
  const n = POLOS[String(polos || '').toUpperCase().replace(/\s/g, '')] || 0;
  if (n < 2) return;
  for (let i = 0; i < n; i++) {
    const yy = y + (i - (n - 1) / 2) * 0.95;
    g.l(-1, yy + 0.8, 1, yy - 0.8);
  }
}
function blade(g, c, pivot, contact){
  if (c.sim && c.on) g.l(0, pivot, 0, contact, {c: c.live ? C_LIVE : null});
  else g.l(0, pivot, -4.2, contact - 0.3);
}
function cross(g, y){ g.l(-1.1, y - 1.1, 1.1, y + 1.1); g.l(-1.1, y + 1.1, 1.1, y - 1.1); }
function earth(g, y){ g.l(-3, y, 3, y); g.l(-2, y + 1.2, 2, y + 1.2); g.l(-1, y + 2.4, 1, y + 2.4); }
function box(g, w, h, txt, size){ g.r(-w / 2, -h / 2, w, h); if (txt) g.t(0, 0, txt, {size: size || 2.6, bold: true}); }

/* Propiedades reutilizables */
const P_REF = (d) => ({k:'ref', l:'Referencia', d:d || '', ph:'Ej.: Q1'});
const P_IN = (d, chips) => ({k:'In', l:'Intensidad', u:'A', d:d, chips:chips || ['6','10','16','20','25','32','40','50','63']});
const P_POL = (d, chips) => ({k:'polos', l:'Polos', d:d, chips:chips || ['1P','1P+N','2P','3P','3P+N','4P']});
const P_CUR = {k:'curva', l:'Curva', d:'C', chips:['B','C','D']};
const P_PDC = {k:'pdc', l:'Poder de corte', u:'kA', d:'', chips:['4,5','6','10','15','25']};
/* Sensibilidades de diferencial que hay en el mercado (en mA). De 1000 mA en adelante se escriben en A: 1 A, 3 A… */
const SENS_V = ['10','30','100','300','500','1000','3000'];
const sensTxt = v => { const t = (v == null ? '' : String(v)).trim(); if (!isNum(t)) return t; const n = parseFloat(t.replace(',', '.')); return n >= 1000 ? String(+(n / 1000).toFixed(3)).replace('.', ',') + ' A' : t + ' mA'; };
const SENS_L = SENS_V.map(sensTxt);
const P_SENS = {k:'sens', l:'Sensibilidad', u:'mA', d:'30', chips:SENS_V, cl:SENS_L};
const P_CLASE = {k:'clase', l:'Tipo', d:'AC', chips:['AC','A','A-SI','F','B']};
const P_POT = (u, d, chips) => ({k:'pot', l:'Potencia', u:u, d:d || '', chips:chips || []});

const SYM = {};

/* ---------- Alimentación ---------- */
SYM.red = {n:'Red / acometida', cat:'ali', kind:'source', pre:'', t:[[0,10,'s']], bb:[-4,-9,4,10],
  props:[{k:'nombre', l:'Texto', d:'Red'}, {k:'tension', l:'Tensión', d:'230 V ~ 50 Hz', chips:['230 V ~ 50 Hz','400/230 V ~ 50 Hz']}, {k:'sistema', l:'Conductores', d:'L+N+PE', chips:['L+N+PE','3L+N+PE','3L+PE']}],
  draw(g, p, c){ g.p([[-3.5,-8],[3.5,-8],[0,-3]], {close:true, fill: c.sim ? C_LIVE : '#000', c: c.sim ? C_LIVE : null}); g.l(0, -3, 0, 10, {c: c.sim ? C_LIVE : null}); },
  lines: p => [[p.nombre, 1], [p.tension], [p.sistema]]};
SYM.generador = {n:'Generador', cat:'ali', kind:'source', pre:'G', t:[[0,10,'s']], bb:[-5,-5,5,10],
  props:[P_REF('G1'), P_POT('kVA', ''), {k:'tension', l:'Tensión', d:'', chips:['230 V','400 V']}],
  draw(g, p, c){ g.c(0, 0, 5, {fill: c.sim ? '#FFE3E0' : null}); g.t(0, -1.2, 'G', {size:3.6, bold:true}); g.t(0, 2.6, '~', {size:3.2}); g.l(0, 5, 0, 10); },
  lines: p => [[p.ref, 1], [un(p.pot, 'kVA')], [p.tension]]};
SYM.fv = {n:'Generador fotovoltaico', cat:'ali', kind:'source', pre:'G', t:[[0,10,'s']], bb:[-9,-9,5,10],
  props:[P_REF(''), P_POT('kWp', '', ['3','5','10'])],
  draw(g){ g.r(-5, -5, 10, 10); g.l(-5, 5, 5, -5); g.t(-2.4, -1.6, '=', {size:3}); g.t(2.4, 2.6, 'FV', {size:2}); g.l(-9, -9, -6, -6); g.p([[-6,-6],[-7.6,-6.4],[-6.4,-7.6]], {close:true, fill:'#000'}); g.l(-6.5, -9.5, -3.5, -6.5); g.p([[-3.5,-6.5],[-5.1,-6.9],[-3.9,-8.1]], {close:true, fill:'#000'}); g.l(0, 5, 0, 10); },
  lines: p => [[p.ref, 1], [un(p.pot, 'kWp')]]};
SYM.bateria = {n:'Batería', cat:'ali', kind:'source', pre:'G', t:[[0,10,'s']], bb:[-4,-4,4,10],
  props:[P_REF(''), {k:'cap', l:'Capacidad', u:'kWh', d:''}, {k:'tension', l:'Tensión', d:''}],
  draw(g){ g.l(-4, -3, 4, -3); g.l(-2, -1.5, 2, -1.5, {w:0.8}); g.l(-4, 0, 4, 0); g.l(-2, 1.5, 2, 1.5, {w:0.8}); g.l(0, 1.5, 0, 10); g.t(3.2, -5, '+', {size:2.4}); },
  lines: p => [[p.ref, 1], [un(p.cap, 'kWh')], [p.tension]]};
SYM.trafo = {n:'Transformador', cat:'ali', kind:'cond', pre:'T', t:[[0,-10,'n'],[0,10,'s']], bb:[-4,-10,4,10],
  props:[P_REF('T1'), P_POT('kVA', ''), {k:'rel', l:'Relación', d:'', ph:'400/230 V'}],
  draw(g){ g.l(0, -10, 0, -7); g.c(0, -3, 4); g.c(0, 3, 4); g.l(0, 7, 0, 10); },
  lines: p => [[p.ref, 1], [un(p.pot, 'kVA')], [p.rel]]};
SYM.inversor = {n:'Inversor', cat:'ali', kind:'cond', pre:'U', t:[[0,-10,'n'],[0,10,'s']], bb:[-5,-10,5,10],
  props:[P_REF(''), P_POT('kW', '')],
  draw(g){ g.l(0, -10, 0, -5); g.r(-5, -5, 10, 10); g.l(-5, 5, 5, -5); g.t(-2.4, -1.6, '=', {size:3}); g.t(2.4, 2.4, '~', {size:3}); g.l(0, 5, 0, 10); },
  lines: p => [[p.ref, 1], [un(p.pot, 'kW')]]};
SYM.sai = {n:'SAI', cat:'ali', kind:'cond', pre:'U', t:[[0,-10,'n'],[0,10,'s']], bb:[-5,-10,5,10],
  props:[P_REF(''), P_POT('kVA', '')],
  draw(g){ g.l(0, -10, 0, -5); box(g, 10, 10, 'SAI', 2.4); g.l(0, 5, 0, 10); },
  lines: p => [[p.ref, 1], [un(p.pot, 'kVA')]]};
SYM.cgp = {n:'CGP (caja general)', cat:'ali', kind:'cond', pre:'', t:[[0,-10,'n'],[0,10,'s']], bb:[-5,-6,5,6],
  props:[{k:'nombre', l:'Texto', d:'CGP'}, {k:'In', l:'Fusibles', u:'A', d:'63', chips:['40','63','80','100','160','250']}],
  draw(g){ g.r(-5, -6, 10, 12); g.l(0, -10, 0, 10); g.r(-1.2, -3.5, 2.4, 7); },
  lines: p => [[p.nombre, 1], [p.In ? 'Fus. ' + un(p.In, 'A') : '']]};
SYM.contador = {n:'Contador', cat:'ali', kind:'cond', pre:'P', t:[[0,-10,'n'],[0,10,'s']], bb:[-5,-10,5,10],
  props:[P_REF(''), {k:'nombre', l:'Texto', d:'Contador', chips:['Contador','Contador parcial','Contador bidireccional']}],
  draw(g){ g.l(0, -10, 0, -5); box(g, 10, 10, 'kWh', 2.3); g.l(0, 5, 0, 10); },
  lines: p => [[p.ref, 1], [p.nombre]]};

/* ---------- Protección ---------- */
function drawMagneto(g, p, c){
  g.l(0, -10, 0, -4); cross(g, -4); blade(g, c, 4, -4); g.l(0, 4, 0, 10);
  poleMarks(g, p.polos, 7.3);
}
const linesMagneto = p => [[sp(p.ref, p.tipo), 1], [p.curva && isNum(p.In) ? p.curva + p.In : un(p.In, 'A')], [jn(p.polos, un(p.pdc, 'kA'))]];
const propsMagneto = (tipo, In, pol) => [P_REF(''), {k:'tipo', l:'Nombre', d:tipo, chips:['IGA','PIA','ICP','IA']}, P_IN(In), P_CUR, P_POL(pol), P_PDC];
SYM.iga = {n:'IGA (general)', cat:'prot', kind:'switch', pre:'Q', t:[[0,-10,'n'],[0,10,'s']], bb:[-5,-10,2,10], props:propsMagneto('IGA', '40', '2P'), draw:drawMagneto, lines:linesMagneto};
SYM.pia = {n:'Magnetotérmico (PIA)', cat:'prot', kind:'switch', pre:'Q', t:[[0,-10,'n'],[0,10,'s']], bb:[-5,-10,2,10], props:propsMagneto('', '16', '1P+N'), draw:drawMagneto, lines:linesMagneto};
SYM.icp = {n:'ICP', cat:'prot', kind:'switch', pre:'Q', t:[[0,-10,'n'],[0,10,'s']], bb:[-5,-10,2,10], props:propsMagneto('ICP', '25', '2P'), draw:drawMagneto, lines:linesMagneto};
function toroid(g, y){ g.e(0, y, 2.6, 1.1); }
SYM.dif = {n:'Diferencial (ID)', cat:'prot', kind:'switch', pre:'Q', t:[[0,-10,'n'],[0,10,'s']], bb:[-6.5,-10,3,10],
  props:[P_REF(''), P_IN('40', ['25','40','63','80']), P_SENS, P_POL('2P', ['2P','4P']), P_CLASE, {k:'sel', l:'Selectivo', d:'', chips:['S'], cl:['Sí, selectivo (S)'], ph:'S'}],
  draw(g, p, c){ g.l(0, -10, 0, -4); blade(g, c, 3, -4); g.l(0, 3, 0, 10); toroid(g, 6.2); g.l(-2.6, 6.2, -5.6, 6.2); g.l(-5.6, 6.2, -5.6, -0.6); g.l(-5.6, -0.6, -2.3, -0.6, {dash:[0.8, 0.6]}); poleMarks(g, p.polos, -7.3); },
  lines: p => [[p.ref, 1], [un(p.In, 'A')], [sensTxt(p.sens)], [jn(p.polos, p.clase ? 'tipo ' + p.clase + (p.sel ? ' S' : '') : (p.sel ? 'S' : ''))]]};
SYM.mtdif = {n:'Magnetotérmico diferencial', cat:'prot', kind:'switch', pre:'Q', t:[[0,-10,'n'],[0,10,'s']], bb:[-6.5,-10,3,10],
  props:[P_REF(''), P_IN('16'), P_CUR, P_SENS, P_POL('1P+N'), P_CLASE],
  draw(g, p, c){ g.l(0, -10, 0, -4); cross(g, -4); blade(g, c, 3, -4); g.l(0, 3, 0, 10); toroid(g, 6.2); g.l(-2.6, 6.2, -5.6, 6.2); g.l(-5.6, 6.2, -5.6, -0.6); g.l(-5.6, -0.6, -2.3, -0.6, {dash:[0.8, 0.6]}); poleMarks(g, p.polos, -7.6); },
  lines: p => [[p.ref, 1], [p.curva && isNum(p.In) ? p.curva + p.In : un(p.In, 'A')], [sensTxt(p.sens)], [jn(p.polos, p.clase ? 'tipo ' + p.clase : '')]]};
SYM.fusible = {n:'Fusible', cat:'prot', kind:'cond', pre:'F', t:[[0,-10,'n'],[0,10,'s']], bb:[-1.5,-10,1.5,10],
  props:[P_REF(''), P_IN('16', ['2','6','10','16','25','40','63','100','160']), {k:'tipo', l:'Clase', d:'gG', chips:['gG','aM','gPV']}],
  draw(g){ g.l(0, -10, 0, 10); g.r(-1.5, -5, 3, 10); },
  lines: p => [[p.ref, 1], [jn(un(p.In, 'A'), p.tipo)]]};
SYM.sobret = {n:'Protección sobretensiones', cat:'prot', kind:'load', pre:'F', t:[[0,-10,'n']], bb:[-5,-10,3,9],
  props:[P_REF(''), {k:'tipo', l:'Tipo', d:'Sobretensiones', chips:['Sobretensiones','Transitorias','Trans. + perm.','Permanentes']}, {k:'imax', l:'Imax', u:'kA', d:'', chips:['15','20','40']}, {k:'up', l:'Up', u:'kV', d:'', chips:['1,2','1,5','2,5']}],
  draw(g, p, c){ g.l(0, -10, 0, -5); g.r(-2.5, -5, 5, 9, {fill: c.sim && c.live ? '#FFE3E0' : null}); g.l(-3.4, 2.6, 3.2, -3.6); g.l(-3.4, 2.6, -4.8, 2.6); g.l(0, 4, 0, 6); earth(g, 6); },
  lines: p => [[p.ref, 1], [p.tipo], [jn(un(p.imax, 'kA'), un(p.up, 'kV'))]]};
SYM.guardamotor = {n:'Guardamotor', cat:'prot', kind:'switch', pre:'Q', t:[[0,-10,'n'],[0,10,'s']], bb:[-9,-10,2,10],
  props:[P_REF(''), {k:'In', l:'Regulación', u:'A', d:'', ph:'4–6,3 A'}, P_POL('3P', ['1P','2P','3P'])],
  draw(g, p, c){ g.l(0, -10, 0, -4); cross(g, -4); blade(g, c, 4, -4); g.l(0, 4, 0, 10); g.r(-9, -2.6, 3.4, 4); g.p([[-8.4,0.6],[-8.4,-0.8],[-6.2,-0.8],[-6.2,0.6]]); g.l(-5.6, -0.6, -2.3, -0.6, {dash:[0.8,0.6]}); poleMarks(g, p.polos, 7.3); },
  lines: p => [[p.ref, 1], [un(p.In, 'A')], [p.polos]]};
SYM.termico = {n:'Relé térmico', cat:'prot', kind:'cond', pre:'F', t:[[0,-10,'n'],[0,10,'s']], bb:[-3,-10,3,10],
  props:[P_REF(''), {k:'In', l:'Regulación', u:'A', d:'', ph:'4–6 A'}],
  draw(g){ g.l(0, -10, 0, -3); g.r(-3, -3, 6, 6); g.p([[-2,1.4],[-1,1.4],[-1,-1.4],[1,-1.4],[1,1.4],[2,1.4]]); g.l(0, 3, 0, 10); },
  lines: p => [[p.ref, 1], [un(p.In, 'A')]]};
SYM.reledif = {n:'Relé diferencial + toroidal', cat:'prot', kind:'cond', pre:'', t:[[0,-10,'n'],[0,10,'s']], bb:[-3,-10,12,10],
  props:[P_REF(''), {k:'sens', l:'Sensibilidad', u:'mA', d:'300', chips:['30','100','300','500','1000','3000','5000','10000','30000'], cl:['30 mA','100 mA','300 mA','500 mA','1 A','3 A','5 A','10 A','30 A']}, {k:'ret', l:'Retardo', u:'ms', d:'', chips:['0','60','150','300','500','1000']}],
  draw(g){ g.l(0, -10, 0, 10); g.e(0, 0, 3, 1.3); g.l(3, 0, 5, 0); g.r(5, -3, 7, 6); g.t(8.5, 0, 'IΔ', {size:2.4, bold:true}); },
  lines: p => [[p.ref, 1], [sensTxt(p.sens)], [un(p.ret, 'ms')]], lside:-1};

/* ---------- Maniobra ---------- */
SYM.interruptor = {n:'Interruptor', cat:'man', kind:'switch', pre:'S', t:[[0,-10,'n'],[0,10,'s']], bb:[-5,-10,2,10],
  props:[P_REF(''), P_IN('', ['16','25','40','63','100']), P_POL('', ['1P','2P','3P','4P'])],
  draw(g, p, c){ g.l(0, -10, 0, -4); blade(g, c, 4, -4); g.l(0, 4, 0, 10); poleMarks(g, p.polos, 7.3); },
  lines: p => [[p.ref, 1], [un(p.In, 'A')], [p.polos]]};
SYM.seccionador = {n:'Seccionador', cat:'man', kind:'switch', pre:'Q', t:[[0,-10,'n'],[0,10,'s']], bb:[-5,-10,2,10],
  props:[P_REF(''), P_IN('', ['40','63','100','160','250']), P_POL('', ['2P','3P','4P'])],
  draw(g, p, c){ g.l(0, -10, 0, -4); g.l(-1.6, -4, 1.6, -4); blade(g, c, 4, -4); g.l(0, 4, 0, 10); poleMarks(g, p.polos, 7.3); },
  lines: p => [[p.ref, 1], [un(p.In, 'A')], [p.polos]]};
SYM.intsec = {n:'Interruptor seccionador', cat:'man', kind:'switch', pre:'Q', t:[[0,-10,'n'],[0,10,'s']], bb:[-5,-10,2,10],
  props:[P_REF(''), P_IN('', ['40','63','100','125','160']), P_POL('', ['2P','3P','4P'])],
  draw(g, p, c){ g.l(0, -10, 0, -4); g.l(-1.6, -4, 1.6, -4); g.c(0, -4.9, 0.7); blade(g, c, 4, -4); g.l(0, 4, 0, 10); poleMarks(g, p.polos, 7.3); },
  lines: p => [[p.ref, 1], [un(p.In, 'A')], [p.polos]]};
SYM.contactor = {n:'Contactor', cat:'man', kind:'switch', pre:'KM', t:[[0,-10,'n'],[0,10,'s']], bb:[-5,-10,2,10],
  props:[P_REF(''), P_IN('', ['9','12','18','25','40']), {k:'bobina', l:'Bobina', u:'V', d:'230', chips:['24','230','400']}, P_POL('', ['1P','2P','3P','4P'])],
  draw(g, p, c){ g.l(0, -10, 0, -5.4); g.a(0, -4.2, 1.2, 180, 360); blade(g, c, 4, -4); g.l(0, 4, 0, 10); poleMarks(g, p.polos, 7.3); },
  lines: p => [[p.ref, 1], [un(p.In, 'A')], [p.bobina ? 'Bobina ' + un(p.bobina, 'V') : '']]};
SYM.telerruptor = {n:'Telerruptor', cat:'man', kind:'switch', pre:'KA', t:[[0,-10,'n'],[0,10,'s']], bb:[-5,-10,5,10],
  props:[P_REF(''), P_IN('16', ['16','32'])],
  draw(g, p, c){ g.l(0, -10, 0, -4); box(g, 10, 8, 'TR', 2.6); g.l(0, 4, 0, 10); if (c.sim && !c.on) g.l(-4, 3, 4, -3, {c: C_LIVE}); },
  lines: p => [[p.ref, 1], [un(p.In, 'A')]]};
SYM.horario = {n:'Interruptor horario', cat:'man', kind:'switch', pre:'KT', t:[[0,-10,'n'],[0,10,'s']], bb:[-5,-10,5,10],
  props:[P_REF(''), {k:'tipo', l:'Tipo', d:'Horario', chips:['Horario','Astronómico','Minutero','Crepuscular']}],
  draw(g, p, c){ g.l(0, -10, 0, -5); g.r(-5, -5, 10, 10); g.c(0, 0, 3.2); g.l(0, 0, 0, -2.2); g.l(0, 0, 1.7, 0); g.l(0, 5, 0, 10); if (c.sim && !c.on) g.l(-4, 4, 4, -4, {c: C_LIVE}); },
  lines: p => [[p.ref, 1], [p.tipo]]};

/* ---------- Medida ---------- */
SYM.amperimetro = {n:'Amperímetro', cat:'med', kind:'cond', pre:'P', t:[[0,-10,'n'],[0,10,'s']], bb:[-4,-10,4,10],
  props:[P_REF(''), {k:'rango', l:'Escala', d:''}],
  draw(g){ g.l(0, -10, 0, -4); g.c(0, 0, 4); g.t(0, 0, 'A', {size:3.4, bold:true}); g.l(0, 4, 0, 10); },
  lines: p => [[p.ref, 1], [p.rango]]};
SYM.voltimetro = {n:'Voltímetro', cat:'med', kind:'load', pre:'P', t:[[0,-10,'n']], bb:[-4,-10,4,4],
  props:[P_REF(''), {k:'rango', l:'Escala', d:''}],
  draw(g){ g.l(0, -10, 0, -4); g.c(0, 0, 4); g.t(0, 0, 'V', {size:3.4, bold:true}); },
  lines: p => [[p.ref, 1], [p.rango]]};
SYM.analizador = {n:'Analizador de redes', cat:'med', kind:'cond', pre:'P', t:[[0,-10,'n'],[0,10,'s']], bb:[-5,-10,5,10],
  props:[P_REF(''), {k:'nombre', l:'Texto', d:'Analizador'}],
  draw(g){ g.l(0, -10, 0, -5); g.r(-5, -5, 10, 10); g.t(0, -1.4, 'kW', {size:2.4, bold:true}); g.t(0, 2.2, 'cos φ', {size:1.8}); g.l(0, 5, 0, 10); },
  lines: p => [[p.ref, 1], [p.nombre]]};
SYM.ti = {n:'Trafo de intensidad', cat:'med', kind:'cond', pre:'T', t:[[0,-10,'n'],[0,10,'s']], bb:[-2.4,-10,5,10],
  props:[P_REF(''), {k:'rel', l:'Relación', d:'', ph:'100/5 A'}],
  draw(g){ g.l(0, -10, 0, 10); g.c(0, 0, 2.2); g.l(2.2, 0, 4.6, 0); },
  lines: p => [[p.ref, 1], [p.rel]]};

/* ---------- Receptores ---------- */
SYM.salida = {n:'Salida a circuito', cat:'rec', kind:'load', pre:'', t:[[0,-10,'n']], bb:[-1.6,-10,1.6,1.4], along:true,
  props:[{k:'circ', l:'Circuito', d:'C1', chips:['C1','C2','C3','C4','C5','C6','C7','C8','C9','C10','C11','C12','C13']}, {k:'desc', l:'Descripción', d:'Iluminación'}, {k:'cable', l:'Cable', d:'2×1,5+T mm²', chips:['2×1,5+T mm²','2×2,5+T mm²','2×4+T mm²','2×6+T mm²','4×2,5+T mm²']}, P_POT('W', ''), {k:'len', l:'Longitud', u:'m', d:'', ph:'20'}, {k:'extra', l:'Otra línea', d:'', ph:'Tubo Ø16 mm'}],
  draw(g, p, c){ const col = c.sim && c.live ? C_LIVE : null; g.l(0, -10, 0, -1.6, {c: col}); g.p([[-1.6,-1.6],[1.6,-1.6],[0,1.4]], {close:true, fill: col || '#000', c: col}); },
  lines: p => [[jn(p.circ, p.fase), 1], [p.desc], [jn(p.cable, un(p.len, 'm'))], [un(p.pot, 'W')], [p.extra]], wrap:22};
SYM.lampara = {n:'Lámpara', cat:'rec', kind:'load', pre:'E', t:[[0,-10,'n']], bb:[-4,-10,4,4],
  props:[P_REF(''), P_POT('W', '')],
  draw(g, p, c){ g.l(0, -10, 0, -4); g.c(0, 0, 4, {fill: c.sim && c.live ? C_LAMP : null}); g.l(-2.83, -2.83, 2.83, 2.83); g.l(-2.83, 2.83, 2.83, -2.83); },
  lines: p => [[p.ref, 1], [un(p.pot, 'W')]]};
SYM.toma = {n:'Toma de corriente', cat:'rec', kind:'load', pre:'X', t:[[0,-10,'n']], bb:[-4,-10,4,3],
  props:[P_REF(''), {k:'tipo', l:'Tipo', d:'16 A 2P+T', chips:['16 A 2P+T','25 A 2P+T','16 A 3P+N+T','32 A 3P+N+T']}],
  draw(g, p, c){ g.l(0, -10, 0, -2); g.a(0, 2, 4, 180, 360, {fill: c.sim && c.live ? C_LAMP : null}); g.l(-4, 2, 4, 2); g.l(-4.6, 0.6, -4.6, 2); g.l(4.6, 0.6, 4.6, 2); },
  lines: p => [[p.ref, 1], [p.tipo]]};
SYM.motor = {n:'Motor', cat:'rec', kind:'load', pre:'M', t:[[0,-10,'n']], bb:[-5,-10,5,5],
  props:[P_REF('M1'), P_POT('kW', '', ['0,37','0,75','1,5','2,2','4','5,5','7,5']), {k:'fases', l:'Fases', d:'3~', chips:['1~','3~']}],
  draw(g, p, c){ g.l(0, -10, 0, -5); g.c(0, 0, 5, {fill: c.sim && c.live ? '#CFEFD6' : null}); g.t(0, -1.3, 'M', {size:3.6, bold:true}); g.t(0, 2.4, p.fases || '3~', {size:2.4}); },
  lines: p => [[p.ref, 1], [un(p.pot, 'kW')]]};
SYM.resistencia = {n:'Calefacción / resistencia', cat:'rec', kind:'load', pre:'R', t:[[0,-10,'n']], bb:[-2,-10,2,5],
  props:[P_REF(''), {k:'nombre', l:'Texto', d:'Calefacción'}, P_POT('W', '')],
  draw(g, p, c){ g.l(0, -10, 0, -5); g.r(-2, -5, 4, 10, {fill: c.sim && c.live ? '#FFD9C2' : null}); },
  lines: p => [[p.ref, 1], [p.nombre], [un(p.pot, 'W')]]};
const drawCarga = (g, p, c) => { g.l(0, -10, 0, -4); g.r(-6, -4, 12, 8, {fill: c.sim && c.live ? '#FFF1C2' : null}); g.t(0, 0, p.sigla || '', {size:2.6, bold:true}); };
const linesCarga = p => [[p.ref, 1], [p.nombre], [un(p.pot, 'W')]];
const propsCarga = (sigla, nombre) => [P_REF(''), {k:'sigla', l:'Texto en la caja', d:sigla, chips:['ACS','AA','VE','CS','HORNO','BOMBA']}, {k:'nombre', l:'Descripción', d:nombre}, P_POT('W', '')];
SYM.carga = {n:'Receptor (caja)', cat:'rec', kind:'load', pre:'', t:[[0,-10,'n']], bb:[-6,-10,6,4], props:propsCarga('', 'Receptor'), draw:drawCarga, lines:linesCarga};
SYM.termo = {n:'Termo (ACS)', cat:'rec', kind:'load', pre:'', t:[[0,-10,'n']], bb:[-6,-10,6,4], props:propsCarga('ACS', 'Termo eléctrico'), draw:drawCarga, lines:linesCarga};
SYM.clima = {n:'Aire acondicionado', cat:'rec', kind:'load', pre:'', t:[[0,-10,'n']], bb:[-6,-10,6,4], props:propsCarga('AA', 'Aire acondicionado'), draw:drawCarga, lines:linesCarga};
SYM.ve = {n:'Recarga vehículo', cat:'rec', kind:'load', pre:'', t:[[0,-10,'n']], bb:[-6,-10,6,4], props:propsCarga('VE', 'Recarga VE'), draw:drawCarga, lines:linesCarga};
SYM.cs = {n:'Cuadro secundario', cat:'rec', kind:'load', pre:'', t:[[0,-10,'n']], bb:[-6,-10,6,4], props:propsCarga('CS', 'Cuadro secundario'), draw:drawCarga, lines:linesCarga};

/* ---------- Más receptores, aparatos de mando y símbolos de plano ----------
   Receptores en su caja con la sigla (como el termo o el aire acondicionado); aparatos de alumbrado y control en una
   caja con su sigla y dos bornes (los de «no» se abren y se cierran tocándolos en la simulación). */
const mkRec = (n, sigla, nombre) => ({n, cat:'rec', kind:'load', pre:'', t:[[0,-10,'n']], bb:[-6,-10,6,4], props:propsCarga(sigla, nombre), draw:drawCarga, lines:linesCarga});
SYM.horno = mkRec('Horno', 'HORNO', 'Horno');
SYM.placa = mkRec('Placa de cocina', 'PLACA', 'Placa de cocina');
SYM.lavadora = mkRec('Lavadora', 'LAV', 'Lavadora');
SYM.lavavajillas = mkRec('Lavavajillas', 'LVJ', 'Lavavajillas');
SYM.secadora = mkRec('Secadora', 'SEC', 'Secadora');
SYM.aerotermia = mkRec('Bomba de calor / aerotermia', 'BC', 'Bomba de calor');
SYM.ascensor = mkRec('Ascensor', 'ASC', 'Ascensor');
SYM.persiana = mkRec('Motor de persiana / toldo', 'PER', 'Persiana');
const drawCaja2 = sig => (g, p, c) => { g.l(0, -10, 0, -4); g.r(-5.5, -4, 11, 8, {fill: c.sim && c.live ? '#FFF1C2' : null}); g.t(0, 0, sig, {size:sig.length > 3 ? 2 : 2.4, bold:true}); g.l(0, 4, 0, 10); };
const mkCaja2 = (n, sig, pre, mode, ph) => Object.assign({n, cat:'man', kind:mode ? 'switch' : 'cond', pre, t:[[0,-10,'n'],[0,10,'s']], bb:[-5.5,-10,5.5,10],
  props:[P_REF(''), {k:'nombre', l:'Texto', d:'', ph}], draw:drawCaja2(sig), lines:p => [[p.ref, 1], [p.nombre]]}, mode ? {mode} : {});
SYM.minutero = mkCaja2('Minutero de escalera', 'MIN', 'KT', 'no', 'Escalera');
SYM.astro = mkCaja2('Interruptor astronómico', 'AST', 'KT', 'no', 'Alumbrado exterior');
SYM.crepuscular = mkCaja2('Interruptor crepuscular', 'CREP', 'B', 'no', 'Alumbrado exterior');
SYM.dimmer = mkCaja2('Regulador de luz', 'REG', 'R', null, 'Salón');
SYM.relefases = mkCaja2('Relé de control de fases', 'RCF', 'K', null, 'Secuencia y falta de fase');
SYM.deslastre = mkCaja2('Deslastrador de cargas', 'DESL', 'K', null, 'Prioridad de cargas');
SYM.mDet = {n:'Detector de movimiento (plano)', cat:'plano', kind:'load', pre:'', t:[[0,-10,'n']], bb:[-5,-10,5,6], props:[{k:'nombre', l:'Texto', d:''}],
  draw(g){ g.l(0, -10, 0, -4); g.c(0, 1, 5); g.t(0, 1.1, 'PIR', {size:2.2, bold:true}); }, lines:p => [[p.nombre, 1]]};
SYM.mPortero = {n:'Portero / videoportero (plano)', cat:'plano', kind:'load', pre:'', t:[[0,-10,'n']], bb:[-5,-10,5,5], props:[{k:'nombre', l:'Texto', d:''}],
  draw(g){ g.l(0, -10, 0, -5); g.r(-5, -5, 10, 10); g.t(0, 0, 'VP', {size:2.6, bold:true}); }, lines:p => [[p.nombre, 1]]};

/* ---------- Logotipo en el cajetín ----------
   Va en una casilla a la izquierda del cajetín, sin mover las demás. Se guarda con el esquema (PNG o JPG pequeño). */
const LOGO_RE = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/;
const LOGO_W = 34;
const hasLogo = d => !!(d && d.info && typeof d.info.logo === 'string' && LOGO_RE.test(d.info.logo) && d.page && d.page.cajetin !== false);
function logoPrims(d, x0, y0, ch, out){
  const I = d.info, lx = x0 - LOGO_W;
  out.push({t:'p', pts:[[lx, y0], [x0, y0], [x0, y0 + ch], [lx, y0 + ch]], close:true, w:0.5, c:'#000'});
  const iw = +I.logoW > 0 ? +I.logoW : 1, ih = +I.logoH > 0 ? +I.logoH : 1, bw = LOGO_W - 4, bh = ch - 4;
  const k = Math.min(bw / iw, bh / ih), w = iw * k, h = ih * k;
  out.push({t:'i', m:[w, 0, 0, h, lx + (LOGO_W - w) / 2, y0 + (ch - h) / 2], src:I.logo});
  return out;
}

/* ---------- Conexión ---------- */
SYM.tierra = {n:'Toma de tierra', cat:'con', kind:'earth', pre:'', t:[[0,-10,'n']], bb:[-4,-10,4,3],
  props:[{k:'nombre', l:'Texto', d:''}, {k:'res', l:'Resistencia', u:'Ω', d:''}],
  draw(g){ g.l(0, -10, 0, -1); g.l(-4, -1, 4, -1); g.l(-2.6, 0.6, 2.6, 0.6); g.l(-1.2, 2.2, 1.2, 2.2); },
  lines: p => [[p.nombre, 1], [p.res ? 'R ≤ ' + un(p.res, 'Ω') : '']]};
SYM.borne = {n:'Borne', cat:'con', kind:'cond', pre:'X', t:[[0,-5,'n'],[0,5,'s']], bb:[-1.2,-5,1.2,5],
  props:[{k:'ref', l:'Regleta', d:'', ph:'X1', chips:['X1','X2','X3']}, {k:'num', l:'Número del borne', d:'', ph:'1', chips:['1','2','3','4','5','6']}],
  draw(g){ g.l(0, -5, 0, -1); g.c(0, 0, 1); g.l(0, 1, 0, 5); },
  lines: p => { const r = String(p.ref || '').trim(), n = String(p.num || '').trim(); return [[r && n ? r + ':' + n : r || n, 1]]; }};

function defaults(k){
  const d = SYM[k]; const p = {};
  (d.props || []).forEach(f => { p[f.k] = f.d == null ? '' : f.d; });
  return p;
}

