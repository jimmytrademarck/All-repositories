/* ======================= Comprobación =======================
   Con el dibujo ya hecho se vuelve a leer desde cero, tornillo a tornillo y cable a cable, y se compara con lo que
   manda el unifilar: cada borne tiene que estar unido a los que le tocan y a ninguno más, con su color, y dos
   conductores distintos no se pueden pisar. Si algo no cuadra, el 2D no se da por bueno. */
function comprobar(m, r, doc){
  const mal = [], E = new Map(doc.els.map(e => [e.id, e])), sc = r.sc, uf = UF(), P = [];
  const by = new Map(m.nodes.map(n => [n.id, n])), D = r.D;
  /* De qué viene cada conductor de cada aparato, mirando solo el árbol */
  const viene = (par, raiz, c) => { let id = par, k = 0; while (id && k++ < 999) { const n = by.get(id); if (n.k === 'traf' || n.k === 'fte') return n.id + ':' + c; if (n.cs.includes(c)) return n.id + ':' + c; id = n.par; } return 'E' + raiz + ':' + c; };
  const punto = (x, y, key, c, que) => { P.push({x, y, key, c, que, i:P.length}); uf.f(P.length - 1); };
  const parte = new Map(); r.apar.forEach(a => { if (!parte.has(a.u)) parte.set(a.u, []); parte.get(a.u).push(E.get(a.id)); });
  let nAp = 0;
  D.rows.forEach(f => f.us.forEach(u => {
    const els = parte.get(u) || []; if (els.length !== u.parts.length || els.some(e => !e)) { mal.push('falta un aparato'); return; }
    nAp++; u.parts.forEach((q, i) => { if (els[i].k !== q.k) mal.push('aparato cambiado'); });
    const o = els[0], q0 = u.parts[0], ox = o.x - q0.dx * sc, oy = o.y - q0.dy * sc, W = t => [ox + t[0] * sc, oy + t[1] * sc];
    const TT = els.flatMap(e => symTerms(e)), nd = u.nd, e1 = nd.e1 || {par:nd.par, raiz:nd.raiz};
    const real = (w, t) => { if (['d2cajamol', 'd2vf', 'd2termico', 'd2ti', 'd2toro'].some(k => u.parts.some(z => z.k === k))) return; if (!TT.some(z => Math.abs(z.x - w[0]) < 0.06 && Math.abs(z.y - w[1]) < 0.06)) mal.push(nombreDe(m, nd) + ': un cable no llega a su tornillo'); void t; };
    if (nd.k !== 'chg' || nd.e1 || !nd.e2) Object.keys(u.ins).forEach(c => u.ins[c].forEach(t => { const w = W(t); real(w, t); punto(w[0], w[1], viene(e1.par, e1.raiz, c), c, nombreDe(m, nd)); }));
    if (u.ins2 && nd.e2) Object.keys(u.ins2).forEach(c => u.ins2[c].forEach(t => { const w = W(t); real(w, t); punto(w[0], w[1], viene(nd.e2.par, nd.e2.raiz, c), c, nombreDe(m, nd)); }));
    const dueno = u.term ? u.term.id : nd.id;
    Object.keys(u.outs).forEach(c => u.outs[c].forEach(t => { const w = W(t); real(w, t); punto(w[0], w[1], dueno + ':' + c, c, nombreDe(m, nd)); }));
    u.pe.forEach(t => { const w = W(t); real(w, t); punto(w[0], w[1], 'PE', 'PE', nombreDe(m, nd)); });
  }));
  if (nAp + D.sub.size !== m.nodes.filter(n => !TY[n.k].load).length) mal.push('no están todos los aparatos');
  const plet = doc.els.find(e => e.k === 'd2pletina'); if (!plet) mal.push('falta la pletina de tierra'); else symTerms(plet).forEach(t => punto(t.x, t.y, 'PE', 'PE', 'pletina'));
  const nP = P.length; for (let i = 0; i < nP; i++) if (P[i].que === 'pletina') uf.u(i, P.findIndex(z => z.que === 'pletina'));
  /* Salidas de cada circuito (las puntas de abajo) y entradas (las de arriba) */
  const SX = r.SX, SY = r.SY;
  D.slots.forEach(s => { if (s.pe) return; punto(SX(s.cx), SY(D.ySal), 'PE', 'PE', nombreDe(m, s.nd)); if (s.tt) return; s.nd.cs.forEach((c, i) => punto(SX(s.fin[i].fx), SY(D.ySal), viene(s.nd.par, s.nd.raiz, c), c, nombreDe(m, s.nd))); });
  if (D.slots.filter(s => !s.pe).length !== m.nodes.filter(n => TY[n.k].load).length) mal.push('no están todos los circuitos');
  for (const q of D.redes.values()) if (q.ent != null && q.src.length && q.src[0].ent) punto(SX(q.src[0].fx), SY(D.yEnt), q.key, q.c, 'la entrada');
  const w = doc.els.filter(e => e.type === 'wire'), nInt = D.cab.filter(c => c.int).length;
  if (w.length !== D.cab.length) mal.push('falta algún cable');
  const en = p => { const L = P.filter(z => Math.abs(z.x - p[0]) < 0.07 && Math.abs(z.y - p[1]) < 0.07); return L; };
  const comp = new Array(w.length).fill(null); let sueltos = 0;
  w.forEach((e, i) => {
    const c = D.cab[i]; if (c.int) { comp[i] = 'int' + i; return; }
    const a = en(e.pts[0]), b = en(e.pts[e.pts.length - 1]), ent = c.c === 'PE' && !a.length && Math.abs(e.pts[0][1] - SY(D.yEnt)) < 0.07;
    if ((!a.length && !ent) || !b.length) { sueltos++; return; }
    if (e.col !== COLC[c.c]) mal.push('un cable con el color cambiado');
    a.concat(b).forEach(z => { if (z.c !== c.c && COLC[z.c] !== COLC[c.c]) mal.push(z.que + ': le llega un cable que no es el suyo'); uf.u((a[0] || b[0]).i, z.i); });
    comp[i] = (a[0] || b[0]).i;
  });
  void nInt; if (sueltos) mal.push(sueltos + ' cables sin llegar a su borne');
  /* Peines: unen los bornes de arriba que tienen debajo, polo a polo */
  doc.els.filter(e => e.k === 'd2peine').forEach(e => { const n = nPol(e.p.polos), M = Math.round(+e.p.mods), pr = []; for (let k = 0; k < M; k++) { const x = e.x + (k * MOD + MOD / 2) * sc, z = P.find(q => Math.abs(q.x - x) < 0.07 && Math.abs(q.y - (e.y - 2.156 * sc)) < 0.2 && q.c !== 'PE'); if (!z) { mal.push('un diente del peine no cae en ningún borne'); continue; } if (pr[k % n] == null) pr[k % n] = z.i; else uf.u(pr[k % n], z.i); } });
  const porKey = new Map(), porComp = new Map();
  P.forEach(z => { if (z.que === 'pletina' && false) return; const c = uf.f(z.i); if (!porKey.has(z.key)) porKey.set(z.key, new Set()); porKey.get(z.key).add(c); if (!porComp.has(c)) porComp.set(c, new Set()); porComp.get(c).add(z.key); });
  let conex = 0;
  porKey.forEach((s, k) => { conex += 1; if (s.size > 1) { const z = P.filter(q => q.key === k).map(q => q.que); mal.push('sin unir: ' + [...new Set(z)].slice(0, 3).join(', ')); } });
  porComp.forEach((s, c) => { if (s.size > 1) mal.push('unidos por error: ' + [...new Set(P.filter(q => uf.f(q.i) === c).map(q => q.que))].slice(0, 3).join(', ')); });
  /* Dos conductores distintos no pueden ir uno encima de otro */
  const S = []; w.forEach((e, i) => { if (comp[i] == null) return; const id = typeof comp[i] === 'number' ? uf.f(comp[i]) : comp[i]; for (let j = 0; j + 1 < e.pts.length; j++) { const a = e.pts[j], b = e.pts[j + 1], h = Math.abs(a[1] - b[1]) < 0.005, v = Math.abs(a[0] - b[0]) < 0.005; if (!h && !v) { mal.push('un cable torcido'); continue; } S.push(h ? {h, c:a[1], a:Math.min(a[0], b[0]), b:Math.max(a[0], b[0]), id} : {h, c:a[0], a:Math.min(a[1], b[1]), b:Math.max(a[1], b[1]), id}); } });
  let pisados = 0; const lim = 1.9 * sc;
  [true, false].forEach(h => { const L = S.filter(s => s.h === h).sort((a, b) => a.c - b.c); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length && L[j].c - L[i].c < lim; j++) if (L[i].id !== L[j].id && Math.min(L[i].b, L[j].b) - Math.max(L[i].a, L[j].a) > 0.12 * sc * 10) pisados++; });
  return {ok:!mal.length && !pisados, mal:[...new Set(mal)], pisados, aparatos:nAp + D.sub.size, circuitos:m.nodes.filter(n => n.k === 'circ').length, cables:w.length, conexiones:P.length, redes:conex};
}
/* Si en el unifilar hay varios recuadros con aparatos dentro (cuadro general, subcuadro…), cada uno es un cuadro
   aparte: el de arriba lleva la salida hacia el otro, y el otro dice de dónde le llega. */
function partir(m){
  resolver(m);
  const dev = n => !TY[n.k].load, by = new Map(m.nodes.map(n => [n.id, n])), F = [...new Set(m.nodes.filter(n => dev(n) && n.fr >= 0).map(n => n.fr))];
  if (F.length === 1) m.cuadro = nz(m.frames[F[0]]);
  if (F.length < 2) return [m];
  const de = new Map();
  recorrer(m, n => { const p = n.par ? de.get(n.par) : null; de.set(n.id, dev(n) && n.fr >= 0 ? n.fr : p != null && p >= 0 ? p : -1); });
  const primera = n => { if (de.get(n.id) >= 0) return de.get(n.id); for (const h of ordenHijos(m, n.id)) { const f = primera(h); if (f >= 0) return f; } return -1; };
  recorrer(m, n => { if (de.get(n.id) < 0) de.set(n.id, primera(n)); });
  const resto = m.nodes.filter(n => de.get(n.id) < 0); resto.forEach(n => { const p = n.par && de.get(n.par); de.set(n.id, p >= 0 ? p : F[0]); });
  const nomF = f => nz(m.frames[f]) || 'Cuadro ' + (F.indexOf(f) + 1);
  return F.map(f => {
    const s = {nodes:[], raices:[], sys:Object.assign({}, m.sys), frames:m.frames, cuadro:nomF(f), notes:[], issues:[], varios:true}, rz = new Map();
    m.nodes.forEach(n => {
      if (de.get(n.id) !== f) return;
      const c = Object.assign({}, n, {p:Object.assign({}, n.p), sup:{}}); if (n.phE && n.phE !== 'L') c.ph = n.phE;
      if (!n.par) { const k = 'r' + n.raiz; if (!rz.has(k)) { rz.set(k, s.raices.length); s.raices.push(Object.assign({}, m.raices[n.raiz], {i:s.raices.length})); } c.raiz = rz.get(k); }
      else if (de.get(n.par) !== f) { const p = by.get(n.par), k = 'n' + n.par; if (!rz.has(k)) { rz.set(k, s.raices.length); s.raices.push({i:s.raices.length, src:null, red:null, di:nz(n.cable), txt:'', desde:jn(p.et, nomF(de.get(n.par)))}); s.sys.base = (p.cout || []).slice(); } c.par = null; c.raiz = rz.get(k); c.cable = ''; }
      s.nodes.push(c);
    });
    /* Un aparato que alimenta a otro cuadro: en este sale como un circuito hacia él. */
    const ya = new Set();
    m.nodes.forEach(n => { if (!n.par || de.get(n.par) !== f || de.get(n.id) === f) return; const k = n.par + '>' + de.get(n.id); if (ya.has(k)) return; ya.add(k); s.nodes.push({id:n.id + 'x', k:'circ', par:n.par, raiz:0, p:{circ:'', desc:nomF(de.get(n.id)), cable:nz(n.cable), pot:'', extra:''}, sup:{}, duda:[], el:[], cable:'', fases:0}); });
    const fix = (id, r) => s.nodes.forEach(n => { if (n.par === id) { n.raiz = r; fix(n.id, r); } }); s.nodes.filter(n => !n.par).forEach(n => fix(n.id, n.raiz));
    return s;
  });
}

return {TY, PSET, leer, resolver, nombreDe, hijosDe, ordenHijos, recorrer, quitar, desciende, leerTextos, resolverC, tipoDeTexto, normPol, disponer, montar, leyenda, comprobar, partir, nomTipo};
})();

