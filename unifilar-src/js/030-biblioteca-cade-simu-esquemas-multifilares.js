/* ===================== Biblioteca CADe SIMU (esquemas multifilares) =====================
   Los símbolos de las librerías eléctricas de CADe SIMU 4, dibujados como allí: una raya por cada hilo
   (I = 1 polo, II = 2, III = 3, IIII = 4, N = neutro), los polos cada 6 unidades de CADe y los bornes a 12.
   Aquí 1 unidad de CADe = 5/3 mm: los polos quedan cada 10 mm y los bornes a 20 mm, sobre la rejilla de 5 mm.
   Cada símbolo se dibuja en unidades de CADe (cPen) y se guarda en mm, igual que los demás.
   Son nuevos y van en sus propios grupos «CADe · …»: no cambian ninguno de los símbolos de antes.
   El nombre se ve a la izquierda con su guion, como en CADe («-KM1»), y los bornes junto a cada hilo.
   En la simulación: los contactos siguen a la bobina con su misma referencia (sin el guion), los pulsadores
   funcionan mientras los mantienes pulsados y lo demás se abre y se cierra tocándolo. */
const CU = 5 / 3;
const CTN = 2.3;
const CTH = {w:0.25};
const CDL = {w:0.25, dash:[0.9, 0.7]};
const dashRef = s => { s = String(s == null ? '' : s).trim(); return !s ? '' : s[0] === '-' ? s : '-' + s; };
const cr3 = v => Math.round(v * 1000) / 1000;
const csPoles = n => Array.from({length:n}, (_, i) => i * 6);
function cPen(g, o){
  const X = x => (x - o[0]) * CU, Y = y => (y - o[1]) * CU;
  return {
    l: (x1, y1, x2, y2, s) => g.l(X(x1), Y(y1), X(x2), Y(y2), s),
    p: (pts, s) => g.p(pts.map(q => [X(q[0]), Y(q[1])]), s),
    r: (x, y, w, h, s) => g.r(X(x), Y(y), w * CU, h * CU, s),
    c: (x, y, r, s) => g.c(X(x), Y(y), r * CU, s),
    e: (x, y, rx, ry, s) => g.e(X(x), Y(y), rx * CU, ry * CU, s),
    a: (x, y, r, a0, a1, s) => g.a(X(x), Y(y), r * CU, a0, a1, s),
    t: (x, y, txt, s) => g.t(X(x), Y(y), txt, s)
  };
}
/* Nombres de los bornes: los que escribas en «Bornes» (separados por espacios), en el orden de CADe
   (primero los de arriba y luego los de abajo). Si borras el campo, no se ven. */
function csNames(p, def){
  if (p && p.b === '') return def.map(() => '');
  const v = String((p && p.b) == null ? '' : p.b).trim();
  if (!v) return def;
  const a = v.split(/\s+/);
  return def.map((x, i) => a[i] != null ? a[i] : x);
}
const P_FN = {k:'fn', l:'Función', d:'', ph:'Marcha'};
const P_BOR = names => ({k:'b', l:'Bornes', d:names.join(' '), ph:names.join(' ')});
/* d.o: punto de CADe que cae en el origen del símbolo. d.t: [x, y, lado, nombre, [x, y del nombre], ancla] en unidades de CADe.
   d.bb: [x0, y0, x1, y1] en unidades de CADe. */
function csAdd(k, d){
  const o = d.o || [0, 6];
  const names = d.t.map(t => t[3] == null ? '' : String(t[3]));
  const T = d.t.map(t => [cr3((t[0] - o[0]) * CU), cr3((t[1] - o[1]) * CU), t[2]]);
  const bb = [(d.bb[0] - o[0]) * CU, (d.bb[1] - o[1]) * CU, (d.bb[2] - o[0]) * CU, (d.bb[3] - o[1]) * CU].map(cr3);
  const props = (d.props || [P_REF(d.ref0 || '')]).concat(d.noFn ? [] : [P_FN]).concat(d.noB || !names.some(Boolean) ? [] : [P_BOR(names)]);
  const def = Object.assign({}, d, {
    cs:true, t:T, bb, props, lside:-1, tn:names,
    lines: d.lines || (p => [[dashRef(p.ref), 1], [p.fn]]),
    draw(g, p, c){
      p = p || {}; c = c || {};
      const cp = cPen(g, o), nm = csNames(p, names);
      d.draw(cp, p, c, nm);
      if (d.noTn) return;
      d.t.forEach((t, i) => {
        const s = nm[i]; if (!s) return;
        const pos = t[4] || (t[2] === 's' ? [t[0] + 0.8, t[1] - 1.6] : t[2] === 'n' ? [t[0] + 0.8, t[1] + 1.6] : [t[0], t[1] - 1.6]);
        cp.t(pos[0], pos[1], s, {size:CTN, anchor:t[5] || 'start'});
      });
    }
  });
  ['o', 'ref0', 'noFn', 'noB', 'noTn'].forEach(x => delete def[x]);
  SYM[k] = def;
}
const roman = n => ['', 'I', 'II', 'III', 'IIII'][n] || String(n);
/* Bornes de n polos: arriba 1, 3, 5, 7 y abajo 2, 4, 6, 8 (como CADe) */
const csPoleT = (n, yb, names) => {
  const xs = csPoles(n), nm = names || xs.map((_, i) => [String(2 * i + 1), String(2 * i + 2)]);
  return xs.map((x, i) => [x, 0, 'n', nm[i][0]]).concat(xs.map((x, i) => [x, yb, 's', nm[i][1]]));
};
const csPairs = n => Array.from({length:n}, (_, i) => [i, n + i]);
const csOrigin = n => [(n - 1) * 3, 6];

/* ---------- Piezas (en unidades de CADe; bornes en y = 0 y y = 12) ---------- */
function kNO(cp, x, on){ cp.l(x, 0, x, 3); cp.l(x, 9, on ? x : x - 3, 3); cp.l(x, 9, x, 12); }
function kNC(cp, x, open){ cp.l(x, 0, x, 3.5); cp.l(x, 3.5, x + 2.75, 3.5); cp.l(x, 9, open ? x - 1.6 : x + 2.5, 3.5); cp.l(x, 9, x, 12); }
function kCO(cp, x, act){ cp.l(x + 3, 0, x + 3, 3.25); cp.l(x + 3, 3.25, act ? x + 5 : x + 1, 8.25); cp.l(x, 8.25, x + 1.25, 8.25); cp.l(x, 8.25, x, 12); cp.l(x + 6, 8.25, x + 4.75, 8.25); cp.l(x + 6, 8.25, x + 6, 12); }
/* Accionamientos a la izquierda del primer polo (x): devuelven dónde empieza el enlace mecánico */
const CACT = {
  push(cp, x){ cp.l(x - 6, 4.5, x - 6, 7.5, CTH); cp.l(x - 6, 4.5, x - 5, 4.5, CTH); cp.l(x - 6, 7.5, x - 5, 7.5, CTH); cp.l(x - 6, 6, x - 4.25, 6, CTH); return x - 4.25; },
  seta(cp, x){ cp.a(x - 6.25, 6, 1.75, 90, 270, CTH); cp.l(x - 6.25, 4.25, x - 6.25, 7.75, CTH); cp.l(x - 6.25, 6, x - 4.25, 6, CTH); return x - 4.25; },
  giro(cp, x){ cp.l(x - 6, 4.5, x - 6, 7.5, CTH); cp.l(x - 6, 4.5, x - 5, 4.5, CTH); cp.l(x - 6, 7.5, x - 7, 7.5, CTH); cp.l(x - 6, 6, x - 4.25, 6, CTH); return x - 4.25; },
  fc(cp, x){ cp.c(x - 6.5, 6, 1.25, CTH); cp.c(x - 6.5, 6, 0.35, {fill:'#000', w:0}); cp.l(x - 5.25, 6, x - 4.25, 6, CTH); return x - 4.25; },
  term(cp, x){ cp.p([[x - 10, 6], [x - 9, 6], [x - 9, 4.6], [x - 7.4, 4.6], [x - 7.4, 6], [x - 4.25, 6]], CTH); return x - 4.25; },
  ton(cp, x){ cp.a(x - 5.5, 6, 1.5, 90, 270, CTH); cp.l(x - 7, 6, x - 4.25, 6, CTH); return x - 4.25; },
  toff(cp, x){ cp.a(x - 7, 6, 1.5, -90, 90, CTH); cp.l(x - 7, 6, x - 4.25, 6, CTH); return x - 4.25; },
  tonoff(cp, x){ cp.c(x - 6.25, 6, 1.5, CTH); cp.l(x - 7.75, 6, x - 4.25, 6, CTH); return x - 4.25; },
  man(cp, x){ cp.l(x - 5, 4.5, x - 5, 7.5, CTH); cp.l(x - 5, 6, x - 4.25, 6, CTH); return x - 4.25; }
};
const CACT_W = {push:6.5, seta:8.5, giro:7.5, fc:8, term:10.5, ton:7.5, toff:7.5, tonoff:8.5, man:5.5};
const csLink = (cp, x0, x1) => { if (x1 > x0 + 0.2) cp.l(x0, 6, x1, 6, CDL); };

/* ---------- Alimentaciones ---------- */
function csFeed(k, n, letters, src, extra){
  const xs = csPoles(letters.length);
  csAdd(k, Object.assign({n, cat:'csAli', kind:'source', src, pre:'X', noTn:true, noB:true,
    o:[(letters.length - 1) * 3, 0], t:xs.map((x, i) => [x, 0, 's', letters[i]]), bb:[-1.6, -7.2, xs[xs.length - 1] + 1.6, 0],
    props:[P_REF(''), {k:'txt', l:'Letras', d:letters.join(' '), ph:letters.join(' ')}],
    draw(cp, p, c){
      const t = String(p.txt == null ? letters.join(' ') : p.txt).trim().split(/\s+/);
      xs.forEach((x, i) => { cp.c(x, -3, 1, CTH); cp.l(x, -2, x, 0); const s = t[i] != null ? t[i] : letters[i]; if (s) cp.t(x, -5.6, s, {size:2.4}); });
    }}, extra || {}));
}
csFeed('csL', 'Alimentación L', ['L'], [0]);
csFeed('csN', 'Alimentación N', ['N'], []);
csFeed('csPE', 'Alimentación PE', ['PE'], []);
csFeed('csLN', 'Alimentación L N', ['L', 'N'], [0]);
csFeed('csLNPE', 'Alimentación L N PE', ['L', 'N', 'PE'], [0]);
csFeed('csL3', 'Alimentación L1 L2 L3', ['L1', 'L2', 'L3'], [0, 1, 2]);
csFeed('csL3PE', 'Alimentación L1 L2 L3 PE', ['L1', 'L2', 'L3', 'PE'], [0, 1, 2]);
csFeed('csL3N', 'Alimentación L1 L2 L3 N', ['L1', 'L2', 'L3', 'N'], [0, 1, 2]);
csFeed('csL3NPE', 'Alimentación L1 L2 L3 N PE', ['L1', 'L2', 'L3', 'N', 'PE'], [0, 1, 2]);
csFeed('csDCp', 'Alimentación +', ['+'], [0]);
csFeed('csDCm', 'Alimentación −', ['−'], []);
csFeed('csDC', 'Alimentación + −', ['+', '−'], [0]);
csAdd('csTierra', {n:'Tierra', cat:'csAli', kind:'earth', pre:'', noB:true, noTn:true, o:[0, 0], t:[[0, 0, 'n', '']], bb:[-3.2, 0, 3.2, 8],
  props:[P_REF('')],
  draw(cp){ cp.l(0, 0, 0, 4.5); cp.l(-3, 4.5, 3, 4.5); cp.l(-2, 5.9, 2, 5.9); cp.l(-1, 7.3, 1, 7.3); }});
function csTrafo(k, n, cols, names){
  const xs = csPoles(cols), last = xs[xs.length - 1];
  csAdd(k, {n, cat:'csAli', kind:'cond', conn:() => csPairs(cols), pre:'T', o:csOrigin(cols), t:csPoleT(cols, 12, names), bb:[-1.5, 0, last + 3, 12],
    draw(cp){
      xs.forEach(x => { cp.l(x, 0, x, 3); cp.l(x, 9, x, 12); });
      cp.r(-0.75, 3, last + 1.5, 1.9, {fill:'#000', w:0.2}); cp.r(-0.75, 7.1, last + 1.5, 1.9, {fill:'#000', w:0.2});
      [5.45, 6, 6.55].forEach(y => cp.l(-0.75, y, last + 0.75, y, CTH));
    }});
}
csTrafo('csTrafo', 'Transformador', 2, [['1', '3'], ['2', '4']]);
csTrafo('csTrafo3', 'Transformador trifásico', 3, [['1U', '2U'], ['1V', '2V'], ['1W', '2W']]);
csAdd('csDiodo', {n:'Diodo rectificador', cat:'csAli', kind:'cond', pre:'V', o:[0, 6], t:[[0, 0, 'n', '+'], [0, 12, 's', '−']], bb:[-1.8, 0, 3, 12],
  draw(cp){ cp.l(0, 0, 0, 4.6); cp.p([[-1.6, 4.6], [1.6, 4.6], [0, 7.2]], {close:true, fill:'#000', w:0.2}); cp.l(-1.6, 7.2, 1.6, 7.2); cp.l(0, 7.2, 0, 12); }});
csAdd('csPuente', {n:'Rectificador (puente)', cat:'csAli', kind:'cond', conn:() => [[0, 3]], pre:'V', o:[0, 6],
  t:[[0, 0, 'n', '~', [1, 1.6]], [0, 12, 's', '~', [1, 10.4]], [-6, 6, 'w', '−', [-5.6, 4.6]], [6, 6, 'e', '+', [4.6, 4.6]]], bb:[-6, 0, 6, 12],
  draw(cp){
    cp.l(0, 0, 0, 2); cp.l(0, 10, 0, 12); cp.l(-6, 6, -4, 6); cp.l(4, 6, 6, 6);
    cp.p([[0, 2], [4, 6], [0, 10], [-4, 6]], {close:true});
    cp.p([[-1, 5], [-1, 7], [0.8, 6]], {close:true, fill:'#000', w:0.2}); cp.l(0.8, 5, 0.8, 7); cp.l(-2.2, 6, 2.2, 6, CTH);
  }});
csAdd('csFuente', {n:'Fuente de alimentación', cat:'csAli', kind:'cond', conn:() => [[0, 2]], pre:'G', o:[3, 6],
  t:[[0, 0, 'n', 'L'], [6, 0, 'n', 'N'], [0, 12, 's', '+'], [6, 12, 's', '−']], bb:[-2, 0, 9, 12],
  draw(cp){
    [0, 6].forEach(x => { cp.l(x, 0, x, 3); cp.l(x, 9, x, 12); });
    cp.r(-2, 3, 10, 6); cp.l(-2, 9, 8, 3, CTH); cp.t(0.2, 4.6, '~', {size:2.6}); cp.t(5.8, 7.4, '=', {size:2.6});
  }});
csAdd('csBateria', {n:'Batería', cat:'csAli', kind:'source', src:[0], pre:'G', o:[0, 6], t:[[0, 0, 'n', '+'], [0, 12, 's', '−']], bb:[-3, 0, 3, 12],
  draw(cp){ cp.l(0, 0, 0, 5.4); cp.l(-3, 5.4, 3, 5.4); cp.l(-1.4, 6.6, 1.4, 6.6, {w:0.8}); cp.l(0, 6.6, 0, 12); }});

/* ---------- Fusibles y seccionadores ---------- */
/* neu: el último hilo es el neutro (sin fusible, con las marcas de seccionable) */
function csFuse(k, n, poles, neu){
  const xs = csPoles(poles), last = xs[xs.length - 1];
  csAdd(k, {n, cat:'csFus', kind:'cond', conn:() => csPairs(poles), pre:'F', o:csOrigin(poles), t:csPoleT(poles, 12), bb:[-1.5, 0, last + 3, 12],
    draw(cp){
      xs.forEach((x, i) => {
        cp.l(x, 0, x, 12);
        if (neu && i === poles - 1) { cp.l(x - 0.9, 4.5, x + 0.9, 4.5); cp.l(x - 0.9, 7.5, x + 0.9, 7.5); }
        else cp.r(x - 1.25, 3, 2.75, 6);
      });
    }});
}
csFuse('csFus1', 'Fusible I', 1, false);
csFuse('csFus1N', 'Fusible IN', 2, true);
csFuse('csFus2', 'Fusible II', 2, false);
csFuse('csFus3', 'Fusible III', 3, false);
csFuse('csFus3N', 'Fusible IIIN', 4, true);
/* Cuchilla con un cuerpo encima (fusible o disparo), en su posición abierta o cerrada */
function csBladeBody(cp, x, on, a, b, w, fill){
  const tx = on ? x : x - 3, ty = 3, dx = tx - x, dy = ty - 9, L = Math.hypot(dx, dy), u = [dx / L, dy / L], nr = [-u[1], u[0]];
  const P = t => [x + dx * t, 9 + dy * t];
  const p0 = P(a), p1 = P(b);
  const off = [nr[0] * w / 2, nr[1] * w / 2];
  const q = [[p0[0] - off[0], p0[1] - off[1]], [p1[0] - off[0], p1[1] - off[1]], [p1[0] + off[0], p1[1] + off[1]], [p0[0] + off[0], p0[1] + off[1]]];
  cp.p(q, {close:true, fill: fill ? '#000' : null, w: fill ? 0.15 : LW});
}
function csSecc(k, n, poles, neu){
  const xs = csPoles(poles), last = xs[xs.length - 1];
  csAdd(k, {n, cat:'csFus', kind:'switch', mode:'brk', conn: on => on ? csPairs(poles) : [], pre:'F', o:csOrigin(poles), t:csPoleT(poles, 12), bb:[-4.5, 0, last + 3, 12],
    draw(cp, p, c){
      const on = !!(c.sim && c.on);
      xs.forEach((x, i) => { kNO(cp, x, on); if (!(neu && i === poles - 1)) csBladeBody(cp, x, on, 0.2, 0.8, 1.6, false); });
      if (poles > 1) csLink(cp, on ? 0 : -1.5, last - (on ? 0 : 1.5));
    }});
}
csSecc('csSec1', 'Seccionador fusible I', 1, false);
csSecc('csSec1N', 'Seccionador fusible IN', 2, true);
csSecc('csSec2', 'Seccionador fusible II', 2, false);
csSecc('csSec3', 'Seccionador fusible III', 3, false);
csSecc('csSec3N', 'Seccionador fusible IIIN', 4, true);

/* ---------- Automáticos, diferenciales y disyuntores ---------- */
function csAuto(k, n, poles, neu){
  const xs = csPoles(poles), last = xs[xs.length - 1];
  csAdd(k, {n, cat:'csProt', kind:'switch', mode:'brk', conn: on => on ? csPairs(poles) : [], pre:'F', o:csOrigin(poles), t:csPoleT(poles, 12), bb:[-4.5, 0, last + 3, 12],
    draw(cp, p, c){
      const on = !!(c.sim && c.on);
      xs.forEach((x, i) => { kNO(cp, x, on); if (!(neu && i === poles - 1)) csBladeBody(cp, x, on, 0.6, 0.88, 1.3, true); });
      if (poles > 1) csLink(cp, on ? 0 : -1.5, last - (on ? 0 : 1.5));
    }});
}
csAuto('csAut1', 'Automático I', 1, false);
csAuto('csAut1N', 'Automático IN', 2, true);
csAuto('csAut2', 'Automático II', 2, false);
csAuto('csAut3', 'Automático III', 3, false);
csAuto('csAut3N', 'Automático IIIN', 4, true);
/* Mando manual con disparo (cuadrado con cruz), unido a las cuchillas */
function csTrip(cp, on){ cp.r(-8, 4, 4, 4); cp.l(-6, 4, -6, 8, CTH); cp.l(-8, 6, -4, 6, CTH); cp.l(-4, 6, on ? 0 : -1.5, 6, CTH); }
function csDif(k, n, poles){
  const xs = csPoles(poles), last = xs[xs.length - 1];
  csAdd(k, {n, cat:'csProt', kind:'switch', mode:'brk', conn: on => on ? csPairs(poles) : [], pre:'F', o:csOrigin(poles), t:csPoleT(poles, 18), bb:[-8.5, 0, last + 3, 18],
    draw(cp, p, c){
      const on = !!(c.sim && c.on);
      xs.forEach(x => { cp.l(x, 0, x, 3); cp.l(x, 9, on ? x : x - 3, 3); cp.l(x, 9, x, 18); });
      if (poles > 1) csLink(cp, on ? 0 : -1.5, last - (on ? 0 : 1.5));
      cp.l(-1.5, 12, last + 1.5, 12); cp.l(-1.5, 15, last + 1.5, 15); cp.a(-1.5, 13.5, 1.5, 90, 270); cp.a(last + 1.5, 13.5, 1.5, -90, 90);
      csTrip(cp, on);
      cp.l(-6, 8, -6, 13.5, CDL); cp.l(-6, 13.5, -3, 13.5, CDL);
    }});
}
csDif('csDif1N', 'Diferencial IN', 2);
csDif('csDif3N', 'Diferencial IIIN', 4);
function csDisy(k, n, poles){
  const xs = csPoles(poles), last = xs[xs.length - 1];
  csAdd(k, {n, cat:'csProt', kind:'switch', mode:'brk', conn: on => on ? csPairs(poles) : [], pre:'Q', o:csOrigin(poles), t:csPoleT(poles, 21), bb:[-8.5, 0, last + 3.2, 21],
    draw(cp, p, c){
      const on = !!(c.sim && c.on);
      xs.forEach(x => {
        cp.l(x, 0, x, 3); cp.l(x, 9, on ? x : x - 3, 3); cp.l(x, 9, x, 12);
        cp.r(x - 3, 12, 6, 6); cp.l(x - 3, 15, x + 3, 15, CTH);
        cp.p([[x, 12], [x, 12.7], [x + 1.4, 12.7], [x + 1.4, 14.3], [x, 14.3], [x, 15]]);
        cp.l(x, 15, x, 21); cp.t(x - 1.5, 16.5, 'I>', {size:1.6, bold:true});
      });
      if (poles > 1) csLink(cp, on ? 0 : -1.5, last - (on ? 0 : 1.5));
      csTrip(cp, on);
      cp.l(-6, 8, -6, 15, CDL); cp.l(-6, 15, -3, 15, CDL);
    }});
}
csDisy('csDis1', 'Disyuntor I (guardamotor)', 1);
csDisy('csDis2', 'Disyuntor II (guardamotor)', 2);
csDisy('csDis3', 'Disyuntor III (guardamotor)', 3);
csAdd('csTerm3', {n:'Relé térmico', cat:'csProt', kind:'cond', conn:() => csPairs(3), pre:'F', o:csOrigin(3), t:csPoleT(3, 12), bb:[-3.5, 0, 15, 12],
  draw(cp){
    csPoles(3).forEach(x => cp.p([[x, 0], [x, 4.25], [x - 1.75, 4.25], [x - 1.75, 7.75], [x, 7.75], [x, 12]]));
    cp.r(-3.25, 3.25, 17, 5.5);
  }});
function csLim(k, n, poles){
  const xs = csPoles(poles), last = xs[xs.length - 1], mid = last / 2;
  csAdd(k, {n, cat:'csProt', kind:'load', pre:'F', o:csOrigin(poles), t:xs.map((x, i) => [x, 0, 'n', i === poles - 1 ? 'N' : 'L' + (poles > 2 ? i + 1 : '')]).concat([[mid, 15, 's', 'PE', [mid + 0.8, 13.6]]]),
    bb:[-2.5, 0, last + 3, 15],
    draw(cp){
      cp.r(-2.5, 2.5, last + 5, 9.5, CDL);
      xs.forEach(x => {
        cp.l(x, 0, x, 4.6); cp.p([[x - 1, 4.6], [x + 1, 4.6], [x, 6.2]], {close:true, fill:'#000', w:0.15});
        cp.p([[x - 1, 8.4], [x + 1, 8.4], [x, 6.8]], {close:true, fill:'#000', w:0.15}); cp.l(x, 8.4, x, 10.5);
      });
      cp.l(0, 10.5, last, 10.5); cp.l(mid, 10.5, mid, 15);
    }});
}
csLim('csLim1N', 'Limitador de sobretensiones IN', 2);
csLim('csLim3N', 'Limitador de sobretensiones IIIN', 4);

/* ---------- Contactores e interruptores ---------- */
function csKM(k, n, poles, man){
  const xs = csPoles(poles), last = xs[xs.length - 1];
  const names = man ? null : xs.map((_, i) => [String(2 * i + 1), String(2 * i + 2)]);
  csAdd(k, {n, cat:'csCont', kind:'switch', mode: man ? 'no' : 'cno', conn: on => on ? csPairs(poles) : [], pre: man ? 'S' : '', ref0: man ? '' : 'KM1',
    o:csOrigin(poles), t:csPoleT(poles, 12, names), bb:[man ? -5.5 : -3.5, 0, last + 3, 12],
    draw(cp, p, c){
      const on = !!(c.sim && c.on);
      xs.forEach(x => kNO(cp, x, on));
      const x0 = man ? CACT.man(cp, 0) : (on ? 0 : -1.5);
      if (poles > 1 || man) csLink(cp, x0, last - (on ? 0 : 1.5));
    }});
}
[1, 2, 3, 4].forEach(n => csKM('csKM' + n, 'Contactor ' + roman(n), n, false));
[1, 2, 3, 4].forEach(n => csKM('csInt' + n, 'Interruptor ' + roman(n), n, true));

/* ---------- Motores ---------- */
const csMotorBody = (cp, c, cx, cy, r, t1, t2) => {
  cp.c(cx, cy, r, {fill: c.sim && c.live ? '#CFEFD6' : null});
  cp.t(cx, cy - 1.3, t1 || 'M', {size:4.2, bold:true}); if (t2) cp.t(cx, cy + 2.6, t2, {size:2.8});
};
const csToCircle = (cp, x, y0, cx, cy, r, down) => { const dy = Math.sqrt(Math.max(0, r * r - (x - cx) * (x - cx))); cp.l(x, y0, x, down ? cy + dy : cy - dy); };
function csMotor(k, n, o){
  const top = o.top, bot = o.bot || [], cols = Math.max(top.length, bot.length), xs = csPoles(cols), cx = (cols - 1) * 3, r = o.r || 6.5, cy = 12;
  const pe = o.pe, last = xs[xs.length - 1], R = pe ? last + 6 : last;
  const t = top.map((s, i) => [xs[i], 0, 'n', s]).concat(pe ? [[last + 6, 0, 'n', 'PE']] : []).concat(bot.map((s, i) => [xs[i], 24, 's', s]));
  csAdd(k, {n, cat:'csMot', kind:'load', pre:'M', o:[cx % 3 ? cx - cx % 3 : cx, 6], t, bb:[Math.min(-0.5, cx - r - (o.left || 0)), 0, Math.max(R + 3, cx + r + 0.5), bot.length ? 24 : cy + r + 2],
    draw(cp, p, c){
      top.forEach((_, i) => csToCircle(cp, xs[i], 0, cx, cy, r, false));
      bot.forEach((_, i) => csToCircle(cp, xs[i], 24, cx, cy, r, true));
      if (pe) { cp.l(last + 6, 0, last + 6, cy); cp.l(last + 6, cy, cx + r, cy); }
      if (o.rotor) cp.c(cx, cy, r);
      csMotorBody(cp, c, cx, cy, o.rotor ? r - 1.1 : r, o.t1, o.t2);
      if (o.mark) cp.t(cx + r * 0.75, cy - r * 0.95, o.mark, {size:2.4, bold:true});
      if (o.extra) o.extra(cp, cx, cy, r);
    }});
}
csMotor('csM3', 'Motor trifásico', {top:['U1', 'V1', 'W1'], pe:true, t2:'3~'});
csMotor('csM3YD', 'Motor trifásico YD', {top:['U1', 'V1', 'W1'], bot:['W2', 'U2', 'V2'], t2:'3~'});
csMotor('csM1', 'Motor monofásico', {top:['U1', 'U2'], pe:true, t2:'1~'});
csMotor('csMDah', 'Motor Dahlander', {top:['1U', '1V', '1W'], bot:['2U', '2V', '2W'], t2:'3~', mark:'D'});
csMotor('csM2v', 'Motor dos velocidades', {top:['1U', '1V', '1W'], bot:['2U', '2V', '2W'], t2:'3~', mark:'II'});
csMotor('csMRot', 'Motor rotor bobinado', {top:['U1', 'V1', 'W1'], bot:['K', 'L', 'M'], t2:'3~', rotor:true});
csMotor('csMcc', 'Motor cc. imán permanente', {top:['A1', 'A2'], t2:'=', extra(cp, cx, cy, r){ cp.r(cx - 1.6, cy + r + 0.6, 3.2, 0.9, {fill:'#000', w:0}); }});
csAdd('csMccI', {n:'Motor cc. excitación independiente', cat:'csMot', kind:'load', pre:'M', o:[3, 6],
  t:[[0, 0, 'n', 'A1'], [6, 0, 'n', 'A2'], [0, 24, 's', 'F1'], [6, 24, 's', 'F2']], bb:[-4, 0, 9, 24],
  draw(cp, p, c){
    csToCircle(cp, 0, 0, 3, 10, 5.5, false); csToCircle(cp, 6, 0, 3, 10, 5.5, false);
    csMotorBody(cp, c, 3, 10, 5.5, 'M', '=');
    cp.l(0, 24, 0, 20); cp.l(6, 24, 6, 20); [0.75, 2.25, 3.75, 5.25].forEach(x => cp.a(x, 20, 0.75, 180, 360));
  }});
csAdd('csM3mono', {n:'Motor trifásico como monofásico', cat:'csMot', kind:'load', pre:'M', o:[6, 6],
  t:[[0, 0, 'n', 'L'], [6, 0, 'n', 'N']], bb:[-0.5, 0, 16, 18.5],
  draw(cp, p, c){
    csToCircle(cp, 0, 0, 6, 12, 6.5, false); csToCircle(cp, 6, 0, 6, 12, 6.5, false);
    cp.l(6, 2, 12, 2); cp.l(12, 2, 12, 4.6); cp.l(10.5, 4.6, 13.5, 4.6); cp.l(10.5, 5.6, 13.5, 5.6); cp.l(12, 5.6, 12, 9.5);
    csMotorBody(cp, c, 6, 12, 6.5, 'M', '3~');
  }});

/* ---------- Potencia ---------- */
function csRes(k, n, poles){
  const xs = csPoles(poles), last = xs[xs.length - 1];
  csAdd(k, {n, cat:'csPot', kind:'cond', conn:() => csPairs(poles), pre:'R', o:csOrigin(poles), t:csPoleT(poles, 15), bb:[-1.5, 0, last + 3, 15],
    draw(cp){ xs.forEach(x => { cp.l(x, 0, x, 3); cp.r(x - 1.25, 3, 2.75, 9); cp.l(x, 12, x, 15); }); }});
}
csRes('csR1', 'Resistencia I', 1);
csRes('csR3', 'Resistencia III', 3);
csAdd('csAuto3', {n:'Autotransformador III', cat:'csPot', kind:'cond', conn:() => csPairs(3), pre:'T', o:csOrigin(3), t:csPoleT(3, 15), bb:[-1.5, 0, 15, 15],
  draw(cp){
    csPoles(3).forEach(x => {
      cp.l(x, 0, x, 3); [3.75, 5.25, 6.75, 8.25].forEach(y => cp.a(x, y, 0.75, -90, 90)); cp.l(x, 9, x, 15);
      cp.l(x - 1.6, 9.6, x + 2.2, 4.4, CTH); cp.p([[x + 2.2, 4.4], [x + 1.3, 4.7], [x + 1.9, 5.3]], {close:true, fill:'#000', w:0});
    });
  }});
function csBoxDev(k, n, ins, outs, mark, conn){
  const cols = Math.max(ins.length, outs.length), xs = csPoles(cols), last = xs[xs.length - 1];
  csAdd(k, {n, cat:'csPot', kind:'cond', conn, pre:'G', o:csOrigin(cols), t:ins.map((s, i) => [xs[i], 0, 'n', s]).concat(outs.map((s, i) => [xs[i], 12, 's', s])), bb:[-2.5, 0, last + 3, 12],
    draw(cp){ ins.forEach((_, i) => cp.l(xs[i], 0, xs[i], 3)); outs.forEach((_, i) => cp.l(xs[i], 9, xs[i], 12)); cp.r(-2.5, 3, last + 5, 6); mark(cp, last); }});
}
csBoxDev('csArr', 'Arrancador electrónico', ['1L1', '3L2', '5L3'], ['2T1', '4T2', '6T3'], (cp, L) => { cp.l(L / 2 - 4, 7.8, L / 2 + 2, 4.2, CTH); cp.l(L / 2 + 2, 4.2, L / 2 + 4, 4.2, CTH); cp.l(L / 2 - 4, 7.8, L / 2 + 4, 7.8, CTH); }, () => csPairs(3));
const csVarMark = (a, b) => (cp, L) => { cp.l(-2.5, 9, L + 2.5, 3, CTH); cp.t(1.2, 4.6, a, {size:2.4}); cp.t(L - 1.2, 7.4, b, {size:2.4}); };
csBoxDev('csVar2', 'Variador velocidad ca II', ['L', 'N'], ['U', 'V', 'W'], csVarMark('~', '3~'), () => [[0, 2], [0, 3], [0, 4]]);
csBoxDev('csVar3', 'Variador velocidad ca III', ['L1', 'L2', 'L3'], ['U', 'V', 'W'], csVarMark('3~', '3~'), () => csPairs(3));
csBoxDev('csVarCC', 'Variador velocidad cc', ['L', 'N'], ['A1', 'A2'], csVarMark('~', '='), () => [[0, 2]]);

/* ---------- Contactos (de la bobina con la misma referencia) y mandos ---------- */
/* tipo: NA, NC, NANC (NC y NA con el enlace), CO (conmutado). act: accionamiento. mode: cómo se mueve. */
function csContact(k, n, cat, tipo, act, mode, names, ref0, pre){
  const aw = act ? CACT_W[act] : 0, x0 = 0;
  let t, conn = null, right;
  if (tipo === 'NA') { t = [[0, 0, 'n', names[0]], [0, 12, 's', names[1]]]; right = 3; }
  else if (tipo === 'NC') { t = [[0, 0, 'n', names[0]], [0, 12, 's', names[1]]]; right = 3.8; }
  else if (tipo === 'NANC') { t = [[0, 0, 'n', names[0]], [6, 0, 'n', names[2]], [0, 12, 's', names[1]], [6, 12, 's', names[3]]]; conn = a => a ? [[1, 3]] : [[0, 2]]; right = 9; }
  else { t = [[3, 0, 'n', names[0]], [0, 12, 's', names[1]], [6, 12, 's', names[2]]]; conn = a => a ? [[0, 2]] : [[0, 1]]; right = 9; }
  const o = tipo === 'NA' || tipo === 'NC' ? [0, 6] : [3, 6];
  csAdd(k, {n, cat, kind:'switch', mode, conn, pre:pre || '', ref0:ref0 || '', o, t, bb:[x0 - Math.max(aw, tipo === 'NC' ? 1.8 : 3.4), 0, right, 12],
    draw(cp, p, c){
      const sim = !!c.sim, on = sim && !!c.on;
      const xa = act ? CACT[act](cp, x0) : null;
      if (tipo === 'NA') { kNO(cp, 0, on); if (xa != null) csLink(cp, xa, on ? 0 : -1.5); }
      else if (tipo === 'NC') { const open = sim && !c.on; kNC(cp, 0, open); if (xa != null) csLink(cp, xa, open ? -0.87 : 1.36); }
      else if (tipo === 'NANC') { kNC(cp, 0, on); kNO(cp, 6, on); csLink(cp, xa != null ? xa : (on ? -0.87 : 1.36), on ? 6 : 4.5); }
      else { kCO(cp, 0, on); if (xa != null) csLink(cp, xa, on ? 4.1 : 1.9); }
    }});
}
const CN = {aux:{NA:['13', '14'], NC:['11', '12'], NANC:['11', '12', '13', '14'], CO:['11', '12', '14']},
  tim:{NA:['67', '68'], NC:['55', '56'], NANC:['55', '56', '67', '68'], CO:['55', '56', '58']},
  ter:{NA:['97', '98'], NC:['95', '96'], NANC:['95', '96', '97', '98'], CO:['95', '96', '98']}};
const CTN_TXT = {NA:'NA', NC:'NC', NANC:'NA-NC', CO:'conmutado'};
['NA', 'NC', 'NANC', 'CO'].forEach(tp => {
  const m = tp === 'NC' ? 'cnc' : 'cno', mt = tp === 'NC' ? 'tnc' : 'tno';
  csContact('csCa' + tp, 'Contacto auxiliar ' + CTN_TXT[tp], 'csCto', tp, null, m, CN.aux[tp], 'KM1');
  csContact('csCtc' + tp, 'Contacto temporizado a la conexión ' + CTN_TXT[tp], 'csCto', tp, 'ton', mt, CN.tim[tp], 'KA1');
  csContact('csCtd' + tp, 'Contacto temporizado a la desconexión ' + CTN_TXT[tp], 'csCto', tp, 'toff', mt, CN.tim[tp], 'KA1');
  csContact('csCtcd' + tp, 'Contacto temporizado conexión-desconexión ' + CTN_TXT[tp], 'csCto', tp, 'tonoff', mt, CN.tim[tp], 'KA1');
});
['NA', 'NC', 'NANC', 'CO'].forEach(tp => {
  const keep = tp === 'NC' ? 'nc' : 'no';
  csContact('csPu' + tp, 'Contacto pulsador ' + CTN_TXT[tp], 'csMan', tp, 'push', tp === 'NC' ? 'pnc' : 'pno', CN.aux[tp], '', 'S');
  csContact('csSe' + tp, 'Contacto pulsador seta ' + CTN_TXT[tp], 'csMan', tp, 'seta', keep, CN.aux[tp], '', 'S');
  csContact('csIn' + tp, 'Contacto interruptor ' + CTN_TXT[tp], 'csMan', tp, 'giro', keep, CN.aux[tp], '', 'S');
  csContact('csFc' + tp, 'Contacto final de carrera ' + CTN_TXT[tp], 'csMan', tp, 'fc', keep, CN.aux[tp], '', 'S');
  csContact('csTe' + tp, 'Contacto del relé térmico ' + CTN_TXT[tp], 'csMan', tp, 'term', keep, CN.ter[tp], '', 'F');
});

/* ---------- Sensores (detectores de 2 hilos y de 3 hilos PNP / NPN) ---------- */
const CSEN = {
  ind:{n:'inductivo', mark(cp, x){ cp.r(x - 0.45, 4.3, 0.9, 3.4, {fill:'#000', w:0}); }, rh:true},
  cap:{n:'capacitivo', mark(cp, x){ cp.l(x, 4.2, x, 7.8, CTH); cp.l(x - 0.9, 5.5, x + 0.9, 5.5); cp.l(x - 0.9, 6.5, x + 0.9, 6.5); }, rh:true},
  mag:{n:'magnético', mark(cp, x){ cp.p([[x - 0.8, 4.6], [x + 0.6, 4.6], [x + 0.6, 7.4], [x - 0.8, 7.4]]); }, rh:true},
  bar:{n:'barrera foto. receptor', name:'Barrera foto. receptor', mark(cp, x){ cp.t(x + 1, 6, 'KR', {size:2.2, bold:true}); }},
  pre:{n:'presostato', name:'Presostato', mark(cp, x){ cp.t(x + 1, 6, 'P', {size:3, bold:true}); }},
  vac:{n:'vacuostato', name:'Vacuostato', mark(cp, x){ cp.t(x + 1, 6, 'V', {size:3, bold:true}); }},
  ter:{n:'termostato', name:'Termostato', mark(cp, x){ cp.t(x + 1, 6, 'T', {size:3, bold:true}); }}
};
function csSensor(k, typ, nc, hilos){
  const S = CSEN[typ], three = hilos !== 2, npn = hilos === 'NPN';
  const name = (S.name || 'Det. ' + S.n) + ' ' + (nc ? 'NC' : 'NA') + ' ' + (three ? '3 hilos ' + hilos : '2 hilos');
  const L = three ? -13 : -11;
  const t = three ? [[0, 0, 'n', 'BN', [0.8, 1.2]], [-6, 12, 's', 'BU', [-5.2, 10.8]], [0, 12, 's', 'BK', [0.8, 10.8]]] : [[0, 0, 'n', 'BN', [0.8, 1.2]], [0, 12, 's', 'BU', [0.8, 10.8]]];
  const conn = three ? (cl => cl ? (npn ? [[1, 2]] : [[0, 2]]) : []) : null;
  csAdd(k, {n:name, cat:'csSen', kind:'switch', mode: nc ? 'nc' : 'no', conn, pre:'B', o:[0, 6], t, bb:[L, 0, nc ? 4.4 : 3, 12],
    draw(cp, p, c){
      const sim = !!c.sim;
      cp.r(L, 2.5, -L + (nc ? 4.2 : 2.5), 7);
      const mx = L + 1.6;
      S.mark(cp, mx);
      if (S.rh) { const rx = mx + 3.4; cp.p([[rx - 1.5, 6], [rx, 4.5], [rx + 1.5, 6], [rx, 7.5]], {close:true}); cp.l(rx + 1.5, 6, rx + 2.4, 6, CTH); }
      if (three) { cp.l(-6, 9.5, -6, 12); cp.t(L + 3.6, 8.5, npn ? 'NPN' : 'PNP', {size:1.4, bold:true}); }
      const xa = L + (S.rh ? 7.4 : 6.2);
      if (nc) { const open = sim && !c.on; kNC(cp, 0, open); csLink(cp, xa, open ? -0.87 : 1.36); }
      else { const on = sim && !!c.on; kNO(cp, 0, on); csLink(cp, xa, on ? 0 : -1.5); }
    }});
}
['ind', 'cap', 'mag', 'bar', 'pre', 'vac', 'ter'].forEach(typ => [false, true].forEach(nc => [2, 'PNP', 'NPN'].forEach(h => {
  csSensor('csS' + typ + (nc ? 'NC' : 'NA') + (h === 2 ? '2' : h), typ, nc, h);
})));
csAdd('csSbarE', {n:'Barrera foto. emisor', cat:'csSen', kind:'load', pre:'B', o:[0, 6], t:[[0, 0, 'n', 'BN'], [0, 12, 's', 'BU']], bb:[-6, 0, 8.5, 12],
  draw(cp, p, c){
    cp.l(0, 0, 0, 2.5); cp.l(0, 9.5, 0, 12); cp.r(-5, 2.5, 8, 7, {fill: c.sim && c.live ? '#FFF1C2' : null}); cp.t(-2.2, 6, 'E', {size:3, bold:true});
    cp.l(3, 5, 7.6, 5, CTH); cp.p([[7.6, 5], [6.6, 4.5], [6.6, 5.5]], {close:true, fill:'#000', w:0}); cp.l(3, 7, 7.6, 7, CTH); cp.p([[7.6, 7], [6.6, 6.5], [6.6, 7.5]], {close:true, fill:'#000', w:0});
  }});
csAdd('csSbarR', {n:'Barrera fotoeléctrica reflex NA 2 hilos', cat:'csSen', kind:'switch', mode:'no', pre:'B', o:[0, 6], t:[[0, 0, 'n', 'BN'], [0, 12, 's', 'BU']], bb:[-16, 0, 3, 12],
  draw(cp, p, c){
    const on = !!(c.sim && c.on);
    cp.r(-11, 2.5, 13.5, 7); cp.t(-8.6, 6, 'R', {size:2.6, bold:true});
    cp.l(-11, 5, -15.6, 5, CTH); cp.p([[-15.6, 5], [-14.6, 4.5], [-14.6, 5.5]], {close:true, fill:'#000', w:0});
    cp.l(-15.6, 7, -11, 7, CTH); cp.p([[-11, 7], [-12, 6.5], [-12, 7.5]], {close:true, fill:'#000', w:0});
    kNO(cp, 0, on); csLink(cp, -6.6, on ? 0 : -1.5);
  }});

/* ---------- Bobinas y señalización ---------- */
const csCoilBody = (cp, c, x0) => { cp.r(x0 == null ? -4 : x0, 4, 8, 4, {fill: c.sim && c.live ? C_COIL : null}); };
const csCoil = (cp, c) => { cp.l(0, 0, 0, 4); csCoilBody(cp, c); cp.l(0, 8, 0, 12); };
const P_TIME = {k:'tiempo', l:'Tiempo', u:'s', d:'5', chips:['1','2','3','5','10','30','60']};
csAdd('csBob', {n:'Bobina monoestable', cat:'csBob', kind:'coil', coil:'std', pre:'KM', o:[0, 6], t:[[0, 0, 'n', 'A1'], [0, 12, 's', 'A2']], bb:[-4, 0, 4, 12],
  draw(cp, p, c){ csCoil(cp, c); }});
csAdd('csBobBi', {n:'Bobina biestable', cat:'csBob', kind:'coil', coil:'latch', pre:'KM', o:[0, 6], t:[[-3, 0, 'n', 'A1', [-4.6, 1.6], 'end'], [3, 0, 'n', 'B1'], [0, 12, 's', 'A2']], bb:[-6.5, 0, 6, 12],
  draw(cp, p, c){ cp.l(-3, 0, -3, 4); cp.l(3, 0, 3, 4); csCoilBody(cp, c); cp.l(-1.25, 4.25, -3, 7.75, CTH); cp.l(1, 4.25, 2.75, 7.75, CTH); cp.l(0, 8, 0, 12); }});
csAdd('csTelerr', {n:'Telerruptor', cat:'csBob', kind:'coil', coil:'impulse', pre:'KM', o:[0, 6], t:[[0, 0, 'n', 'A1'], [0, 12, 's', 'A2']], bb:[-4, 0, 4, 12],
  draw(cp, p, c){ csCoil(cp, c); cp.p([[-1, 4.25], [-3.4, 6], [-1, 7.75]], CTH); cp.l(-1, 4.25, -1, 7.75, CTH); }});
csAdd('csEV', {n:'Electroválvula', cat:'csBob', kind:'coil', coil:'std', pre:'EV', o:[0, 6], t:[[0, 0, 'n', 'A1'], [0, 12, 's', 'A2']], bb:[-4, 0, 6.5, 12],
  draw(cp, p, c){ csCoil(cp, c); cp.l(-4, 8, 4, 4, CTH); cp.a(4, 6, 2, -90, 90, CTH); }});
function csTimer(k, n, tm, mark){
  csAdd(k, {n, cat:'csBob', kind:'coil', coil:'timer', tm, pre:'KA', o:[0, 6], t:[[0, 0, 'n', 'A1'], [0, 12, 's', 'A2']], bb:[-8, 0, 4, 12],
    props:[P_REF(''), Object.assign({}, P_TIME, tm === 'blink' ? {l:'Intermitencia', d:'1', chips:['0,5','1','2','5']} : {})],
    draw(cp, p, c){ csCoil(cp, c); cp.r(-8, 4, 4, 4, {fill: c.sim && c.live ? C_COIL : null}); mark(cp); }});
}
csTimer('csTon', 'Temporizador a la conexión', 'on', cp => { cp.l(-8, 4, -4, 8, CTH); cp.l(-8, 8, -4, 4, CTH); });
csTimer('csToff', 'Temporizador a la desconexión', 'off', cp => { cp.r(-8, 4, 4, 4, {fill:'#000', w:0}); });
csTimer('csTonoff', 'Temporizador a la conexión-desconexión', 'both', cp => { cp.l(-8, 4, -4, 8, CTH); cp.l(-8, 8, -4, 4, CTH); cp.p([[-8, 8], [-4, 8], [-6, 6]], {close:true, fill:'#000', w:0}); });
csTimer('csTint', 'Temporizador intermitente', 'blink', cp => { cp.p([[-7.6, 7], [-7, 7], [-7, 5], [-6, 5], [-6, 7], [-5, 7], [-5, 5], [-4.4, 5]], CTH); });
const CS_LAMP = {Verde:'#3FCB6B', Rojo:'#FF4D3D', Amarillo:'#FFD43B', Azul:'#4C8DFF', Gris:'#B4B8BC'};
const P_LCOL = {k:'color', l:'Color', d:'Verde', chips:['Verde','Rojo','Amarillo','Azul','Gris']};
function csLampDraw(cp, p, c, blink){
  const on = c.sim && c.live && (!blink || Math.floor(Date.now() / 500) % 2 === 0);
  const k = 3.08 / Math.SQRT2;
  cp.l(0, 0, 0, 3.17); cp.l(0, 8.83, 0, 12);
  cp.c(0, 6, 2.83, {fill: on ? (CS_LAMP[p.color] || C_LAMP) : null});
  cp.l(-k, 6 - k, k, 6 + k, CTH); cp.l(-k, 6 + k, k, 6 - k, CTH);
  if (blink) cp.p([[3.4, 3.6], [3.4, 2.4], [4.4, 2.4], [4.4, 3.6], [5.4, 3.6]], CTH);
}
csAdd('csLamp', {n:'Señalización óptica', cat:'csBob', kind:'load', pre:'H', o:[0, 6], t:[[0, 0, 'n', 'X1'], [0, 12, 's', 'X2']], bb:[-3.2, 0, 3.2, 12],
  props:[P_REF(''), P_LCOL], draw(cp, p, c){ csLampDraw(cp, p, c, false); }});
csAdd('csLampI', {n:'Señalización óptica intermitente', cat:'csBob', kind:'load', blink:true, pre:'H', o:[0, 6], t:[[0, 0, 'n', 'X1'], [0, 12, 's', 'X2']], bb:[-3.2, 0, 5.6, 12],
  props:[P_REF(''), P_LCOL], draw(cp, p, c){ csLampDraw(cp, p, c, true); }});
const csSnd = c => c.sim && c.live ? C_LAMP : null;
csAdd('csTimbre', {n:'Timbre', cat:'csBob', kind:'load', pre:'H', o:[0, 6], t:[[0, 0, 'n', 'X1'], [0, 12, 's', 'X2']], bb:[-0.5, 0, 4, 12],
  draw(cp, p, c){ cp.l(0, 0, 0, 3); cp.l(0, 9, 0, 12); cp.a(0, 6, 3, -90, 90, {fill:csSnd(c)}); cp.l(0, 3, 0, 9); }});
csAdd('csZumb', {n:'Zumbador', cat:'csBob', kind:'load', pre:'H', o:[0, 6], t:[[0, 0, 'n', 'X1'], [0, 12, 's', 'X2']], bb:[-0.5, 0, 4, 12],
  draw(cp, p, c){ cp.l(0, 0, 0, 3); cp.l(0, 9, 0, 12); cp.a(0, 6, 3, -90, 90, {fill:csSnd(c)}); cp.l(0, 3, 0, 9); cp.l(1, 4.2, 1, 7.8, CTH); }});
csAdd('csSirena', {n:'Sirena', cat:'csBob', kind:'load', pre:'H', o:[0, 6], t:[[0, 0, 'n', 'X1'], [0, 12, 's', 'X2']], bb:[-0.5, 0, 5, 12],
  draw(cp, p, c){ cp.l(0, 0, 0, 3); cp.l(0, 9, 0, 12); cp.p([[0, 3], [4.5, 6], [0, 9]], {close:true, fill:csSnd(c)}); }});
csAdd('csBocina', {n:'Bocina', cat:'csBob', kind:'load', pre:'H', o:[0, 6], t:[[0, 0, 'n', 'X1'], [0, 12, 's', 'X2']], bb:[-1.2, 0, 5, 12],
  draw(cp, p, c){ cp.l(0, 0, 0, 4.5); cp.l(0, 7.5, 0, 12); cp.r(-1, 4.5, 2, 3, {fill:csSnd(c)}); cp.p([[1, 4.5], [4.5, 3], [4.5, 9], [1, 7.5]], {close:true, fill:csSnd(c)}); }});

