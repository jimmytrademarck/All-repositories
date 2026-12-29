/* ===================== Biblioteca ampliada =====================
   mode (aparatos que abren y cierran en la simulación):
   brk = cerrado salvo que lo abras · no = abierto salvo que lo actúes · nc = cerrado salvo que lo actúes
   pno / pnc = pulsador (solo mientras lo mantienes pulsado) · cno / cnc = contacto de la bobina con la misma referencia
   tno / tnc = contacto temporizado de la bobina con la misma referencia · chg = conmutador (posición 1 / posición 2) */
const T2 = [[0,-10,'n'],[0,10,'s']], T1 = [[0,-10,'n']], TB = [[0,10,'s']];
const C_COIL = '#FFD9D4';

/* Contactos */
function cNO(g, c){ g.l(0, -10, 0, -4); if (c.sim && c.on) g.l(0, 4, 0, -4); else g.l(0, 4, -4.2, -4.3); g.l(0, 4, 0, 10); }
function cNC(g, c){ g.l(0, -10, 0, -4); g.l(0, -4, -4, -4); if (c.sim && !c.on) g.l(0, 4, -4.6, -1.4); else g.l(0, 4, -5.2, -4.8); g.l(0, 4, 0, 10); }
const link = (g, x) => g.l(-2.3, 0, x, 0, {dash:[0.8, 0.6]});
const actPush = g => { link(g, -6.4); g.p([[-5.4,-1.8],[-6.4,-1.8],[-6.4,1.8],[-5.4,1.8]]); };
const actSeta = g => { link(g, -6.4); g.l(-6.4, -2.4, -6.4, 2.4); g.a(-6.4, 0, 2.4, 90, 270); };
const actRot = g => { link(g, -6.4); g.p([[-5.6,-1.8],[-6.6,-1.8],[-6.6,1.8],[-7.6,1.8]]); };
const actFC = g => { link(g, -5.8); g.p([[-5.8,0],[-8.2,-1.6],[-8.2,1.6]], {close:true}); };
const actBox = (g, txt, size) => { link(g, -6.4); g.r(-11, -2.6, 4.6, 5.2); if (txt) g.t(-8.7, 0, txt, {size:size || 2.2, bold:true}); };
const actProx = g => { link(g, -6.4); g.p([[-8.6,-2.4],[-6.4,0],[-8.6,2.4],[-10.8,0]], {close:true}); };
const actFloat = g => { link(g, -6.4); g.c(-8.6, 0, 1.8); g.l(-11.4, 0, -10.4, 0); g.l(-6.8, 0, -6.4, 0); };
const actTimer = (g, off) => { link(g, -6); g.l(-6, -2, -6, 2); if (off) g.a(-6, 0, 2, 270, 450); else g.a(-6, 0, 2, 90, 270); };
const linesContact = p => [[p.ref, 1], [p.nombre]];
const mkContact = (n, nc, act, mode, extra) => Object.assign({n, cat:'mando', kind:'switch', mode, pre:'', t:T2, bb:[-11.4,-10,2,10],
  props:[P_REF(''), {k:'nombre', l:'Texto', d:'', ph:'Marcha'}],
  draw(g, p, c){ (nc ? cNC : cNO)(g, c); if (act) act(g, p); }, lines:linesContact}, extra || {});

SYM.pulNA = mkContact('Pulsador NA (marcha)', false, actPush, 'pno', {pre:'S', props:[P_REF(''), {k:'nombre', l:'Texto', d:'Marcha', chips:['Marcha','Paro','Rearme','Prueba']}]});
SYM.pulNC = mkContact('Pulsador NC (paro)', true, actPush, 'pnc', {pre:'S', props:[P_REF(''), {k:'nombre', l:'Texto', d:'Paro', chips:['Paro','Marcha','Rearme']}]});
SYM.seta = mkContact('Seta de emergencia', true, actSeta, 'nc', {pre:'S', props:[P_REF(''), {k:'nombre', l:'Texto', d:'Emergencia'}]});
SYM.selector = mkContact('Selector / mando giratorio', false, actRot, 'no', {pre:'S', props:[P_REF(''), {k:'nombre', l:'Texto', d:'Man / Auto', chips:['Man / Auto','0 - 1','Local / Remoto']}]});
SYM.cNA = mkContact('Contacto NA (bobina)', false, null, 'cno', {bb:[-5,-10,2,10], props:[P_REF('KM1'), {k:'nombre', l:'Texto', d:'', ph:'13-14'}]});
SYM.cNC = mkContact('Contacto NC (bobina)', true, null, 'cnc', {bb:[-5.4,-10,2,10], props:[P_REF('KM1'), {k:'nombre', l:'Texto', d:'', ph:'21-22'}]});
SYM.ctNA = mkContact('Contacto temporizado NA', false, g => actTimer(g, false), 'tno', {bb:[-8.2,-10,2,10], props:[P_REF('KT1'), {k:'nombre', l:'Texto', d:'', ph:'67-68'}]});
SYM.ctNC = mkContact('Contacto temporizado NC', true, g => actTimer(g, false), 'tnc', {bb:[-8.2,-10,2,10], props:[P_REF('KT1'), {k:'nombre', l:'Texto', d:'', ph:'55-56'}]});
SYM.fcNA = mkContact('Final de carrera NA', false, actFC, 'no', {pre:'S', bb:[-8.4,-10,2,10]});
SYM.fcNC = mkContact('Final de carrera NC', true, actFC, 'nc', {pre:'S', bb:[-8.4,-10,2,10]});
SYM.prox = mkContact('Detector de proximidad', false, actProx, 'no', {pre:'B'});
SYM.presostato = mkContact('Presostato', false, g => actBox(g, 'p', 2.6), 'no', {pre:'B'});
SYM.termostato = mkContact('Termostato', false, g => actBox(g, 'θ', 2.6), 'no', {pre:'B'});
SYM.flotador = mkContact('Interruptor de nivel (boya)', false, actFloat, 'no', {pre:'B'});
SYM.presencia = mkContact('Detector de presencia', false, g => actBox(g, 'PIR', 1.5), 'no', {pre:'B'});
SYM.fotocelula = mkContact('Fotocélula', false, g => actBox(g, 'λ', 2.6), 'no', {pre:'B'});

/* Bobinas: activan los contactos con la misma referencia */
const coilBody = (g, c) => { g.l(0, -10, 0, -2.5); g.r(-4.5, -2.5, 9, 5, {fill: c.sim && c.live ? C_COIL : null}); g.l(0, 2.5, 0, 10); };
SYM.bobina = {n:'Bobina de contactor / relé', cat:'mando', kind:'coil', coil:'std', pre:'KM', t:T2, bb:[-4.5,-10,4.5,10],
  props:[P_REF(''), {k:'nombre', l:'Texto', d:'', ph:'A1-A2'}, {k:'tension', l:'Tensión', u:'V', d:'230', chips:['24','230','400']}],
  draw(g, p, c){ coilBody(g, c); }, lines: p => [[p.ref, 1], [p.nombre], [un(p.tension, 'V')]]};
SYM.bobinaT = {n:'Bobina temporizada', cat:'mando', kind:'coil', coil:'timer', pre:'KT', t:T2, bb:[-8.5,-10,4.5,10],
  props:[P_REF(''), {k:'tiempo', l:'Tiempo', u:'s', d:'5', chips:['1','3','5','10','30','60']}, {k:'modo', l:'Retardo', d:'A la conexión', chips:['A la conexión','A la desconexión']}],
  draw(g, p, c){ coilBody(g, c); g.r(-8.5, -2.5, 4, 5, {fill: c.sim && c.live ? C_COIL : null}); if (/desc/i.test(p.modo || '')) g.p([[-8.5,-2.5],[-6.5,0],[-8.5,2.5]], {close:true, fill:'#000'}); else { g.l(-8.5, -2.5, -4.5, 2.5); g.l(-8.5, 2.5, -4.5, -2.5); } },
  lines: p => [[p.ref, 1], [un(p.tiempo, 's')], [/desc/i.test(p.modo || '') ? 'A la desconexión' : 'A la conexión']]};
SYM.bobinaTR = {n:'Bobina de telerruptor', cat:'mando', kind:'coil', coil:'impulse', pre:'KA', t:T2, bb:[-8.5,-10,4.5,10],
  props:[P_REF(''), {k:'nombre', l:'Texto', d:''}],
  draw(g, p, c){ coilBody(g, c); g.r(-8.5, -2.5, 4, 5, {fill: c.sim && c.live ? C_COIL : null}); g.p([[-7.8,1.2],[-7,1.2],[-7,-1.2],[-6,-1.2],[-6,1.2],[-5.2,1.2]]); },
  lines: p => [[p.ref, 1], [p.nombre]]};

/* ---------- Señalización ---------- */
const PIL = {verde:'#3FCB6B', rojo:'#FF4D3D', 'ámbar':'#FFB020', blanco:'#FFFFFF', azul:'#4C8DFF'};
SYM.piloto = {n:'Piloto de señalización', cat:'senal', kind:'load', pre:'H', t:T1, bb:[-4,-10,4,4],
  props:[P_REF(''), {k:'color', l:'Color', d:'verde', chips:['verde','rojo','ámbar','blanco','azul']}, {k:'nombre', l:'Texto', d:'', ph:'Marcha'}],
  draw(g, p, c){ g.l(0, -10, 0, -4); g.c(0, 0, 4, {fill: c.sim && c.live ? (PIL[String(p.color || '').toLowerCase()] || C_LAMP) : null}); g.l(-2.83, -2.83, 2.83, 2.83); g.l(-2.83, 2.83, 2.83, -2.83); },
  lines: p => [[p.ref, 1], [p.nombre], [p.color]]};
SYM.timbre = {n:'Timbre', cat:'senal', kind:'load', pre:'H', t:T1, bb:[-4,-10,4,3.6],
  props:[P_REF(''), {k:'nombre', l:'Texto', d:''}],
  draw(g, p, c){ g.l(0, -10, 0, -3); g.a(0, 1, 4, 180, 360, {fill: c.sim && c.live ? C_LAMP : null}); g.l(-4, 1, 4, 1); g.c(0, 2.6, 0.9); },
  lines: p => [[p.ref, 1], [p.nombre]]};
SYM.zumbador = {n:'Zumbador', cat:'senal', kind:'load', pre:'H', t:T1, bb:[-3.6,-10,3.6,0.6],
  props:[P_REF(''), {k:'nombre', l:'Texto', d:''}],
  draw(g, p, c){ g.l(0, -10, 0, -3); g.a(0, -3, 3.6, 0, 180, {fill: c.sim && c.live ? C_LAMP : null}); g.l(-3.6, -3, 3.6, -3); },
  lines: p => [[p.ref, 1], [p.nombre]]};
SYM.sirena = {n:'Sirena / bocina', cat:'senal', kind:'load', pre:'H', t:T1, bb:[-4.2,-10,4.2,3],
  props:[P_REF(''), {k:'nombre', l:'Texto', d:''}],
  draw(g, p, c){ g.l(0, -10, 0, -3); g.p([[-1.6,-3],[1.6,-3],[4.2,3],[-4.2,3]], {close:true, fill: c.sim && c.live ? C_LAMP : null}); },
  lines: p => [[p.ref, 1], [p.nombre]]};

/* ---------- Alumbrado ---------- */
SYM.lineal = {n:'Luminaria lineal / fluorescente', cat:'alum', kind:'load', pre:'E', t:T1, bb:[-7,-10,7,2.6],
  props:[P_REF(''), P_POT('W', '', ['18','36','58'])],
  draw(g, p, c){ g.l(0, -10, 0, -1.2); g.r(-7, -1.2, 14, 2.4, {fill: c.sim && c.live ? C_LAMP : null}); g.l(-7, -2.6, -7, 2.6); g.l(7, -2.6, 7, 2.6); },
  lines: p => [[p.ref, 1], [un(p.pot, 'W')]]};
SYM.downlight = {n:'Empotrable / downlight', cat:'alum', kind:'load', pre:'E', t:T1, bb:[-4,-10,4,4],
  props:[P_REF(''), P_POT('W', '')],
  draw(g, p, c){ g.l(0, -10, 0, -4); g.c(0, 0, 4, {fill: c.sim && c.live ? C_LAMP : null}); g.c(0, 0, 1.4, {fill:'#000', w:0}); },
  lines: p => [[p.ref, 1], [un(p.pot, 'W')]]};
SYM.proyector = {n:'Proyector', cat:'alum', kind:'load', pre:'E', t:T1, bb:[-3,-10,6.4,4],
  props:[P_REF(''), P_POT('W', '')],
  draw(g, p, c){ g.l(0, -10, 0, -3); g.c(0, 0, 3, {fill: c.sim && c.live ? C_LAMP : null}); g.l(2.6, -1.5, 6.4, -3.8); g.l(2.6, 1.5, 6.4, 3.8); g.l(3, 0, 6.4, 0); },
  lines: p => [[p.ref, 1], [un(p.pot, 'W')]]};
SYM.emergencia = {n:'Alumbrado de emergencia', cat:'alum', kind:'load', pre:'E', t:T1, bb:[-5,-10,5,3],
  props:[P_REF(''), {k:'lum', l:'Flujo', u:'lm', d:'', chips:['100','200','300']}],
  draw(g, p, c){ g.l(0, -10, 0, -3); g.r(-5, -3, 10, 6, {fill: c.sim && c.live ? '#E8F7EC' : null}); g.l(-5, 3, 5, -3); g.c(0, 0, 1, {fill:'#000', w:0}); },
  lines: p => [[p.ref, 1], [un(p.lum, 'lm')]]};
SYM.lampara.cat = 'alum';

/* ---------- Receptores (más) ---------- */
SYM.bomba = {n:'Bomba', cat:'rec', kind:'load', pre:'M', t:T1, bb:[-5,-10,5,5],
  props:[P_REF(''), P_POT('kW', '')],
  draw(g, p, c){ g.l(0, -10, 0, -5); g.c(0, 0, 5, {fill: c.sim && c.live ? '#CFEFD6' : null}); g.p([[0,-5],[4.33,2.5],[-4.33,2.5]], {close:true}); },
  lines: p => [[p.ref, 1], [un(p.pot, 'kW')]]};
SYM.ventilador = {n:'Ventilador / extractor', cat:'rec', kind:'load', pre:'M', t:T1, bb:[-5,-10,5,5],
  props:[P_REF(''), P_POT('W', '')],
  draw(g, p, c){ g.l(0, -10, 0, -5); g.c(0, 0, 5, {fill: c.sim && c.live ? '#CFEFD6' : null}); g.a(-1.6, 0, 1.6, 180, 360); g.a(1.6, 0, 1.6, 0, 180); },
  lines: p => [[p.ref, 1], [un(p.pot, 'W')]]};
const inlineBox = (txt, size, extra) => (g, p, c) => { g.l(0, -10, 0, -5); g.r(-5, -5, 10, 10, {fill: c.sim && c.live ? '#FFF1C2' : null}); if (txt) g.t(0, 0, txt, {size:size || 2.4, bold:true}); if (extra) extra(g, p, c); g.l(0, 5, 0, 10); };
SYM.variador = {n:'Variador de frecuencia', cat:'rec', kind:'cond', pre:'U', t:T2, bb:[-5,-10,5,10],
  props:[P_REF(''), P_POT('kW', '')],
  draw: inlineBox('', 0, g => { g.l(-5, 5, 5, -5); g.t(-2.4, -1.8, '~', {size:3}); g.t(2.6, 2.2, 'f~', {size:2.2}); }),
  lines: p => [[p.ref, 1], [un(p.pot, 'kW')]]};
SYM.arrsuave = {n:'Arrancador suave', cat:'rec', kind:'cond', pre:'U', t:T2, bb:[-5,-10,5,10],
  props:[P_REF(''), P_POT('kW', '')],
  draw: inlineBox('', 0, g => { g.p([[-3.4,3],[1,-3],[3.4,-3]]); g.l(-3.4, 3, 3.4, 3); }),
  lines: p => [[p.ref, 1], [un(p.pot, 'kW')]]};
SYM.estrella = {n:'Arrancador estrella-triángulo', cat:'rec', kind:'cond', pre:'U', t:T2, bb:[-5,-10,5,10],
  props:[P_REF(''), P_POT('kW', '')],
  draw: inlineBox('Y/Δ', 2.6), lines: p => [[p.ref, 1], [un(p.pot, 'kW')]]};
[['cocina','Cocina / placa','COC','Cocina'], ['horno','Horno','HORNO','Horno'], ['lavadora','Lavadora','LAV','Lavadora'], ['lavavajillas','Lavavajillas','LVV','Lavavajillas'],
 ['secadora','Secadora','SEC','Secadora'], ['frigorifico','Frigorífico','FRIG','Frigorífico'], ['bombacalor','Bomba de calor','BC','Bomba de calor'], ['emisor','Emisor térmico / radiador','EMIS','Emisor térmico'],
 ['sradiante','Suelo radiante','SR','Suelo radiante'], ['ascensor','Ascensor','ASC','Ascensor'], ['gpresion','Grupo de presión','GP','Grupo de presión'], ['piscina','Depuradora piscina','PISC','Depuradora'],
 ['plc','Autómata (PLC)','PLC','Autómata'], ['domotica','Módulo de domótica','DOM','Domótica'], ['alarma','Central de alarma','ALR','Alarma'], ['portero','Videoportero','VP','Videoportero']
].forEach(([k, n, s, d]) => { SYM[k] = {n, cat:'rec', kind:'load', pre:'', t:T1, bb:[-6,-10,6,4], props:propsCarga(s, d), draw:drawCarga, lines:linesCarga}; });

/* ---------- Medida (más) ---------- */
const meter = (txt, size, inline) => (g, p, c) => { g.l(0, -10, 0, -4); g.c(0, 0, 4); g.t(0, 0, txt, {size:size || 3.2, bold:true}); if (inline) g.l(0, 4, 0, 10); };
SYM.vatimetro = {n:'Vatímetro', cat:'med', kind:'cond', pre:'P', t:T2, bb:[-4,-10,4,10], props:[P_REF('')], draw:meter('W', 3.2, true), lines:p => [[p.ref, 1]]};
SYM.frecuencimetro = {n:'Frecuencímetro', cat:'med', kind:'load', pre:'P', t:T1, bb:[-4,-10,4,4], props:[P_REF('')], draw:meter('Hz', 2.6), lines:p => [[p.ref, 1]]};
SYM.cosfimetro = {n:'Cosfímetro', cat:'med', kind:'load', pre:'P', t:T1, bb:[-4,-10,4,4], props:[P_REF('')], draw:meter('cos φ', 1.7), lines:p => [[p.ref, 1]]};
SYM.horas = {n:'Contador de horas', cat:'med', kind:'load', pre:'P', t:T1, bb:[-4,-10,4,4], props:[P_REF('')], draw(g){ g.l(0, -10, 0, -4); g.r(-4, -4, 8, 8); g.t(0, 0, 'h', {size:3.2, bold:true}); }, lines:p => [[p.ref, 1]]};
SYM.tt = {n:'Trafo de tensión', cat:'med', kind:'load', pre:'T', t:T1, bb:[-3,-10,3,5.4],
  props:[P_REF(''), {k:'rel', l:'Relación', d:'', ph:'400/110 V'}],
  draw(g){ g.l(0, -10, 0, -5.4); g.c(0, -2.4, 3); g.c(0, 2.4, 3); }, lines:p => [[p.ref, 1], [p.rel]]};

/* ---------- Protección (más) ---------- */
SYM.magnetico = {n:'Interruptor magnético', cat:'prot', kind:'switch', pre:'Q', t:T2, bb:[-9.4,-10,2,10],
  props:[P_REF(''), P_IN('', ['10','16','25','40','63']), P_POL('', ['1P','2P','3P','4P'])],
  draw(g, p, c){ drawMagneto(g, p, c); g.r(-9.4, -2, 3.8, 4); g.t(-7.5, 0, 'I>', {size:1.8, bold:true}); link(g, -5.6); },
  lines: p => [[p.ref, 1], [un(p.In, 'A')], [p.polos]]};
SYM.mccb = {n:'Automático regulable (caja moldeada)', cat:'prot', kind:'switch', pre:'Q', t:T2, bb:[-9.4,-10,2,10],
  props:[P_REF(''), P_IN('160', ['100','125','160','250','400','630']), {k:'ir', l:'Regulación térmica', u:'A', d:''}, P_POL('4P', ['3P','4P']), {k:'icu', l:'Poder de corte', u:'kA', d:'', chips:['25','36','50']}],
  draw(g, p, c){ drawMagneto(g, p, c); g.r(-9.4, -2, 3.8, 4); g.t(-7.5, 0, 'Ir', {size:1.8, bold:true}); link(g, -5.6); },
  lines: p => [[p.ref, 1], [un(p.In, 'A')], [p.ir ? 'Ir ' + un(p.ir, 'A') : ''], [jn(p.polos, un(p.icu, 'kA'))]]};
SYM.fusec = {n:'Fusible seccionador', cat:'prot', kind:'switch', pre:'F', t:T2, bb:[-5,-10,2,10],
  props:[P_REF(''), P_IN('', ['10','16','25','32','63','125','160']), {k:'tipo', l:'Clase', d:'gG', chips:['gG','aM','gPV']}, P_POL('', ['1P','2P','3P','4P'])],
  draw(g, p, c){
    g.l(0, -10, 0, -4); g.l(-1.6, -4, 1.6, -4); g.l(0, 4, 0, 10);
    const tip = c.sim && c.on ? [0, -4] : [-4.2, -4.3], v = [tip[0], tip[1] - 4], L = Math.hypot(v[0], v[1]), u = [v[0] / L, v[1] / L], nrm = [-u[1], u[0]];
    g.l(0, 4, tip[0], tip[1]);
    const m = [tip[0] / 2, (4 + tip[1]) / 2], h = 2.6, w = 0.9;
    g.p([[m[0] - u[0] * h + nrm[0] * w, m[1] - u[1] * h + nrm[1] * w], [m[0] + u[0] * h + nrm[0] * w, m[1] + u[1] * h + nrm[1] * w], [m[0] + u[0] * h - nrm[0] * w, m[1] + u[1] * h - nrm[1] * w], [m[0] - u[0] * h - nrm[0] * w, m[1] - u[1] * h - nrm[1] * w]], {close:true});
    poleMarks(g, p.polos, 7.3);
  },
  lines: p => [[p.ref, 1], [jn(un(p.In, 'A'), p.tipo)], [p.polos]]};
SYM.difrearme = {n:'Diferencial con rearme automático', cat:'prot', kind:'switch', pre:'Q', t:T2, bb:[-10.6,-10,3,10],
  props:[P_REF(''), P_IN('40', ['25','40','63']), P_SENS, P_POL('2P', ['2P','4P']), P_CLASE],
  draw(g, p, c){ SYM.dif.draw(g, p, c); g.r(-10.6, -3, 3.6, 4); g.t(-8.8, -1, 'R', {size:2.2, bold:true}); g.l(-7, -1, -5.6, -1); },
  lines: p => [[p.ref, 1], [un(p.In, 'A')], [sensTxt(p.sens)], [jn(p.polos, p.clase ? 'tipo ' + p.clase + (p.sel ? ' S' : '') : (p.sel ? 'S' : ''))]]};
SYM.releU = {n:'Relé de máxima / mínima tensión', cat:'prot', kind:'load', pre:'F', t:T1, bb:[-4,-10,4,4],
  props:[P_REF(''), {k:'tipo', l:'Tipo', d:'U>', chips:['U>','U<','U<>']}],
  draw(g, p){ g.l(0, -10, 0, -4); g.r(-4, -4, 8, 8); g.t(0, 0, p.tipo || 'U', {size:2.4, bold:true}); },
  lines: p => [[p.ref, 1]]};
SYM.vigilante = {n:'Vigilante de aislamiento', cat:'prot', kind:'load', pre:'F', t:T1, bb:[-4,-10,4,8.4],
  props:[P_REF(''), {k:'aj', l:'Ajuste', u:'kΩ', d:''}],
  draw(g){ g.l(0, -10, 0, -4); g.r(-4, -4, 8, 8); g.t(0, 0, 'R<', {size:2.4, bold:true}); g.l(0, 4, 0, 6); earth(g, 6); },
  lines: p => [[p.ref, 1], [un(p.aj, 'kΩ')]]};
SYM.descargador = {n:'Descargador tipo 1 (rayo)', cat:'prot', kind:'load', pre:'F', t:T1, bb:[-3,-10,3,8.4],
  props:[P_REF(''), {k:'iimp', l:'Iimp', u:'kA', d:'', chips:['12,5','25','50']}],
  draw(g){ g.l(0, -10, 0, -5); g.r(-2.5, -5, 5, 9); g.p([[0,-0.4],[-1.2,-2.4],[1.2,-2.4]], {close:true, fill:'#000', w:0}); g.p([[0,1.2],[-1.2,3.2],[1.2,3.2]], {close:true, fill:'#000', w:0}); g.l(0, 4, 0, 6); earth(g, 6); },
  lines: p => [[p.ref, 1], [p.iimp ? 'Iimp ' + un(p.iimp, 'kA') : '']]};

/* ---------- Alimentación (más) ---------- */
SYM.trafo3 = {n:'Transformador trifásico', cat:'ali', kind:'cond', pre:'T', t:T2, bb:[-4,-10,4,10],
  props:[P_REF('T1'), P_POT('kVA', '', ['50','100','250','400','630']), {k:'rel', l:'Relación', d:'', ph:'20 kV / 400 V'}, {k:'grupo', l:'Grupo de conexión', d:'Dyn11', chips:['Dyn11','Yyn0','Yzn11']}],
  draw(g){ g.l(0, -10, 0, -7); g.c(0, -3, 4); g.c(0, 3, 4); g.t(0, -4.2, 'Δ', {size:2}); g.t(0, 4.4, 'Y', {size:2}); g.l(0, 7, 0, 10); },
  lines: p => [[p.ref, 1], [un(p.pot, 'kVA')], [p.rel], [p.grupo]]};
SYM.autotrafo = {n:'Autotransformador', cat:'ali', kind:'cond', pre:'T', t:T2, bb:[-4,-10,4,10],
  props:[P_REF(''), P_POT('kVA', '')],
  draw(g){ g.l(0, -10, 0, -4); g.c(0, 0, 4); g.a(4, -4, 4, 90, 180); g.l(0, 4, 0, 10); },
  lines: p => [[p.ref, 1], [un(p.pot, 'kVA')]]};
SYM.trafoseg = {n:'Transformador de seguridad', cat:'ali', kind:'cond', pre:'T', t:T2, bb:[-3.6,-10,3.6,10],
  props:[P_REF(''), P_POT('VA', ''), {k:'rel', l:'Relación', d:'230/24 V'}],
  draw(g){ g.l(0, -10, 0, -7.8); g.c(0, -4.2, 3.6); g.l(-3.6, 0, 3.6, 0); g.c(0, 4.2, 3.6); g.l(0, 7.8, 0, 10); },
  lines: p => [[p.ref, 1], [un(p.pot, 'VA')], [p.rel]]};
SYM.fuente = {n:'Fuente de alimentación', cat:'ali', kind:'cond', pre:'U', t:T2, bb:[-5,-10,5,10],
  props:[P_REF(''), {k:'sal', l:'Salida', d:'24 V DC', chips:['12 V DC','24 V DC','48 V DC']}],
  draw: inlineBox('', 0, g => { g.l(-5, 5, 5, -5); g.t(-2.4, -1.8, '~', {size:3}); g.t(2.4, 2.2, '=', {size:3}); }),
  lines: p => [[p.ref, 1], [p.sal]]};
SYM.rectificador = {n:'Rectificador', cat:'ali', kind:'cond', pre:'U', t:T2, bb:[-5,-10,5,10],
  props:[P_REF('')],
  draw: inlineBox('', 0, g => { g.p([[-2,-1.6],[2,-1.6],[0,1.4]], {close:true}); g.l(-2, 1.4, 2, 1.4); }),
  lines: p => [[p.ref, 1]]};
SYM.cpm = {n:'Caja de protección y medida', cat:'ali', kind:'cond', pre:'', t:T2, bb:[-6,-7,6,7],
  props:[{k:'nombre', l:'Texto', d:'CPM'}, {k:'In', l:'Fusibles', u:'A', d:'63', chips:['40','63','80','100']}],
  draw(g){ g.r(-6, -7, 12, 14); g.l(0, -10, 0, -3.4); g.r(-1, -5.6, 2, 3.8); g.l(-6, -1, 6, -1); g.t(0, 2.8, 'kWh', {size:2, bold:true}); g.l(0, 7, 0, 10); },
  lines: p => [[p.nombre, 1], [p.In ? 'Fus. ' + un(p.In, 'A') : '']]};
SYM.conmutacion = {n:'Conmutación red - grupo', cat:'ali', kind:'switch', mode:'chg', pre:'Q', t:[[-5,-10,'n'],[5,-10,'n'],[0,10,'s']], bb:[-7,-10,7,10],
  conn: on => on ? [[2,0]] : [[2,1]],
  props:[P_REF(''), P_IN('', ['40','63','100','160']), {k:'nombre', l:'Texto', d:'Red / Grupo'}],
  draw(g, p, c){ g.r(-7, -6, 14, 12); g.l(-5, -10, -5, -3); g.l(5, -10, 5, -3); g.l(0, 3.4, 0, 10); g.l(0, 3.4, (!c.sim || c.on) ? -4.6 : 4.6, -2.6); g.t(-5, -7.6, '1', {size:1.6}); g.t(5, -7.6, '2', {size:1.6}); },
  lines: p => [[p.ref, 1], [p.nombre], [un(p.In, 'A')]]};
SYM.eolico = {n:'Aerogenerador', cat:'ali', kind:'source', pre:'G', t:TB, bb:[-5,-5,5,10],
  props:[P_REF(''), P_POT('kW', '')],
  draw(g){ g.c(0, 0, 5); [270, 30, 150].forEach(a => { const r = a * Math.PI / 180; g.l(0, 0, 3.6 * Math.cos(r), 3.6 * Math.sin(r)); }); g.c(0, 0, 0.6, {fill:'#000', w:0}); g.l(0, 5, 0, 10); },
  lines: p => [[p.ref, 1], [un(p.pot, 'kW')]]};

/* ---------- Maniobra (más) ---------- */
SYM.conmutador = {n:'Conmutador 1-2', cat:'man', kind:'switch', mode:'chg', pre:'S', t:[[-5,-10,'n'],[5,-10,'n'],[0,10,'s']], bb:[-5,-10,5,10],
  conn: on => on ? [[2,0]] : [[2,1]],
  props:[P_REF(''), {k:'nombre', l:'Texto', d:''}],
  draw(g, p, c){ g.l(-5, -10, -5, -4); g.l(5, -10, 5, -4); g.l(0, 4, 0, 10); g.l(0, 4, (!c.sim || c.on) ? -4.8 : 4.8, -3.6); },
  lines: p => [[p.ref, 1], [p.nombre]]};
SYM.contactor.mode = 'cno';
SYM.telerruptor.mode = 'cno';

/* ---------- Componentes ---------- */
SYM.condensador = {n:'Condensador', cat:'comp', kind:'load', pre:'C', t:T2, bb:[-4,-10,4,10],
  props:[P_REF(''), {k:'val', l:'Valor', d:'', ph:'10 µF'}],
  draw(g){ g.l(0, -10, 0, -1); g.l(-4, -1, 4, -1); g.l(-4, 1, 4, 1); g.l(0, 1, 0, 10); }, lines:p => [[p.ref, 1], [p.val]]};
SYM.batcond = {n:'Batería de condensadores', cat:'comp', kind:'load', pre:'C', t:T1, bb:[-6,-10,6,5],
  props:[P_REF(''), {k:'kvar', l:'Potencia', u:'kvar', d:'', chips:['10','20','50','100']}],
  draw(g){ g.l(0, -10, 0, -5); g.r(-6, -5, 12, 10); g.l(0, -5, 0, -0.8); g.l(-3, -0.8, 3, -0.8); g.l(-3, 0.8, 3, 0.8); g.l(0, 0.8, 0, 2.6); g.l(-4, 3.6, 4, -3.6); g.p([[4,-3.6],[2.4,-3.2],[3.4,-2.2]], {close:true, fill:'#000', w:0}); },
  lines: p => [[p.ref, 1], [un(p.kvar, 'kvar')]]};
SYM.inductancia = {n:'Bobina / reactancia', cat:'comp', kind:'cond', pre:'L', t:T2, bb:[-1,-10,2,10],
  props:[P_REF(''), {k:'val', l:'Valor', d:''}],
  draw(g){ g.l(0, -10, 0, -4.5); [-3, 0, 3].forEach(y => g.a(0, y, 1.5, -90, 90)); g.l(0, 4.5, 0, 10); }, lines:p => [[p.ref, 1], [p.val]]};
SYM.resLinea = {n:'Resistencia', cat:'comp', kind:'cond', pre:'R', t:T2, bb:[-1.8,-10,1.8,10],
  props:[P_REF(''), {k:'val', l:'Valor', u:'Ω', d:''}],
  draw(g){ g.l(0, -10, 0, -5); g.r(-1.8, -5, 3.6, 10); g.l(0, 5, 0, 10); }, lines:p => [[p.ref, 1], [un(p.val, 'Ω')]]};
SYM.diodo = {n:'Diodo', cat:'comp', kind:'cond', pre:'V', t:T2, bb:[-2.4,-10,2.4,10],
  props:[P_REF('')],
  draw(g){ g.l(0, -10, 0, -2); g.p([[-2.4,-2],[2.4,-2],[0,2]], {close:true}); g.l(-2.4, 2, 2.4, 2); g.l(0, 2, 0, 10); }, lines:p => [[p.ref, 1]]};
SYM.led = {n:'LED', cat:'comp', kind:'load', pre:'V', t:T2, bb:[-2.4,-10,6,10],
  props:[P_REF('')],
  draw(g, p, c){ g.l(0, -10, 0, -2); g.p([[-2.4,-2],[2.4,-2],[0,2]], {close:true, fill: c.sim && c.live ? C_LAMP : null}); g.l(-2.4, 2, 2.4, 2); g.l(0, 2, 0, 10); g.l(2.6, -0.6, 5, -2.4); g.l(3.2, 1, 5.6, -0.8); },
  lines:p => [[p.ref, 1]]};

/* ---------- Conexión (más) ---------- */
SYM.derivacion = {n:'Caja de derivación (4 vías)', cat:'con', kind:'cond', pre:'', t:[[0,-5,'n'],[0,5,'s'],[5,0,'e'],[-5,0,'w']], bb:[-5,-5,5,5],
  props:[{k:'nombre', l:'Texto', d:''}],
  draw(g){ g.c(0, 0, 2); g.l(0, -5, 0, -2); g.l(0, 2, 0, 5); g.l(2, 0, 5, 0); g.l(-5, 0, -2, 0); }, lines:p => [[p.nombre, 1]]};
SYM.conector = {n:'Base y clavija (conector)', cat:'con', kind:'cond', pre:'X', t:T2, bb:[-2,-10,2,10],
  props:[P_REF('')],
  draw(g){ g.l(0, -10, 0, -2.6); g.a(0, -0.6, 2, 180, 360); g.r(-0.5, -0.4, 1, 2.6, {fill:'#000', w:0}); g.l(0, 2.2, 0, 10); }, lines:p => [[p.ref, 1]]};
SYM.masa = {n:'Masa', cat:'con', kind:'earth', pre:'', t:T1, bb:[-5,-10,3.5,1.4],
  props:[{k:'nombre', l:'Texto', d:''}],
  draw(g){ g.l(0, -10, 0, -1); g.l(-3.5, -1, 3.5, -1); [-3.5, 0, 3.5].forEach(x => g.l(x, -1, x - 1.5, 1.4)); }, lines:p => [[p.nombre, 1]]};
SYM.tierraPE = {n:'Tierra de protección (PE)', cat:'con', kind:'earth', pre:'', t:T1, bb:[-4,-10,4,4],
  props:[{k:'nombre', l:'Texto', d:''}],
  draw(g){ g.l(0, -10, 0, -4); g.c(0, 0, 4); g.l(0, -4, 0, -1); g.l(-2.6, -1, 2.6, -1); g.l(-1.7, 0.5, 1.7, 0.5); g.l(-0.8, 2, 0.8, 2); }, lines:p => [[p.nombre, 1]]};
SYM.barra = {n:'Barra de tierra / neutro', cat:'con', kind:'earth', pre:'', t:T1, bb:[-10,-10,10,1],
  props:[{k:'nombre', l:'Texto', d:'Barra de tierra', chips:['Barra de tierra','Barra de neutro','Barra equipotencial']}],
  draw(g){ g.l(0, -10, 0, -1); g.r(-10, -1, 20, 2, {fill:'#000', w:0}); }, lines:p => [[p.nombre, 1]]};
SYM.remision = {n:'Llegada / salida a otra hoja', cat:'con', kind:'cond', pre:'', t:T1, bb:[-4,-10,4,5],
  props:[{k:'txt', l:'Texto dentro', d:'1', chips:['1','2','3','A','B']}, {k:'dest', l:'Destino', d:'Hoja 2', ph:'Hoja 2 · C3'}],
  draw(g, p){ g.l(0, -10, 0, -3); g.p([[-4,-3],[4,-3],[4,2],[0,5],[-4,2]], {close:true}); g.t(0, 0.4, p.txt || '', {size:2.4, bold:true}); },
  lines: p => [[p.dest, 1]]};

/* ---------- Planos de vivienda ---------- */
const mech = (lines, inner) => (g) => { g.l(0, -10, 0, -1.6); g.c(0, 0, 1.6, {fill: inner ? null : '#000'}); if (inner) g.c(0, 0, 0.6, {fill:'#000', w:0}); lines.forEach(([a, tick]) => { const r = a * Math.PI / 180, x = 1.6 * Math.cos(r), y = 1.6 * Math.sin(r), X = 6 * Math.cos(r), Y = 6 * Math.sin(r); g.l(x, y, X, Y); if (tick) { const r2 = r + Math.PI / 2; g.l(X, Y, X + 1.6 * Math.cos(r2), Y + 1.6 * Math.sin(r2)); } }); };
SYM.mInt = {n:'Interruptor (plano)', cat:'plano', kind:'load', pre:'', t:T1, bb:[-6,-10,6,6], props:[{k:'nombre', l:'Texto', d:''}], draw:mech([[-30, 1]]), lines:p => [[p.nombre, 1]]};
SYM.mConm = {n:'Conmutador (plano)', cat:'plano', kind:'load', pre:'', t:T1, bb:[-6,-10,6,6], props:[{k:'nombre', l:'Texto', d:''}], draw:mech([[-30, 1], [150, 1]]), lines:p => [[p.nombre, 1]]};
SYM.mCruz = {n:'Cruzamiento (plano)', cat:'plano', kind:'load', pre:'', t:T1, bb:[-6,-10,6,6], props:[{k:'nombre', l:'Texto', d:''}], draw:mech([[-30, 1], [150, 1], [30, 1], [210, 1]]), lines:p => [[p.nombre, 1]]};
SYM.mPuls = {n:'Pulsador (plano)', cat:'plano', kind:'load', pre:'', t:T1, bb:[-2.4,-10,2.4,2.4], props:[{k:'nombre', l:'Texto', d:''}], draw(g){ g.l(0, -10, 0, -2.4); g.c(0, 0, 2.4); g.c(0, 0, 1, {fill:'#000', w:0}); }, lines:p => [[p.nombre, 1]]};
SYM.mReg = {n:'Regulador (plano)', cat:'plano', kind:'load', pre:'', t:T1, bb:[-6,-10,6,6], props:[{k:'nombre', l:'Texto', d:''}], draw(g){ mech([[-30, 1]])(g); g.l(-3, 4, 3, -1); g.p([[3,-1],[1.4,-0.6],[2.4,0.6]], {close:true, fill:'#000', w:0}); }, lines:p => [[p.nombre, 1]]};
const outletBox = txt => (g) => { g.l(0, -10, 0, -2.5); g.r(-4, -2.5, 8, 5); g.t(0, 0, txt, {size:2.2, bold:true}); };
SYM.mTV = {n:'Toma de TV / SAT', cat:'plano', kind:'load', pre:'', t:T1, bb:[-4,-10,4,2.5], props:[{k:'nombre', l:'Texto', d:''}], draw:outletBox('TV'), lines:p => [[p.nombre, 1]]};
SYM.mDatos = {n:'Toma de datos (RJ45)', cat:'plano', kind:'load', pre:'', t:T1, bb:[-4,-10,4,2.5], props:[{k:'nombre', l:'Texto', d:''}], draw:outletBox('RJ45'), lines:p => [[p.nombre, 1]]};
SYM.mTel = {n:'Toma de teléfono', cat:'plano', kind:'load', pre:'', t:T1, bb:[-4,-10,4,2.5], props:[{k:'nombre', l:'Texto', d:''}], draw:outletBox('TF'), lines:p => [[p.nombre, 1]]};
SYM.mTermo = {n:'Termostato de ambiente', cat:'plano', kind:'load', pre:'', t:T1, bb:[-3,-10,3,3], props:[{k:'nombre', l:'Texto', d:''}], draw(g){ g.l(0, -10, 0, -3); g.c(0, 0, 3); g.t(0, 0, 'θ', {size:2.6}); }, lines:p => [[p.nombre, 1]]};
SYM.mCuadro = {n:'Cuadro de distribución (plano)', cat:'plano', kind:'load', pre:'', t:T1, bb:[-6,-10,6,3], props:[{k:'nombre', l:'Texto', d:'CGMP'}], draw(g){ g.l(0, -10, 0, -3); g.r(-6, -3, 12, 6); g.p([[-6,-3],[6,-3],[-6,3]], {close:true, fill:'#000', w:0}); }, lines:p => [[p.nombre, 1]]};
SYM.mRegistro = {n:'Caja de registro (plano)', cat:'plano', kind:'load', pre:'', t:T1, bb:[-3,-10,3,3], props:[{k:'nombre', l:'Texto', d:''}], draw(g){ g.l(0, -10, 0, -3); g.r(-3, -3, 6, 6); }, lines:p => [[p.nombre, 1]]};

const CATS = [
  {k:'prot', n:'Protección'},
  {k:'ali', n:'Alimentación'},
  {k:'man', n:'Maniobra'},
  {k:'mando', n:'Mando y bobinas'},
  {k:'senal', n:'Señalización'},
  {k:'alum', n:'Alumbrado'},
  {k:'rec', n:'Receptores'},
  {k:'med', n:'Medida'},
  {k:'comp', n:'Componentes'},
  {k:'con', n:'Conexión y tierra'},
  {k:'plano', n:'Planos de vivienda'}
];

