/* ---------- Cables y conexiones ---------- */
function csMang(k, hilos){
  const xs = csPoles(hilos), last = xs[xs.length - 1];
  csAdd(k, {n:'Manguera ' + hilos + ' hilos', cat:'csCab', kind:'cond', conn:() => csPairs(hilos), pre:'W', o:csOrigin(hilos), t:csPoleT(hilos, 12, xs.map((_, i) => [String(i + 1), String(i + 1)])), bb:[-2.5, 0, last + 3, 12],
    draw(cp){ xs.forEach(x => cp.l(x, 0, x, 12)); cp.e(last / 2, 6, last / 2 + 2.2, 1.3); }});
}
[2, 3, 4, 5].forEach(h => csMang('csMang' + h, h));
csAdd('csRegQ', {n:'Regleta cuadrada', cat:'csCab', kind:'cond', pre:'X', noB:true, noTn:true, o:[0, 6], t:[[0, 0, 'n', ''], [0, 12, 's', '']], bb:[-2, 0, 2, 12],
  props:[P_REF(''), {k:'num', l:'Número', d:'1', chips:['1','2','3','4','5','6']}],
  draw(cp, p){ cp.l(0, 0, 0, 3.5); cp.r(-1.8, 3.5, 3.6, 5); cp.t(0, 6, p.num == null ? '1' : p.num, {size:2.4}); cp.l(0, 8.5, 0, 12); }});
function csRegR(k, n, cnt){
  const xs = csPoles(cnt), last = xs[xs.length - 1];
  csAdd(k, {n, cat:'csCab', kind:'cond', conn:() => csPairs(cnt), pre:'X', noB:true, noTn:true, o:csOrigin(cnt), t:csPoleT(cnt, 12), bb:[-2.5, 0, last + 2, 12],
    props:[P_REF(''), {k:'num', l:'Primer número', d:'1', chips:['1','2','3','4','5']}],
    draw(cp, p){
      const n0 = parseInt(p.num, 10);
      xs.forEach((x, i) => { cp.l(x, 0, x, 5); cp.c(x, 6, 1); cp.l(x, 7, x, 12); cp.t(x - 1.3, 3.8, isFinite(n0) ? String(n0 + i) : String(p.num || ''), {size:2.2, anchor:'end'}); });
    }});
}
csRegR('csReg1', 'Regleta redonda', 1);
csRegR('csReg2', 'Regleta redonda 2', 2);
csRegR('csReg3', 'Regleta redonda 3', 3);
csRegR('csReg4', 'Regleta redonda 4', 4);
const P_LINK = {k:'txt', l:'Enlace', d:'1', chips:['1','2','3','A','B']};
csAdd('csConS', {n:'Conector salida', cat:'csCab', kind:'cond', rem:true, pre:'', noB:true, noTn:true, o:[0, 0], t:[[0, 0, 'n', '']], bb:[-2.2, 0, 2.2, 9],
  props:[P_LINK, {k:'dest', l:'Destino', d:'', ph:'Hoja 2'}], lines:p => [[p.dest, 1]],
  draw(cp, p){ cp.l(0, 0, 0, 3); cp.p([[-2, 3], [2, 3], [2, 6.5], [0, 8.5], [-2, 6.5]], {close:true}); cp.t(0, 5.3, p.txt || '', {size:2, bold:true}); }});
csAdd('csConE', {n:'Conector entrada', cat:'csCab', kind:'cond', rem:true, pre:'', noB:true, noTn:true, o:[0, 9], t:[[0, 9, 's', '']], bb:[-2.2, 0, 2.2, 9],
  props:[P_LINK, {k:'dest', l:'Viene de', d:'', ph:'Hoja 1'}], lines:p => [[p.dest, 1]],
  draw(cp, p){ cp.p([[-2, 0], [2, 0], [2, 3.5], [0, 5.5], [-2, 3.5]], {close:true}); cp.t(0, 2.3, p.txt || '', {size:2, bold:true}); cp.l(0, 5.5, 0, 9); }});

CATS.push(
  {k:'csAli', n:'CADe · Alimentaciones'},
  {k:'csFus', n:'CADe · Fusibles y seccionadores'},
  {k:'csProt', n:'CADe · Automáticos y disyuntores'},
  {k:'csCont', n:'CADe · Contactores e interruptores'},
  {k:'csMot', n:'CADe · Motores'},
  {k:'csPot', n:'CADe · Potencia'},
  {k:'csCto', n:'CADe · Contactos'},
  {k:'csMan', n:'CADe · Mandos'},
  {k:'csSen', n:'CADe · Sensores'},
  {k:'csBob', n:'CADe · Bobinas y señalización'},
  {k:'csCab', n:'CADe · Cables y conexiones'}
);

