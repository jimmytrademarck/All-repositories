/* ---------- Pulsadores y pilotos de panel (Ø22) ---------- */
function bezel22(g, cx, cy, legend, lc){
  if (legend != null) { B2(g, cx - 16, cy - 31, 32, 11, '#2A2C2F', K2.black, 1, 0.16); F2(g, cx - 14.5, cy - 29.5, 29, 8, lc || '#F2F2EE', 0.6); TX2(g, cx, cy - 25.5, legend, 2.6, {bold:true}); }
  g.c(cx, cy, 15, {fill:'#B9BCC0', c:K2.screwD, w:0.2}); g.c(cx, cy, 14, {fill:'#D8DBDE', w:0}); g.a(cx, cy, 13.4, 200, 300, {c:K2.white, w:0.6});
  g.c(cx, cy, 12.2, {fill:'#9EA2A6', c:K2.screwD, w:0.14});
}
const P22 = (d) => ({k:'leyenda', l:'Leyenda', d:d, chips:[]});
S2.d2pmarcha = {n:'Pulsador marcha Ø22 (verde)', cat:'d2pan', pre:'S', props:[P_REF('S2'), P22('MARCHA')], bbf:() => [0, -31, 32, 15],
  draw(g, p){ bezel22(g, 16, 0, p.leyenda || ''); g.c(16, 0, 11, {fill:K2.green, c:K2.greenD, w:0.2}); g.c(16, 0, 8.6, {fill:'#38B653', w:0}); g.a(16, 0, 9.6, 205, 290, {c:'#9BE3A9', w:0.8}); TX2(g, 16, 0.4, 'I', 7, {bold:true, c:K2.white}); }};
S2.d2pparo = {n:'Pulsador paro Ø22 (rojo)', cat:'d2pan', pre:'S', props:[P_REF('S1'), P22('PARO')], bbf:() => [0, -31, 32, 15],
  draw(g, p){ bezel22(g, 16, 0, p.leyenda || ''); g.c(16, 0, 11, {fill:K2.red, c:K2.redD, w:0.2}); g.c(16, 0, 8.6, {fill:'#E04848', w:0}); g.a(16, 0, 9.6, 205, 290, {c:'#F6A3A3', w:0.8}); TX2(g, 16, 0.4, 'O', 7, {bold:true, c:K2.white}); }};
S2.d2seta = {n:'Seta de emergencia', cat:'d2pan', pre:'S', props:[P_REF('S0'), {k:'estado', l:'Estado', d:'Rearmada', chips:['Rearmada', 'Pulsada']}], bbf:() => [0, -30, 60, 30],
  draw(g, p){
    const cx = 30;
    g.c(cx, 0, 30, {fill:K2.yellow, c:'#9C7C00', w:0.25}); g.c(cx, 0, 27.6, {fill:'#F7D23A', w:0});
    TX2(g, cx, -22.6, 'PARADA DE', 3, {bold:true}); TX2(g, cx, 22.6, 'EMERGENCIA', 3, {bold:true});
    g.c(cx, 0, 16, {fill:'#B9BCC0', c:K2.screwD, w:0.2});
    const r = p.estado === 'Pulsada' ? 18.6 : 20;
    g.c(cx, 0, r, {fill:K2.red, c:K2.redD, w:0.3}); g.c(cx, 0, r * 0.86, {fill:'#DA3B3B', w:0}); g.c(cx, 0, r * 0.6, {fill:'#E55050', w:0});
    g.a(cx, 0, r * 0.74, 200, 300, {c:'#F7B0B0', w:1.4}); g.c(cx - r * 0.34, -r * 0.34, r * 0.12, {fill:'#FFFFFF', w:0});
    if (p.estado === 'Pulsada') { g.a(cx, 0, 5.4, -60, 210, {c:K2.white, w:1}); tri2(g, ...polar(cx, 0, 5.4, -60), 3, 'r', K2.white); }
  }};
S2.d2piloto = {n:'Piloto luminoso Ø22', cat:'d2pan', pre:'H', props:[P_REF('H1'), {k:'col', l:'Color', d:'verde', chips:['verde', 'rojo', 'ámbar', 'azul', 'blanco']}, {k:'on', l:'Encendido', d:'Sí', chips:['Sí', 'No']}, P22('')], bbf:p => [0, p.leyenda ? -31 : -15, 32, 15],
  draw(g, p){
    const c = LAMPC[p.col] || LAMPC.verde, on = p.on !== 'No';
    bezel22(g, 16, 0, p.leyenda ? p.leyenda : null);
    g.c(16, 0, 11, {fill:on ? c : '#9EA0A2', c:K2.line, w:0.2});
    for (let k = 0; k < 3; k++) g.c(16, 0, 9 - k * 2.6, {fill:'none', c:on ? '#FFFFFF' : '#B8BABC', w:0.25});
    if (on) { g.c(16, 0, 5, {fill:'#FFFFFF', w:0}); g.c(16, 0, 3.6, {fill:c, w:0}); }
    g.c(12, -4, 2.2, {fill:'#FFFFFF', w:0});
  }};
S2.d2selector = {n:'Selector Ø22 (2 o 3 posiciones)', cat:'d2pan', pre:'S', props:[P_REF('S3'), {k:'pos', l:'Posiciones', d:'0-I', chips:['0-I', 'I-0-II', 'MAN-0-AUT']}, {k:'sel', l:'Posición', d:'1', chips:['1', '2', '3'], cl:['Izquierda', 'Centro', 'Derecha']}, P22('')], bbf:p => [0, p.leyenda ? -31 : -19, 32, 15],
  draw(g, p){
    const pos = String(p.pos || '0-I').split('-'), n = pos.length, k = Math.min(n, +p.sel || 1) - 1;
    bezel22(g, 16, 0, p.leyenda ? p.leyenda : null);
    pos.forEach((s, i) => { const a = n === 2 ? -90 - 45 + i * 90 : -90 - 45 + i * 45; const t = polar(16, 0, 18, a); TX2(g, t[0], t[1], s, 2.2, {bold:true}); });
    g.c(16, 0, 11, {fill:K2.lever, c:K2.black, w:0.2}); const a = (n === 2 ? -45 + k * 90 : -45 + k * 45);
    g.p(rotP(16, 0, 4.8, 20, a), {close:true, fill:'#16171A', c:K2.black, w:0.16}); g.p(rotP(...polar(16, 0, 7.4, a - 90), 1.2, 2.8, a), {close:true, fill:K2.white, w:0});
  }};
S2.d2llave = {n:'Selector de llave Ø22', cat:'d2pan', pre:'S', props:[P_REF('S4'), {k:'pos', l:'Posición', d:'0', chips:['0', 'I']}, P22('')], bbf:p => [0, p.leyenda ? -31 : -19, 32, 15],
  draw(g, p){
    bezel22(g, 16, 0, p.leyenda ? p.leyenda : null);
    TX2(g, 7, -14.4, '0', 2.2, {bold:true}); TX2(g, 25, -14.4, 'I', 2.2, {bold:true});
    g.c(16, 0, 11, {fill:K2.steel, c:K2.screwD, w:0.2}); g.c(16, 0, 8, {fill:K2.steelL, c:K2.screwD, w:0.12});
    const a = p.pos === 'I' ? 45 : -45;
    g.p(rotP(16, 0, 1.6, 9, a), {close:true, fill:K2.recessD, w:0});
    g.p(rotP(...polar(16, 0, 0.1, a), 7, 3.2, a + 90), {close:true, fill:'#C69A3A', c:'#7A5A1A', w:0.12});
    g.c(...polar(16, 0, 7.5, a - 90), 3.4, {fill:'#D7AE4A', c:'#7A5A1A', w:0.14}); g.c(...polar(16, 0, 7.5, a - 90), 1, {fill:'#1C1D1F', w:0});
  }};
S2.d2levas = {n:'Conmutador de levas (48 × 48)', cat:'d2pan', pre:'S', props:[P_REF('S5'), {k:'pos', l:'Posiciones', d:'1-0-2', chips:['0-1', '1-0-2', '0-1-2-3']}, {k:'sel', l:'Posición', d:'2', chips:['1', '2', '3', '4']}], bbf:() => [0, -24, 48, 24],
  draw(g, p){
    B2(g, 0, -24, 48, 48, '#2A2C2F', K2.black, 1.4, 0.24); B2(g, 2, -22, 44, 44, '#E7E7E2', K2.mid, 0.8, 0.12);
    [[5, -19], [43, -19], [5, 19], [43, 19]].forEach(([x, y]) => screw2(g, x, y, 1.8));
    const pos = String(p.pos || '1-0-2').split('-'), n = pos.length, k = clamp2((+p.sel || 1) - 1, 0, n - 1);
    const ang = i => n === 2 ? -90 + (i ? 45 : -45) * 1 : -90 + (i - (n - 1) / 2) * 60;
    pos.forEach((s, i) => { const t = polar(24, 4, 17, ang(i)); TX2(g, t[0], t[1], s, 2.6, {bold:true}); });
    g.c(24, 4, 11, {fill:K2.lever, c:K2.black, w:0.2});
    const a = ang(k) + 90;
    g.p(rotP(24, 4, 6, 24, a), {close:true, fill:'#151618', c:K2.black, w:0.16}); g.p(rotP(...polar(24, 4, 9, a - 90), 1.4, 4, a), {close:true, fill:K2.white, w:0});
    if (p.ref) TX2(g, 24, 19.6, p.ref, 2, {bold:true});
  }};

/* ---------- Montaje y conexión ---------- */
S2.d2carril = {n:'Carril DIN 35 mm', cat:'d2mon', pre:'', layer:-1, props:[P2_L(300, ['100', '150', '200', '250', '300', '400', '500'])], bbf:p => [0, -17.5, clamp2(+(p.L || 300) || 300, 20, 2000), 17.5],
  draw(g, p){
    const L = clamp2(+(p.L || 300) || 300, 20, 2000);
    B2(g, 0, -17.5, L, 35, K2.steelD, K2.line, 0.4, 0.2);
    F2(g, 0.3, -17.2, L - 0.6, 4.4, K2.steelL, 0.2); F2(g, 0.3, 12.8, L - 0.6, 4.4, K2.steelL, 0.2);
    L2(g, 0, -12.5, L, -12.5, K2.line, 0.12); L2(g, 0, 12.5, L, 12.5, K2.line, 0.12);
    B2(g, 0, -12.5, L, 25, K2.steel, K2.line, 0, 0.1); F2(g, 0, -12.2, L, 1, '#D9DCDF');
    for (let x = 12.5; x + 7.5 < L; x += 25) { B2(g, x - 7.5, -2.6, 15, 5.2, K2.recessD, K2.line, 2.6, 0.1); F2(g, x - 6.6, 1.2, 13.2, 0.8, '#5A5D61', 0.4); }
  }};
const BCOL = {gris:['#B9BCB7', '#8E918C'], azul:['#3F86D9', '#22579A'], tierra:[K2.pe, '#1E6B2E'], negro:['#3A3C3F', '#1E1F21'], rojo:['#D84343', '#9B1F1F']};
const BW = {'2,5':5.2, '4':6.2, '6':8.2, '10':10.2, '16':12.2, '35':16};
function drawBorne(g, p){
  const w = BW[String(p.sec || '2,5')] || 5.2, col = BCOL[p.col] || BCOL.gris, pe = p.col === 'tierra';
  B2(g, 0, -29, w, 58, col[0], K2.line, 0.5, 0.18);
  F2(g, 0.25, -28.6, 0.5, 57, '#FFFFFF', 0.2); F2(g, w - 0.7, -28.6, 0.5, 57, col[1], 0.2);
  if (pe) for (let i = 0; i < 6; i++) g.p([[0, -24 + i * 9], [w, -27.6 + i * 9], [w, -24.6 + i * 9], [0, -21 + i * 9]], {close:true, fill:K2.peY, w:0});
  [-1, 1].forEach(s => {
    F2(g, w * 0.18, s * 27.2 - 1.2, w * 0.64, 2.4, K2.recessD, 0.3);
    B2(g, w * 0.12, s * 18.5 - w * 0.4, w * 0.76, w * 0.8, K2.recess, K2.line, 0.3, 0.08);
    screw2(g, w / 2, s * 18.5, w * 0.31, true); t2(w / 2, s * 18.5);
    F2(g, w * 0.32, s * 8.4 - 0.9, w * 0.36, 1.8, K2.recessD, 0.5);
  });
  B2(g, w * 0.1, -4.2, w * 0.8, 8.4, K2.white, K2.mid, 0.3, 0.08);
  TX2(g, w / 2, 0, String(p.num || ''), Math.min(2.4, w * 0.42), {bold:true});
  if (pe) earth2(g, w / 2, 13, Math.min(3.4, w * 0.62));
}
const BORNE_PROPS = col => [{k:'num', l:'Número', d:'1', chips:[]}, {k:'col', l:'Color', d:col, chips:['gris', 'azul', 'tierra', 'negro', 'rojo'], cl:['Gris', 'Azul (neutro)', 'Amarillo-verde', 'Negro', 'Rojo']}, {k:'sec', l:'Sección', u:'mm²', d:'2,5', chips:['2,5', '4', '6', '10', '16', '35']}];
const bborne = p => [0, -29, BW[String(p.sec || '2,5')] || 5.2, 29];
S2.d2borne = {n:'Borna de paso (gris)', cat:'d2mon', pre:'', props:BORNE_PROPS('gris'), bbf:bborne, draw:drawBorne};
S2.d2bornen = {n:'Borna de neutro (azul)', cat:'d2mon', pre:'', props:BORNE_PROPS('azul'), bbf:bborne, draw:drawBorne};
S2.d2bornet = {n:'Borna de tierra (amarillo-verde)', cat:'d2mon', pre:'', props:BORNE_PROPS('tierra'), bbf:bborne, draw:drawBorne};
S2.d2tope = {n:'Tope final de bornas', cat:'d2mon', pre:'', props:[], bbf:() => [0, -22, 9, 22],
  draw(g){ B2(g, 0, -22, 9, 44, '#3A3C3F', K2.black, 0.8, 0.18); F2(g, 0.5, -21, 1, 42, '#55585D', 0.4); screw2(g, 4.5, 0, 2.6); for (let i = 0; i < 4; i++) F2(g, 2, -18 + i * 2.2, 5, 0.8, '#26282A', 0.3); }};
S2.d2repart = {n:'Repartidor (bloque de distribución)', cat:'d2mon', pre:'', nofront:true, props:[P_POL('4P', ['2P', '4P']), P_IN('125', ['40', '63', '80', '100', '125', '160'])], bbf:() => [0, -45, 6 * MOD, 47.5],
  draw(g, p){
    const W = 6 * MOD, four = nPol(p.polos) >= 3;
    B2(g, W / 2 - 4.2, 42.5, 8.4, 5, '#D6D6D0', K2.mid, 0.7, 0.14);
    B2(g, 0, -45, W, 90, K2.body, K2.line, 1.4, 0.25);
    const rows = four ? [['L1', K2.brown], ['L2', '#2B2B2B'], ['L3', '#8C9196'], ['N', K2.blue]] : [['L', K2.brown], ['N', K2.blue]];
    const rh = 80 / rows.length;
    rows.forEach(([s, c], i) => {
      const y = -40 + i * rh;
      B2(g, 3, y, W - 6, rh - 2, c, K2.line, 1, 0.16); F2(g, 4, y + 0.8, W - 8, 1, '#FFFFFF', 0.4);
      TX2(g, 8, y + (rh - 2) / 2, s, 3, {bold:true, c:K2.white});
      bay2(g, 20, y + (rh - 2) / 2, Math.min(9, rh - 5), Math.min(9, rh - 5));
      for (let k = 0; k < 9; k++) { const x = 31 + k * 8.4; g.c(x, y + (rh - 2) / 2, Math.min(2.5, rh * 0.15), {fill:K2.recessD, c:K2.line, w:0.08}); screw2(g, x, y + (rh - 2) / 2, Math.min(1.9, rh * 0.11), true); }
    });
    TX2(g, W - 6, -42.6, inA(p.In), 1.8, {bold:true, anchor:'end'});
  }};
S2.d2peine = {n:'Peine de conexión', cat:'d2mon', pre:'', props:[P_POL('1P+N', ['1P', '1P+N', '2P', '3P', '3P+N', '4P']), P2_MODS('12', ['4', '6', '8', '12', '18', '24', '36', '57'])], bbf:p => [0, -6, clamp2(+(p.mods || 12) || 12, 1, 72) * MOD, 6],
  draw(g, p){
    const L = clamp2(+(p.mods || 12) || 12, 1, 72) * MOD, np = nPol(p.polos);
    const fas = p.fase === 'L2' ? '#2B2B2B' : p.fase === 'L3' ? '#8C9196' : K2.brown;
    const cols = {'1':[fas], '2':[fas, K2.blue], '3':[K2.brown, '#2B2B2B', '#8C9196'], '4':[K2.brown, '#2B2B2B', '#8C9196', K2.blue]}[np] || [fas];
    B2(g, 0, -6, L, 12, '#D7D3C8', K2.line, 1.4, 0.18);
    cols.forEach((c, i) => F2(g, 1, -4.8 + i * (9.6 / cols.length), 2.2, 9.6 / cols.length - 0.4, c, 0.3));
    F2(g, 4, -5.2, L - 8, 1, '#EFEDE6', 0.4);
    for (let m = 0; m < L / MOD; m++) {
      const pole = np === 2 && polesOf(p.polos) === '1P+N' ? m % 2 : m % np;
      const x = m * MOD + MOD / 2;
      F2(g, x - 1.6, 3, 3.2, 3, K2.copper, 0.3); F2(g, x - 1.1, 3.2, 1, 2.6, K2.copperL, 0.2);
      g.c(x, -1.6, 0.9, {fill:cols[pole] || K2.brown, w:0});
    }
  }};
S2.d2pletina = {n:'Pletina de tierra (barra equipotencial)', cat:'d2mon', pre:'', layer:-1, props:[P2_L(120, ['60', '80', '120', '160', '200', '300']), {k:'n', l:'Tornillos', d:'8', chips:['4', '6', '8', '10', '12']}, {k:'tor', l:'Tornillos en (mm desde la izquierda)', d:'', ph:'Repartidos'}], bbf:p => [0, -9, clamp2(+(p.L || 120) || 120, 30, 2500), 9],
  draw(g, p){
    const L = clamp2(+(p.L || 120) || 120, 30, 2500), n = clamp2(+(p.n || 8) || 8, 2, 40);
    [0, L - 12].forEach(x => { B2(g, x, -9, 12, 18, '#C9302C', '#7A1715', 1, 0.16); F2(g, x + 1, -8, 2, 16, '#E06560', 0.5); });
    B2(g, 10, -5, L - 20, 10, K2.copper, '#7A4A1E', 0.5, 0.16); F2(g, 11, -4.4, L - 22, 1.6, K2.copperL, 0.4);
    /* Los tornillos van repartidos, o donde diga «tor» (así el generador pone uno encima de cada salida de circuito). */
    const tor = String(p.tor || '').split(/[;\s]+|,(?=\s)|,(?!\d)/).map(v => parseFloat(v.replace(',', '.'))).filter(v => isFinite(v) && v >= 12 && v <= L - 12).slice(0, 200);
    const xs = tor.length ? tor : Array.from({length:n}, (_, i) => 14 + (L - 28) * (n > 1 ? i / (n - 1) : 0.5));
    xs.forEach(x => { screw2(g, x, 0.4, 2.6, false); t2(x, 0.4, 'n'); });
    earth2(g, 6, 0.2, 4.2, K2.white);
  }};
S2.d2canal = {n:'Canaleta ranurada', cat:'d2mon', pre:'', layer:-1, props:[P2_L(300, ['100', '200', '300', '400', '500', '600', '1000']), {k:'a', l:'Ancho', u:'mm', d:'40', chips:['25', '40', '60', '80', '100']}], bbf:p => { const a = clamp2(+(p.a || 40) || 40, 15, 200); return [0, -a / 2, clamp2(+(p.L || 300) || 300, 30, 3000), a / 2]; },
  draw(g, p){
    const L = clamp2(+(p.L || 300) || 300, 30, 3000), a = clamp2(+(p.a || 40) || 40, 15, 200);
    B2(g, 0, -a / 2, L, a, K2.ral7030, '#5E6058', 0.4, 0.18);
    const fh = Math.min(10, a * 0.22);
    for (let x = 3; x + 3 < L; x += 8) { F2(g, x, -a / 2 + 0.4, 3.2, fh, '#5B5D55', 0.3); F2(g, x, a / 2 - 0.4 - fh, 3.2, fh, '#5B5D55', 0.3); }
    B2(g, 0, -a / 2 + fh + 1, L, a - 2 * fh - 2, '#B3B4AC', '#5E6058', 0.4, 0.14);
    F2(g, 0.4, -a / 2 + fh + 1.6, L - 0.8, 1.2, '#CACBC4', 0.3); F2(g, 0.4, a / 2 - fh - 2.8, L - 0.8, 1, '#9A9B93', 0.3);
  }};
S2.d2tapa = {n:'Tapa ciega (cubrehuecos)', cat:'d2mon', pre:'', props:[P2_MODS('1', ['1', '2', '3', '4', '6', '8', '12'])], bbf:p => [0, -22.5, clamp2(+(p.mods || 1) || 1, 0.5, 72) * MOD, 22.5],
  draw(g, p){
    const n = clamp2(+(p.mods || 1) || 1, 0.5, 72), L = n * MOD;
    B2(g, 0, -22.5, L, 45, '#F4F4F0', K2.mid, 0.6, 0.16);
    F2(g, 0.4, -22, L - 0.8, 1, K2.white, 0.3); F2(g, 0.4, 20.8, L - 0.8, 1.2, '#DCDCD6', 0.3);
    for (let m = 1; m < n; m++) L2(g, m * MOD, -21, m * MOD, 21, '#C8C8C2', 0.12);
  }};
/* Medidas del cuadro: 30 mm a cada lado del carril y, entre carriles, la separación elegida (125 mm, o más si
   hace falta sitio para los cables). */
/* mg, y0 e yb (margen a los lados, y sitio de más arriba y abajo) los pone «Convertir a 2D» cuando hay muchos cables. */
function cuadroGeom(p){
  const filas = clamp2(+(p.filas || 2) || 2, 1, 8), mods = clamp2(+(p.mods || 18) || 18, 4, 72), paso = clamp2(+(p.paso || 125) || 125, 100, 500);
  const mg = clamp2(+(p.mg || 30) || 30, 30, 800), y0 = clamp2(+(p.y0 || 0) || 0, 0, 800), yb = clamp2(+(p.yb || 0) || 0, 0, 800);
  const W = mods * MOD + 2 * mg, H = filas * paso + 70 + y0 + yb;
  const axes = []; for (let i = 0; i < filas; i++) axes.push(-H / 2 + 35 + 62.5 + y0 + i * paso);
  return {filas, mods, W, H, axes, x0:mg, paso};
}
S2.d2cuadro = {n:'Cuadro de distribución (envolvente)', cat:'d2mon', pre:'', layer:-2, sc0:0.5,
  props:[{k:'filas', l:'Filas', d:'2', chips:['1', '2', '3', '4', '5']}, {k:'mods', l:'Módulos por fila', d:'18', chips:['8', '12', '14', '18', '24', '36']}, {k:'paso', l:'Separación entre filas', u:'mm', d:'125', chips:['125', '150', '175', '200']}, {k:'vista', l:'Vista', d:'Interior (sin tapa)', chips:['Interior (sin tapa)', 'Con tapa']}, {k:'puerta', l:'Puerta', d:'Sin puerta', chips:['Sin puerta', 'Transparente']}, {k:'nombre', l:'Rótulo', d:'CGMP', chips:['CGMP', 'Cuadro general', 'Subcuadro']}],
  bbf:p => { const c = cuadroGeom(p); return [0, -c.H / 2, c.W, c.H / 2]; },
  snaps:p => { const c = cuadroGeom(p); const o = []; c.axes.forEach(y => { o.push([c.x0, y]); o.push([c.x0 + c.mods * MOD, y]); }); return o; },
  draw(g, p){
    const c = cuadroGeom(p), W = c.W, H = c.H;
    B2(g, 0, -H / 2, W, H, '#E9E9E5', K2.line, 6, 0.35); F2(g, 2, -H / 2 + 2, W - 4, 3, K2.white, 3); F2(g, W - 4, -H / 2 + 6, 2, H - 12, '#C9CAC4', 1);
    if (!/^con tapa/i.test(String(p.vista || ''))) {
      /* Interior: placa de montaje, carriles DIN y entradas de cables. */
      B2(g, 7, -H / 2 + 7, W - 14, H - 14, '#DADBD5', '#8E908A', 3, 0.2);
      B2(g, 12, -H / 2 + 12, W - 24, H - 24, '#EEEEEA', '#A9ABA5', 2, 0.14);
      for (let i = 0; i < Math.floor((W - 40) / 30); i++) { g.c(26 + i * 30, -H / 2 + 4.5, 2.2, {fill:'#BFC0BA', c:'#8E908A', w:0.1}); g.c(26 + i * 30, H / 2 - 4.5, 2.2, {fill:'#BFC0BA', c:'#8E908A', w:0.1}); }
      B2(g, W / 2 - 30, -H / 2 + 14, 60, 9, K2.white, '#A3A59F', 1.4, 0.12); TX2(g, W / 2, -H / 2 + 18.5, p.nombre || 'CGMP', 3.6, {bold:true});
      c.axes.forEach((y, i) => {
        const L = c.mods * MOD + 16, x = c.x0 - 8;
        B2(g, x, y - 17.5, L, 35, K2.steelD, K2.line, 0.4, 0.18);
        F2(g, x + 0.3, y - 17.2, L - 0.6, 4.4, K2.steelL, 0.2); F2(g, x + 0.3, y + 12.8, L - 0.6, 4.4, K2.steelL, 0.2);
        B2(g, x, y - 12.5, L, 25, K2.steel, K2.line, 0, 0.1);
        for (let xx = x + 12.5; xx + 7.5 < x + L; xx += 25) B2(g, xx - 7.5, y - 2.6, 15, 5.2, K2.recessD, K2.line, 2.6, 0.1);
        screw2(g, x + 4, y, 2.2, true); screw2(g, x + L - 4, y, 2.2, true);
        TX2(g, c.x0 - 14, y, String(i + 1), 3, {bold:true, c:'#8B8D88'});
      });
      [[16, -H / 2 + 16], [W - 16, -H / 2 + 16], [16, H / 2 - 16], [W - 16, H / 2 - 16]].forEach(([x, y]) => { g.c(x, y, 3.4, {fill:'#C9CAC4', c:'#8E908A', w:0.12}); g.c(x, y, 1.6, {fill:'#6E706A', w:0}); });
      TX2(g, W / 2, H / 2 - 9, c.filas + ' × ' + c.mods + ' módulos  ·  interior sin tapa', 2.6, {c:K2.mid});
      return;
    }
    B2(g, 9, -H / 2 + 9, W - 18, H - 18, '#F3F3EF', '#9C9E98', 4, 0.2);
    B2(g, W / 2 - 34, -H / 2 + 12, 68, 12, K2.white, '#A3A59F', 1.6, 0.14); TX2(g, W / 2, -H / 2 + 18, p.nombre || 'CGMP', 4, {bold:true});
    c.axes.forEach((y, i) => {
      B2(g, c.x0 - 1, y - 23.5, c.mods * MOD + 2, 47, '#2D3034', K2.black, 0.6, 0.2);
      B2(g, c.x0, y - 17.5, c.mods * MOD, 35, K2.steelD, '#5A5F64', 0.2, 0.1); F2(g, c.x0, y - 12.5, c.mods * MOD, 25, '#9CA1A6');
      for (let x = c.x0 + 12.5; x + 7.5 < c.x0 + c.mods * MOD; x += 25) F2(g, x - 7.5, y - 2.6, 15, 5.2, '#4B4F54', 2.6);
      B2(g, c.x0, y - 36, c.mods * MOD, 9, K2.white, '#B8B9B3', 0.8, 0.12);
      for (let m = 1; m < c.mods; m++) L2(g, c.x0 + m * MOD, y - 35.4, c.x0 + m * MOD, y - 27.6, '#DADBD6', 0.08);
      TX2(g, c.x0 - 6, y, String(i + 1), 3, {bold:true, c:'#8B8D88'});
    });
    [[16, -H / 2 + 16], [W - 16, -H / 2 + 16], [16, H / 2 - 16], [W - 16, H / 2 - 16]].forEach(([x, y]) => { g.c(x, y, 4.4, {fill:'#DADBD5', c:'#8E908A', w:0.14}); screw2(g, x, y, 2.6, true); });
    if (p.puerta === 'Transparente') {
      B2(g, 4, -H / 2 + 4, W - 8, H - 8, 'none', '#6C8EAD', 4, 0.5);
      B2(g, W - 14, -14, 6, 28, '#3A3D41', K2.black, 2, 0.2); g.c(W - 11, -8, 1.4, {fill:'#C9CCD0', w:0});
      [-H / 4, H / 4].forEach(y => B2(g, 1, y - 10, 4, 20, '#BDBFB9', K2.mid, 1, 0.14));
    }
    TX2(g, W / 2, H / 2 - 9, c.filas + ' × ' + c.mods + ' módulos  ·  IP40  ·  IK08', 2.6, {c:K2.mid});
  }};
S2.d2cajaemp = {n:'Caja de empalmes / registro', cat:'d2mon', pre:'', layer:-1, props:[{k:'tam', l:'Tamaño', d:'100 × 100', chips:['80 × 80', '100 × 100', '150 × 110', '220 × 170']}], bbf:p => { const s = String(p.tam || '100 × 100').split('×').map(v => parseFloat(v)); return [-6, -(s[1] || 100) / 2 - 6, (s[0] || 100) + 6, (s[1] || 100) / 2 + 6]; },
  draw(g, p){
    const s = String(p.tam || '100 × 100').split('×').map(v => parseFloat(v)), W = s[0] || 100, H = s[1] || 100;
    B2(g, 0, -H / 2, W, H, K2.ral7035, K2.line, 4, 0.25); B2(g, 4, -H / 2 + 4, W - 8, H - 8, '#E2E3DD', K2.mid, 3, 0.14);
    F2(g, 5, -H / 2 + 5, W - 10, 1.6, K2.white, 1);
    [[9, -H / 2 + 9], [W - 9, -H / 2 + 9], [9, H / 2 - 9], [W - 9, H / 2 - 9]].forEach(([x, y]) => { g.c(x, y, 3.6, {fill:'#CFD0CA', c:K2.mid, w:0.12}); screw2(g, x, y, 2.2, true); });
    [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dx, dy]) => { const x = W / 2 + dx * (W / 2 + 3), y = dy * (H / 2 + 3); B2(g, x - (dx ? 3 : 7), y - (dy ? 3 : 7), dx ? 6 : 14, dy ? 6 : 14, '#9C9E98', K2.line, 1, 0.14); });
    TX2(g, W / 2, 0, 'IP55', 3, {bold:true, c:K2.mid});
  }};
S2.d2prensa = {n:'Prensaestopas', cat:'d2mon', pre:'', props:[{k:'m', l:'Métrica', d:'M20', chips:['M16', 'M20', 'M25', 'M32', 'M40']}], bbf:p => { const r = (parseInt(String(p.m || 'M20').slice(1), 10) || 20) * 0.75; return [0, -r, 2 * r, r]; },
  draw(g, p){
    const d = parseInt(String(p.m || 'M20').slice(1), 10) || 20, r = d * 0.75;
    const hex = []; for (let i = 0; i < 6; i++) hex.push(polar(r, 0, r, i * 60));
    g.p(hex, {close:true, fill:'#5B5E62', c:K2.black, w:0.18});
    g.c(r, 0, r * 0.78, {fill:'#45484C', c:K2.black, w:0.14}); g.c(r, 0, r * 0.58, {fill:'#2F3236', w:0});
    for (let i = 0; i < 12; i++) { const a = i * 30, p1 = polar(r, 0, r * 0.6, a), p2 = polar(r, 0, r * 0.76, a); g.l(p1[0], p1[1], p2[0], p2[1], {c:'#6A6E73', w:0.15}); }
    g.c(r, 0, r * 0.38, {fill:'#1C1D1F', w:0}); g.a(r, 0, r * 0.7, 200, 290, {c:'#8C9095', w:0.4});
    TX2(g, r, r + 3, p.m || 'M20', 2.2, {bold:true});
  }};
S2.d2ventil = {n:'Ventilador de cuadro con filtro', cat:'d2mon', pre:'', props:[{k:'tam', l:'Tamaño', u:'mm', d:'120', chips:['92', '120', '150', '204', '255']}], bbf:p => { const s = +(p.tam || 120) || 120; return [0, -s / 2, s, s / 2]; },
  draw(g, p){
    const s = +(p.tam || 120) || 120;
    B2(g, 0, -s / 2, s, s, '#D9DAD4', K2.line, s * 0.04, 0.24); B2(g, s * 0.08, -s * 0.42, s * 0.84, s * 0.84, '#C9CAC4', K2.mid, s * 0.02, 0.14);
    const n = Math.round(s / 8);
    for (let i = 0; i < n; i++) { const y = -s * 0.38 + i * s * 0.76 / (n - 1); F2(g, s * 0.12, y - s * 0.012, s * 0.76, s * 0.028, '#7C7E78', 0.3); F2(g, s * 0.12, y + s * 0.016, s * 0.76, s * 0.008, '#ECEDE8', 0.2); }
    TX2(g, s / 2, s * 0.46, 'IP54  ·  230 V~', s * 0.04, {c:K2.mid});
  }};
S2.d2cgp = {n:'Caja general de protección (CGP)', cat:'d2mon', pre:'', layer:-1, sc0:0.25, props:[{k:'tipo', l:'Esquema', d:'CGP-7', chips:['CGP-1', 'CGP-7', 'CGP-9', 'CGP-10']}, P_IN('160', ['63', '100', '160', '250', '400'])], bbf:() => [0, -180, 300, 180],
  draw(g, p){
    const W = 300, H = 360;
    B2(g, 0, -H / 2, W, H, '#8E9188', K2.black, 8, 0.4); B2(g, 8, -H / 2 + 8, W - 16, H - 16, '#C9CBC4', '#5E6058', 6, 0.24);
    F2(g, 10, -H / 2 + 10, W - 20, 4, '#E2E3DD', 2);
    for (let i = 0; i < 3; i++) {
      const x = 40 + i * 70;
      g.p(rrP(x - 4, -150, 42, 264, 3), {close:true, fill:'#3B3E42', c:K2.black, w:0.25});
      [-120, 90].forEach(y => { B2(g, x + 3, y - 14, 28, 28, '#2B2E31', K2.black, 2, 0.2); screw2(g, x + 17, y, 7, true); });
      B2(g, x + 2, -80, 30, 124, '#E7E2D4', K2.line, 2, 0.24); F2(g, x + 4, -78, 4, 120, '#F7F4EA', 1);
      TX2(g, x + 17, -60, 'NH1', 4, {bold:true}); TX2(g, x + 17, -20, inA(p.In), 6, {bold:true}); g.c(x + 17, 20, 4, {fill:K2.red, c:K2.line, w:0.14});
      TX2(g, x + 17, 132, 'L' + (i + 1), 6, {bold:true});
    }
    B2(g, 245, -150, 30, 264, '#4F5358', K2.black, 3, 0.25); F2(g, 252, -140, 16, 244, K2.copper, 2);
    for (let k = 0; k < 4; k++) screw2(g, 260, -120 + k * 70, 6, true);
    TX2(g, 260, 132, 'N', 6, {bold:true});
    B2(g, 20, 150, W - 40, 22, '#5E6058', K2.black, 3, 0.2); for (let i = 0; i < 6; i++) g.c(45 + i * 42, 161, 7, {fill:'#2B2D30', c:K2.black, w:0.2});
    B2(g, W / 2 - 60, -H / 2 + 18, 120, 18, K2.white, K2.mid, 2, 0.16); TX2(g, W / 2, -H / 2 + 27, (p.tipo || 'CGP-7') + '-' + (p.In || '160') + ' A', 7, {bold:true});
  }};

/* ---------- Mecanismos (vistos de frente) ---------- */
function plate2(g, s){ B2(g, 0, -s / 2, s, s, '#F7F7F4', '#A0A29C', s * 0.1, 0.22); F2(g, s * 0.04, -s / 2 + s * 0.03, s * 0.92, s * 0.03, K2.white, s * 0.02); F2(g, s * 0.96 - 0.6, -s * 0.44, 0.8, s * 0.88, '#DEDFDA', 0.3); B2(g, s * 0.14, -s * 0.36, s * 0.72, s * 0.72, '#F1F1EE', '#C4C5C0', s * 0.06, 0.14); }
S2.d2schuko = {n:'Base de enchufe Schuko (frontal)', cat:'d2mec', pre:'', props:[{k:'tipo', l:'Tipo', d:'Schuko 16 A', chips:['Schuko 16 A', 'Schuko 25 A (cocina)']}], bbf:() => [0, -40, 80, 40],
  draw(g, p){
    plate2(g, 80); const cx = 40;
    g.c(cx, 0, 20, {fill:'#E1E1DC', c:'#9EA09A', w:0.2}); g.c(cx, 0, 18.4, {fill:'#D0D0CA', w:0}); g.c(cx, 0, 17.6, {fill:'#C6C6C0', c:'#8C8E88', w:0.12});
    g.c(cx - 9.5, 0, 2.6, {fill:K2.recessD, c:K2.line, w:0.12}); g.c(cx + 9.5, 0, 2.6, {fill:K2.recessD, c:K2.line, w:0.12});
    B2(g, cx - 3.4, -17.8, 6.8, 3.2, K2.steelD, K2.line, 0.5, 0.12); B2(g, cx - 3.4, 14.6, 6.8, 3.2, K2.steelD, K2.line, 0.5, 0.12);
    TX2(g, cx, 10, String(p.tipo || '').includes('25') ? '25 A 250 V~' : '16 A 250 V~', 1.8, {c:K2.mid});
  }};
S2.d2interr = {n:'Interruptor / conmutador (frontal)', cat:'d2mec', pre:'', props:[{k:'tipo', l:'Tecla', d:'Simple', chips:['Simple', 'Doble', 'Pulsador']}], bbf:() => [0, -40, 80, 40],
  draw(g, p){
    plate2(g, 80);
    const keys = p.tipo === 'Doble' ? 2 : 1;
    for (let k = 0; k < keys; k++) {
      const w = keys === 2 ? 26 : 52, x = keys === 2 ? 14 + k * 26 : 14;
      B2(g, x, -26, w, 52, '#FBFBF9', '#A9ABA5', 2, 0.18); F2(g, x + 1, -25, w - 2, 2, K2.white, 1); F2(g, x + 1, 22, w - 2, 3, '#E2E3DE', 1);
      if (p.tipo === 'Pulsador') { g.c(x + w / 2, -12, 3, {fill:'none', c:K2.mid, w:0.3}); g.c(x + w / 2, -12, 1, {fill:'#FF8A3D', w:0}); }
      else F2(g, x + w / 2 - 2.6, -21, 5.2, 1.6, '#FF8A3D', 0.6);
    }
  }};
S2.d2cetac = {n:'Base de enchufe industrial (CETAC)', cat:'d2mec', pre:'', props:[{k:'tipo', l:'Tipo', d:'3P+N+T 400 V', chips:['2P+T 230 V', '3P+T 400 V', '3P+N+T 400 V']}, P_IN('16', ['16', '32', '63'])], bbf:() => [0, -45, 85, 45],
  draw(g, p){
    const t = String(p.tipo || ''), rojo = t.includes('400'), pins = t.startsWith('2P') ? 3 : t.includes('N') ? 5 : 4;
    const col = rojo ? K2.red : K2.blue, colD = rojo ? K2.redD : '#174C99';
    B2(g, 0, -45, 85, 90, '#ECECE8', K2.line, 4, 0.25); [[7, -38], [78, -38], [7, 38], [78, 38]].forEach(([x, y]) => screw2(g, x, y, 2.2));
    g.c(42.5, 2, 30, {fill:col, c:colD, w:0.3}); g.c(42.5, 2, 26, {fill:'#2B2D31', w:0});
    for (let i = 0; i < pins; i++) { const q = polar(42.5, 2, 15, 90 + i * 360 / pins), earth = i === 0; g.c(q[0], q[1], earth ? 3.8 : 2.7, {fill:'#121315', c:'#55585D', w:0.14}); g.c(q[0] - 0.6, q[1] - 0.6, earth ? 1 : 0.7, {fill:'#3A3D41', w:0}); }
    g.c(42.5, 2, 4, {fill:'#232528', c:'#3A3D41', w:0.12});
    B2(g, 14, -45, 57, 12, colD, K2.black, 3, 0.2); F2(g, 18, -43, 49, 2, '#FFFFFF', 1);
    TX2(g, 42.5, -38.6, inA(p.In) + '  ' + (t || '3P+N+T 400 V'), 2.6, {bold:true, c:K2.white});
    TX2(g, 42.5, 37, '6h  ·  IP44', 2, {c:K2.mid});
  }};

/* ---------- Más aparatos (noviembre de 2026) ---------- */
/* Protección */
S2.d2pia1m = {n:'Magnetotérmico 1P+N compacto (1 módulo)', cat:'d2prot', pre:'Q', props:[P_REF('Q1'), P_IN('16', ['6', '10', '16', '20', '25', '32']), P_CUR, P2_EST], bbf:() => [0, -45, MOD, 47.5],
  draw(g, p){
    const on = p.estado !== 'OFF';
    dinBody(g, 1, {top:[['1', 'N']], bot:[['2', 'N']], noComb:true}); tag2(g, 0, MOD, p.ref);
    lever2(g, 6.6, 5.4, on);
    ind2(g, 12.4, -14.4, on);
    TX2(g, 15.2, -2.2, 'N', 1.6, {bold:true, c:K2.blue});
    const rating = (p.curva || '') + (String(p.In || '').trim() || '');
    TX2(g, MOD / 2, 7.6, rating, rating.length > 3 ? 3.4 : 4.2, {bold:true});
    printBreaker(g, 4.4, 11.6, 5); L2(g, 12.6, 11.6, 12.6, 16.6, K2.mid, 0.1);
    TX2(g, MOD / 2, 19.4, '1P+N  4,5 kA', 1.2, {c:K2.mid});
  }};
S2.d2bobdisp = {n:'Bobina de disparo a emisión (adosable)', cat:'d2prot', pre:'', props:[P_REF(''), {k:'u', l:'Tensión', d:'230 V~', chips:['24 V', '48 V', '230 V~']}], bbf:() => [0, -45, MOD, 47.5],
  draw(g, p){
    dinBody(g, 1, {top:['C1'], bot:['C2'], noComb:true}); tag2(g, 0, MOD, p.ref);
    B2(g, 3, -14.4, 12, 7, '#2C64B7', K2.line, 0.8, 0.12); TX2(g, 9, -10.9, 'MX', 2.8, {bold:true, c:K2.white});
    B2(g, 5.4, -4, 7.2, 9, K2.white, K2.line, 0.3, 0.14); L2(g, 5.4, 5, 12.6, -4, K2.line, 0.12);
    TX2(g, 9, 9.4, 'Disparo', 1.5, {bold:true}); TX2(g, 9, 12, 'a emisión', 1.3); TX2(g, 9, 16.4, p.u || '230 V~', 1.5, {bold:true});
    led2(g, 9, 19.6, 0.7, K2.amber, false);
  }};
S2.d2auxpia = {n:'Contacto auxiliar / señal de defecto (adosable)', cat:'d2prot', pre:'', props:[P_REF(''), {k:'tipo', l:'Tipo', d:'OF', chips:['OF', 'SD'], cl:['Auxiliar (OF)', 'Defecto (SD)']}], bbf:() => [0, -45, MOD / 2, 47.5],
  draw(g, p){
    const W = MOD / 2;
    if (FRONT) { B2(g, 0, -22.5, W, 45, K2.face, K2.line, 0.6, 0.2); }
    else {
      B2(g, W / 2 - 2.6, 42.5, 5.2, 5, '#D6D6D0', K2.mid, 0.7, 0.14);
      B2(g, 0, -45, W, 90, K2.body, K2.line, 1, 0.22); F2(g, W - 0.9, -44, 0.6, 88, K2.bodyD, 0.3);
      bay2(g, W / 2, -35.5, 6.6, 7); TX2(g, W / 2, -29.4, '11', 1.4, {bold:true});
      bay2(g, W / 2, 30.4, 6.6, 7); TX2(g, W / 2, 24.6, '12', 1.4, {bold:true});
      bay2(g, W / 2, 39.4, 6.6, 6.4);
      B2(g, 0.5, -22.5, W - 1, 45, K2.face, K2.mid, 0.6, 0.14);
    }
    B2(g, 1.5, -15, W - 3, 9, K2.recessD, K2.line, 0.6, 0.12); F2(g, 2.2, -14.2, W - 4.4, 4, p.tipo === 'SD' ? K2.red : '#3B3E42', 0.4);
    TX2(g, W / 2, -1, p.tipo === 'SD' ? 'SD' : 'OF', 2.2, {bold:true});
    TX2(g, W / 2, 4, '14', 1.3, {bold:true}); TX2(g, W / 2, 7.4, '1 NA/NC', 1.1, {c:K2.mid}); TX2(g, W / 2, 16, '6 A', 1.4, {bold:true});
  }};
S2.d2reldif = {n:'Relé diferencial (con toroidal)', cat:'d2prot', pre:'', props:[P_REF('RD1'), {k:'idn', l:'Sensibilidad', u:'A', d:'0,03', chips:['0,03', '0,1', '0,3', '1', '3']}, {k:'t', l:'Retardo', u:'s', d:'0', chips:['0', '0,1', '0,3', '1']}], bbf:() => [0, -45, 2 * MOD, 47.5],
  draw(g, p){
    const W = dinBody(g, 2, {top:[['A1', 'A2'], ['T1', 'T2']], bot:[['11', '12'], ['14', '']], noComb:true}); tag2(g, 0, W, p.ref);
    B2(g, 3, -15.4, W - 6, 6.6, K2.dark, K2.line, 0.6, 0.12);
    for (let i = 0; i < 10; i++) F2(g, 4.4 + i * 2.8, -13.8, 2, 3.4, i < 3 ? K2.green : '#5C6064', 0.2);
    TX2(g, 5, -6.8, 'IΔ %', 1.2, {bold:true, anchor:'start'});
    knob2(g, 10, 0.8, 3, 40, ['', '', '', ''], null); TX2(g, 10, 7.6, 'IΔn ' + un(p.idn || '0,03', 'A'), 1.3, {bold:true});
    knob2(g, 26, 0.8, 3, -60, ['', '', ''], null); TX2(g, 26, 7.6, 't ' + un(p.t || '0', 's'), 1.3, {bold:true});
    rbtn2(g, 8, 13.4, 2, '#E8CF3A', 'T', K2.line); rbtn2(g, 16, 13.4, 2, '#4F8FE8', 'R', K2.white);
    led2(g, 26, 12.4, 0.8, K2.green); TX2(g, 26, 15.2, 'ON', 1.1, {bold:true}); led2(g, 31, 12.4, 0.8, K2.red, false); TX2(g, 31, 15.2, 'TRIP', 1.1, {bold:true});
    TX2(g, W / 2, 19.6, 'Relé diferencial  ·  tipo A', 1.3, {c:K2.mid});
  }};
S2.d2toro = {n:'Transformador toroidal (diferencial)', cat:'d2prot', pre:'', props:[P_REF('TO1'), {k:'d', l:'Paso de cables', u:'mm', d:'35', chips:['20', '35', '70', '105']}], bbf:() => [0, -40, 80, 40],
  draw(g, p){
    const cx = 40, cy = 3;
    g.c(cx, cy, 36, {fill:'#2B2E32', c:K2.black, w:0.3}); g.c(cx, cy, 33.5, {fill:'#3A3E43', w:0});
    g.a(cx, cy, 31, 200, 300, {c:'#5D6268', w:1.2});
    g.c(cx, cy, 19, {fill:'#E9E9E5', c:K2.black, w:0.3}); g.c(cx, cy, 17.8, {fill:'#F6F6F2', w:0});
    TX2(g, cx, cy, 'Ø ' + (p.d || '35'), 3.4, {bold:true, c:'#9A9C98'});
    B2(g, cx - 14, -40, 28, 13, K2.ral7035, K2.line, 1.2, 0.2);
    bay2(g, cx - 7, -33.5, 7, 7); bay2(g, cx + 7, -33.5, 7, 7);
    TX2(g, cx - 7, -28.8, 'S1', 1.4, {bold:true}); TX2(g, cx + 7, -28.8, 'S2', 1.4, {bold:true});
    TX2(g, cx, 31, (p.ref || 'TO1') + '  ·  toroidal', 2.4, {bold:true, c:K2.white});
  }};
S2.d2vigil = {n:'Vigilante de aislamiento (red IT)', cat:'d2prot', pre:'', props:[P_REF(''), {k:'r', l:'Lectura', u:'kΩ', d:'250', chips:['50', '250', '999']}], bbf:() => [0, -45, 3 * MOD, 47.5],
  draw(g, p){
    const W = dinBody(g, 3, {top:['L1', 'L2', ['E', 'KE']], bot:[['11', '12'], ['14', ''], null], noComb:true}); tag2(g, 0, W, p.ref);
    B2(g, 4, -15.6, W - 8, 11, K2.dark, K2.line, 0.8, 0.12); F2(g, 5, -14.6, W - 10, 9, '#1B1F1A', 0.4);
    seg7(g, 9, -13.4, 6, String(p.r || '250').slice(0, 3), '#FF5A3C', '#3A1A14'); TX2(g, W - 8, -8.4, 'kΩ', 1.8, {bold:true, c:'#FF5A3C'});
    led2(g, 8, 0.4, 0.9, K2.green); TX2(g, 8, 3.4, 'ON', 1.1, {bold:true});
    led2(g, 16, 0.4, 0.9, K2.yellow, false); TX2(g, 16, 3.4, 'AL 1', 1.1, {bold:true});
    led2(g, 24, 0.4, 0.9, K2.red, false); TX2(g, 24, 3.4, 'AL 2', 1.1, {bold:true});
    rbtn2(g, 36, 1, 2, '#E8CF3A', 'T', K2.line); rbtn2(g, 44, 1, 2, '#4F8FE8', 'R', K2.white);
    TX2(g, W / 2, 11, 'Vigilante de aislamiento', 1.6, {bold:true}); TX2(g, W / 2, 14.4, 'Redes IT  ·  AC 0-400 V', 1.3, {c:K2.mid});
  }};

/* Maniobra y automatismos */
S2.d2minut = {n:'Minutero de escalera', cat:'d2man', pre:'', props:[P_REF(''), {k:'min', l:'Tiempo', u:'min', d:'3', chips:['1', '3', '5', '10', '20']}, {k:'modo', l:'Selector', d:'AUTO', chips:['AUTO', 'ON']}], bbf:() => [0, -45, MOD, 47.5],
  draw(g, p){
    dinBody(g, 1, {top:[['L', 'N']], bot:[['3', '4']], noComb:true}); tag2(g, 0, MOD, p.ref);
    knob2(g, 9, -9.4, 3.4, -135 + 270 * Math.min(1, (parseFloat(String(p.min || '3').replace(',', '.')) || 3) / 20), ['½', '', '', '20'], null);
    TX2(g, 9, -2.4, 'min', 1.2, {bold:true});
    B2(g, 4.8, 1.6, 8.4, 4, K2.recessD, K2.line, 1.2, 0.1); B2(g, p.modo === 'ON' ? 9 : 5.4, 2.1, 3.6, 3, K2.white, K2.line, 1, 0.08);
    TX2(g, 4.6, 7.6, 'AUTO', 1, {bold:true, anchor:'start'}); TX2(g, 13.4, 7.6, 'ON', 1, {bold:true, anchor:'end'});
    led2(g, 9, 11.4, 0.8, K2.yellow); TX2(g, 9, 15.4, 'Minutero', 1.3, {bold:true}); TX2(g, 9, 18.6, '16 A', 1.3, {c:K2.mid});
  }};
S2.d2dimmer = {n:'Regulador de luz (dimmer) modular', cat:'d2man', pre:'', props:[P_REF(''), {k:'w', l:'Potencia', u:'W', d:'500', chips:['300', '500', '1000']}], bbf:() => [0, -45, MOD, 47.5],
  draw(g, p){
    dinBody(g, 1, {top:[['L', 'N']], bot:[['1', '2']], noComb:true}); tag2(g, 0, MOD, p.ref);
    knob2(g, 9, -7.6, 4, 30, ['', '', '', '', ''], '#E7E7E3');
    for (let i = 0; i < 5; i++) F2(g, 4.4 + i * 1.9, 0.6 - i * 0.5, 1.3, 1.6 + i * 0.5, i < 3 ? K2.amber : '#C9C9C3', 0.2);
    TX2(g, 9, 7.6, 'Regulador', 1.4, {bold:true}); TX2(g, 9, 10.6, 'LED / incand.', 1.1, {c:K2.mid});
    TX2(g, 9, 15, un(p.w || '500', 'W'), 2, {bold:true}); TX2(g, 9, 18.6, '230 V~', 1.2, {c:K2.mid});
  }};
S2.d2ssr = {n:'Relé de estado sólido (SSR)', cat:'d2man', pre:'K', props:[P_REF('K1'), P_IN('25', ['10', '25', '40']), {k:'ctrl', l:'Control', d:'4-32 V DC', chips:['4-32 V DC', '90-280 V AC']}], bbf:() => [0, -45, MOD, 47.5],
  draw(g, p){
    dinBody(g, 1, {top:[['A1', '1']], bot:[['A2', '2']], noComb:true}); tag2(g, 0, MOD, p.ref);
    for (let i = 0; i < 6; i++) F2(g, 2.4, -15 + i * 1.6, 13.2, 0.8, '#C2C4C6', 0.2);
    led2(g, 9, -2.4, 0.9, K2.green);
    TX2(g, 9, 2.4, 'SSR', 2.6, {bold:true}); TX2(g, 9, 6.6, inA(p.In) + ' AC', 1.6, {bold:true});
    TX2(g, 9, 9.8, p.ctrl || '4-32 V DC', 1.1, {c:K2.mid});
    B2(g, 6, 12.6, 6, 4, K2.white, K2.mid, 0.3, 0.1); tri2(g, 8, 14.6, 1.4, 'r', K2.line); L2(g, 9, 13.4, 9, 15.8, K2.line, 0.12);
  }};
S2.d2fases = {n:'Relé de control de fases', cat:'d2man', pre:'', props:[P_REF(''), {k:'du', l:'Margen', u:'%', d:'10', chips:['5', '10', '15', '20']}], bbf:() => [0, -45, 2 * MOD, 47.5],
  draw(g, p){
    const W = dinBody(g, 2, {top:[['L1', 'L2'], ['L3', 'N']], bot:[['11', '12'], ['14', '']], noComb:true}); tag2(g, 0, W, p.ref);
    ['L1', 'L2', 'L3'].forEach((s, i) => { led2(g, 6 + i * 6, -12.6, 0.9, K2.green); TX2(g, 6 + i * 6, -9.6, s, 1.1, {bold:true}); });
    led2(g, 30, -12.6, 0.9, K2.yellow); TX2(g, 30, -9.6, 'R', 1.1, {bold:true});
    knob2(g, 10, -1.4, 3, 10, ['5', '', '20'], null); TX2(g, 10, 5.6, 'ΔU %', 1.2, {bold:true});
    knob2(g, 26, -1.4, 3, -40, ['0', '', '10'], null); TX2(g, 26, 5.6, 't (s)', 1.2, {bold:true});
    TX2(g, W / 2, 11, 'Control de fases', 1.6, {bold:true}); TX2(g, W / 2, 14.4, 'Secuencia · falta · asimetría', 1.1, {c:K2.mid});
    TX2(g, W / 2, 19.6, '3 × 400 V~', 1.3, {c:K2.mid});
  }};
S2.d2deslast = {n:'Gestor de carga / deslastrador (recarga VE)', cat:'d2man', pre:'', props:[P_REF(''), {k:'kw', l:'Pantalla', u:'kW', d:'4,6', chips:['3,4', '4,6', '5,75', '6,9', '9,2']}], bbf:() => [0, -45, 2 * MOD, 47.5],
  draw(g, p){
    const W = dinBody(g, 2, {top:[['L', 'N'], ['S1', 'S2']], bot:[['1', '2'], ['3', '4']], noComb:true}); tag2(g, 0, W, p.ref);
    B2(g, 3, -15, W - 6, 10, K2.dark, K2.line, 0.8, 0.12); F2(g, 4, -14, W - 8, 8, K2.lcd, 0.4);
    TX2(g, W / 2 - 2, -10, String(p.kw || '4,6'), 3.6, {bold:true, c:K2.lcdD}); TX2(g, W - 6, -9.2, 'kW', 1.6, {bold:true, c:K2.lcdD});
    led2(g, 8, 0, 0.9, K2.green); TX2(g, 12, 0, 'C1', 1.2, {bold:true, anchor:'start'});
    led2(g, 22, 0, 0.9, K2.amber, false); TX2(g, 26, 0, 'C2', 1.2, {bold:true, anchor:'start'});
    TX2(g, W / 2, 7, 'Gestor de carga', 1.6, {bold:true}); TX2(g, W / 2, 10.4, 'Prioridad a la vivienda', 1.1, {c:K2.mid});
    B2(g, W / 2 - 5, 13, 10, 4.4, '#D8D9D4', K2.mid, 1, 0.12); TX2(g, W / 2, 15.2, 'SET', 1.3, {bold:true});
  }};

/* Alimentación y control */
S2.d2timbre = {n:'Timbre / zumbador modular', cat:'d2ali', pre:'', props:[P_REF(''), {k:'u', l:'Tensión', d:'230 V~', chips:['8-12 V~', '230 V~']}], bbf:() => [0, -45, MOD, 47.5],
  draw(g, p){
    dinBody(g, 1, {top:[['1', '2']], bot:[null], noComb:true}); tag2(g, 0, MOD, p.ref);
    g.c(9, -6, 6.6, {fill:'#E2E2DD', c:K2.mid, w:0.15});
    for (let r = 0; r < 3; r++) for (let i = 0; i < (r ? 6 * r : 1); i++) { const q = r ? polar(9, -6, r * 2, i * 360 / (6 * r)) : [9, -6]; g.c(q[0], q[1], 0.55, {fill:K2.recessD, w:0}); }
    TX2(g, 9, 4.6, 'Timbre', 1.6, {bold:true}); TX2(g, 9, 8, '80 dB', 1.3, {c:K2.mid}); TX2(g, 9, 14, p.u || '230 V~', 1.4, {bold:true});
  }};
S2.d2knx = {n:'Actuador KNX (4 canales)', cat:'d2ali', pre:'', props:[P_REF('AC1'), {k:'dir', l:'Dirección', d:'1.1.10', chips:[]}], bbf:() => [0, -45, 4 * MOD, 47.5],
  draw(g, p){
    const W = dinBody(g, 4, {top:[['L', 'N'], null, null, ['+', '−']], bot:[['1', '2'], ['3', '4'], ['5', '6'], ['7', '8']], noComb:true}); tag2(g, 0, W, p.ref);
    if (!FRONT) { F2(g, 3 * MOD + 3.2, -37.4, 4.2, 4.2, K2.red, 0.6); F2(g, 3 * MOD + 10.6, -37.4, 4.2, 4.2, K2.black, 0.6); }
    TX2(g, 8, -14, 'KNX', 3, {bold:true, c:'#2E9E44', anchor:'start'}); TX2(g, W - 4, -14, p.dir || '1.1.10', 1.6, {bold:true, anchor:'end'});
    for (let i = 0; i < 4; i++) { const x = i * MOD + MOD / 2; led2(g, x, -5.4, 0.9, i === 0 ? K2.amber : '#E0A21B', i === 0); B2(g, x - 3.6, -1.6, 7.2, 5, '#D8D9D4', K2.mid, 1, 0.12); TX2(g, x, 6.6, 'C' + (i + 1), 1.4, {bold:true}); }
    rbtn2(g, 8, 13.4, 1.6, '#3A3D41', '', K2.white); led2(g, 13, 13.4, 0.7, K2.red, false); TX2(g, 17, 13.4, 'Prog.', 1.2, {anchor:'start'});
    TX2(g, W - 5, 17.6, '4 × 16 A  ·  230 V~', 1.3, {c:K2.mid, anchor:'end'});
  }};
S2.d2domo = {n:'Módulo domótico wifi (relé inteligente)', cat:'d2ali', pre:'', props:[P_REF('')], bbf:() => [0, -45, MOD, 47.5],
  draw(g, p){
    dinBody(g, 1, {top:[['L', 'N']], bot:[['O', 'SW']], noComb:true}); tag2(g, 0, MOD, p.ref);
    const cx = 9, cy = -6;
    [3.6, 5.6, 7.6].forEach(r => g.a(cx, cy + 3, r, 225, 315, {c:K2.blue, w:0.5}));
    g.c(cx, cy + 3, 0.7, {fill:K2.blue, w:0});
    led2(g, 9, 3.4, 0.8, K2.blueL); B2(g, 6, 6.4, 6, 3.6, '#D8D9D4', K2.mid, 1, 0.1);
    TX2(g, 9, 13.6, 'Wifi', 1.6, {bold:true}); TX2(g, 9, 16.8, '16 A', 1.3, {c:K2.mid});
  }};
S2.d2switch = {n:'Switch / router de red en carril', cat:'d2ali', pre:'', props:[P_REF(''), {k:'n', l:'Puertos', d:'5', chips:['4', '5', '8']}], bbf:() => [0, -45, 4 * MOD, 47.5],
  draw(g, p){
    const n = clamp2(+(p.n || 5) || 5, 2, 8), W = dinBody(g, 4, {top:[['+', '−'], null, null, null], bot:[null, null, null, null], noComb:true, body:'#E3E5E7', face:'#2E3236'}); tag2(g, 0, W, p.ref);
    const pw = Math.min(7.6, (W - 6) / n - 0.8);
    for (let i = 0; i < n; i++) {
      const x = 3 + i * (pw + 0.8);
      B2(g, x, -8, pw, 7, '#111214', '#000', 0.4, 0.12); F2(g, x + pw * 0.2, -8, pw * 0.6, 1.6, '#2B2D31', 0.2);
      for (let k = 0; k < 4; k++) F2(g, x + 0.9 + k * (pw - 1.8) / 4, -2.6, (pw - 1.8) / 4 - 0.3, 1, '#C7A23A');
      led2(g, x + 1.4, -10.4, 0.55, K2.green); led2(g, x + pw - 1.4, -10.4, 0.55, K2.amber, false);
      TX2(g, x + pw / 2, 1.8, String(i + 1), 1.2, {bold:true, c:K2.white});
    }
    TX2(g, 4, 9, 'Switch Ethernet', 1.7, {bold:true, c:K2.white, anchor:'start'}); TX2(g, 4, 12.4, n + ' × 10/100/1000', 1.2, {c:'#B9BDC1', anchor:'start'});
    led2(g, W - 6, 10, 0.8, K2.green); TX2(g, W - 10, 10, 'PWR', 1.1, {bold:true, c:K2.white, anchor:'end'});
  }};

/* Medida */
S2.d2ti = {n:'Transformador de intensidad (de medida)', cat:'d2med', pre:'TI', props:[P_REF('TI1'), {k:'rel', l:'Relación', d:'100/5 A', chips:['50/5 A', '100/5 A', '200/5 A', '400/5 A']}], bbf:() => [0, -40, 60, 40],
  draw(g, p){
    B2(g, 2, -26, 56, 64, '#2D3034', K2.black, 4, 0.3); F2(g, 4, -24, 52, 2, '#4A4E53', 1);
    B2(g, 14, -12, 32, 32, '#E9E9E5', K2.black, 3, 0.3);
    B2(g, 10, -40, 40, 13, '#EDEDE8', K2.line, 1.4, 0.2);
    bay2(g, 20, -33.5, 7, 7); bay2(g, 40, -33.5, 7, 7); TX2(g, 20, -28.8, 'S1', 1.4, {bold:true}); TX2(g, 40, -28.8, 'S2', 1.4, {bold:true});
    TX2(g, 30, 4, 'P1', 2.2, {bold:true, c:'#A2A49F'});
    TX2(g, 30, 27, p.rel || '100/5 A', 2.6, {bold:true, c:K2.white}); TX2(g, 30, 31.6, 'Cl. 0,5  ·  2,5 VA', 1.6, {c:'#C2C5C8'});
  }};
S2.d2horas = {n:'Contador de horas', cat:'d2med', pre:'', props:[P_REF(''), {k:'h', l:'Lectura', d:'01234', chips:[]}], bbf:() => [0, -45, MOD, 47.5],
  draw(g, p){
    dinBody(g, 1, {top:[['L', 'N']], bot:[null], noComb:true}); tag2(g, 0, MOD, p.ref);
    const s = (String(p.h || '01234').replace(/\D/g, '') + '00000').slice(0, 5);
    B2(g, 1.6, -11, 14.8, 6, K2.black, K2.line, 0.4, 0.12);
    for (let i = 0; i < 5; i++) { F2(g, 2.2 + i * 2.8, -10.4, 2.4, 4.8, i === 4 ? '#B92D2D' : '#F2F2EE', 0.2); TX2(g, 3.4 + i * 2.8, -8, s[i], 2.2, {bold:true, c:i === 4 ? K2.white : K2.black}); }
    TX2(g, 9, -1.6, 'h', 2.6, {bold:true}); g.c(9, 4.6, 2.2, {fill:'none', c:K2.mid, w:0.15}); L2(g, 9, 4.6, 9, 3, K2.mid, 0.12); L2(g, 9, 4.6, 10.2, 5.2, K2.mid, 0.12);
    TX2(g, 9, 11.6, 'Horas', 1.5, {bold:true}); TX2(g, 9, 15, '230 V~', 1.3, {c:K2.mid});
  }};

/* Pulsadores y pilotos de panel */
S2.d2baliza = {n:'Columna de señalización (baliza)', cat:'d2pan', pre:'H', props:[P_REF('H1'), {k:'on', l:'Encendida', d:'Verde', chips:['Ninguna', 'Roja', 'Ámbar', 'Verde']}], bbf:() => [0, -62, 30, 62],
  draw(g, p){
    B2(g, 9, -62, 12, 4, '#3A3D41', K2.black, 1.5, 0.15);
    [['Roja', '#E53935', '#7E1F1D'], ['Ámbar', '#F5A623', '#8A5A10'], ['Verde', '#43A047', '#1F5A22']].forEach(([n, c, cd], i) => {
      const y = -58 + i * 22, on = p.on === n;
      B2(g, 3, y, 24, 21, on ? c : cd, K2.black, 2, 0.2);
      F2(g, 5, y + 2, 4, 17, on ? '#FFFFFF' : '#9A9C98', 1.5);
      F2(g, 3, y + 20.2, 24, 0.8, '#202225');
    });
    B2(g, 1, 8, 28, 30, '#2D3034', K2.black, 2, 0.25); F2(g, 3, 10, 2, 26, '#4A4E53', 1);
    B2(g, 0, 38, 30, 8, '#3A3D41', K2.black, 2, 0.2);
    TX2(g, 15, 23, p.ref || 'H1', 2.6, {bold:true, c:K2.white});
  }};
S2.d2potenc = {n:'Potenciómetro de panel (Ø22)', cat:'d2pan', pre:'R', props:[P_REF('R1'), {k:'v', l:'Posición', d:'5', chips:['0', '2', '5', '8', '10']}], bbf:() => [0, -20, 40, 20],
  draw(g, p){
    const v = clamp2(parseFloat(String(p.v || '5').replace(',', '.')) || 0, 0, 10);
    plate2(g, 40);
    knob2(g, 20, 0, 7.6, 135 + 270 * v / 10, ['0', '', '', '', '', '5', '', '', '', '', '10'], '#2B2D31');
    TX2(g, 20, 17, p.ref || '', 2, {bold:true});
  }};
S2.d2zumbpan = {n:'Zumbador de panel (Ø22)', cat:'d2pan', pre:'H', props:[P_REF('H1')], bbf:() => [0, -20, 40, 20],
  draw(g, p){
    plate2(g, 40);
    g.c(20, 0, 13, {fill:'#C9CCD0', c:K2.mid, w:0.2}); g.c(20, 0, 11, {fill:'#2B2D31', c:K2.black, w:0.2});
    for (let r = 0; r < 3; r++) for (let i = 0; i < (r ? 6 * r : 1); i++) { const q = r ? polar(20, 0, r * 2.8, i * 360 / (6 * r) + 15) : [20, 0]; g.c(q[0], q[1], 0.7, {fill:'#111', w:0}); }
    TX2(g, 20, 17, p.ref || '', 2, {bold:true});
  }};

/* Montaje y bornas */
S2.d2bornesec = {n:'Borna seccionable (de cuchilla)', cat:'d2mon', pre:'', props:[{k:'num', l:'Número', d:'1', chips:[]}, {k:'abierta', l:'Cuchilla', d:'Cerrada', chips:['Cerrada', 'Abierta']}], bbf:() => [0, -29, 6.2, 29],
  draw(g, p){
    drawBorne(g, {num:p.num, col:'gris', sec:'4'});
    const w = 6.2, open = p.abierta === 'Abierta';
    B2(g, 0.6, -10, w - 1.2, 20, '#F08A24', '#9A520E', 0.6, 0.12);
    F2(g, 1.2, open ? -9 : -3, w - 2.4, 6, '#B85F10', 0.4);
    TX2(g, w / 2, 7, open ? 'O' : 'I', 1.6, {bold:true, c:K2.white});
  }};
S2.d2bornefus = {n:'Borna portafusibles (5×20)', cat:'d2mon', pre:'F', props:[{k:'num', l:'Número', d:'F1', chips:[]}, {k:'In', l:'Fusible', u:'A', d:'2', chips:['0,5', '1', '2', '4', '6,3']}], bbf:() => [0, -40, 8.2, 40],
  draw(g, p){
    const w = 8.2;
    B2(g, 0, -40, w, 80, '#3A3C3F', K2.black, 0.6, 0.2); F2(g, 0.3, -39.5, 0.6, 79, '#55585D', 0.2);
    [-1, 1].forEach(s => { B2(g, w * 0.12, s * 32 - w * 0.4, w * 0.76, w * 0.8, K2.recess, K2.line, 0.3, 0.08); screw2(g, w / 2, s * 32, w * 0.31, true); t2(w / 2, s * 32); });
    B2(g, 0.6, -20, w - 1.2, 34, '#1F2124', K2.black, 1, 0.15); F2(g, 1.4, -18, w - 2.8, 3, '#55585D', 0.6);
    B2(g, 2, -12, w - 4, 14, '#EEE9DA', K2.line, 0.5, 0.1); F2(g, 2.4, -11.6, w - 4.8, 2.4, K2.steel, 0.3); F2(g, 2.4, -0.4, w - 4.8, 2.4, K2.steel, 0.3);
    led2(g, w / 2, 7, 0.9, K2.red, false);
    B2(g, w * 0.1, 18, w * 0.8, 8, K2.white, K2.mid, 0.3, 0.08); TX2(g, w / 2, 22, String(p.num || ''), 2, {bold:true});
    TX2(g, w / 2, -25, inA(p.In), 1.3, {bold:true, c:K2.white});
  }};
S2.d2embarrado = {n:'Embarrado de cobre (L1-L2-L3-N)', cat:'d2mon', pre:'', layer:-1, props:[P2_L(300, ['150', '200', '300', '400', '600']), {k:'n', l:'Barras', d:'4', chips:['2', '3', '4', '5']}], bbf:p => [0, -30, clamp2(+(p.L || 300) || 300, 60, 2000), 30],
  draw(g, p){
    const L = clamp2(+(p.L || 300) || 300, 60, 2000), n = clamp2(+(p.n || 4) || 4, 2, 5);
    const names = n === 2 ? ['L', 'N'] : n === 3 ? ['L1', 'L2', 'L3'] : n === 4 ? ['L1', 'L2', 'L3', 'N'] : ['L1', 'L2', 'L3', 'N', 'PE'];
    const cols = {L:K2.brown, L1:K2.brown, L2:'#2B2B2B', L3:'#8C9196', N:K2.blue, PE:K2.pe};
    [0, L - 14].forEach(x => { B2(g, x, -30, 14, 60, '#C9302C', '#7A1715', 2, 0.2); F2(g, x + 1.5, -28, 2.4, 56, '#E06560', 1); });
    const gap = 52 / n;
    names.forEach((s, i) => {
      const y = -26 + i * gap + gap / 2 - 3;
      B2(g, 6, y, L - 12, 6, K2.copper, '#7A4A1E', 0.6, 0.18); F2(g, 7, y + 0.6, L - 14, 1.4, K2.copperL, 0.4);
      F2(g, 16, y + 1, 6, 4, cols[s], 0.4); TX2(g, 19, y + 3, s, 1.8, {bold:true, c:K2.white});
      for (let x = 34; x < L - 20; x += 25) { g.c(x, y + 3, 1.6, {fill:K2.recessD, c:'#7A4A1E', w:0.1}); t2(x, y + 3, 'n'); }
    });
  }};

/* Enchufes e interruptores (mecanismos vistos de frente) */
S2.d2schuko2 = {n:'Base doble Schuko (frontal)', cat:'d2mec', pre:'', props:[], bbf:() => [0, -40, 151, 40],
  draw(g){
    B2(g, 0, -40, 151, 80, '#F7F7F4', '#A0A29C', 8, 0.22); F2(g, 6, -38.8, 139, 2.4, K2.white, 1.2);
    [0, 71].forEach(dx => {
      const cx = dx + 40;
      B2(g, dx + 11, -29, 58, 58, '#F1F1EE', '#C4C5C0', 4, 0.14);
      g.c(cx, 0, 20, {fill:'#E1E1DC', c:'#9EA09A', w:0.2}); g.c(cx, 0, 17.6, {fill:'#C6C6C0', c:'#8C8E88', w:0.12});
      g.c(cx - 9.5, 0, 2.6, {fill:K2.recessD, c:K2.line, w:0.12}); g.c(cx + 9.5, 0, 2.6, {fill:K2.recessD, c:K2.line, w:0.12});
      B2(g, cx - 3.4, -17.8, 6.8, 3.2, K2.steelD, K2.line, 0.5, 0.12); B2(g, cx - 3.4, 14.6, 6.8, 3.2, K2.steelD, K2.line, 0.5, 0.12);
    });
    TX2(g, 75.5, 34, '2 × 16 A 250 V~', 1.8, {c:K2.mid});
  }};
S2.d2usb = {n:'Toma de carga USB (A + C)', cat:'d2mec', pre:'', props:[{k:'w', l:'Potencia', u:'W', d:'20', chips:['12', '20', '30', '65']}], bbf:() => [0, -40, 80, 40],
  draw(g, p){
    plate2(g, 80);
    B2(g, 22, -9, 15, 7, '#1C1D1F', K2.black, 0.6, 0.15); F2(g, 24, -7, 11, 2.2, '#E8E8E4', 0.2); TX2(g, 29.5, 2.2, 'USB-A', 1.8, {bold:true, c:K2.mid});
    B2(g, 45, -8.4, 13, 5, '#1C1D1F', K2.black, 2.5, 0.15); F2(g, 47, -6.6, 9, 1.4, '#C9CCD0', 0.6); TX2(g, 51.5, 2.2, 'USB-C', 1.8, {bold:true, c:K2.mid});
    led2(g, 40, 10, 0.9, K2.blueL); TX2(g, 40, 17, un(p.w || '20', 'W') + '  ·  5 V', 1.8, {c:K2.mid});
  }};
S2.d2rj45 = {n:'Toma de datos RJ45 (doble)', cat:'d2mec', pre:'', props:[{k:'cat', l:'Categoría', d:'Cat. 6', chips:['Cat. 5e', 'Cat. 6', 'Cat. 6A']}], bbf:() => [0, -40, 80, 40],
  draw(g, p){
    plate2(g, 80);
    [24, 56].forEach((cx, i) => {
      B2(g, cx - 8, -9, 16, 15, '#1C1D1F', K2.black, 0.8, 0.15); B2(g, cx - 5.4, -6.4, 10.8, 9.4, '#0B0B0C', '#000', 0.3, 0.1);
      F2(g, cx - 2, 3, 4, 2, '#0B0B0C', 0.2);
      for (let k = 0; k < 8; k++) F2(g, cx - 4.2 + k * 1.14, -6, 0.6, 2.2, '#C7A23A');
      TX2(g, cx, 11, String(i + 1), 2, {bold:true, c:K2.mid});
    });
    TX2(g, 40, 18, p.cat || 'Cat. 6', 2, {c:K2.mid});
  }};
S2.d2tvsat = {n:'Toma de TV y satélite (R-TV-SAT)', cat:'d2mec', pre:'', props:[], bbf:() => [0, -40, 80, 40],
  draw(g){
    plate2(g, 80);
    [[24, 'TV'], [40, 'R'], [56, 'SAT']].forEach(([cx, s]) => {
      g.c(cx, -3, 4.6, {fill:'#D6D7D2', c:K2.mid, w:0.15});
      if (s === 'SAT') { g.c(cx, -3, 3, {fill:K2.steel, c:K2.line, w:0.12}); g.c(cx, -3, 0.6, {fill:K2.line, w:0}); }
      else if (s === 'TV') { g.c(cx, -3, 3, {fill:K2.white, c:K2.line, w:0.12}); g.c(cx, -3, 1.1, {fill:K2.line, w:0}); }
      else { g.c(cx, -3, 3, {fill:K2.recessD, c:K2.line, w:0.12}); g.c(cx, -3, 0.6, {fill:K2.steelL, w:0}); }
      TX2(g, cx, 6, s, 2, {bold:true, c:K2.mid});
    });
  }};
S2.d2pulstimbre = {n:'Pulsador de timbre (frontal)', cat:'d2mec', pre:'', props:[], bbf:() => [0, -40, 80, 40],
  draw(g){
    plate2(g, 80);
    B2(g, 14, -26, 52, 52, '#FBFBF9', '#A9ABA5', 2, 0.18); F2(g, 15, -25, 50, 2, K2.white, 1);
    const cx = 40, cy = -2;
    g.p([[cx - 6, cy + 5], [cx - 5, cy - 2], [cx - 3.4, cy - 5.6], [cx, cy - 7], [cx + 3.4, cy - 5.6], [cx + 5, cy - 2], [cx + 6, cy + 5]], {close:true, fill:'none', c:K2.mid, w:0.5});
    L2(g, cx - 7.4, cy + 5, cx + 7.4, cy + 5, K2.mid, 0.5); g.c(cx, cy + 7, 1.2, {fill:K2.mid, w:0}); L2(g, cx, cy - 7, cx, cy - 8.6, K2.mid, 0.5);
    F2(g, cx - 2.6, -21, 5.2, 1.6, '#FF8A3D', 0.6);
  }};
S2.d2regul = {n:'Regulador de luz giratorio (frontal)', cat:'d2mec', pre:'', props:[], bbf:() => [0, -40, 80, 40],
  draw(g){
    plate2(g, 80);
    g.c(40, 0, 16, {fill:'#EDEDEA', c:'#A9ABA5', w:0.2}); g.c(40, 0, 13, {fill:'#FBFBF9', c:'#C4C5C0', w:0.15});
    for (let i = 0; i < 24; i++) { const a = i * 15, q = polar(40, 0, 12.4, a), r = polar(40, 0, 13, a); L2(g, q[0], q[1], r[0], r[1], '#C4C5C0', 0.15); }
    const m = polar(40, 0, 9.4, -60); g.c(m[0], m[1], 1, {fill:'#FF8A3D', w:0});
    TX2(g, 40, 26, 'LED 5-150 W', 1.8, {c:K2.mid});
  }};

/* Fotovoltaica y recarga */
S2.d2seccdc = {n:'Seccionador fotovoltaico DC (1000 V)', cat:'d2fv', pre:'Q', props:[P_REF('Q1'), P_IN('32', ['16', '25', '32', '40', '63']), P2_EST], bbf:() => [0, -45, 2 * MOD, 47.5],
  draw(g, p){
    const on = p.estado !== 'OFF', W = dinBody(g, 2, {top:['+', '−'], bot:['+', '−'], noComb:true}); tag2(g, 0, W, p.ref);
    g.c(W / 2, -4.6, 9.4, {fill:'#FFD200', c:K2.line, w:0.15}); g.c(W / 2, -4.6, 7.6, {fill:'#E3BA00', w:0});
    const a = on ? 0 : -90;
    g.p(rotP(W / 2, -4.6, 18, 4.6, a), {close:true, fill:K2.red, c:K2.redD, w:0.14}); g.c(W / 2, -4.6, 2.6, {fill:K2.redD, w:0});
    TX2(g, W / 2 + 10.6, -4.6, 'I', 1.6, {bold:true}); TX2(g, W / 2, -15.2, 'O', 1.6, {bold:true});
    TX2(g, W / 2, 9.4, 'PV  ' + inA(p.In), 2.2, {bold:true}); TX2(g, W / 2, 13.2, '1000 V DC', 1.6, {bold:true, c:K2.red});
    TX2(g, W / 2, 18.6, 'DC-PV2', 1.3, {c:K2.mid});
  }};
S2.d2spddc = {n:'Protector de sobretensiones fotovoltaico DC', cat:'d2fv', pre:'', props:[P_REF('SPD'), {k:'u', l:'Ucpv', u:'V', d:'1000', chips:['600', '1000', '1500']}], bbf:() => [0, -45, 3 * MOD, 47.5],
  draw(g, p){
    const W = dinBody(g, 3, {top:['+', '−', null], bot:[null, null, 'PE']});
    for (let i = 0; i < 3; i++) {
      const x = i * MOD;
      B2(g, x + 1.4, -22, MOD - 2.8, 43.4, '#F2F2EE', K2.mid, 0.8, 0.14);
      B2(g, x + 4.4, -14.2, MOD - 8.8, 6, K2.recessD, K2.line, 0.6, 0.12); F2(g, x + 5, -13.6, MOD - 10, 4.8, K2.green, 0.4); TX2(g, x + MOD / 2, -11.2, 'OK', 1.6, {bold:true, c:K2.white});
      TX2(g, x + MOD / 2, -3.6, ['+', '−', 'PE'][i], i < 2 ? 3 : 2.4, {bold:true, c:i < 2 ? K2.red : K2.line});
      TX2(g, x + MOD / 2, 2.4, 'Tipo 2', 1.6, {bold:true, c:K2.red}); TX2(g, x + MOD / 2, 6.6, 'PV', 1.6, {bold:true});
    }
    TX2(g, W / 2, 13.6, 'Ucpv ' + un(p.u || '1000', 'V') + ' DC  ·  In 20 kA', 1.4, {c:K2.mid}); tag2(g, 0, W, p.ref);
  }};
S2.d2fusdc = {n:'Portafusibles fotovoltaico DC (10×38 gPV)', cat:'d2fv', pre:'F', props:[P_REF('F1'), {k:'In', l:'Fusible', u:'A', d:'15', chips:['10', '12', '15', '20', '25', '32']}, P2_EST], bbf:() => [0, -45, MOD, 47.5],
  draw(g, p){
    const on = p.estado !== 'OFF', dy = on ? 0 : 3;
    dinBody(g, 1, {top:['+'], bot:['+'], noComb:true});
    B2(g, 1.3, -22 + dy, MOD - 2.6, 43.4 - dy, '#2F3236', K2.black, 0.8, 0.16);
    for (let k = 0; k < 5; k++) F2(g, 3.4, -20.5 + dy + k * 1.05, MOD - 6.8, 0.45, '#4A4E53');
    B2(g, 4.2, -12.4 + dy, MOD - 8.4, 24, '#1C1D1F', K2.black, 0.8, 0.12);
    F2(g, 5.4, -10.8 + dy, MOD - 10.8, 3.6, K2.steel, 0.5); F2(g, 5.4, 6.8 + dy, MOD - 10.8, 3.6, K2.steel, 0.5);
    F2(g, 5.9, -7.2 + dy, MOD - 11.8, 14, '#F3EEE2', 0.3);
    TX2(g, MOD / 2, -2.4 + dy, 'gPV', 1.6, {bold:true}); TX2(g, MOD / 2, 0.4 + dy, inA(p.In), 1.8, {bold:true}); TX2(g, MOD / 2, 3, '10×38', 1.2);
    TX2(g, MOD / 2, 15.6 + dy, '1000 V DC', 1.2, {bold:true, c:'#FF6B5E'}); TX2(g, MOD / 2, 18.8 + dy, p.ref || '', 1.6, {bold:true, c:K2.white});
  }};
S2.d2wallbox = {n:'Cargador de vehículo eléctrico (wallbox)', cat:'d2fv', pre:'', sc0:0.25, props:[{k:'kw', l:'Potencia', u:'kW', d:'7,4', chips:['3,7', '7,4', '11', '22']}, {k:'estado', l:'Estado', d:'Cargando', chips:['Libre', 'Cargando', 'Fallo']}], bbf:() => [0, -150, 200, 150],
  draw(g, p){
    const st = p.estado || 'Cargando', ring = st === 'Fallo' ? K2.red : st === 'Libre' ? K2.green : K2.blueL;
    B2(g, 0, -150, 200, 300, '#2A2D31', K2.black, 22, 0.5); F2(g, 6, -144, 188, 8, '#3B3F44', 4);
    B2(g, 14, -132, 172, 220, '#1E2023', '#111', 14, 0.3);
    g.c(100, -40, 46, {fill:'none', c:ring, w:4}); g.c(100, -40, 38, {fill:'#15171A', c:'#2B2E32', w:0.4});
    TX2(g, 100, -50, un(p.kw || '7,4', 'kW'), 14, {bold:true, c:K2.white}); TX2(g, 100, -32, st, 8, {bold:true, c:ring});
    B2(g, 60, 40, 80, 24, '#2B2E32', '#3F4348', 4, 0.3); TX2(g, 100, 52, 'Modo 3  ·  Tipo 2', 6, {bold:true, c:'#C9CCD0'});
    B2(g, 64, 100, 72, 40, '#191B1E', K2.black, 18, 0.4); g.c(100, 120, 15, {fill:'#2B2E32', c:'#4A4E53', w:0.4});
    [[-6, -6], [6, -6], [-9, 3], [0, 4], [9, 3], [-4, 11], [4, 11]].forEach(([dx, dy]) => g.c(100 + dx, 120 + dy, 2.2, {fill:'#0D0E10', c:'#4A4E53', w:0.2}));
    TX2(g, 100, -118, 'Wallbox', 7, {bold:true, c:'#9EA3A8'});
  }};
S2.d2inversor = {n:'Inversor fotovoltaico', cat:'d2fv', pre:'', sc0:0.2, props:[{k:'kw', l:'Potencia', u:'kW', d:'5', chips:['3', '3,6', '5', '6', '8', '10']}, {k:'pv', l:'Producción', u:'kW', d:'3,2', chips:[]}], bbf:() => [0, -230, 360, 230],
  draw(g, p){
    B2(g, 0, -230, 360, 460, '#E7E9EB', '#7E8388', 20, 0.6); F2(g, 10, -222, 340, 12, K2.white, 6);
    for (let i = 0; i < 12; i++) F2(g, 30 + i * 26, -200, 14, 70, '#CED2D6', 4);
    B2(g, 90, -110, 180, 96, '#1E2023', K2.black, 8, 0.4); F2(g, 98, -102, 164, 80, '#22363F', 4);
    TX2(g, 180, -78, un(p.pv || '3,2', 'kW'), 22, {bold:true, c:'#7FE3FF'}); TX2(g, 180, -46, 'Producción FV', 9, {c:'#9AC7D6'});
    [['Red', K2.green], ['FV', K2.amber], ['Fallo', K2.red]].forEach(([s, c], i) => { led2(g, 120 + i * 60, 14, 4, c, i < 2); TX2(g, 120 + i * 60, 30, s, 8, {bold:true, c:K2.dark}); });
    TX2(g, 180, 70, 'Inversor ' + un(p.kw || '5', 'kW'), 12, {bold:true, c:K2.dark});
    B2(g, 280, 120, 54, 54, '#2B2E32', K2.black, 6, 0.4); g.p(rotP(307, 147, 40, 10, 0), {close:true, fill:K2.red, c:K2.redD, w:0.3}); TX2(g, 307, 186, 'DC', 9, {bold:true});
    [40, 80, 120, 160].forEach((x, i) => { B2(g, x - 9, 196, 18, 30, i % 2 ? '#202225' : '#2E3134', K2.black, 4, 0.3); TX2(g, x, 192, i % 2 ? '−' : '+', 9, {bold:true}); });
    B2(g, 200, 200, 44, 26, '#2E3134', K2.black, 6, 0.3); TX2(g, 222, 194, 'AC', 8, {bold:true});
  }};

/* Cualquier aparato que no tenga su dibujo 2D: una caja con su nombre y sus bornes. */
const EXT_N = p => clamp2(String((p && p.bor) == null ? 'L N' : p.bor).trim().split(/\s+/).filter(Boolean).length || 1, 1, 8);
const extW = p => Math.max(2, EXT_N(p)) * MOD;
S2.d2ext = {n:'Aparato genérico (caja con su nombre)', cat:'d2mon', pre:'', nofront:true, props:[P_REF(''), {k:'nombre', l:'Qué es', d:'Aparato', ph:'SAI, CGP, inversor…'}, {k:'txt', l:'Otra línea', d:''}, {k:'bor', l:'Bornes', d:'L N', chips:['L N', 'L1 L2 L3', 'L1 L2 L3 N']}, {k:'sal', l:'Salida', d:'Sí', chips:['Sí', 'No'], cl:['Con salida abajo', 'Sin salida']}, {k:'forma', l:'Forma', d:'Modular', chips:['Modular', 'Caja']}], bbf:p => [0, -45, extW(p), 47.5],
  draw(g, p){
    const W = extW(p), b = String(p.bor == null ? 'L N' : p.bor).trim().split(/\s+/).filter(Boolean).slice(0, 8), n = W / MOD, caja = p.forma === 'Caja';
    const L = b.concat(Array(Math.max(0, n - b.length)).fill(null)), sal = p.sal !== 'No';
    if (caja) {
      B2(g, 0, -45, W, 90, K2.ral7035, K2.line, 3, 0.3); F2(g, 1.4, -43.8, W - 2.8, 1.6, K2.white, 0.8);
      L.forEach((s, i) => { if (s == null) return; const x = i * MOD + 9; bay2(g, x, -35.5, 8.6, 8.6); lab2(g, x + 5.6, -29.1, s, 1.9, {bold:true}); if (sal) { bay2(g, x, 35.5, 8.6, 8.6); lab2(g, x + 5.6, 29.1, s, 1.9, {bold:true}); } });
      [[3.4, -24], [W - 3.4, -24], [3.4, 24], [W - 3.4, 24]].forEach(([x, y]) => screw2(g, x, y, 1.5, true));
    } else dinBody(g, n, {top:L, bot:sal ? L : [], noComb:true});
    B2(g, 2.4, -20, W - 4.8, 40, K2.white, K2.mid, 1, 0.14);
    const fit = (s, y, size, o) => { s = String(s || '').trim(); if (!s) return; const w = textW(s, size, !!(o && o.bold)), mx = W - 7.6; TX2(g, W / 2, y, s, w > mx ? Math.max(1.1, size * mx / w) : size, o); };
    const pal = String(p.nombre || 'Aparato').trim().split(/\s+/), rg = []; pal.forEach(w => { const c = rg.length ? rg[rg.length - 1] + ' ' + w : w; if (rg.length && textW(c, 3, true) <= W - 8) rg[rg.length - 1] = c; else rg.push(w); });
    const R3 = rg.length > 4 ? rg.slice(0, 3).concat([rg.slice(3).join(' ')]) : rg;
    if (p.ref) fit(p.ref, -15.6, 2.8, {bold:true, c:K2.blue});
    R3.forEach((s, i) => fit(s, (p.txt ? -2 : 1) + (i - (R3.length - 1) / 2) * 4, 3, {bold:true}));
    if (p.txt) fit(p.txt, 13.6, 2, {c:K2.mid});
  }};

const CATS2D = [
  {k:'d2prot', n:'Protección'},
  {k:'d2man', n:'Maniobra y automatismos'},
  {k:'d2ali', n:'Alimentación y control'},
  {k:'d2med', n:'Medida'},
  {k:'d2pan', n:'Pulsadores y pilotos de panel'},
  {k:'d2mon', n:'Montaje, bornas y cuadros'},
  {k:'d2mec', n:'Enchufes e interruptores'},
  {k:'d2fv', n:'Fotovoltaica y recarga'}
];
/* Se añaden a la biblioteca general marcados como 2D: no tienen bornes ni etiqueta aparte. */
const P2_VISTA = {k:'vista', l:'Vista', d:'Completa', chips:['Completa', 'Frontal (con tapa)'], cl:['Completa', 'Solo frontal']};
Object.keys(S2).forEach(k => {
  const d = S2[k];
  d.d2 = true; d.kind = 'd2'; d.t = []; d.sc0 = d.sc0 || 0.5;
  const b0 = d.bbf({});
  /* Los modulares (90 mm de alto) se pueden ver enteros o solo su frontal de 45 mm, como asoma por la tapa. */
  if (b0[1] === -45 && b0[3] === 47.5 && !d.nofront) {
    d.din = true; d.props = d.props.concat([P2_VISTA]);
    const bb = d.bbf, dr = d.draw;
    d.bbf = p => { const b = bb(p); return isFront(p) ? [b[0], -22.5, b[2], 22.5] : b; };
    d.draw = function(g, p){ FRONT = isFront(p); try { dr.call(this, g, p); } finally { FRONT = false; } };
  }
  d.bb = d.bbf((d.props || []).reduce((o, f) => (o[f.k] = f.d == null ? '' : f.d, o), {}));
  d.tf = p => terms2d(k, d, p);
  SYM[k] = d;
});
/* Bornes de un aparato 2D con sus datos: se dibuja sin pintar nada y se guardan las posiciones de sus tornillos. */
const T2PEN = {l(){}, p(){}, r(){}, c(){}, e(){}, a(){}, t(){}};
const T2CACHE = new Map();
function terms2d(k, d, p){
  let key; try { key = k + '|' + JSON.stringify(p || {}); } catch (e) { key = k; }
  let t = T2CACHE.get(key);
  if (!t) {
    const prev = T2REC; T2REC = [];
    try { d.draw(T2PEN, p || {}); } catch (e) { T2REC = []; }
    const seen = new Set();
    t = T2REC.filter(q => { const s = q[0] + ',' + q[1]; if (seen.has(s)) return false; seen.add(s); return true; });
    T2REC = prev;
    if (T2CACHE.size > 800) T2CACHE.clear();
    T2CACHE.set(key, t);
  }
  return t;
}

