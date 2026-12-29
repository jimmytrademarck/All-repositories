/* ---------- Maniobra y mando ---------- */
S2.d2secc = {n:'Interruptor de corte en carga (seccionador)', cat:'d2man', pre:'Q', props:[P_REF('Q1'), P_POL('2P', ['1P', '2P', '3P', '4P']), P_IN('63', ['32', '40', '63', '80', '100', '125']), P2_EST], bbf:p => [0, -45, nPol(p.polos) * MOD, 47.5],
  draw(g, p){
    const n = nPol(p.polos), [top, bot] = poleLabels(p.polos), on = p.estado !== 'OFF';
    const W = dinBody(g, n, {top, bot}); tag2(g, 0, W, p.ref);
    const lw = Math.max(10, W - 6);
    B2(g, W / 2 - lw / 2 - 0.9, -15.2, lw + 1.8, 18.4, K2.recessD, K2.line, 1, 0.14);
    const y = on ? -14.4 : -5;
    B2(g, W / 2 - lw / 2, y, lw, 10.4, on ? K2.red : K2.green, K2.black, 0.9, 0.14);
    F2(g, W / 2 - lw / 2 + 0.6, y + 0.6, lw - 1.2, 1, '#FFFFFF', 0.4);
    TX2(g, W / 2, y + 5.2, on ? 'I  ON' : 'O  OFF', 2.4, {bold:true, c:K2.white});
    TX2(g, W / 2, 8.6, inA(p.In), 4, {bold:true});
    TX2(g, W / 2, 13, n > 1 ? '400 V~' : '230 V~', 1.6, {c:K2.mid});
    L2(g, 4, 15.6, 4, 17.4, K2.mid, 0.1); L2(g, 4, 17.4, 2.8, 19.4, K2.mid, 0.1); L2(g, 4, 19.6, 4, 21, K2.mid, 0.1); L2(g, 3.3, 15.6, 4.7, 15.6, K2.mid, 0.1);
    TX2(g, W / 2 + 2, 18.5, n > 1 ? 'Interruptor de corte en carga' : 'Seccionador', n > 1 ? 1.3 : 1.2, {c:K2.mid});
  }};
S2.d2conmut = {n:'Conmutador I-0-II (red / grupo)', cat:'d2man', pre:'Q', props:[P_REF('Q1'), P_POL('4P', ['2P', '4P']), P_IN('63', ['40', '63', '80', '100', '125']), {k:'pos', l:'Posición', d:'I', chips:['I', '0', 'II']}], bbf:p => [0, -45, (nPol(p.polos) >= 3 ? 4 : 2) * MOD, 47.5],
  draw(g, p){
    const n = nPol(p.polos) >= 3 ? 4 : 2, W = dinBody(g, n, n === 4 ? {top:[['1', '3'], ['5', '7'], ['1′', '3′'], ['5′', '7′']], bot:[['2', '4'], ['6', '8'], null, null]} : {top:[['1', '3'], ['1′', '3′']], bot:[['2', '4'], null]});
    tag2(g, 0, W, p.ref);
    const cx = W / 2, cy = -1, a = p.pos === 'II' ? 45 : p.pos === '0' ? 0 : -45;
    g.c(cx, cy, 11.5, {fill:'#E2E3DD', c:K2.mid, w:0.14});
    TX2(g, cx - 10, cy - 10, 'I', 2.6, {bold:true}); TX2(g, cx, cy - 13.6, '0', 2.6, {bold:true}); TX2(g, cx + 10, cy - 10, 'II', 2.6, {bold:true});
    g.c(cx, cy, 8.4, {fill:K2.lever, c:K2.black, w:0.16});
    g.p(rotP(cx, cy, 4, 18, a), {close:true, fill:'#16171A', c:K2.black, w:0.14}); g.p(rotP(...polar(cx, cy, 6.4, a - 90), 1.4, 3.4, a), {close:true, fill:K2.white, w:0});
    TX2(g, cx, 14, inA(p.In) + '  ·  I-0-II', 2, {bold:true}); TX2(g, cx, 18.4, 'Red  ·  0  ·  Grupo', 1.4, {c:K2.mid});
  }};
const contFour = p => /^(3|4)|\+2/.test(String(p.cont || ''));
const contMods = p => (contFour(p) ? 2 : 1) + (+(String(p.In || '').replace(',', '.')) >= 40 ? 1 : 0);
S2.d2contmod = {n:'Contactor modular', cat:'d2man', pre:'KM', props:[P_REF('KM1'), {k:'cont', l:'Contactos', d:'2NA', chips:['2NA', '1NA+1NC', '4NA', '2NA+2NC', '3NA+1NC']}, P_IN('25', ['16', '20', '25', '40', '63']), {k:'bob', l:'Bobina', d:'230 V~', chips:['24 V~', '24 V=', '230 V~']}, {k:'man', l:'Mando manual', d:'AUTO', chips:['AUTO', '0', 'I']}], bbf:p => [0, -45, contMods(p) * MOD, 47.5],
  draw(g, p){
    const four = contFour(p), n = contMods(p);
    const pad = Array(n - (four ? 2 : 1)).fill(null);
    const W = dinBody(g, n, four ? {top:[['A1', '1'], ['3', '5', '7']].concat(pad), bot:[['A2', '2'], ['4', '6', '8']].concat(pad)} : {top:[['A1', '1', '3']].concat(pad), bot:[['A2', '2', '4']].concat(pad)});
    tag2(g, 0, W, p.ref);
    const cx = W / 2;
    B2(g, cx - 4.5, -14.6, 9, 13.4, K2.recessD, K2.line, 1, 0.12);
    const my = p.man === 'I' ? -13.8 : p.man === '0' ? -8.9 : -11.4;
    B2(g, cx - 3.6, my + (p.man === 'I' ? 0 : p.man === '0' ? 2.4 : 1.2), 7.2, 5, K2.lever, K2.black, 0.6, 0.12);
    TX2(g, cx + 6.4, -13.2, 'I', 1.5, {bold:true}); TX2(g, cx + 6.6, -9.6, 'A', 1.5, {bold:true}); TX2(g, cx + 6.4, -5.8, '0', 1.5, {bold:true});
    ind2(g, cx - 1.7, 0.4, false);
    TX2(g, cx, 8.4, four ? p.cont : (p.cont || '2NA'), 2, {bold:true});
    TX2(g, cx, 11.8, 'AC-1 ' + inA(p.In), 1.6, {bold:true});
    TX2(g, cx, 15.2, p.bob || '230 V~', 1.6);
    g.r(cx - 2.2, 17, 4.4, 2.6, {c:K2.mid, w:0.1}); L2(g, cx - 2.2, 19.6, cx + 2.2, 17, K2.mid, 0.08);
  }};
S2.d2contind = {n:'Contactor (industrial)', cat:'d2man', pre:'KM', props:[P_REF('KM1'), {k:'kw', l:'Potencia AC-3', u:'kW', d:'4', chips:['2,2', '4', '5,5', '7,5', '11', '15', '18,5']}, {k:'bob', l:'Bobina', d:'230 V~', chips:['24 V~', '24 V=', '110 V~', '230 V~', '400 V~']}, {k:'aux', l:'Contacto auxiliar', d:'NA', chips:['NA', 'NC']}], bbf:() => [0, -42.5, 45, 42.5],
  draw(g, p){
    const W = 45, H = 85;
    B2(g, 0, -H / 2, W, H, K2.ral7035, K2.line, 2.2, 0.25); F2(g, W - 1.3, -H / 2 + 1, 0.9, H - 2, '#BDBEB6', 0.3); F2(g, 0.4, -H / 2 + 1, 0.6, H - 2, '#F1F1EC', 0.3);
    [['A1', 5], ['1/L1', 15], ['3/L2', 25], ['5/L3', 35], [p.aux === 'NC' ? '21' : '13', 42]].forEach(([s, x], i) => { const w = i === 0 || i === 4 ? 5.4 : 8.6; bay2(g, x, -35, w, 8.6); TX2(g, x, -28.4, s, 1.4, {bold:true}); });
    [['A2', 5], ['2/T1', 15], ['4/T2', 25], ['6/T3', 35], [p.aux === 'NC' ? '22' : '14', 42]].forEach(([s, x], i) => { const w = i === 0 || i === 4 ? 5.4 : 8.6; bay2(g, x, 35, w, 8.6); TX2(g, x, 28.4, s, 1.4, {bold:true}); });
    B2(g, 3, -25, W - 6, 50, '#E6E7E1', K2.mid, 1.6, 0.16);
    B2(g, 7, -22, W - 14, 9, '#CFD0CA', K2.mid, 0.8, 0.12); for (let i = 0; i < 4; i++) F2(g, 9 + i * 7.4, -20.8, 3.4, 6.6, '#BCBDB6', 0.4);
    TX2(g, W / 2, -9, 'zona para contactos auxiliares', 1.2, {c:K2.mid});
    B2(g, W / 2 - 5, -6, 10, 7, K2.recessD, K2.line, 0.6, 0.12); F2(g, W / 2 - 3.8, -4.8, 7.6, 4.6, '#E8E8E2', 0.4); TX2(g, W / 2, -2.5, 'O', 2, {bold:true});
    B2(g, 6, 4, W - 12, 16, K2.white, K2.mid, 0.8, 0.12);
    TX2(g, W / 2, 7.6, p.ref || 'KM', 2.6, {bold:true}); TX2(g, W / 2, 11.6, un(p.kw || '4', 'kW') + ' / 400 V · AC-3', 1.6, {bold:true}); TX2(g, W / 2, 15, 'Bobina ' + (p.bob || '230 V~'), 1.5); TX2(g, W / 2, 18, '50/60 Hz', 1.3, {c:K2.mid});
    B2(g, W / 2 - 4.2, 40, 8.4, 4, '#D6D6D0', K2.mid, 0.7, 0.14);
  }};
S2.d2auxblk = {n:'Bloque de contactos auxiliares', cat:'d2man', pre:'', props:[{k:'cont', l:'Contactos', d:'2NA+2NC', chips:['1NA+1NC', '2NA+2NC', '4NA']}], bbf:() => [0, -12, 45, 12],
  draw(g, p){
    const W = 45, nc = String(p.cont || '').includes('2NC') ? 2 : String(p.cont || '').includes('1NC') ? 1 : 0, n = String(p.cont || '').startsWith('1') ? 2 : 4;
    B2(g, 0, -12, W, 24, '#E4E5DF', K2.line, 1.4, 0.22);
    const lab = n === 2 ? (nc ? [['53', '54'], ['61', '62']] : [['53', '54'], ['63', '64']]) : nc === 2 ? [['53', '54'], ['61', '62'], ['71', '72'], ['83', '84']] : [['53', '54'], ['63', '64'], ['73', '74'], ['83', '84']];
    lab.forEach((pr, i) => { const x = W / lab.length * (i + 0.5); bay2(g, x, -6.5, 6, 6); bay2(g, x, 6.5, 6, 6); TX2(g, x, -1.6, pr[0], 1.3, {bold:true}); TX2(g, x, 1.6, pr[1], 1.3, {bold:true}); });
  }};
S2.d2tele = {n:'Telerruptor (relé de impulsos)', cat:'d2man', pre:'KT', props:[P_REF('KT1'), P_IN('16', ['16', '32']), {k:'bob', l:'Bobina', d:'230 V~', chips:['12 V~', '24 V~', '230 V~']}, {k:'estado', l:'Contacto', d:'OFF', chips:['ON', 'OFF'], cl:['Cerrado', 'Abierto']}], bbf:() => [0, -45, MOD, 47.5],
  draw(g, p){
    const W = dinBody(g, 1, {top:[['A1', '1']], bot:[['A2', '2']]}); tag2(g, 0, W, p.ref);
    B2(g, 4.2, -14.4, 9.6, 12, K2.recessD, K2.line, 1, 0.12); B2(g, 5, -13.6, 8, 10.4, K2.lever, K2.black, 0.8, 0.12);
    tri2(g, 9, -11.6, 2, 'u', K2.white); tri2(g, 9, -8.4, 2, 'd', K2.white); TX2(g, 9, -5.6, 'MAN', 1.2, {bold:true, c:'#D0D0D0'});
    ind2(g, 7.3, 0.4, p.estado === 'ON');
    TX2(g, 9, 9, 'TL', 3, {bold:true}); TX2(g, 9, 12.6, inA(p.In) + ' 250 V~', 1.3, {bold:true}); TX2(g, 9, 15.4, 'Bob. ' + (p.bob || '230 V~'), 1.3); TX2(g, 9, 18.8, 'Telerruptor', 1.2, {c:K2.mid});
  }};
S2.d2rele = {n:'Relé de interfaz (enchufable)', cat:'d2man', pre:'KA', props:[P_REF('KA1'), {k:'bob', l:'Bobina', d:'24 V=', chips:['12 V=', '24 V=', '24 V~', '230 V~']}, {k:'cont', l:'Contactos', d:'1C', chips:['1C', '2C']}], bbf:() => [0, -45, MOD, 47.5],
  draw(g, p){
    const W = dinBody(g, 1, {top:[['11', '12', '14']], bot:[['A1', '', 'A2']], noComb:true}); void W;
    B2(g, 1.6, -22, 14.8, 43.4, '#7FB1D9', '#3E6F99', 1, 0.16);
    F2(g, 2.4, -21.2, 13.2, 1.4, '#B9DAF2', 0.6); F2(g, 2.4, -19, 1.2, 38, '#A7CDEB', 0.5);
    B2(g, 4.2, -17, 9.6, 18, '#E7EEF4', '#3E6F99', 0.6, 0.1);
    F2(g, 5.4, -15.4, 7.2, 6, '#9A6E3B', 0.4); for (let i = 0; i < 6; i++) L2(g, 5.6, -15 + i, 12.4, -15 + i, '#7A5025', 0.08);
    B2(g, 5.2, -8, 7.6, 7.2, K2.steelD, K2.line, 0.3, 0.08); L2(g, 9, -8, 9, -0.8, K2.steelL, 0.3);
    F2(g, 7.4, 3, 3.2, 4.6, K2.orange, 0.6); TX2(g, 9, 9.2, 'test', 1.1, {c:K2.line});
    led2(g, 9, 12.6, 0.9, K2.yellow);
    TX2(g, 9, 16.2, (p.bob || '24 V='), 1.4, {bold:true}); TX2(g, 9, 18.8, (p.cont || '1C') + ' 6 A', 1.3);
    TX2(g, 9, -19.4, p.ref || '', 1.8, {bold:true});
  }};
S2.d2temp = {n:'Temporizador modular', cat:'d2man', pre:'KT', props:[P_REF('KT1'), {k:'func', l:'Función', d:'Retardo a la conexión', chips:['Retardo a la conexión', 'Retardo a la desconexión', 'Intermitente', 'Multifunción']}, {k:'esc', l:'Escala', d:'1 min', chips:['1 s', '10 s', '1 min', '10 min', '1 h', '10 h']}], bbf:() => [0, -45, MOD, 47.5],
  draw(g, p){
    const W = dinBody(g, 1, {top:[['A1', '15']], bot:[['A2', '16', '18']]}); tag2(g, 0, W, p.ref);
    led2(g, 5, -13.6, 0.8, K2.green); TX2(g, 5, -11.2, 'U', 1.2, {bold:true}); led2(g, 13, -13.6, 0.8, K2.yellow); TX2(g, 13, -11.2, 'R', 1.2, {bold:true});
    knob2(g, 9, -3.4, 2.6, -60, ['1s', '', '', '', '', '10h']); TX2(g, 9, 1.8, p.esc || '1 min', 1.2, {bold:true});
    knob2(g, 9, 9.4, 2.6, 30, ['0', '', '', '', '1']); TX2(g, 9, 14.6, 't', 1.4, {bold:true});
    const f = String(p.func || ''), ab = f.startsWith('Retardo a la conexión') ? 'E' : f.startsWith('Retardo a la des') ? 'R' : f.startsWith('Inter') ? 'Bp' : 'Multi';
    TX2(g, 9, 18.6, 'Func. ' + ab, 1.3, {bold:true});
  }};
function drawClockFace(g, cx, cy, r){
  g.c(cx, cy, r, {fill:'#F4F1E8', c:K2.line, w:0.16});
  for (let i = 0; i < 96; i++) {
    const a = -90 + i * 3.75, p1 = polar(cx, cy, r * 0.98, a), p2 = polar(cx, cy, r * (i % 4 ? 0.82 : 0.76), a);
    const pushed = (i >= 28 && i < 36) || (i >= 70 && i < 86);
    g.p(rotP((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, r * 0.18, Math.max(0.25, r * 0.045), a), {close:true, fill:pushed ? K2.red : '#CFCAB8', w:0});
  }
  [0, 3, 6, 9, 12, 15, 18, 21].forEach(h => { const t = polar(cx, cy, r * 0.58, -90 + h * 15); TX2(g, t[0], t[1], String(h), r * 0.17, {bold:true}); });
  g.c(cx, cy, r * 0.26, {fill:'#E0DCCD', c:K2.mid, w:0.1}); g.c(cx, cy, r * 0.08, {fill:K2.line, w:0});
  g.p([[cx, cy - r * 1.14], [cx - r * 0.09, cy - r * 1.3], [cx + r * 0.09, cy - r * 1.3]], {close:true, fill:K2.red, w:0});
}
S2.d2reloj = {n:'Reloj horario analógico', cat:'d2man', pre:'', props:[P_REF(''), {k:'tipo', l:'Programa', d:'Diario', chips:['Diario', 'Semanal']}], bbf:() => [0, -45, 3 * MOD, 47.5],
  draw(g, p){
    const W = dinBody(g, 3, {top:['L', null, 'N'], bot:['1', '2', '3']}); void W;
    B2(g, 3, -21.6, 3 * MOD - 6, 4.6, K2.white, '#B8B8B2', 0.5, 0.1); TX2(g, 3 * MOD / 2, -19.3, (p.ref ? p.ref + ' · ' : '') + 'Reloj ' + (p.tipo || 'Diario').toLowerCase(), 2, {bold:true});
    drawClockFace(g, 27, 2, 13);
    B2(g, 44, 10, 6, 10, K2.recessD, K2.line, 0.6, 0.1); F2(g, 44.6, 10.6, 4.8, 4, K2.white, 0.4);
    TX2(g, 47, 8.2, 'I', 1.4, {bold:true}); g.c(51.4, 15, 0.9, {fill:'none', c:K2.line, w:0.12}); g.c(51.4, 15, 0.3, {fill:K2.line, w:0}); TX2(g, 47, 21.4, '0', 1.4, {bold:true});
    TX2(g, 6, 16, '96 seg.', 1.3, {c:K2.mid, anchor:'start'}); TX2(g, 6, 18.6, '15 min', 1.3, {c:K2.mid, anchor:'start'});
  }};
S2.d2relojd = {n:'Reloj horario digital / astronómico', cat:'d2man', pre:'', props:[P_REF(''), {k:'hora', l:'Pantalla', d:'12:30', chips:['12:30', '08:00', '21:45']}, {k:'astro', l:'Astronómico', d:'Sí', chips:['Sí', 'No']}], bbf:() => [0, -45, 2 * MOD, 47.5],
  draw(g, p){
    const W = dinBody(g, 2, {top:['L', 'N'], bot:[['1', '2'], ['3', '']]}); tag2(g, 0, W, p.ref);
    B2(g, 3, -15, W - 6, 13, K2.dark, K2.line, 0.8, 0.12); F2(g, 4, -14, W - 8, 11, K2.lcd, 0.4);
    const hh = 6.2, hx = 6.6, step = hh * 0.85, cxs = hx + 2 * step - hh * 0.15;
    seg7(g, hx, -12.6, hh, String(p.hora || '12:30').replace(':', '').slice(0, 4), K2.lcdD, '#B3C99E');
    g.c(cxs, -10.8, 0.45, {fill:K2.lcdD, w:0}); g.c(cxs, -8.2, 0.45, {fill:K2.lcdD, w:0});
    TX2(g, 5, -4.6, 'L M X J V S D', 1.2, {bold:true, c:K2.lcdD, anchor:'start'}); if (p.astro !== 'No') { TX2(g, W - 5, -4.6, 'ASTRO', 1.1, {bold:true, c:K2.lcdD, anchor:'end'}); sun2(g, W - 12.6, -4.6, 2, K2.lcdD); }
    ['MENU', '−', '+', 'OK'].forEach((s, i) => { const x = 5.6 + i * 8.3; B2(g, x - 3.2, 2, 6.4, 4.6, '#D8D9D4', K2.mid, 1, 0.12); F2(g, x - 2.6, 2.5, 5.2, 0.8, K2.white, 0.4); TX2(g, x, 8.8, s, 1.3, {bold:true}); });
    TX2(g, W / 2, 14, p.astro !== 'No' ? 'Reloj astronómico' : 'Reloj digital semanal', 1.5, {bold:true}); TX2(g, W / 2, 17, '16 A 250 V~', 1.3, {c:K2.mid});
  }};
S2.d2crep = {n:'Interruptor crepuscular', cat:'d2man', pre:'', props:[P_REF(''), {k:'lux', l:'Ajuste', u:'lx', d:'20', chips:['2', '5', '20', '50', '200']}], bbf:() => [0, -45, 2 * MOD, 47.5],
  draw(g, p){
    const W = dinBody(g, 2, {top:['L', 'N'], bot:[['1', '2'], ['S', 'S']]}); tag2(g, 0, W, p.ref);
    knob2(g, 11, -6, 4, 40, ['2', '', '20', '', '200']); TX2(g, 11, 2.6, 'lux', 1.4, {bold:true});
    knob2(g, 27, -6, 3, -30, ['0', '', '2\'']); TX2(g, 27, 1.2, 'retardo', 1.2, {bold:true});
    led2(g, 27, 8, 0.9, K2.yellow); TX2(g, 27, 10.8, 'OUT', 1.1, {bold:true});
    sun2(g, 8, 9.2, 3.2); TX2(g, 11, 9.2, '/', 2); moon2(g, 14, 9.2, 3); TX2(g, W / 2, 16, 'Interruptor crepuscular  ' + un(p.lux || '20', 'lx'), 1.4, {bold:true});
  }};
S2.d2pulmod = {n:'Pulsador modular (marcha / paro)', cat:'d2man', pre:'S', props:[P_REF('S1')], bbf:() => [0, -45, MOD, 47.5],
  draw(g, p){
    const W = dinBody(g, 1, {top:[['13', '21']], bot:[['14', '22']]}); tag2(g, 0, W, p.ref);
    B2(g, 3.4, -14.4, 11.2, 13, '#C8CAC5', K2.mid, 1, 0.12); B2(g, 4.2, -13.6, 9.6, 11.4, K2.green, K2.greenD, 1, 0.14); F2(g, 5, -12.8, 8, 1.2, '#7ED18E', 0.5); TX2(g, 9, -7.9, 'I', 4, {bold:true, c:K2.white});
    B2(g, 3.4, 0.8, 11.2, 13, '#C8CAC5', K2.mid, 1, 0.12); B2(g, 4.2, 1.6, 9.6, 11.4, K2.red, K2.redD, 1, 0.14); F2(g, 5, 2.4, 8, 1.2, '#F08A8A', 0.5); TX2(g, 9, 7.3, 'O', 4, {bold:true, c:K2.white});
    TX2(g, 9, 18.6, '1NA + 1NC', 1.3, {c:K2.mid});
  }};
const LAMPC = {verde:'#3CC45A', rojo:'#E53935', 'ámbar':'#FFB300', azul:'#2D7FF9', blanco:'#F4F4F4'};
S2.d2pilmod = {n:'Piloto luminoso modular', cat:'d2man', pre:'H', props:[P_REF('H1'), {k:'col', l:'Pilotos', d:'verde', chips:['verde', 'rojo', 'ámbar', 'azul', 'blanco', 'L1-L2-L3']}, {k:'on', l:'Encendido', d:'Sí', chips:['Sí', 'No']}], bbf:() => [0, -45, MOD, 47.5],
  draw(g, p){
    const tri = p.col === 'L1-L2-L3';
    const W = dinBody(g, 1, {top:tri ? [['L1', 'L2', 'L3']] : ['X1'], bot:['N']}); tag2(g, 0, W, p.ref);
    const lamps = tri ? [['L1', '#FF6B3D'], ['L2', '#FF6B3D'], ['L3', '#FF6B3D']] : [[p.col || 'verde', LAMPC[p.col] || LAMPC.verde]];
    lamps.forEach(([lb, c], i) => {
      const y = tri ? -11 + i * 10 : -4, r = tri ? 3.4 : 5.4, on = p.on !== 'No';
      g.c(9, y, r + 1.2, {fill:'#BDBFC0', c:K2.mid, w:0.12}); g.c(9, y, r, {fill:on ? c : '#9A9C9E', c:K2.line, w:0.12});
      g.c(9, y, r * 0.62, {fill:on ? '#FFFFFF' : '#B1B3B5', w:0}); g.c(9, y, r * 0.48, {fill:on ? c : '#9A9C9E', w:0});
      g.c(9 - r * 0.35, y - r * 0.35, r * 0.25, {fill:'#FFFFFF', w:0});
      if (tri) TX2(g, 15.4, y, lb, 1.3, {bold:true});
    });
    if (!tri) TX2(g, 9, 6.8, String(p.col || 'verde').toUpperCase(), 1.5, {bold:true});
    TX2(g, 9, 17.4, '230 V~ LED', 1.3, {c:K2.mid});
  }};
S2.d2cvolt = {n:'Relé de control de tensión / fases', cat:'d2man', pre:'KA', props:[P_REF('KA1'), {k:'tipo', l:'Tipo', d:'Trifásico', chips:['Monofásico', 'Trifásico']}], bbf:() => [0, -45, 2 * MOD, 47.5],
  draw(g, p){
    const tri = p.tipo !== 'Monofásico';
    const W = dinBody(g, 2, {top:tri ? [['L1', 'L2'], ['L3', 'N']] : ['L', 'N'], bot:[['11', '12'], ['14', '']]}); tag2(g, 0, W, p.ref);
    knob2(g, 8, -8, 2.5, -40, ['', '', '']); TX2(g, 8, -2.8, 'U>', 1.3, {bold:true});
    knob2(g, 18, -8, 2.5, 20, ['', '', '']); TX2(g, 18, -2.8, 'U<', 1.3, {bold:true});
    knob2(g, 28, -8, 2.5, 80, ['', '', '']); TX2(g, 28, -2.8, 't', 1.3, {bold:true});
    led2(g, 8, 4, 0.8, K2.green); TX2(g, 8, 6.6, 'U', 1.1, {bold:true}); led2(g, 18, 4, 0.8, K2.yellow); TX2(g, 18, 6.6, 'R', 1.1, {bold:true}); led2(g, 28, 4, 0.8, K2.red, false); TX2(g, 28, 6.6, 'FALLO', 1.1, {bold:true});
    TX2(g, W / 2, 12.4, tri ? 'Control de fases 3×400 V' : 'Control de tensión 230 V', 1.4, {bold:true}); TX2(g, W / 2, 15.4, 'secuencia · falta · asimetría', 1.2, {c:K2.mid});
  }};
S2.d2vf = {n:'Variador de frecuencia', cat:'d2man', pre:'U', props:[P_REF('U1'), {k:'kw', l:'Potencia', u:'kW', d:'2,2', chips:['0,75', '1,5', '2,2', '4', '5,5', '7,5']}, {k:'hz', l:'Pantalla', d:'50.0', chips:['50.0', '35.5', '0.0']}], bbf:() => [0, -90, 100, 90],
  draw(g, p){
    const W = 100;
    B2(g, 0, -90, W, 180, '#2F3236', K2.black, 3, 0.3); F2(g, 1.2, -88.8, W - 2.4, 3, '#464A50', 2);
    for (let i = 0; i < 14; i++) F2(g, 10 + i * 5.8, -84, 3, 12, '#1D1F22', 1.2);
    B2(g, 8, -66, W - 16, 96, '#E9EAE6', K2.line, 2.5, 0.2);
    TX2(g, 14, -59, (p.ref ? p.ref + '  ·  ' : '') + 'Variador de frecuencia', 2.8, {bold:true, anchor:'start'});
    TX2(g, 14, -54, un(p.kw || '2,2', 'kW') + '  ·  3 × 400 V  ·  0-400 Hz', 2, {c:K2.mid, anchor:'start'});
    B2(g, 16, -48, W - 32, 22, K2.black, K2.black, 1.4, 0.2);
    seg7(g, 24, -44, 13, String(p.hz || '50.0'), '#FF3B30', '#3A1210');
    ['Hz', 'A', 'RUN', 'FWD', 'REV'].forEach((s, i) => { led2(g, 74 + (i > 2 ? 0 : 0), -43 + i * 3.4, 0.7, i < 1 || s === 'RUN' || s === 'FWD' ? '#38E05A' : '#38E05A', i < 1 || s === 'RUN' || s === 'FWD'); TX2(g, 76.4, -43 + i * 3.4, s, 1.5, {bold:true, c:K2.white, anchor:'start'}); });
    const key = (x, y, w, h, col, s, tc) => {
      B2(g, x, y, w, h, col, K2.line, 1.8, 0.16); F2(g, x + 0.8, y + 0.8, w - 1.6, 1.2, '#FFFFFF', 0.6);
      const cx = x + w / 2, cy = y + h / 2 + 0.4;
      if (s === 'UP') tri2(g, cx, cy, 4, 'u'); else if (s === 'DOWN') tri2(g, cx, cy, 4, 'd'); else if (s === 'LR') { tri2(g, cx - 2.6, cy, 3.4, 'l'); tri2(g, cx + 2.6, cy, 3.4, 'r'); }
      else TX2(g, cx, cy, s, 2.4, {bold:true, c:tc || K2.line});
    };
    key(16, -20, 18, 10, '#D5D6D1', 'PRG'); key(41, -20, 18, 10, '#D5D6D1', 'UP'); key(66, -20, 18, 10, '#D5D6D1', 'ENT');
    key(16, -6, 18, 10, '#D5D6D1', 'FUNC'); key(41, -6, 18, 10, '#D5D6D1', 'DOWN'); key(66, -6, 18, 10, '#D5D6D1', 'LR');
    key(16, 8, 26, 12, K2.green, 'RUN', K2.white); key(58, 8, 26, 12, K2.red, 'STOP/RST', K2.white);
    knob2(g, 50, 14, 3.4, 60, null, '#3C3F44');
    TX2(g, W / 2, 25.6, 'Consigna', 1.6, {c:K2.mid});
    B2(g, 8, 36, W - 16, 46, '#26282B', K2.black, 2, 0.2);
    for (let i = 0; i < 10; i++) F2(g, 14 + i * 7.6, 40, 4, 16, '#17181A', 1.4);
    TX2(g, W / 2, 63, 'R/L1   S/L2   T/L3      U/T1   V/T2   W/T3', 2, {bold:true, c:'#C9CDD2'});
    seal2(g, 14, 76); seal2(g, W - 14, 76); screw2(g, W / 2, 76, 2.2);
    warn2(g, 25, 85.6, 3.4); TX2(g, 29, 86, 'Esperar 10 min antes de abrir', 1.6, {c:K2.amber, bold:true, anchor:'start'});
  }};
S2.d2arr = {n:'Arrancador suave', cat:'d2man', pre:'U', props:[P_REF('U1'), {k:'kw', l:'Potencia', u:'kW', d:'7,5', chips:['4', '5,5', '7,5', '11', '15', '22']}], bbf:() => [0, -62, 45, 62],
  draw(g, p){
    const W = 45;
    B2(g, 0, -62, W, 124, '#E4E5DF', K2.line, 2, 0.25);
    for (let i = 0; i < 7; i++) F2(g, 4 + i * 5.6, -60, 3, 12, '#9EA09A', 1);
    ['1/L1', '3/L2', '5/L3'].forEach((s, i) => { bay2(g, 7.5 + i * 15, -41, 9.4, 9.4); TX2(g, 7.5 + i * 15, -34, s, 1.5, {bold:true}); });
    ['2/T1', '4/T2', '6/T3'].forEach((s, i) => { bay2(g, 7.5 + i * 15, 48, 9.4, 9.4); TX2(g, 7.5 + i * 15, 41, s, 1.5, {bold:true}); });
    B2(g, 3, -30, W - 6, 66, K2.white, K2.mid, 1.4, 0.16);
    TX2(g, W / 2, -25, (p.ref ? p.ref + ' · ' : '') + 'Arrancador suave', 1.8, {bold:true}); TX2(g, W / 2, -21.4, un(p.kw || '7,5', 'kW') + ' · 400 V', 1.6);
    [['t arr.', -10, 30], ['U ini.', 4, -20], ['t paro', 18, 60]].forEach(([s, y, a]) => { knob2(g, 14, y, 3.2, a, ['', '', '', '']); TX2(g, 25, y, s, 1.5, {bold:true, anchor:'start'}); });
    led2(g, 9, 28, 0.9, K2.green); TX2(g, 9, 31, 'ON', 1.2, {bold:true}); led2(g, 22.5, 28, 0.9, K2.yellow); TX2(g, 22.5, 31, 'RUN', 1.2, {bold:true}); led2(g, 36, 28, 0.9, K2.red, false); TX2(g, 36, 31, 'FALLO', 1.2, {bold:true});
  }};
S2.d2plc = {n:'Autómata programable (PLC)', cat:'d2man', pre:'A', props:[P_REF('A1'), {k:'io', l:'Entradas / salidas', d:'14E / 10S', chips:['8E / 6S', '14E / 10S', '24E / 16S']}, {k:'modo', l:'Estado', d:'RUN', chips:['RUN', 'STOP']}], bbf:p => [0, -50, String(p.io || '').startsWith('24') ? 150 : String(p.io || '').startsWith('8') ? 80 : 110, 50],
  draw(g, p){
    const io = String(p.io || '14E / 10S'), W = io.startsWith('24') ? 150 : io.startsWith('8') ? 80 : 110, ni = parseInt(io, 10) || 14, no = parseInt(io.split('/')[1], 10) || 10;
    B2(g, 0, -50, W, 100, '#E7E8E3', K2.line, 2, 0.25); F2(g, W - 1.3, -49, 0.9, 98, '#C3C4BE', 0.3);
    const row = (y, n, pre, col) => {
      B2(g, 3, y - 5.5, W - 6, 11, col, K2.line, 1, 0.14);
      for (let i = 0; i < n + 3; i++) { const x = 6 + i * (W - 12) / (n + 3) + (W - 12) / (n + 3) / 2 - 2.5; bay2(g, x + 2.5, y + 1.2, 4.2, 4.6); }
      TX2(g, 5, y - 3.4, pre, 1.3, {bold:true, anchor:'start'});
    };
    row(-41, ni, 'L+  M  ' + ' I0.0 …', '#F28C28');
    row(41, no, 'L1  N  PE  Q0.0 …', '#F28C28');
    B2(g, 5, -32, W - 10, 64, '#F4F4F0', K2.mid, 1.4, 0.16);
    TX2(g, 9, -26.6, (p.ref ? p.ref + ' · ' : '') + 'CPU ' + io + ' · DC/DC/Relé', 2.2, {bold:true, anchor:'start'});
    [['RUN', K2.green, p.modo !== 'STOP'], ['STOP', K2.amber, p.modo === 'STOP'], ['ERROR', K2.red, false], ['MAINT', K2.amber, false]].forEach(([s, c, on], i) => { led2(g, 11, -19 + i * 4.4, 0.9, c, on); TX2(g, 14, -19 + i * 4.4, s, 1.5, {bold:true, anchor:'start'}); });
    const leds = (y, n, pre) => { for (let i = 0; i < n; i++) { const x = 34 + (i % 8) * 6.4 + (i >= 8 ? 0 : 0), yy = y + Math.floor(i / 8) * 6; led2(g, x, yy, 0.7, K2.green, i % 3 === 0); TX2(g, x, yy + 2.6, pre + Math.floor(i / 8) + '.' + (i % 8), 1, {c:K2.mid}); } };
    leds(-18, Math.min(ni, 16), 'I'); leds(4, Math.min(no, 16), 'Q');
    B2(g, W - 26, 6, 18, 14, '#3A3D41', K2.line, 1, 0.14); B2(g, W - 22, 8.4, 10, 7.4, '#1E1F22', K2.black, 0.4, 0.1);
    for (let i = 0; i < 4; i++) F2(g, W - 21 + i * 2.4, 9, 1, 2, '#D4AF37', 0.2);
    TX2(g, W - 17, 22.6, 'PROFINET', 1.3, {bold:true});
    B2(g, W - 26, -20, 18, 8, '#C9CAC4', K2.mid, 0.8, 0.12); TX2(g, W - 17, -16, 'SD', 1.6, {bold:true});
  }};

/* ---------- Alimentación y otros modulares ---------- */
S2.d2enchmod = {n:'Base de enchufe modular', cat:'d2ali', pre:'', props:[P_REF('')], bbf:() => [0, -45, 2.5 * MOD, 47.5],
  draw(g, p){
    const W = 2.5 * MOD;
    if (!FRONT) {
      B2(g, W / 2 - 4.2, 42.5, 8.4, 5, '#D6D6D0', K2.mid, 0.7, 0.14);
      B2(g, 0, -45, W, 90, K2.body, K2.line, 1.4, 0.25);
      [['L', 9], ['N', 22.5], ['⏚', 36]].forEach(([s, x]) => { bay2(g, x, -35.5, 8.4, 8.6); lab2(g, x, -28.6, s, 1.8, {bold:true}); });
    }
    B2(g, 0.7, -22.5, W - 1.4, 45, K2.face, K2.mid, 0.8, 0.15);
    const cx = W / 2, cy = 0;
    g.c(cx, cy, 18.6, {fill:'#E3E3DE', c:K2.mid, w:0.16}); g.c(cx, cy, 17, {fill:'#D2D2CC', w:0}); g.c(cx, cy, 15.6, {fill:'#C5C5BF', c:K2.mid, w:0.1});
    g.c(cx - 9.5, cy, 2.4, {fill:K2.recessD, c:K2.line, w:0.1}); g.c(cx + 9.5, cy, 2.4, {fill:K2.recessD, c:K2.line, w:0.1});
    B2(g, cx - 3.2, cy - 15.6, 6.4, 3, K2.steelD, K2.line, 0.4, 0.1); B2(g, cx - 3.2, cy + 12.6, 6.4, 3, K2.steelD, K2.line, 0.4, 0.1);
    TX2(g, cx, cy + 9, '16 A 250 V~', 1.3, {c:K2.mid}); if (p.ref) TX2(g, cx, -19, p.ref, 1.8, {bold:true});
  }};
S2.d2trafo = {n:'Transformador modular (seguridad / timbre)', cat:'d2ali', pre:'T', props:[P_REF('T1'), {k:'va', l:'Potencia', u:'VA', d:'16', chips:['8', '16', '25', '40', '63']}, {k:'us', l:'Secundario', d:'12-24 V', chips:['8-12 V', '12-24 V', '24 V']}], bbf:() => [0, -45, 3 * MOD, 47.5],
  draw(g, p){
    const W = dinBody(g, 3, {top:['L', null, 'N'], bot:['0', '12', '24'], vents:true}); tag2(g, 0, W, p.ref);
    const cx = W / 2;
    g.c(cx - 3, -6, 5.4, {c:K2.line, w:0.2}); g.c(cx + 3, -6, 5.4, {c:K2.line, w:0.2});
    TX2(g, cx, 4.6, '230 V~ / ' + (p.us || '12-24 V') + '~', 2, {bold:true}); TX2(g, cx, 8.6, un(p.va || '16', 'VA'), 2.6, {bold:true});
    TX2(g, cx, 13, 'SELV  ·  cortocircuitable', 1.4, {c:K2.mid}); g.r(cx - 3.6, 15.4, 3.4, 3.4, {c:K2.line, w:0.12}); g.r(cx + 0.2, 15.4, 3.4, 3.4, {c:K2.line, w:0.12}); g.r(cx + 1, 16.2, 1.8, 1.8, {c:K2.line, w:0.12});
  }};
S2.d2fuente = {n:'Fuente de alimentación 24 V DC', cat:'d2ali', pre:'G', props:[P_REF('G1'), {k:'w', l:'Potencia', u:'W', d:'60', chips:['30', '60', '100', '120', '240']}, {k:'v', l:'Salida', d:'24 V', chips:['5 V', '12 V', '24 V', '48 V']}], bbf:() => [0, -45, 3 * MOD, 47.5],
  draw(g, p){
    const W = dinBody(g, 3, {top:['L', 'N', '⏚'], bot:['+V', '+V', '−V'], vents:true}); tag2(g, 0, W, p.ref);
    for (let i = 0; i < 6; i++) F2(g, 4 + i * 8, -14, 4.6, 1, K2.recessD, 0.4);
    led2(g, 10, -6, 1, K2.green); TX2(g, 13, -6, 'DC OK', 1.5, {bold:true, anchor:'start'});
    knob2(g, 41, -6, 2.2, 0, null); TX2(g, 41, -1.6, 'ADJ', 1.3, {bold:true});
    TX2(g, W / 2, 6, (p.v || '24 V') + ' DC', 4, {bold:true}); TX2(g, W / 2, 11, un(p.w || '60', 'W') + '  ·  ' + (Math.round((parseFloat(String(p.w || '60')) / (parseFloat(String(p.v || '24')) || 24)) * 10) / 10 || 2.5).toString().replace('.', ',') + ' A', 1.8);
    TX2(g, W / 2, 15.6, 'Entrada 100-240 V~', 1.4, {c:K2.mid});
  }};
S2.d2termost = {n:'Termostato de cuadro', cat:'d2ali', pre:'', props:[P_REF(''), {k:'t', l:'Ajuste', u:'°C', d:'35', chips:['20', '25', '30', '35', '40', '50']}, {k:'tipo', l:'Contacto', d:'NA (ventilar)', chips:['NA (ventilar)', 'NC (calentar)']}], bbf:() => [0, -45, MOD, 47.5],
  draw(g, p){
    const W = dinBody(g, 1, {top:['1'], bot:['2']}, {}); tag2(g, 0, W, p.ref);
    const cool = !String(p.tipo || '').startsWith('NC'), cx = 9;
    g.c(cx, -4, 7, {fill:cool ? '#CFE3F7' : '#F7D9CF', c:K2.mid, w:0.14});
    knob2(g, cx, -4, 4.4, -40 + (parseFloat(p.t) || 35) * 2.4, null, cool ? K2.blue : K2.red);
    TX2(g, cx, 7, (p.t || '35') + ' °C', 2, {bold:true}); TX2(g, cx, 10.6, '0 … 60 °C', 1.3, {c:K2.mid});
    TX2(g, cx, 14.4, cool ? 'NA · ventilar' : 'NC · calentar', 1.3, {bold:true, c:cool ? K2.blue : K2.red});
  }};

/* ---------- Medida ---------- */
S2.d2contmono = {n:'Contador de energía modular (monofásico)', cat:'d2med', pre:'P', props:[P_REF(''), {k:'kwh', l:'Lectura', u:'kWh', d:'001234,5', chips:[]}], bbf:() => [0, -45, 2 * MOD, 47.5],
  draw(g, p){
    const W = dinBody(g, 2, {top:['L', 'N'], bot:['L′', 'N′']}); tag2(g, 0, W, p.ref);
    B2(g, 3, -15, W - 6, 10.6, K2.dark, K2.line, 0.8, 0.12); F2(g, 3.8, -14.2, W - 7.6, 9, K2.lcd, 0.4);
    seg7(g, 4.6, -12.8, 4.4, String(p.kwh || '001234,5').replace(/[^0-9.,]/g, '').slice(0, 8), K2.lcdD, '#B3C99E');
    TX2(g, W - 4.6, -6.6, 'kWh', 1.2, {bold:true, c:K2.lcdD, anchor:'end'});
    led2(g, 7, 1.4, 0.9, K2.red); TX2(g, 10, 1.4, '1000 imp/kWh', 1.3, {anchor:'start'});
    TX2(g, W / 2, 7, '230 V  5(45) A  50 Hz', 1.4, {bold:true}); TX2(g, W / 2, 10.4, 'Clase B  ·  MID', 1.4);
    seal2(g, 4, 16.4); seal2(g, W - 4, 16.4);
  }};
S2.d2contri = {n:'Contador de energía modular (trifásico)', cat:'d2med', pre:'P', props:[P_REF(''), {k:'kwh', l:'Lectura', u:'kWh', d:'0012345,6', chips:[]}], bbf:() => [0, -45, 4 * MOD, 47.5],
  draw(g, p){
    const W = dinBody(g, 4, {top:['L1', 'L2', 'L3', 'N'], bot:['L1′', 'L2′', 'L3′', 'N′']}); tag2(g, 0, W, p.ref);
    B2(g, 6, -15.4, W - 12, 13, K2.dark, K2.line, 0.8, 0.12); F2(g, 7, -14.4, W - 14, 11, K2.lcd, 0.4);
    seg7(g, 9, -13.6, 5.4, String(p.kwh || '0012345,6').replace(/[^0-9.,]/g, '').slice(0, 9), K2.lcdD, '#B3C99E');
    TX2(g, W - 8, -5.2, 'kWh', 1.6, {bold:true, c:K2.lcdD, anchor:'end'}); TX2(g, 9, -5.2, 'L1 L2 L3', 1.2, {bold:true, c:K2.lcdD, anchor:'start'});
    ['L1', 'L2', 'L3'].forEach((s, i) => { led2(g, 10 + i * 8, 2.6, 0.8, K2.green); TX2(g, 10 + i * 8, 5.2, s, 1.1, {bold:true}); });
    led2(g, 44, 2.6, 0.9, K2.red); TX2(g, 47, 2.6, 'imp', 1.2, {anchor:'start'});
    rbtn2(g, 62, 3, 2, '#D5D6D1', '', K2.line); tri2(g, 62.3, 3, 1.8, 'r');
    TX2(g, W / 2, 10.6, '3 × 230/400 V   10(80) A   50 Hz', 1.6, {bold:true}); TX2(g, W / 2, 14, 'Clase B  ·  MID  ·  1000 imp/kWh', 1.4);
    seal2(g, 4, 17.4); seal2(g, W - 4, 17.4);
  }};
S2.d2contcia = {n:'Contador de la compañía (electrónico)', cat:'d2med', pre:'', props:[{k:'kwh', l:'Lectura', u:'kWh', d:'00012345', chips:[]}, {k:'tipo', l:'Tipo', d:'Monofásico', chips:['Monofásico', 'Trifásico']}], bbf:() => [0, -95, 130, 95],
  draw(g, p){
    const W = 130, tri = p.tipo === 'Trifásico';
    B2(g, 0, -95, W, 190, '#EDEDE9', K2.line, 4, 0.3); F2(g, 1.4, -93.6, W - 2.8, 3, K2.white, 2); F2(g, W - 2.4, -92, 1.4, 184, '#CBCCC6', 0.6);
    B2(g, 7, -86, W - 14, 118, '#F7F8F5', '#AEB3B8', 3, 0.2);
    B2(g, 16, -78, W - 32, 26, K2.dark, K2.line, 1.6, 0.2); F2(g, 18, -76, W - 36, 22, K2.lcd, 0.8);
    seg7(g, 22, -73, 12, String(p.kwh || '00012345').replace(/[^0-9]/g, '').slice(0, 8), K2.lcdD, '#B3C99E');
    TX2(g, W - 22, -58, 'kWh', 2.4, {bold:true, c:K2.lcdD, anchor:'end'}); TX2(g, 21, -58, '1.8.0  T1', 2, {bold:true, c:K2.lcdD, anchor:'start'});
    g.c(28, -38, 6, {fill:'#2F3236', c:K2.line, w:0.2}); g.c(28, -38, 3.4, {fill:'#5C6168', w:0}); TX2(g, 28, -29, 'puerto óptico', 1.8, {c:K2.mid});
    led2(g, 56, -40, 1.4, K2.red); TX2(g, 60, -40, 'imp/kWh', 2, {anchor:'start'});
    rbtn2(g, 100, -38, 4.4, '#C7C9C4', '', K2.line); TX2(g, 100, -30, 'P', 2.2, {bold:true});
    B2(g, 16, -22, W - 32, 44, K2.white, '#B9BCC0', 1.2, 0.14);
    TX2(g, W / 2, -15, 'Contador electrónico ' + (tri ? 'trifásico' : 'monofásico'), 2.8, {bold:true});
    TX2(g, W / 2, -9, tri ? '3 × 230/400 V   5(100) A' : '230 V   5(60) A   50 Hz', 2.4); TX2(g, W / 2, -3.6, 'Clase B  ·  Telegestión PLC', 2.2, {c:K2.mid});
    for (let i = 0; i < 34; i++) F2(g, 30 + i * 2.1, 4, (i % 3 ? 0.6 : 1.1), 10, K2.black);
    TX2(g, W / 2, 18, 'Nº 0000000000', 2, {c:K2.mid});
    B2(g, 7, 40, W - 14, 50, '#DCDDD8', K2.line, 3, 0.22);
    TX2(g, W / 2, 47, 'Cubrebornes precintado', 2, {c:K2.mid});
    for (let i = 0; i < (tri ? 8 : 4); i++) F2(g, 18 + i * (W - 36) / (tri ? 8 : 4), 54, 7, 14, '#B9BAB5', 1);
    seal2(g, 14, 84); seal2(g, W - 14, 84); screw2(g, W / 2, 82, 3);
  }};
S2.d2ferraris = {n:'Contador electromecánico (de disco)', cat:'d2med', pre:'', props:[{k:'kwh', l:'Lectura', u:'kWh', d:'12345', chips:[]}], bbf:() => [0, -85, 120, 85],
  draw(g, p){
    const W = 120;
    B2(g, 0, -85, W, 170, '#1F2124', K2.black, 6, 0.3);
    B2(g, 6, -78, W - 12, 108, '#E9ECEE', '#6A7178', 4, 0.2); F2(g, 8, -76, W - 16, 4, K2.white, 2);
    B2(g, 22, -66, W - 44, 16, K2.black, K2.line, 1, 0.2);
    const digits = String(p.kwh || '12345').replace(/\D/g, '').padStart(5, '0').slice(-5) + '8';
    for (let i = 0; i < 6; i++) { const x = 24.5 + i * 12; F2(g, x, -64, 10, 12, i === 5 ? K2.red : '#111', 0.8); TX2(g, x + 5, -58, digits[i], 7, {bold:true, c:K2.white}); }
    TX2(g, W / 2, -44, 'kWh', 3, {bold:true});
    B2(g, 20, -34, W - 40, 12, '#B8BEC4', '#6A7178', 2, 0.14); F2(g, 22, -30.4, W - 44, 4.4, '#6E747B', 1);
    F2(g, W / 2 - 2, -30.4, 4, 4.4, K2.red, 0.4);
    TX2(g, W / 2, -16, '230 V   10(40) A   50 Hz', 2.6, {bold:true}); TX2(g, W / 2, -10, '375 rev/kWh', 2.2); TX2(g, W / 2, -4.4, 'Clase 2', 2.2, {c:K2.mid});
    B2(g, 6, 36, W - 12, 44, '#2B2E31', K2.black, 3, 0.2); TX2(g, W / 2, 46, 'Cubrebornes', 2, {c:'#9DA3A9'});
    seal2(g, 14, 72); seal2(g, W - 14, 72); screw2(g, W / 2, 70, 3);
  }};
S2.d2analiz = {n:'Analizador de redes (96 × 96)', cat:'d2med', pre:'P', props:[P_REF('')], bbf:() => [0, -48, 96, 48],
  draw(g, p){
    B2(g, 0, -48, 96, 96, '#26282B', K2.black, 2.4, 0.3); F2(g, 1.6, -46.4, 92.8, 2, '#3C3F44', 1);
    B2(g, 10, -38, 76, 48, K2.dark, K2.black, 1.4, 0.2); F2(g, 12, -36, 72, 44, '#D4E6F5', 1);
    [['V L1', '230.1'], ['V L2', '229.8'], ['V L3', '231.0'], ['A Σ', '12.40']].forEach(([a, b], i) => { TX2(g, 15, -29 + i * 10, a, 3, {bold:true, c:'#18324A', anchor:'start'}); seg7(g, 40, -32.6 + i * 10, 7, b, '#18324A', 'none'); });
    ['l', 'u', 'd', 'r'].forEach((s, i) => { rbtn2(g, 22 + i * 17.3, 26, 4.4, '#C9CBC6', '', K2.line); tri2(g, 22 + i * 17.3, 26, 3.6, s); });
    TX2(g, 48, 40, (p.ref ? p.ref + ' · ' : '') + 'Analizador de redes', 2.4, {bold:true, c:K2.white});
  }};
function drawMeter(g, p, unit, max){
  B2(g, 0, -36, 72, 72, '#1F2124', K2.black, 2, 0.3); F2(g, 1.4, -34.6, 69.2, 1.6, '#3C3F44', 0.8);
  B2(g, 5, -31, 62, 62, K2.white, '#6E7074', 1.2, 0.2);
  const cx = 36, cy = 27, r = 32, a0 = -135, a1 = -45;
  g.a(cx, cy, r, a0, a1, {c:K2.line, w:0.3});
  const steps = 25;
  for (let i = 0; i <= steps; i++) {
    const a = a0 + (a1 - a0) * i / steps, big = i % 5 === 0, p1 = polar(cx, cy, r, a), p2 = polar(cx, cy, r + (big ? 4 : 2.2), a);
    g.l(p1[0], p1[1], p2[0], p2[1], {c:K2.line, w:big ? 0.3 : 0.15});
    if (big) { const t = polar(cx, cy, r + 7.2, a); TX2(g, t[0], t[1], String(Math.round(max * i / steps)), 2.8, {bold:true}); }
  }
  if (unit === 'V') { const a = a0 + (a1 - a0) * 230 / max, p1 = polar(cx, cy, r - 1, a), p2 = polar(cx, cy, r + 4, a); g.l(p1[0], p1[1], p2[0], p2[1], {c:K2.red, w:0.6}); }
  TX2(g, cx + 17, 12, unit, 7, {bold:true}); TX2(g, cx - 17, 13, '~  1,5', 2.4, {c:K2.mid});
  const val = +(String(p.val || '').replace(',', '.')) || max * 0.46;
  const a = a0 + (a1 - a0) * Math.min(1, Math.max(0, val / max)), tip = polar(cx, cy, r + 2, a);
  g.l(cx, cy, tip[0], tip[1], {c:K2.black, w:0.45});
  F2(g, 8, 24, 56, 6, '#E9E9E4', 0.5); g.c(cx, cy, 2.4, {fill:K2.black, w:0});
  if (p.ref) TX2(g, 14, 27, p.ref, 2.2, {bold:true, anchor:'start'});
}
S2.d2volt = {n:'Voltímetro analógico (72 × 72)', cat:'d2med', pre:'P', props:[P_REF(''), {k:'max', l:'Escala', u:'V', d:'500', chips:['300', '500']}, {k:'val', l:'Lectura', u:'V', d:'230', chips:['0', '230', '400']}], bbf:() => [0, -36, 72, 36], draw(g, p){ drawMeter(g, p, 'V', +(p.max || 500) || 500); }};
S2.d2amp = {n:'Amperímetro analógico (72 × 72)', cat:'d2med', pre:'P', props:[P_REF(''), {k:'max', l:'Escala', u:'A', d:'100', chips:['50', '100', '200', '400']}, {k:'val', l:'Lectura', u:'A', d:'40', chips:[]}], bbf:() => [0, -36, 72, 36], draw(g, p){ drawMeter(g, p, 'A', +(p.max || 100) || 100); }};
S2.d2digmod = {n:'Voltímetro / amperímetro digital modular', cat:'d2med', pre:'P', props:[P_REF(''), {k:'mag', l:'Mide', d:'V', chips:['V', 'A', 'Hz']}, {k:'val', l:'Lectura', d:'230', chips:['230', '400', '16.5', '50.0']}], bbf:() => [0, -45, 2 * MOD, 47.5],
  draw(g, p){
    const W = dinBody(g, 2, {top:['L', 'N'], bot:p.mag === 'A' ? [['S1', 'S2'], null] : [null, null]}); tag2(g, 0, W, p.ref);
    B2(g, 3, -14, W - 6, 13, K2.black, K2.line, 0.8, 0.12);
    seg7(g, 6, -12, 8.6, String(p.val || '230').slice(0, 5), '#FF3B30', '#3A1210');
    TX2(g, W / 2, 4.4, p.mag === 'A' ? 'A' : p.mag === 'Hz' ? 'Hz' : 'V', 3.4, {bold:true}); TX2(g, W / 2, 9, p.mag === 'A' ? 'con transformador ../5 A' : 'True RMS', 1.3, {c:K2.mid});
    rbtn2(g, W / 2, 14.6, 1.8, '#D5D6D1', '', K2.line);
  }};

