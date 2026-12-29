/* ---------- Leyenda: cada aparato y cada circuito, con sus datos ---------- */
function leyenda(m){
  const L = [], mA = v => sensTxt(v);
  recorrer(m, (nd, d) => {
    const p = nd.p, t = TY[nd.k], H = hijosDe(m, nd.id);
    const cc = n => [nz(n.p.circ), nz(n.p.desc), nz(n.p.cable), nz(n.p.pot), nz(n.p.extra)].filter(Boolean).join('  ·  ');
    if (t.load) {
      const par = m.nodes.find(x => x.id === nd.par);
      if (par && hijosDe(m, par.id).length === 1 && nd.k === 'circ') return;
      L.push({d, s:nd.k === 'tt' ? 'Tierra  ·  ' + jn(p.desc, p.extra) : (cc(nd) || 'Circuito sin nombre') + (nd.phE && m.sys.tri && nd.cs.filter(esF).length === 1 ? '  ·  fase ' + nd.phE : '')}); return;
    }
    const v = [];
    if (nz(p.In)) v.push(nz(p.curva) ? 'curva ' + p.curva + ', ' + inA(p.In) : inA(p.In)); else if (t.f.includes('In') && t.req.includes('In')) v.push('intensidad sin indicar');
    if (nz(p.rango)) v.push('regulación ' + p.rango + ' A');
    if (t.f.includes('sens')) v.push(nz(p.sens) ? mA(p.sens) : 'sensibilidad sin indicar');
    if (nz(p.clase)) v.push('tipo ' + p.clase);
    if (t.f.includes('polos') && nd.k !== 'ext') v.push(nd.pol + (nd.sup.polos ? ' (supuesto)' : ''));
    if (nz(p.pdc)) v.push(un(p.pdc, 'kA')); if (nz(p.icu)) v.push(un(p.icu, 'kA'));
    if (nd.k === 'sob' && nz(p.imax)) v.push('Imax ' + un(p.imax, 'kA')); if (nd.k === 'sob' && nz(p.up)) v.push('Up ' + un(p.up, 'kV'));
    if (nz(p.kw)) v.push(un(p.kw, 'kW')); if (nz(p.va)) v.push(un(p.va, 'VA')); if (nz(p.us)) v.push(p.us); if (nz(p.v)) v.push(p.v); if (nz(p.rel)) v.push(p.rel);
    if (nz(p.nota) && plain(p.nota) !== 'sobretensiones') v.push(p.nota);
    if (m.sys.tri && nd.phE && nd.cs.filter(esF).length === 1) v.push('fase ' + nd.phE);
    const nom = nd.k === 'ext' || nd.k === 'extl' ? nz(p.nombre) || 'Aparato' : nd.k === 'iga' ? 'Interruptor general automático' : nomTipo(nd);
    let s = [nd.et, nom, v.join(', ')].filter(Boolean).join('  ·  ');
    if (nz(nd.cable)) s += '  ·  cable ' + nd.cable;
    if (H.length === 1 && H[0].k === 'circ') { const c = cc(H[0]), c2 = nd.et === nz(H[0].p.circ) ? c.replace(/^[^·]*·\s*/, x => H[0].p.circ && c.indexOf('·') > 0 ? '' : x) : c; if (c2 && c2 !== nd.et) s += '  →  ' + c2; }
    L.push({d, s});
  });
  return L;
}

/* ---------- Del montaje al esquema: hoja, escala, aparatos, cables y rótulos ---------- */
function montar(m, base, uid){
  resolver(m);
  if (m.av.some(a => a.lvl === 'ko')) throw Object.assign(new Error('faltan datos'), {ko:true});
  m.nodes.forEach(nd => { if (nd.k !== 'bor') return; const c = [nd.cable].concat(m.nodes.filter(x => x.par === nd.id).map(x => x.p.cable || x.cable)).map(secTxt2).filter(Boolean)[0]; nd.sec = c || ''; });
  const L = leyenda(m), notas = [];
  const tri = m.sys.tri;
  notas.push('Cables (ITC-BT-19)  ·  ' + (tri ? 'marrón L1, negro L2, gris L3' : 'marrón fase') + (m.sys.n === false ? '' : ', azul neutro') + ', amarillo-verde tierra');
  const LS = 2.3;
  let bien = null;
  /* Se prueban varios anchos de cuadro y se queda el que se ve más grande en la hoja sin pisar el cajetín. */
  const CANDS = [['a4', 'l', 0.5], ['a4', 'p', 0.5], ['a4', 'l', 0.4], ['a4', 'p', 0.4], ['a3', 'l', 0.5], ['a3', 'p', 0.5], ['a3', 'l', 0.4], ['a3', 'p', 0.4], ['a3', 'l', 0.333], ['a3', 'p', 0.333], ['a3', 'l', 0.25], ['a3', 'p', 0.25], ['a3', 'l', 0.2], ['a3', 'p', 0.2], ['a3', 'l', 0.167], ['a3', 'p', 0.167], ['a3', 'l', 0.125], ['a3', 'p', 0.125], ['a3', 'l', 0.1], ['a3', 'p', 0.1]];
  const dis = []; [12, 18, 24, 36, 48].forEach(k => { if (base && base.sinMods && base.sinMods.includes(k)) return; const D = disponer(m, k); if (D) dis.push(D); });
  if (!dis.length) throw Object.assign(new Error('no cabe'), {grande:true});
  const rot = D => D.slots.filter(s => !s.pe).map(s => { const n = s.nd, p = n.p, par = m.nodes.find(x => x.id === n.par); if (s.tt) return {s, a:nz(p.desc) || 'Tierra', b:nz(p.extra), largo:true}; const c = nz(p.circ), nom = c || (par ? par.et : ''); return {s, c:nom, a:jn(nom, p.desc) || 'Circuito', b:jn(p.cable, p.pot), sec:secTxt2(p.cable)}; });
  const prueba = (D, fmt, orient, sc) => {
    const [PW, PH] = pageSize({fmt, orient}), R = rot(D), corto = R.every(r => !r.largo && r.c && r.c.length <= 6);
    const fs = corto ? Math.max(1.2, Math.min(3.2, 4.4 * sc)) : Math.max(1.2, Math.min(2.6, 4.6 * sc)), fs2 = corto ? Math.max(1, Math.min(2.6, 3.4 * sc)) : fs * 0.92;
    /* Rótulos de las salidas: cortos (circuito y sección, uno al lado de otro) o en vertical con el nombre entero */
    const lev = []; let ext = 0;
    const labs = R.slice().sort((a, b) => a.s.cx - b.s.cx).map(r => {
      if (corto) { const w1 = textW(r.c, fs, true), w2 = r.sec ? textW(r.sec, fs2, false) : 0, hw = Math.max(w1, w2) / 2, x = r.s.cx * sc; let k = lev.findIndex(e => x - hw > e + 0.8); if (k < 0) { lev.push(-1e9); k = lev.length - 1; } lev[k] = x + hw; ext = Math.max(ext, (k + 1) * (fs + fs2) * 1.35 + 1); return Object.assign(r, {k, w1, w2}); }
      const cut = t => { t = String(t); while (t.length > 4 && textW(t, fs, true) > 58) t = t.slice(0, -2).trimEnd() + '…'; return t; };
      const o = Object.assign(r, {a:cut(r.a), b:cut(r.b)}); ext = Math.max(ext, textW(o.a, fs, true) + 1.5, textW(o.b, fs2, false) + 1.5); return o;
    });
    const X0 = 18, topY = Math.min(D.top, D.yEnt - 0), entTxt = 2 * 3.8, Y0 = 16 + entTxt;
    const bx = [X0, 14, X0 + D.W * sc, Y0 + (D.ySal - topY) * sc + 1 + ext];
    const anchoFuera = D.r0 ? (D.mg + D.rows[0].w) * sc : 0; bx[2] = Math.max(bx[2], X0 + anchoFuera);
    const cb = base && base.sinCaj ? null : [PW - 10 - Math.min(170, PW - 20), PH - 36, PW - 10, PH - 10];
    const hit = (a, b) => b && a[0] < b[2] + 3 && a[2] > b[0] - 3 && a[1] < b[3] + 3 && a[3] > b[1] - 3;
    if (bx[2] > PW - 12 || bx[3] > PH - 12 || hit(bx, cb)) return null;
    /* Leyenda: a la derecha o debajo, en una, dos o tres columnas */
    const tx = L.map(l => '\u00a0\u00a0\u00a0\u00a0'.repeat(l.d) + l.s).concat('', notas);
    for (const ls of [LS, 2, 1.8]) for (const nc of [1, 2, 3]) {
      const per = Math.ceil(tx.length / nc), cols = Array.from({length:nc}, (_, i) => tx.slice(i * per, (i + 1) * per)).filter(c => c.length), ws = cols.map(c => Math.max(...c.map(t => textW(t, ls, false))) + 5), h = per * ls * 1.25 + 7, w = ws.reduce((a, b) => a + b, 0);
      for (const q of [[bx[2] + 8, 16], [X0, bx[3] + 7]]) { const r = [q[0], q[1], q[0] + w, q[1] + h]; if (r[2] <= PW - 12 && r[3] <= PH - 12 && !hit(r, cb)) return {D, fmt, orient, sc, X0, Y0:Y0 - topY * sc, labs, fs, fs2, corto, ley:{x:q[0], y:q[1], cols, ws, ls}}; }
    }
    return null;
  };
  for (const [f, o, sc] of CANDS) { const ok = dis.map(D => prueba(D, f, o, sc)).filter(Boolean).sort((a, b) => a.D.W * a.D.geo.H - b.D.W * b.D.geo.H); if (ok.length) { bien = ok[0]; break; } }
  if (!bien) throw Object.assign(new Error('no cabe en la hoja'), {grande:true});
  const {D, sc, X0, Y0} = bien, els = [], r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
  const cx0 = r2(X0), cy0 = r2(Y0), SX = x => cx0 + (x + D.mg) * sc, SY = y => cy0 + y * sc;
  const pon = (k, x, y, p, r) => { const e = {type:'sym', id:uid(), k, x:r3(SX(x)), y:r3(SY(y)), r:r || 0, p}; if (sc !== 1) e.sc = sc; els.push(e); return e; };
  pon('d2cuadro', -D.mg, 0, Object.assign(defaults('d2cuadro'), D.cp, {vista:'Interior (sin tapa)', nombre:nz(m.cuadro).slice(0, 22) || 'CGMP'}));
  const apar = [];
  D.rows.forEach(f => f.us.forEach(u => u.parts.forEach(q => { const e = pon(q.k, u.x + q.dx, f.y + q.dy, q.p, q.r); apar.push({id:e.id, nd:u.nd.id, u}); })));
  D.peines.forEach(q => { const a = q.us[0], l = q.us[q.us.length - 1]; pon('d2peine', a.x, D.rows[q.r].y - 33, Object.assign(defaults('d2peine'), {polos:q.n === 4 ? '3P+N' : '1P+N', mods:String(Math.round((l.x + l.w - a.x) / MOD))}, /^L[23]$/.test(q.fase) && q.n === 2 ? {fase:q.fase} : {})); });
  const pl = {x:-D.mg + 12, L:D.W - 24};
  pon('d2pletina', pl.x, D.pletY, Object.assign(defaults('d2pletina'), {L:String(r2(pl.L)), tor:D.slots.map(s => r2(s.cx - pl.x)).sort((a, b) => a - b).map(String).join('; ')}));
  /* Cables, cada uno con su color; los extremos, justo en el centro del tornillo */
  const cw = Math.max(0.15, r2(Math.min(2.2, 0.75 * PASO) * sc)), TS = els.filter(e => e.type === 'sym').flatMap(e => symTerms(e));
  const justo = p => { const t = TS.find(t => Math.abs(t.x - p[0]) < 0.05 && Math.abs(t.y - p[1]) < 0.05); return t ? [t.x, t.y] : p; };
  D.cab.forEach(c => { let pts = c.pts.map(p => [r3(SX(p[0])), r3(SY(p[1]))]); pts[0] = justo(pts[0]); pts[pts.length - 1] = justo(pts[pts.length - 1]); if (pts.length > 2) { const n = pts.length, i0 = Math.abs(c.pts[0][0] - c.pts[1][0]) < 1e-6, i1 = Math.abs(c.pts[n - 1][0] - c.pts[n - 2][0]) < 1e-6; if (i0) pts[1][0] = pts[0][0]; if (i1) pts[n - 2][0] = pts[n - 1][0]; } pts = simplify(pts); if (pts.length >= 2) els.push({type:'wire', id:uid(), pts, k:'cable', n:'', txt:'', col:COLC[c.c] || 'negro', cw}); });
  /* Rótulos: la entrada arriba y cada salida debajo */
  const T = (x, y, s, size, b, rr) => els.push({type:'text', id:uid(), x:r2(x), y:r2(y), s:String(s), size:r2(size), b:!!b, rot:rr ? -90 : 0});
  const ent = [];
  m.raices.forEach(r => {
    const q = [...D.redes.values()].filter(z => z.ent === r.i && z.src.length && z.src[0].ent), xs = q.map(z => z.src[0].fx).filter(v => v != null && isFinite(v)); if (!xs.length) return;
    const x = SX(Math.min(...xs)), y = SY(D.yEnt), red = r.red ? jn(r.red.ref, r.red.nombre, r.red.tension) : (nz(r.txt) || (r.desde ? 'Desde ' + r.desde : '')), di = nz(r.di);
    ent.push({x:x - 1, y, L:[[red.slice(0, 70), true], [di.slice(0, 90), false]].filter(z => z[0])});
  });
  /* Si hay varias entradas, cada rótulo se queda en el hueco que tiene hasta la siguiente. */
  ent.sort((a, b) => a.x - b.x).forEach((z, i) => { const sig = ent[i + 1], hueco = sig ? sig.x - z.x - 2 : 1e9, n = z.L.length; z.L.forEach(([s, b], j) => { let t = s, sz = 2.4; while (sz > 1.5 && textW(t, sz, b) > hueco) sz -= 0.1; while (t.length > 3 && textW(t, sz, b) > hueco) t = t.slice(0, -2).trimEnd() + '…'; T(z.x, z.y - 4.2 - (n - 1 - j) * 3.4, t, sz, b); }); });
  const yL = SY(D.ySal) + 1;
  bien.labs.forEach(l => {
    const x = SX(l.s.cx);
    if (bien.corto) { const y = yL + l.k * (bien.fs + bien.fs2) * 1.35; T(x - l.w1 / 2, y, l.c, bien.fs, true); if (l.sec) T(x - l.w2 / 2, y + bien.fs * 1.2, l.sec, bien.fs2, false); return; }
    const wA = textW(l.a, bien.fs, true), wB = textW(l.b, bien.fs2, false), two = !!l.b, a = bien.fs * 1.25, b = bien.fs2 * 1.25;
    T(x - (two ? (a + b) / 2 : a / 2) + bien.fs * 0.2, yL + wA, l.a, bien.fs, true, true); if (two) T(x - (a + b) / 2 + a + bien.fs2 * 0.2, yL + wB, l.b, bien.fs2, false, true);
  });
  const ly = bien.ley; T(ly.x, ly.y, nz(m.titulo) || 'Cuadro en 2D, según el unifilar', 3.2, true);
  let lx = ly.x; ly.cols.forEach((c, i) => { T(lx, ly.y + 6, c.join('\n'), ly.ls, false); lx += ly.ws[i]; });
  return {els, page:{fmt:bien.fmt, orient:bien.orient, cajetin:true}, escala:'1:' + es(Math.round(10 / sc) / 10), D, sc, SX, SY, apar};
}
function secTxt2(c){ c = nz(c); const m = /[x×G]\s*\(?\s*(?:1\s*[x×]\s*)?(\d+(?:[.,]\d+)?)/i.exec(c) || /(\d+(?:[.,]\d+)?)\s*mm/i.exec(c); return m ? m[1].replace('.', ',') + ' mm²' : ''; }

