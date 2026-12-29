/* ======================= Dibujar el 2D =======================
   Cada aparato pasa a su aparato 2D, montado en su fila del cuadro, y se cablea hilo a hilo tal como manda el
   unifilar: de los bornes de salida de cada uno a los de entrada de los que cuelgan de él. Los cables van por los
   huecos entre filas y por los lados, cada uno por su carril: nunca se pisan dos conductores distintos. */
const PASO = 2.6;               /* separación entre cables (mm reales) */
const COLC = {L:'marron', L1:'marron', L2:'negro', L3:'gris', N:'azul', PE:'pe', '+':'rojo', '-':'azuloscuro', a:'naranja', b:'violeta'};
const GUION = '—';
const oN = (v, d) => nz(v) || (d == null ? GUION : d);
/* Aparato 2D de cada nodo, con el sitio de sus bornes: ins (entradas), outs (salidas), pe (tierra). */
function unidad(m, nd, hijoTerm){
  const p = nd.p, cs = nd.cs || [], et = nd.et || '', V = {vista:'Completa'};
  const U = {parts:[], w:0, up:45, dn:47.5, ins:{}, outs:{}, ins2:null, pe:[], lazos:[], nota:[]};
  const part = (k, q, dx, dy, r) => { const o = {k, p:Object.assign(defaults(k), SYM[k].din ? V : {}, q), dx:dx || 0, dy:dy || 0, r:r || 0}; Object.keys(o.p).forEach(z => { o.p[z] = String(o.p[z]); }); U.parts.push(o); return o; };
  const bor = o => { const T = SYM[o.k].tf(o.p).map(t => [t[0] + o.dx, t[1] + o.dy, t[2]]); return [T.filter(t => t[2] === 'n').sort((a, b) => a[0] - b[0]), T.filter(t => t[2] === 's').sort((a, b) => a[0] - b[0])]; };
  const add = (o, c, t, s) => { if (t) (o[c] = o[c] || []).push([t[0], t[1], s || t[2]]); };
  const ancho = o => { const b = SYM[o.k].bbf(o.p); return b[2] - b[0]; };
  const modular = (k, q, idx) => { const o = part(k, q), [T, B] = bor(o); U.w = ancho(o); cs.forEach((c, i) => { const j = idx ? idx[i] : i; add(U.ins, c, T[j]); add(U.outs, c, B[j]); }); return o; };
  const n = cs.length, pol = n === 1 ? '1P' : n === 2 ? (nd.pol === '2P' ? '2P' : '1P+N') : n === 3 ? '3P' : nd.pol === '3P+N' ? '3P+N' : '4P';
  const F = cs.filter(esF), N = cs.find(esN), In = nz(p.In);
  switch (nd.k) {
    case 'iga': case 'pia': modular(nd.k === 'iga' ? 'd2iga' : 'd2pia', {ref:et, polos:pol, In, curva:nz(p.curva), pdc:nz(p.pdc)}); U.peine = true; break;
    case 'icp': modular('d2icp', {ref:et, polos:pol, In, curva:''}); break;
    case 'dif': case 'difr': modular(nd.k === 'dif' ? 'd2dif' : 'd2rearme', {ref:et, polos:n >= 3 ? '4P' : '2P', In:oN(In), sens:oN(p.sens), clase:oN(p.clase)}); U.peine = nd.k === 'dif' && n !== 3; break;
    case 'mtd': modular('d2mtd', {ref:et, polos:n >= 3 ? '4P' : '1P+N', In:oN(In), curva:nz(p.curva) || ' ', sens:oN(p.sens), clase:oN(p.clase)}); U.peine = n !== 3; break;
    case 'secc': modular('d2secc', {ref:et, polos:pol === '1P+N' ? '2P' : pol === '3P+N' ? '4P' : pol, In:oN(In)}); break;
    case 'fus': {
      const a = numv(In);
      if (!(a > 32)) { modular('d2fus', {ref:et, polos:pol, In:oN(In), tipo:oN(p.tipo)}); break; }
      const tam = a <= 160 ? '00' : a <= 250 ? '1' : a <= 400 ? '2' : '3';
      cs.forEach((c, i) => { const o = part('d2nh', {ref:et, tam, In, tipo:oN(p.tipo)}, i * 36); const [T, B] = bor(o); add(U.ins, c, T[0]); add(U.outs, c, B[0]); });
      U.w = n * 36 - 2; U.up = 62; U.dn = 62; break;
    }
    case 'mccb': {
      const o = part('d2cajamol', {ref:et, polos:n >= 4 ? '4P' : '3P', In:oN(In), icu:oN(p.icu)}), W = ancho(o), k = n >= 4 ? 4 : 3;
      cs.forEach((c, i) => { const x = W / k * (i + 0.5); add(U.ins, c, [x, -63, 'n']); add(U.outs, c, [x, 65, 's']); });
      U.w = W; U.up = 80; U.dn = 80; break;
    }
    case 'gm': modular('d2guardamotor', {ref:et, rango:oN(p.rango), In:''}, n === 2 ? [0, 2] : null); if (n === 2) U.nota.push('en monofásico, puentea su polo central según indique el fabricante'); break;
    case 'cont': {
      const bob = nz(p.bob) ? (isNum(p.bob) ? p.bob + ' V~' : nz(p.bob)) : GUION;
      if (n === 3) {
        const o = part('d2contind', {ref:et, kw:In ? inA(In) : GUION, bob}), [T, B] = bor(o);
        cs.forEach((c, i) => { add(U.ins, c, T[i + 1]); if (!hijoTerm) add(U.outs, c, B[i + 1]); });
        U.w = 45; U.up = 42.5; U.dn = 44;
        if (hijoTerm) {
          /* Relé térmico enchufado debajo de su contactor */
          const r = part('d2termico', {ref:hijoTerm.et || '', rango:oN(hijoTerm.p.rango)}, 0, 72.5), [, R] = bor(r);
          cs.forEach((c, i) => { add(U.outs, c, R[i]); U.lazos.push({c, pts:[[B[i + 1][0], B[i + 1][1]], [B[i + 1][0], 43.6]], de:B[i + 1], a:'t' + i}); });
          U.dn = 102.5; U.term = hijoTerm;
        }
      } else {
        const o = part('d2contmod', {ref:et, cont:n >= 4 ? '4NA' : '2NA', In:oN(In), bob}), [T, B] = bor(o); U.w = ancho(o);
        cs.forEach((c, i) => { add(U.ins, c, T[i + 1]); add(U.outs, c, B[i + 1]); });
      }
      U.nota.push('bobina A1-A2 sin cablear: el unifilar no dibuja su mando'); break;
    }
    case 'term': {
      const o = part('d2termico', {ref:et, rango:oN(p.rango)}), [, B] = bor(o), ix = n === 2 ? [0, 2] : [0, 1, 2];
      cs.forEach((c, i) => { add(U.ins, c, [7.5 + 15 * ix[i], -30, 'n']); add(U.outs, c, B[ix[i]]); }); U.w = 45; U.up = 30; U.dn = 30; break;
    }
    case 'tele': { const o = part('d2tele', {ref:et, In:oN(In), bob:'230 V~'}), [T, B] = bor(o); U.w = MOD; add(U.ins, cs[0], T[1]); add(U.outs, cs[0], B[1]); U.nota.push('bobina A1-A2 sin cablear: el unifilar no dibuja los pulsadores'); break; }
    case 'hora': {
      const t = plain(p.tipo), Ne = (nd.cin || []).find(esN);
      if (/minut/.test(t)) { const o = part('d2minut', {ref:et}), [T, B] = bor(o); U.w = MOD; add(U.ins, cs[0], T[0]); if (Ne) add(U.ins, Ne, T[1]); add(U.outs, cs[0], B[1]); break; }
      const k = /astro|digital/.test(t) ? 'd2relojd' : /crepus|fotoc/.test(t) ? 'd2crep' : 'd2reloj', o = part(k, k === 'd2relojd' ? {ref:et, astro:/astro/.test(t) ? 'Sí' : 'No'} : {ref:et}), [T, B] = bor(o);
      U.w = ancho(o); add(U.ins, cs[0], T[0]); add(U.ins, cs[0], B[0]); if (Ne) add(U.ins, Ne, T[1]); add(U.outs, cs[0], B[1]); break;
    }
    case 'chg': {
      const o = part('d2conmut', {ref:et, polos:n >= 3 ? '4P' : '2P', In:oN(In)}), [T, B] = bor(o), k = n >= 3 ? 4 : 2; U.w = ancho(o); U.ins2 = {};
      cs.forEach((c, i) => { add(U.ins, c, T[i]); add(U.ins2, (nd.cs2 || cs)[i], T[k + i]); add(U.outs, c, B[i]); }); break;
    }
    case 'kwh': { const o = part(n >= 3 ? 'd2contri' : 'd2contmono', {ref:et}), [T, B] = bor(o), ix = c => c === 'N' && n >= 3 ? 3 : cs.indexOf(c); U.w = ancho(o); cs.forEach(c => { add(U.ins, c, T[ix(c)]); add(U.outs, c, B[ix(c)]); }); break; }
    case 'bor': {
      let x = 0; const s = nz(nd.sec), sec = ['2,5', '4', '6', '10', '16', '35'].includes(s) ? s : '2,5'; part('d2tope', {}, x); x += 9;
      cs.forEach((c, i) => { const o = part(esN(c) ? 'd2bornen' : 'd2borne', {num:String(i + 1), sec}, x), [T, B] = bor(o); add(U.ins, c, T[0]); add(U.outs, c, B[0]); x += ancho(o); });
      part('d2tope', {}, x); U.w = x + 9; U.up = 29; U.dn = 29; break;
    }
    case 'traf': { const us = nz(p.us).replace(/^\s*230\s*\/\s*/, ''), o = part('d2trafo', {ref:et, va:oN(p.va), us:us || GUION}), [T, B] = bor(o); U.w = ancho(o); add(U.ins, cs[0], T[0]); if (cs[1]) add(U.ins, cs[1], T[1]); add(U.outs, 'a', B[2]); add(U.outs, 'b', B[0]); break; }
    case 'fte': { const o = part('d2fuente', {ref:et, v:(nz(p.v) || '24 V').replace(/\s*(DC|CC)$/i, ''), w:nz(p.w) || GUION}), [T, B] = bor(o); U.w = ancho(o); add(U.ins, cs[0], T[0]); if (cs[1]) add(U.ins, cs[1], T[1]); U.pe.push(T[2]); add(U.outs, '+', B[0]); add(U.outs, '-', B[2]); break; }
    case 'vf': { part('d2vf', {ref:et, kw:oN(p.kw)}); U.w = 100; U.up = 90; U.dn = 90; const xi = n === 2 ? [22, 33] : [22, 33, 44]; cs.forEach((c, i) => { add(U.ins, c, [xi[i], 67, 's']); add(U.outs, c, [[56, 67, 78][i], 67, 's']); }); break; }
    case 'arr': { const o = part('d2arr', {ref:et, kw:oN(p.kw)}), [T, B] = bor(o), ix = n === 2 ? [0, 2] : [0, 1, 2]; U.w = 45; U.up = 62; U.dn = 62; cs.forEach((c, i) => { add(U.ins, c, T[ix[i]]); add(U.outs, c, B[ix[i]]); }); break; }
    case 'ti': cs.forEach((c, i) => { part('d2ti', {ref:n > 1 ? et + '.' + (i + 1) : et, rel:oN(p.rel)}, i * 62); const x = i * 62 + 30; add(U.ins, c, [x, -40, 'n']); add(U.outs, c, [x, 40, 's']); U.lazos.push({c, pts:[[x, -40], [x, 40]], de:[x, -40], a:[x, 40]}); }); U.w = n * 62 - 2; U.up = 40; U.dn = 40; U.nota.push('secundario S1-S2 sin cablear: el unifilar no dibuja a qué aparato de medida va'); break;
    case 'rdif': {
      part('d2toro', {ref:''}, 40, -40, 1); const o = part('d2reldif', {ref:et, idn:nz(p.sens) && isNum(p.sens) ? es(numv(p.sens) / 1000) : GUION, t:nz(p.ret) && isNum(p.ret) ? es(numv(p.ret) / 1000) : GUION}, 84), [T] = bor(o); U.w = 120;
      cs.forEach((c, i) => { const x = 40 + (i - (n - 1) / 2) * 5.5; add(U.ins, c, [x, -40, 'n']); add(U.outs, c, [x, 40, 's']); U.lazos.push({c, pts:[[x, -40], [x, 40]], de:[x, -40], a:[x, 40]}); });
      add(U.ins, F[0], T[0]); if (N || F[1]) add(U.ins, N || F[1], T[1]); U.nota.push('conexión del toroidal al relé y disparo sin cablear: el unifilar no los dibuja'); break;
    }
    case 'sob': {
      if (/^perman/.test(plain(p.nota))) { const o = part('d2pop', {ref:et}), [T, B] = bor(o); U.w = MOD; add(U.ins, F[0], T[0]); if (N) add(U.ins, N, B[0]); break; }
      const o = part('d2sobret', {ref:et, polos:n >= 3 ? '3P+N' : '1P+N', tipo:oN(p.tipo), imax:oN(p.imax), up:oN(p.up)}), [T, B] = bor(o); U.w = ancho(o);
      cs.forEach((c, i) => add(U.ins, c, T[c === 'N' ? T.length - 1 : i])); U.pe.push(B[B.length - 1]); break;
    }
    case 'volt': { const o = part('d2digmod', {ref:et, mag:'V', val:n && cs.every(esF) ? '400' : '230'}), [T] = bor(o); U.w = ancho(o); cs.forEach((c, i) => add(U.ins, c, T[i])); break; }
    case 'horas': { const o = part('d2horas', {ref:et}), [T] = bor(o); U.w = MOD; cs.forEach((c, i) => add(U.ins, c, T[i])); break; }
    case 'relu': { const o = part('d2cvolt', {ref:et, tipo:n >= 3 ? 'Trifásico' : 'Monofásico'}), [T] = bor(o); U.w = ancho(o); cs.forEach((c, i) => add(U.ins, c, T[c === 'N' && n >= 3 ? 3 : i])); break; }
    case 'vig': { const o = part('d2vigil', {ref:et}), [T] = bor(o); U.w = ancho(o); cs.slice(0, 2).forEach((c, i) => add(U.ins, c, T[i])); U.pe.push(T[2]); break; }
    case 'pil': { const o = part('d2pilmod', {ref:et, col:LAMPC[nz(p.color)] ? p.color : 'verde'}), [T, B] = bor(o); U.w = MOD; add(U.ins, cs[0], T[0]); if (cs[1]) add(U.ins, cs[1], B[0]); break; }
    default: { const o = part('d2ext', {ref:et, nombre:nz(p.nombre) || 'Aparato', txt:nz(p.nota), bor:cs.map(c => c === 'a' || c === 'b' ? '~' : c).join(' '), sal:nd.k === 'extl' ? 'No' : 'Sí', forma:nd.out ? 'Caja' : 'Modular'}), [T, B] = bor(o); U.w = ancho(o); cs.forEach((c, i) => { add(U.ins, c, T[i]); if (nd.k !== 'extl') add(U.outs, c, B[i]); }); }
  }
  return U;
}

/* Reparte valores en una línea respetando separaciones mínimas y lo más cerca posible de donde se quieren. */
function repartir(L, lo, hi, borde){
  const n = L.length; if (!n) return [];
  const off = [0]; for (let i = 1; i < n; i++) off.push(off[i - 1] + L[i - 1].h + L[i].h + 1.5);
  const blk = [];
  L.forEach((s, i) => { let b = {s:s.x - off[i], n:1}; while (blk.length && blk[blk.length - 1].s / blk[blk.length - 1].n >= b.s / b.n) { const a = blk.pop(); b = {s:a.s + b.s, n:a.n + b.n}; } blk.push(b); });
  const x = []; blk.forEach(b => { for (let i = 0; i < b.n; i++) x.push(b.s / b.n); });
  /* lo y hi: por dónde puede ir el centro (tornillos de la pletina); borde: lo que sobresale de cada lado. */
  const mx = Math.min(...L.map((s, i) => Math.min(hi, hi + borde - s.h) - off[i])), mi = Math.max(...L.map((s, i) => Math.max(lo, lo - borde + s.h) - off[i]));
  return x.map((v, i) => Math.max(mi, Math.min(mx, v)) + off[i]);
}

/* ---------- Montaje para un ancho de cuadro dado ---------- */
function disponer(m, mods){
  const by = new Map(m.nodes.map(n => [n.id, n])), ancho = mods * MOD;
  const dev = n => !TY[n.k].load, H = id => ordenHijos(m, id).filter(dev);
  /* Relé térmico justo debajo de su contactor: va enchufado a él. */
  const conTerm = new Map(); m.nodes.forEach(n => { if (n.k !== 'cont' || n.cs.length !== 3) return; const h = m.nodes.filter(x => x.par === n.id); if (h.length === 1 && h[0].k === 'term') conTerm.set(n.id, h[0]); });
  const sub = new Set([...conTerm.values()].map(n => n.id));
  const US = new Map();
  m.nodes.filter(dev).forEach(n => { if (sub.has(n.id)) return; const u = unidad(m, n, conTerm.get(n.id)); u.nd = n; u.gap = 0; US.set(n.id, u); });
  conTerm.forEach((t, id) => US.set(t.id, US.get(id)));
  /* Lo que está antes del cuadro (CGP, contador, transformador…) va fuera, encima. */
  const fuera = [], hayMarco = m.nodes.some(n => dev(n) && n.fr >= 0);
  m.raices.forEach(r => {
    const ch = []; let L = ordenHijos(m, null, r.i).filter(dev), nd = L.length === 1 ? L[0] : null, k = 0;
    while (nd && k++ < 40) { ch.push(nd); const h = m.nodes.filter(x => x.par === nd.id); nd = h.length === 1 && dev(h[0]) ? h[0] : null; }
    let last = -1; ch.forEach((n, i) => { const prot = ch.slice(0, i).some(x => ['iga', 'pia', 'dif', 'difr', 'mtd', 'icp'].includes(x.k)); if (hayMarco ? n.fr === -1 && ch.slice(i).some(x => x.fr >= 0) : (n.out || (n.k === 'kwh' && !prot && i < ch.length - 1))) last = i; });
    /* Una cadena que no llega a ningún cuadro se queda dentro. */
    if (last >= 0 && m.nodes.filter(n => dev(n) && !sub.has(n.id)).length > last + 1) ch.slice(0, last + 1).forEach(n => { if (US.has(n.id) && !sub.has(n.id)) fuera.push(US.get(n.id)); });
  });
  const enFuera = new Set(fuera);
  /* ---- Filas ---- */
  const filas = [];
  const gapDe = u => { const id = u.term ? u.term.id : u.nd.id; return H(id).some(h => !sub.has(h.id)) ? Object.keys(u.outs).length * PASO + 1 : 0; };
  const tam = id => H(id).reduce((s, h) => s + (sub.has(h.id) ? tam(h.id) : US.get(h.id).w + gapDe(US.get(h.id)) + tam(h.id)), 0);
  let fila = null, usado = 0;
  const nueva = () => { fila = {us:[]}; filas.push(fila); usado = 0; };
  const mete = u => { if (!fila || (usado > 0 && usado + u.w > ancho + 0.01)) nueva(); fila.us.push(u); usado += u.w + gapDe(u); };
  const pon = nd => {
    const u = US.get(nd.id), dentro = !enFuera.has(u) && !sub.has(nd.id), T = (dentro ? u.w + gapDe(u) : 0) + tam(nd.id);
    /* Un grupo (un diferencial con sus circuitos) no se parte si cabe entero en la fila siguiente. */
    if (dentro && fila && usado > 0 && usado + T > ancho && T <= ancho && H(nd.id).length) nueva();
    if (dentro) mete(u);
    H(nd.id).forEach(pon);
  };
  m.raices.forEach(r => ordenHijos(m, null, r.i).filter(dev).forEach(pon));
  const maxW = Math.max(...filas.map(f => Math.max(...f.us.map(u => u.w))));
  if (maxW > ancho + 0.01) return null;
  const rows = (fuera.length ? [{us:fuera, out:true}] : []).concat(filas), r0 = fuera.length ? 1 : 0, R = rows.length;
  if (filas.length > 8) return null;
  rows.forEach((f, r) => { f.us.forEach(u => { u.r = r; }); f.up = Math.max(...f.us.map(u => u.up)); f.dn = Math.max(...f.us.map(u => u.dn)); });

  /* ---- Cargas: por dónde sale cada circuito ---- */
  const loads = m.nodes.filter(n => TY[n.k].load);
  /* ---- De qué red (tramo) es cada borne ---- */
  const pinU = (u, t) => ({u, px:t[0], y:t[1], s:t[2], r:u.r});
  const redes = new Map();
  const red = (par, raiz, c) => {
    let id = par, k = 0;
    while (id && k++ < 999) { const n = by.get(id), u = US.get(id); if (!(sub.has(id)) && conTerm.has(id)) { if (n.cs.includes(c)) break; id = n.par; continue; } if (u.outs[c]) { const key = id + ':' + c; if (!redes.has(key)) redes.set(key, {key, c, src:u.outs[c].map(t => pinU(u, t)), sinks:[], exits:[]}); return redes.get(key); } if (!(n.cout || []).includes(c)) break; id = n.par; }
    if (id) throw new Error('hilo sin origen: ' + c);
    const key = 'E' + raiz + ':' + c; if (!redes.has(key)) redes.set(key, {key, c, ent:raiz, src:[], sinks:[], exits:[]}); return redes.get(key);
  };
  const pes = [];
  m.nodes.filter(n => dev(n) && !sub.has(n.id)).forEach(n => {
    const u = US.get(n.id), e1 = n.e1 || {par:n.par, raiz:n.raiz};
    if (n.k !== 'chg' || n.e1 || !n.e2) Object.keys(u.ins).forEach(c => { const q = red(e1.par, e1.raiz, c); u.ins[c].forEach(t => q.sinks.push(pinU(u, t))); });
    if (u.ins2 && n.e2) Object.keys(u.ins2).forEach(c => { const q = red(n.e2.par, n.e2.raiz, c); u.ins2[c].forEach(t => q.sinks.push(pinU(u, t))); });
    u.pe.forEach(t => pes.push(pinU(u, t)));
  });
  loads.forEach(n => { n.sal = n.cs.map(c => ({c, q:red(n.par, n.raiz, c)})); });

  /* ---- Peines: magnetotérmicos seguidos, alimentados del mismo sitio ---- */
  const peines = [];
  const clave = u => u.ent = u.ent || Object.keys(u.ins).map(c => { for (const [k, q] of redes) if (q.sinks.some(p => p.u === u)) if (q.c === c) return k; return '?'; }).join('|');
  rows.forEach((f, r) => {
    let run = null; const fin = () => { if (run && run.length > 1) peines.push({r, us:run, n:run[0].nd.cs.length, fase:run[0].nd.cs[0]}); run = null; };
    f.us.forEach(u => { const ok = u.peine && (u.nd.cs.length === 2 || u.nd.cs.length === 4) && u.nd.cs.includes('N') && !f.out; if (!ok) { fin(); return; } if (run && clave(run[0]) === clave(u) && run[0].nd.cs.length === u.nd.cs.length) run.push(u); else { fin(); run = [u]; } if (H(u.nd.id).some(h => US.get(h.id).r === r)) fin(); });
    fin();
  });
  const porPeine = new Set(peines.flatMap(p => p.us.slice(1)));
  peines.forEach(p => p.us.forEach((u, i) => { u.enPeine = i ? 2 : 1; }));

  /* ---- Trazado ---- */
  const colocar = () => rows.forEach((f, r) => { let x = 0; f.us.forEach(u => { u.x = x; x += u.w + u.gap; }); f.wu = x; f.w = x + (r ? 0 : anchoSu); });
  const X = p => p.fx != null ? p.fx : p.u.x + p.px, canal = p => p.canal != null ? p.canal : p.s === 'n' ? p.r : p.r + 1;
  /* Entradas cuyo primer aparato no está en la fila de arriba: bajan a la derecha de esa fila, cada conductor en su sitio. */
  const SU = new Map(); let anchoSu = 0, raizSu = null;
  for (const q of redes.values()) if (q.ent != null && !q.sinks.some(p => !(porPeine.has(p.u) && p.s === 'n') && canal(p) === 0)) { anchoSu += raizSu === null ? 8 : raizSu !== q.ent ? 24 : 5.5; raizSu = q.ent; SU.set(q, anchoSu); }
  if (anchoSu) anchoSu += 4;
  let G = null;
  const planear = (mg, W) => {
    const enl = [], mL = [], mR = [], costuras = new Map(), slots = [];
    const mid = W / 2 - mg;
    for (const q of redes.values()) q.src.concat(q.sinks).forEach(p => { p.n = 0; }); pes.forEach(p => { p.n = 0; });
    const cose = (a, b) => { const s = a.s === 's' ? a : b, u = s.u; if (!costuras.has(u)) costuras.set(u, []); const z = {u, x:0, k:X(a), a, b}; costuras.get(u).push(z); return z; };
    const margen = (lado, c1, c2, key) => { const z = {lado, c1:Math.min(c1, c2), c2:Math.max(c1, c2), key, x:0}; (lado === 'L' ? mL : mR).push(z); return z; };
    const ladoT = p => p.canal != null && p.ent ? 'T' : p.s === 's' ? 'T' : 'B';
    const unir = (q, a, b, lado) => {
      a.n = (a.n || 0) + 1; b.n = (b.n || 0) + 1;
      const ca = canal(a), cb = canal(b), L = {q, a, b, h:[]};
      if (ca === cb) L.h.push({c:ca, a:{x:() => X(a), t:ladoT(a)}, b:{x:() => X(b), t:ladoT(b)}});
      else if (Math.abs(ca - cb) === 1 && a.u && b.u && a.r === b.r) { const z = cose(a, b), f = canal(a) > canal(b); L.h.push({c:ca, a:{x:() => X(a), t:ladoT(a)}, b:{x:() => z.x, t:f ? 'T' : 'B'}}, {c:cb, a:{x:() => z.x, t:f ? 'B' : 'T'}, b:{x:() => X(b), t:ladoT(b)}}); }
      else { const ld = lado || (((a.fx != null ? a.fx : X(a)) + (b.fx != null ? b.fx : X(b))) / 2 < mid ? 'L' : 'R'), z = margen(ld, ca, cb, X(a)); L.h.push({c:ca, a:{x:() => X(a), t:ladoT(a)}, b:{x:() => z.x, t:'M', z, v:ca < cb ? 'B' : 'T'}}, {c:cb, a:{x:() => z.x, t:'M', z, v:ca < cb ? 'T' : 'B'}, b:{x:() => X(b), t:ladoT(b)}}); L.z = z; }
      enl.push(L); return L;
    };
    /* Entradas: bajan derechas a los bornes del primer aparato. */
    for (const q of redes.values()) {
      const S = q.sinks.filter(p => !(porPeine.has(p.u) && p.s === 'n'));
      if (q.ent != null && (S.length || q.exits.length || loads.some(l => l.sal.some(z => z.q === q)))) {
        const f = S.filter(p => canal(p) === 0).sort((a, b) => X(a) - X(b))[0];
        q.src = [{ent:true, canal:0, s:'s', fx:f ? null : 0, get r(){ return -1; }, de:f, q}];
        if (f) Object.defineProperty(q.src[0], 'fx', {get:() => X(f)}); else Object.defineProperty(q.src[0], 'fx', {get:() => rows[0].wu + (SU.get(q) || 8)});
      }
      if (!S.length) continue;
      const s0 = q.src[0], hechos = [s0], gr = new Map();
      S.forEach(p => { const c = canal(p); if (!gr.has(c)) gr.set(c, []); gr.get(c).push(p); });
      const cs = canal(s0), mism = s0.u ? s0.u.r : -9;
      const orden = [...gr.keys()].sort((a, b) => { const k = c => c === cs ? 0 : c === mism ? 1 : c > cs ? 2 + c : 500 - c; return k(a) - k(b); });
      orden.forEach(c => {
        const P = gr.get(c).sort((a, b) => X(a) - X(b));
        const cadena = (de, L) => { let z = de; L.forEach(p => { unir(q, z, p); hechos.push(p); z = p; }); };
        if (c === cs) { const xs = X(s0); cadena(s0, P.filter(p => X(p) < xs - 0.01).reverse()); cadena(s0, P.filter(p => X(p) >= xs - 0.01)); return; }
        /* Otra fila: se sale del borne ya cableado que esté más a mano (y con menos cables). */
        const vec = hechos.filter(h => Math.abs(canal(h) - c) === 1 && h.u && P.some(p => p.r === h.r && p.u === h.u));
        if (s0.u && c === mism) { cadena(s0, P); return; }
        if (vec.length) { cadena(vec[0], P); return; }
        const best = hechos.map(h => { const d = Math.abs(canal(h) - c), l = X(h) + mg, e = Math.min(l, W - l); return {h, k:d * 1000 + (h.n || 0) * 120 + e}; }).sort((a, b) => a.k - b.k)[0].h;
        const izq = X(best) < mid, L = izq ? P : P.slice().reverse(); cadena(best, L);
      });
    }
    /* Salidas de los circuitos y tierras, en la parte de abajo */
    const RC = R;
    loads.forEach(n => {
      if (n.k === 'tt') { slots.push({nd:n, tt:true, h:6, x:0, cs:[]}); return; }
      const P = n.sal.map(z => z.q.src[0]), last = P.every(p => canal(p) === RC && p.u && p.u === P[0].u), xs = P.map(X), cen = (Math.min(...xs) + Math.max(...xs)) / 2;
      const nat = last && P.length > 1 && xs.every(x => Math.abs(x - cen) >= 5 && Math.abs(x - cen) < 40);
      const k = P.length, comp = k === 1 ? [-5.5] : k === 2 ? [-5.5, 5.5] : k === 3 ? [-11, -5.5, 5.5] : [-11, -5.5, 5.5, 11];
      const o = nat ? xs.map(x => x - cen) : comp, h = Math.max(...o.map(Math.abs)) + 3.2;
      const r = Math.max(...P.map(p => p.u ? p.u.r : -1));
      slots.push({nd:n, P, o, comp, nat, h:Math.max(h, 8.2), x:cen, last:P.some(p => canal(p) === RC), r, xs, lado:cen < mid ? 'L' : 'R'});
    });
    pes.forEach(p => slots.push({pe:p, h:4.6, x:X(p), last:canal(p) === RC, r:p.u.r, lado:X(p) < mid ? 'L' : 'R', cs:[]}));
    m.raices.forEach(r => slots.push({pe:{ent:true, canal:0, s:'s', fx:-1e4, r:-1}, h:4.6, x:-1e4, last:false, r:-2, lado:'L', cs:[], di:r.i}));
    const key = s => [s.r, s.lado === 'L' ? s.x : -s.x];
    const cmp = (a, b) => { const p = key(a), q = key(b); return p[0] - q[0] || p[1] - q[1]; };
    const Ls = slots.filter(s => !s.tt && !s.last && s.lado === 'L').sort(cmp), Rs = slots.filter(s => !s.tt && !s.last && s.lado === 'R').sort(cmp), Cs = slots.filter(s => !s.tt && s.last).sort((a, b) => a.x - b.x), Ts = slots.filter(s => s.tt);
    const ord = Ls.concat(Cs, Rs.slice().reverse(), Ts); let xa = -mg + 12;
    Ls.forEach(s => { s.want = xa + s.h; xa += 2 * s.h + 1.5; }); Cs.forEach(s => { s.want = s.x; });
    let xb = W - mg - 12; Ts.slice().reverse().concat(Rs).forEach(s => { s.want = xb - s.h; xb -= 2 * s.h + 1.5; });
    const pos = repartir(ord.map(s => ({x:s.want, h:s.h})), -mg + 26, W - mg - 26, 16);
    ord.forEach((s, i) => { s.cx = Math.round(pos[i] * 100) / 100; if (s.nat) { if (Math.abs(s.cx - s.x) < 0.4) s.cx = s.x; else { s.o = s.comp; } } });
    /* Que la salida natural de uno no roce a la de al lado, si aquella se ha movido */
    ord.forEach(s => {
      if (s.tt) return;
      if (s.pe) { const B = {ex:true, canal:RC, s:'n', fx:s.cx, r:RC}; s.fin = B; unir({c:'PE', key:'PE'}, s.pe, B, s.lado); return; }
      s.fin = s.P.map((p, i) => { const B = {ex:true, canal:RC, s:'n', fx:s.cx + s.o[i], r:RC}; const z = s.nd.sal[i]; unir(z.q, p, B, p.ent ? s.lado : s.lado); return B; });
    });
    /* Costuras: el hueco a la derecha de cada aparato por donde suben sus cables a la fila */
    costuras.forEach((L, u) => { L.sort((p, q) => p.k - q.k); const k = L.length, g = k * PASO + 1; L.forEach((z, j) => { z.x = u.x + u.w + g / 2 + ((k - 1) / 2 - j) * PASO; }); });
    return {enl, mL, mR, costuras, slots:ord, W, mg};
  };
  /* El hueco de cada costura depende de cuántos cables pasan: se repite hasta que cuadra. */
  let mg = 30, W = ancho + 60;
  const anchoSal = () => G.slots.reduce((s, z) => s + 2 * z.h + 1.5, 0) + 46;
  for (let it = 0; it < 8; it++) {
    colocar(); G = planear(mg, W);
    let cambia = false;
    rows.forEach(f => f.us.forEach(u => { const k = (G.costuras.get(u) || []).length, g = k ? k * PASO + 1 : 0; if (Math.abs(u.gap - g) > 0.01) { u.gap = g; cambia = true; } }));
    const pistas = L => { const T = []; L.slice().sort((a, b) => a.c1 - b.c1 || b.c2 - a.c2 || a.key - b.key).forEach(z => { let t = T.find(x => x.fin < z.c1); if (!t) { t = {}; T.push(t); } t.fin = z.c2; z.t = T.indexOf(t); }); return T.length; };
    const nl = pistas(G.mL), nr = pistas(G.mR), wf = Math.max(...rows.map(f => f.w));
    const need = Math.max(30, 27 + Math.max(nl, nr) * PASO, (anchoSal() - ancho) / 2, (wf - ancho) / 2 + 30);
    const mgN = Math.ceil(need / 5) * 5; if (mgN !== mg) { mg = mgN; W = ancho + 2 * mg; cambia = true; }
    G.nl = nl; G.nr = nr;
    if (!cambia) break;
  }
  /* Pistas de los lados: las que vienen de más arriba, por fuera. */
  const pista = (L, n, lado) => {
    const T = []; L.slice().sort((a, b) => a.c1 - b.c1 || b.c2 - a.c2 || (lado === 'L' ? a.key - b.key : b.key - a.key)).forEach(z => { let t = T.find(x => x.fin < z.c1); if (!t) { t = {}; T.push(t); } t.fin = z.c2; z.t = T.indexOf(t); });
    L.forEach(z => { z.x = lado === 'L' ? -12 - (T.length - 1 - z.t) * PASO : Math.max(ancho, ...rows.map(f => f.w)) + 12 + (T.length - 1 - z.t) * PASO; });
  };
  pista(G.mL, G.nl, 'L'); pista(G.mR, G.nr, 'R');

  /* ---- Carriles de cada hueco entre filas ---- */
  const CAN = [];
  for (let c = 0; c <= R; c++) CAN.push(carriles(G.enl.flatMap(L => L.h.filter(h => h.c === c).map(h => ({h, L})))));
  if (CAN.some(c => !c)) return null;

  /* ---- Alturas ---- */
  const nec = c => CAN[c].n ? (CAN[c].n - 1) * PASO + 6 : 2;
  let paso = 125;
  for (let c = r0 + 1; c < R; c++) paso = Math.max(paso, rows[c - 1].dn + nec(c) + rows[c].up);
  paso = Math.ceil(paso / 5) * 5;
  /* Con algo fuera del cuadro: del carril kIn en adelante solo hay puentes de la primera fila, y van ya por dentro. */
  let kIn = 0; if (r0) { kIn = CAN[1].n; while (kIn > 0 && CAN[1].seg.filter(s => s.k === kIn - 1).every(s => !s.T && !s.M)) kIn--; }
  const nIn = r0 ? CAN[1].n - kIn : CAN[0].n;
  const y0 = Math.max(0, Math.ceil(rows[r0].up + (nIn ? (nIn - 1) * PASO + 6 : 2) + 26 - 97.5));
  const yb = Math.max(0, Math.ceil(rows[R - 1].dn + nec(R) + 30 - (paso - 27.5)));
  if (paso > 500 || mg > 800 || y0 > 800 || yb > 800) return null;
  const F = R - r0, cp = {filas:String(F), mods:String(mods), paso:String(paso), mg:String(mg), y0:String(y0), yb:String(yb)};
  const geo = cuadroGeom(cp), top = -geo.H / 2, bot = geo.H / 2;
  for (let r = r0; r < R; r++) rows[r].y = geo.axes[r - r0];
  let yEnt = top - 16;
  if (r0) { const nOut = kIn; rows[0].y = top - 8 - (nOut ? (nOut - 1) * PASO + 6 : 2) - rows[0].dn; yEnt = rows[0].y - rows[0].up - 14 - (CAN[0].n ? CAN[0].n * PASO : 0); }
  const pletY = bot - 16, ySal = bot + 14;
  /* Altura de cada carril */
  CAN.forEach((C, c) => {
    if (!C.n) { C.y = []; return; }
    if (c === 1 && r0) {
      /* Entre lo de fuera y el cuadro: los que cruzan, fuera; los puentes de la primera fila, dentro. */
      const a = rows[0].y + rows[0].dn + 3, b = rows[1].y - rows[1].up - 3;
      C.y = Array.from({length:C.n}, (_, k) => k < kIn ? a + k * PASO : b - (C.n - 1 - k) * PASO); return;
    }
    const a = c === 0 ? (r0 ? yEnt + 8 : top + 26) : rows[c - 1].y + rows[c - 1].dn + 3, b = c === R ? pletY - 11 : rows[c].y - rows[c].up - 3;
    const ult = Math.max(-1, ...C.seg.filter(s => s.T && !s.B).map(s => s.k)), pri = Math.min(C.n, ...C.seg.filter(s => s.B && !s.T).map(s => s.k));
    C.y = Array.from({length:C.n}, (_, k) => k <= ult && ult < pri ? a + k * PASO : k >= pri && ult < pri ? b - (C.n - 1 - k) * PASO : null);
    const mid = C.y.map((v, k) => v == null ? k : -1).filter(k => k >= 0); const u0 = ult < pri ? a + (ult + 1) * PASO : a, u1 = ult < pri ? b - (C.n - pri) * PASO : b, st = mid.length ? (u0 + u1) / 2 - (mid.length - 1) * PASO / 2 : 0;
    mid.forEach((k, i) => { C.y[k] = st + i * PASO; });
  });
  /* ---- Recorrido de cada cable ---- */
  const YP = p => p.ent ? yEnt : p.ex ? null : rows[p.r].y + p.y;
  const cab = [];
  G.enl.forEach(L => {
    const pts = [], fin = L.b.ex ? (L.q.c === 'PE' ? pletY + 0.4 : ySal) : YP(L.b); let ini = YP(L.a);
    const xa = L.a.ent && L.q.c === 'PE' ? L.z.x : X(L.a);
    pts.push([xa, ini]);
    L.h.forEach(h => { if (h.recto) return; const y = CAN[h.c].y[h.seg.k]; if (h.via) { const y2 = CAN[h.c].y[h.seg2.k]; pts.push([h.a.x(), y], [h.via, y], [h.via, y2], [h.b.x(), y2]); } else pts.push([h.a.x() < -5000 ? xa : h.a.x(), y], [h.b.x(), y]); });
    pts.push([X(L.b), fin]);
    cab.push({c:L.q.c, key:L.q.key, pts});
  });
  G.slots.forEach(s => { if (s.pe) return; cab.push({c:'PE', key:'PE', pts:[[s.cx, pletY + 0.4], [s.cx, ySal]]}); });
  /* Internos de cada aparato (el conductor que pasa por un toroidal, el térmico bajo su contactor) */
  rows.forEach(f => f.us.forEach(u => u.lazos.forEach(z => cab.push({c:z.c, key:'i', int:true, pts:z.pts.map(q => [u.x + q[0], f.y + q[1]])}))));
  return {m, mods, rows, r0, R, geo, cp, mg, paso, cab, peines, slots:G.slots, pletY, ySal, yEnt, top, bot, W, ancho, redes, by, US, sub, conTerm, pes, nMax:Math.max(...CAN.map(c => c.n))};
}

/* Reparto de los tramos horizontales de un hueco en carriles. Donde un cable baja de la fila de arriba y otro sube
   a la de abajo por la misma vertical, el primero tiene que ir por encima; si eso no se puede cumplir para todos,
   el cable se parte en dos carriles con un salto por un sitio libre. */
function carriles(list){
  const CLR = 2.3; let seg = [];
  const hs = [];
  list.forEach(({h, L}) => { const xa = h.a.x() < -5000 ? (h.b.z ? h.b.x() : h.a.x()) : h.a.x(), xb = h.b.x(); if (h.a.t !== h.b.t && h.a.t !== 'M' && h.b.t !== 'M' && Math.abs(xa - xb) < 0.02) { h.recto = true; return; } if (h.a.t === 'T' && h.a.x() < -5000) { /* tierra de la entrada: baja por el lateral, sin tramo horizontal */ h.recto = true; return; } hs.push({h, L, xa, xb}); });
  const todos = []; list.forEach(({h}) => [h.a, h.b].forEach(e => { if (e.t !== 'M' && e.x() > -5000) todos.push(e.x()); }));
  const hacer = () => {
    seg = [];
    const g = new Map();
    hs.forEach(o => {
      const k = o.L.q.key + (o.L.q.key === 'PE' ? '#' + hs.indexOf(o) : ''); if (!g.has(k)) g.set(k, []);
      if (o.via == null) g.get(k).push({o, x0:Math.min(o.xa, o.xb), x1:Math.max(o.xa, o.xb), pins:[[o.xa, o.h.a.t, o.h.a.v || o.h.a.t], [o.xb, o.h.b.t, o.h.b.v || o.h.b.t]], q:o.L.q.key, w:1});
      else { seg.push({os:[{o, w:1}], x0:Math.min(o.xa, o.via), x1:Math.max(o.xa, o.via), pins:[[o.xa, o.h.a.t, o.h.a.t], [o.via, 'V', 'V']], q:o.L.q.key}); seg.push({os:[{o, w:2}], x0:Math.min(o.xb, o.via), x1:Math.max(o.xb, o.via), pins:[[o.xb, o.h.b.t, o.h.b.t], [o.via, 'V', 'V']], q:o.L.q.key}); }
    });
    for (const L of g.values()) { L.sort((a, b) => a.x0 - b.x0); let cur = null; L.forEach(s => { if (cur && s.x0 <= cur.x1 + 0.05) { cur.x1 = Math.max(cur.x1, s.x1); cur.pins.push(...s.pins); cur.os.push({o:s.o, w:1}); } else { cur = {os:[{o:s.o, w:1}], x0:s.x0, x1:s.x1, pins:s.pins.slice(), q:s.q}; seg.push(cur); } }); }
    seg.forEach(s => { s.T = s.pins.some(p => p[1] === 'T'); s.B = s.pins.some(p => p[1] === 'B'); s.M = s.pins.some(p => p[1] === 'M'); s.sobre = []; s.k = -1; });
    /* a tiene que ir por encima de b */
    seg.forEach(a => a.pins.forEach(p => { if (p[2] !== 'T') return; seg.forEach(b => { if (a === b || a.q === b.q && a.q !== 'PE') return; if (b.pins.some(q => q[2] === 'B' && Math.abs(q[0] - p[0]) < CLR) && !b.sobre.includes(a)) b.sobre.push(a); }); }));
  };
  for (let it = 0; it < 60; it++) {
    hacer();
    let k = 0, rest = seg.slice(), roto = null;
    const clase = s => s.T && !s.B ? 0 : s.B && !s.T ? 2 : 1;
    const turno = s => { const M = s.pins.find(p => p[1] === 'M'), c = clase(s); if (!M || c === 1) return (c === 2 ? 1e6 : -1e6) + s.x0; const izq = Math.abs(M[0] - s.x0) < 0.01, p = izq ? s.x1 : s.x0; return (izq ? 1 : -1) * (c === 0 ? 1 : -1) * p; };
    while (rest.length) {
      const ok = rest.filter(s => s.sobre.every(a => a.k >= 0 && a.k < k)); if (!ok.length) { if (!rest.some(s => s.sobre.every(a => a.k >= 0))) { roto = rest; break; } k++; continue; }
      const cl = Math.min(...ok.map(clase)), pista = [];
      ok.sort((a, b) => clase(a) - clase(b) || turno(a) - turno(b)).forEach(s => { if (clase(s) !== cl && clase(s) === 2 && cl !== 2) return; if (pista.some(t => s.x0 < t.x1 + 3 && s.x1 > t.x0 - 3)) return; pista.push(s); });
      pista.forEach(s => { s.k = k; }); rest = rest.filter(s => s.k < 0); k++;
    }
    if (!roto) { seg.forEach(s => s.os.forEach(z => { if (z.w === 2) z.o.h.seg2 = s; else z.o.h.seg = s; })); hs.forEach(o => { o.h.via = o.via != null ? o.via : null; }); return {n:k, seg}; }
    /* Nudo: se parte en dos el tramo más corto de los que lo forman, por una vertical libre. */
    const c = roto.flatMap(s => s.os.map(z => z.o)).filter(o => o.via == null && o.h.a.t !== 'M' && o.h.b.t !== 'M').sort((a, b) => Math.abs(a.xa - a.xb) - Math.abs(b.xa - b.xb))[0] || roto.flatMap(s => s.os.map(z => z.o)).find(o => o.via == null);
    if (!c) return null;
    const usados = todos.concat(hs.filter(o => o.via != null).map(o => o.via)), x0 = Math.min(c.xa, c.xb), x1 = Math.max(c.xa, c.xb); let v = null;
    for (let d = 0; d < 600 && v == null; d++) for (const x of [(x0 + x1) / 2 + d, (x0 + x1) / 2 - d]) if (usados.every(u => Math.abs(u - x) >= CLR + 0.3)) { v = x; break; }
    if (v == null) return null;
    c.via = v;
  }
  return null;
}

