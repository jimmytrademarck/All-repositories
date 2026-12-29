/* ======================= Leer el esquema ======================= */
function leer(doc){
  const out = {nodes:[], issues:[], notes:[], sys:null, di:'', red:null, imp:false, d2:0, cuadros:[], vacio:false};
  const issue = (lvl, msg, id, en) => out.issues.push({lvl, msg, id:id || null, en:en ? [en[0] - 3, en[1] - 3, en[0] + 3, en[1] + 3] : null});
  const els = (doc && doc.els) || [], pieces = [], textos = [], frames = [];
  /* ---- 1. Piezas: símbolos, cables y textos ---- */
  let W = els.filter(e => e.type === 'wire' && Array.isArray(e.pts) && e.pts.length >= 2).map(e => ({id:e.id, pts:e.pts.map(p => [p[0], p[1]]), txt:nz(e.txt), nd:!!e.nd, imp:e.nd || e.lw != null}));
  els.forEach(e => {
    if (e.type === 'frame') { frames.push({bb:[e.x, e.y, e.x + e.w, e.y + e.h], s:nz(e.s), a:e.w * e.h}); return; }
    if (e.type === 'text') {
      if (e.ang != null) textLines(e).forEach(L => { if (nz(L.s)) textos.push(textoPieza(L.x, L.y, L.w, +e.size || 2.5, +e.ang || 0, nz(L.s))); });
      else { const size = +e.size || 3.5, lh = size * 1.25; nz(e.s).split('\n').forEach((s, i) => { if (!nz(s)) return; const w = textW(s, size, !!e.b); textos.push(e.rot === -90 ? textoPieza(e.x + lh * (i + 0.5) + size * 0.15, e.y, w, size, -90, nz(s)) : textoPieza(e.x, e.y + lh * (i + 0.5) + size * 0.35, w, size, 0, nz(s))); }); }
    }
  });
  const shx = (doc.shx || []).map(t => textoPieza(t[1], t[2], t[3], t[4], t[5], nz(t[0]))); shx.forEach(t => textos.push(t));
  const syms = els.filter(e => e.type === 'sym' && SYM[e.k]);
  const impS = syms.filter(e => e.k.slice(0, 2) === 'u:');
  const slot = new Map();
  impS.forEach(e => {
    const d = IMP.lib.ULIB[e.k]; if (!d || d.bg || /^Marco y cajet/.test(d.n || '')) return;
    const L = []; symPrims(e, null, []).forEach(p => { if (p.t === 'x' && nz(p.s)) L.push(textoPieza(p.x, p.y, p.fw || textW(p.s, p.size, p.bold, p.ff), p.size, p.rot || 0, nz(p.s))); });
    slot.set(e, L);
  });
  const medT = (() => { const a = [...slot.values()].flat().concat(impS.length ? textos : []).map(t => t.size).sort((p, q) => p - q); return a.length ? a[Math.floor(a.length / 2)] : 2.5; })();
  const K = impS.length ? Math.max(0.5, Math.min(1.6, medT / 2.5)) : 1;
  syms.forEach(e => {
    const T = symTerms(e).map(t => [t.x, t.y]);
    if (SYM[e.k].d2) { out.d2++; return; }
    if (e.k.slice(0, 2) === 'u:') {
      const d = IMP.lib.ULIB[e.k]; if (!slot.has(e)) return;
      const k = symScale(e), gb = IMP.lib.bb(d.g, [], []), g = d.g.length ? [gb[0] + 0.3, gb[1] + 0.3, gb[2] - 0.3, gb[3] - 0.3] : null;
      const L = slot.get(e);
      if (!g) { L.forEach(t => textos.push(t)); return; }
      const a = rotPt(g[0] * k, g[1] * k, e.r || 0), c = rotPt(g[2] * k, g[3] * k, e.r || 0);
      const bb = bbOf([[e.x + a[0], e.y + a[1]], [e.x + c[0], e.y + c[1]]]), sl = shx.length ? sinLetras(d, e, shx) : d, f = forma(sl, K), big = Math.hypot(bb[2] - bb[0], bb[3] - bb[1]) > 46 * K;
      if (!sl.g.length && !T.length) return; /* eran solo letras */
      const pc = {i:pieces.length, el:e, imp:true, T, bb, f, dentro:[], lines:[], big, cls:'?'};
      if (big && !T.length) { L.forEach(t => textos.push(t)); return; }
      /* Los textos que caen dentro del dibujo son suyos; los de al lado se reparten después mirando todo el plano. */
      L.forEach(t => { const m = [(t.bb[0] + t.bb[2]) / 2, (t.bb[1] + t.bb[3]) / 2]; if (inBB(m, bb, 0.2) && t.bb[2] - t.bb[0] <= (bb[2] - bb[0]) * 1.25 + 1) pc.dentro.push(t.s); else textos.push(t); });
      pieces.push(pc); return;
    }
    const nat = natural(e);
    if (!nat) return;
    const g = nat.groups || (nat.cls === 'union' ? [T.map((_, i) => i)] : T.map((_, i) => [i]));
    pieces.push(Object.assign({i:pieces.length, el:e, T, bb:symBox(e), lines:[], dentro:[]}, nat, {g}));
  });
  out.imp = impS.length > 0;
  /* Textos que caen dentro de un símbolo importado aunque estuvieran sueltos (o en otro símbolo) */
  if (impS.length) for (let i = textos.length - 1; i >= 0; i--) {
    const t = textos[i], m = [(t.bb[0] + t.bb[2]) / 2, (t.bb[1] + t.bb[3]) / 2];
    const pc = pieces.find(p => p.imp && !p.big && /^(box|circ|fuse|\?)$/.test(p.f.c) && inBB(m, p.bb, 0) && t.bb[2] - t.bb[0] <= (p.bb[2] - p.bb[0]) * 1.1 + 0.6);
    if (pc) { pc.dentro.push(t.s); textos.splice(i, 1); }
  }

  /* ---- 2. Dibujos sobre un cable que no lo cortan (fusible, toroidal, contador…), puntos y rayitas de polos ---- */
  const TOLI = 0.45;
  const pasa = (w, pc) => { /* ¿el cable cruza la pieza de lado a lado por su centro? */
    const c = [(pc.bb[0] + pc.bb[2]) / 2, (pc.bb[1] + pc.bb[3]) / 2], b = pc.bb;
    for (let i = 0; i + 1 < w.pts.length; i++) {
      const p = w.pts[i], q = w.pts[i + 1], h = Math.abs(p[1] - q[1]) < 0.05, v = Math.abs(p[0] - q[0]) < 0.05;
      if (v && Math.abs(p[0] - c[0]) < 1.1 * K && Math.min(p[1], q[1]) < b[1] - 0.05 && Math.max(p[1], q[1]) > b[3] + 0.05) return {i, v:true};
      if (h && Math.abs(p[1] - c[1]) < 1.1 * K && Math.min(p[0], q[0]) < b[0] - 0.05 && Math.max(p[0], q[0]) > b[2] + 0.05) return {i, v:false};
    }
    return null;
  };
  /* La raya de esquina a esquina de una caja (un variador, un inversor…) no es un cable. */
  pieces.filter(p => p.imp && p.T.length && p.f.nr).forEach(pc => {
    const dentro = W.filter(w => w.pts.every(q => inBB(q, pc.bb, 0.4)) && w.pts.some((q, i) => i && Math.abs(q[0] - w.pts[i - 1][0]) > 0.2 && Math.abs(q[1] - w.pts[i - 1][1]) > 0.2)); if (!dentro.length) return;
    W = W.filter(w => !dentro.includes(w));
    pc.T = pc.T.filter(t => W.some(w => dPoly(t, w.pts) <= TOLI) || !dentro.some(w => dPoly(t, w.pts) <= TOLI));
  });
  /* En un contacto abierto, la punta de la palanca no toca el cable de enfrente: ese cable también es suyo. */
  pieces.filter(p => p.imp && p.f.c === 'sw' && p.T.length && p.T.length <= 2).forEach(pc => {
    const t = pc.T[0], b = pc.bb; if (pc.T.some(q => Math.hypot(q[0] - t[0], q[1] - t[1]) > 1.2 * K)) return;
    const cs = []; W.forEach(w => [[w.pts[0], w.pts[1]], [w.pts[w.pts.length - 1], w.pts[w.pts.length - 2]]].forEach(([p, q]) => {
      [[0, 1], [1, 0]].forEach(([c, m]) => { /* c: eje transversal, m: el de la línea */
        if (Math.abs(p[c] - t[c]) > 0.7 * K || Math.abs(q[c] - p[c]) > 0.05) return;
        const dir = Math.sign(p[m] - t[m]); if (!dir || Math.sign(q[m] - p[m]) !== dir) return;
        const borde = dir < 0 ? b[m] : b[m + 2], d = (p[m] - borde) * dir; if (d < -2 * K || d > 2.8 * K || Math.abs(p[m] - t[m]) < 2 * K) return;
        cs.push({p, d:Math.abs(d)});
      });
    }));
    cs.sort((x, y) => x.d - y.d); if (cs.length) pc.T.push(cs[0].p.slice());
  });
  const marcas = [];
  pieces.filter(p => p.imp && !p.T.length).forEach(pc => {
    const cl = pc.f.c;
    if (cl === 'dot') { pc.cls = 'dot'; return; }
    if (cl === 'marks') { const c = [(pc.bb[0] + pc.bb[2]) / 2, (pc.bb[1] + pc.bb[3]) / 2]; pc.cls = 'skip'; marcas.push({c, n:pc.f.diag, w:W.find(w => dPoly(c, w.pts) < 0.8 * K)}); return; }
    const w = W.find(x => pasa(x, pc)); if (!w) { pc.cls = 'suelta'; return; }
    /* Un toroidal suelto justo encima o debajo de un interruptor es parte de ese diferencial. */
    if (cl === 'circ' && !pc.dentro.length) {
      const cx = (pc.bb[0] + pc.bb[2]) / 2, cy = (pc.bb[1] + pc.bb[3]) / 2, sw = pieces.filter(p => p.imp && p.f.c === 'sw' && !p.f.toro && p.T.length && gapBB(p.bb, pc.bb) < 9 * K && (Math.abs(p.T[0][0] - cx) < 1.5 * K || Math.abs(p.T[0][1] - cy) < 1.5 * K)).sort((a, b) => gapBB(a.bb, pc.bb) - gapBB(b.bb, pc.bb))[0];
      if (sw) { sw.f.toro = true; pc.cls = 'skip'; return; }
    }
    if (cl === 'arrow' || cl === 'earth') { pc.cls = 'suelta'; pc.deco = true; return; }
    const s = pasa(w, pc), p = w.pts[s.i], q = w.pts[s.i + 1], up = s.v ? p[1] < q[1] : p[0] < q[0];
    const e1 = s.v ? [p[0], pc.bb[1]] : [pc.bb[0], p[1]], e2 = s.v ? [p[0], pc.bb[3]] : [pc.bb[2], p[1]];
    const A = w.pts.slice(0, s.i + 1).concat([up ? e1 : e2]), B = [up ? e2 : e1].concat(w.pts.slice(s.i + 1));
    W = W.filter(x => x !== w).concat([Object.assign({}, w, {pts:A}), Object.assign({}, w, {pts:B, txt:''})]);
    pc.T = [e1, e2];
  });
  pieces.filter(p => p.imp && p.T.length).forEach(pc => { if (pc.f.c === 'dot') pc.cls = 'dot'; else if (pc.f.c === 'marks') { pc.cls = 'skip'; const c = [(pc.bb[0] + pc.bb[2]) / 2, (pc.bb[1] + pc.bb[3]) / 2]; marcas.push({c, n:pc.f.diag, w:null}); pc.une = true; } });

  /* ---- 3. Qué está unido con qué ---- */
  const uf = UF(), wk = i => 'w' + i, tk = (pc, j) => 'p' + pc.i + '.' + j;
  W.forEach((w, i) => uf.f(wk(i)));
  const tol = (a, b) => a || b ? TOLI : 0.02;
  const libre = [];
  const vivas = pieces.filter(p => p.cls !== 'suelta' && p.cls !== 'ctrl' && !(p.cls === 'skip' && !p.une));
  vivas.forEach(pc => {
    if (pc.cls === 'dot') { const c = [(pc.bb[0] + pc.bb[2]) / 2, (pc.bb[1] + pc.bb[3]) / 2]; W.forEach((w, i) => { if (dPoly(c, w.pts) < 0.5 * K) uf.u('d' + pc.i, wk(i)); }); return; }
    pc.T.forEach((p, j) => { uf.f(tk(pc, j)); W.forEach((w, i) => { if (dPoly(p, w.pts) <= tol(pc.imp, w.imp)) uf.u(tk(pc, j), wk(i)); }); });
    if (pc.une) pc.T.forEach((_, j) => uf.u(tk(pc, 0), tk(pc, j)));
  });
  for (let a = 0; a < vivas.length; a++) for (let b = a + 1; b < vivas.length; b++) { const p = vivas[a], q = vivas[b]; if (gapBB(bbOf(p.T.length ? p.T : [[1e6, 1e6]]), bbOf(q.T.length ? q.T : [[-1e6, -1e6]])) > 1) continue; p.T.forEach((s, i) => q.T.forEach((t, j) => { if (Math.hypot(s[0] - t[0], s[1] - t[1]) <= tol(p.imp, q.imp)) uf.u(tk(p, i), tk(q, j)); })); }
  const toca = (p, self) => { let hit = false; W.forEach((v, j) => { if (j !== self && dPoly(p, v.pts) <= tol(W[self].imp, v.imp)) { uf.u(wk(self), wk(j)); hit = true; } }); if (!hit) hit = vivas.some(pc => pc.cls === 'dot' ? inBB(p, pc.bb, 0.2) : pc.T.some(t => Math.hypot(t[0] - p[0], t[1] - p[1]) <= tol(pc.imp, W[self].imp))); return hit; };
  W.forEach((w, i) => [0, 1].forEach(k => { const p = w.pts[k ? w.pts.length - 1 : 0]; if (!toca(p, i)) libre.push({p, i, a:w.pts[k ? w.pts.length - 2 : 1]}); }));
  /* Uniones apuntadas al abrir el plano (una línea que acaba sobre otra, aunque el programa no pinte el punto) */
  (doc.uni || []).forEach(q => { const L = []; W.forEach((w, i) => { if (w.imp && dPoly(q, w.pts) <= 0.25) L.push(i); }); L.forEach(i => uf.u(wk(L[0]), wk(i))); });
  /* Cables que se quedan a un pelo del borne o de otro cable: se dan por unidos y se avisa. */
  for (let n = libre.length - 1; n >= 0; n--) {
    const q = libre[n], lim = W[q.i].imp ? 1.0 * K : 1.2; let best = null, bd = lim;
    vivas.forEach(pc => pc.cls !== 'dot' && pc.T.forEach((t, j) => { const d = Math.hypot(t[0] - q.p[0], t[1] - q.p[1]); if (d < bd) { bd = d; best = tk(pc, j); } }));
    W.forEach((w, j) => { if (j === q.i) return; const d = dPoly(q.p, w.pts); if (d < bd) { bd = d; best = wk(j); } });
    if (best) { uf.u(wk(q.i), best); libre.splice(n, 1); issue('warn', `Un cable se queda a ${es(Math.max(0.1, Math.round(bd * 10) / 10))} mm de donde tendría que llegar: se ha dado por unido.`, W[q.i].id, q.p); }
  }
  /* Llegadas y salidas a otra hoja con el mismo texto: son el mismo cable. */
  const rem = {};
  vivas.filter(p => p.cls === 'rem' && p.key).forEach(p => (rem[p.key] = rem[p.key] || []).push(p));
  Object.keys(rem).forEach(k => { if (rem[k].length > 1) rem[k].forEach(p => { uf.u(tk(rem[k][0], 0), tk(p, 0)); p.cls = 'skip'; }); });
  vivas.filter(p => p.cls === 'union').forEach(p => p.g.forEach(g => g.forEach(j => uf.u(tk(p, g[0]), tk(p, j)))));

  /* ---- 4. Entrada y salida de cada aparato, y por dónde se alimenta el esquema ---- */
  const cand = vivas.filter(p => p.T.length && (p.imp ? p.cls === '?' : p.cls === 'dev' || p.cls === 'load' || p.cls === 'src' || p.cls === 'rem'));
  const span = p => { const b = bbOf(p.T); return [b[2] - b[0], b[3] - b[1]]; };
  const dos = cand.filter(p => p.T.length >= 2 && (p.imp || p.cls === 'dev'));
  const nV = dos.filter(p => { const s = span(p); return s[1] >= s[0]; }).length, V = dos.length ? nV * 2 >= dos.length : true;
  const mn = V ? p => p[1] : p => p[0], cr = V ? p => p[0] : p => p[1];
  cand.filter(p => p.imp).forEach(p => {
    if (p.T.length <= 1) { p.g = p.T.map((_, i) => [i]); return; }
    const m = p.T.map(mn), lo = Math.min(...m), hi = Math.max(...m), size = Math.max(1, (V ? p.bb[3] - p.bb[1] : p.bb[2] - p.bb[0]));
    if (hi - lo < 0.3 * size) {
      /* Los cables le llegan de lado: si son dos, uno por cada costado. */
      const c = p.T.map(cr), a = Math.min(...c), b = Math.max(...c);
      p.g = b - a > 0.6 * K ? [p.T.map((_, i) => i).filter(i => c[i] < (a + b) / 2), p.T.map((_, i) => i).filter(i => c[i] >= (a + b) / 2)] : [p.T.map((_, i) => i)]; p.lado = p.g.length > 1; return;
    }
    p.g = [p.T.map((_, i) => i).filter(i => m[i] < (lo + hi) / 2), p.T.map((_, i) => i).filter(i => m[i] >= (lo + hi) / 2)];
  });
  /* Hilos de un mismo aparato multifilar (y bornes del mismo lado): van juntos. */
  const traza = trazaHilos(cand, uf, tk);
  cand.forEach(p => p.g.forEach(g => g.forEach(j => uf.u(tk(p, g[0]), tk(p, j)))));
  const net = (p, gi) => uf.f(tk(p, p.g[gi][0]));
  /* Sentido en que baja (o va hacia la derecha) la corriente */
  const calcP = () => cand.filter(p => p.g.length === 2 && (p.imp || p.cls === 'dev') && p.g.every(g => g.length)).map(p => { const c = p.g.map(g => mn(p.T[g[0]])); const a = c[0] <= c[1] ? 0 : 1; return [net(p, a), net(p, 1 - a)]; }).filter(q => q[0] !== q[1]);
  let pares = calcP();
  const raices = (i, j) => { const fin = new Set(pares.map(q => q[j])); return [...new Set(pares.map(q => q[i]))].filter(n => !fin.has(n)); };
  let rMas = raices(0, 1), rMenos = raices(1, 0); const mas = rMas.length <= rMenos.length;
  /* Planos abiertos con una versión anterior (sin las uniones apuntadas): si dos líneas se cruzan sin punto y una de
     ellas se queda sin alimentación, es que ahí van unidas. Se da por bueno y se avisa. */
  if (out.imp && !doc.uni) for (let it = 0; it < 200; it++) {
    const R = mas ? rMas : rMenos; if (R.length < 2) break;
    const H = [], Ve = []; W.forEach((w, i) => { if (!w.imp) return; for (let j = 0; j + 1 < w.pts.length; j++) { const a = w.pts[j], b = w.pts[j + 1]; if (Math.abs(a[1] - b[1]) < 0.05) H.push([i, a, b]); else if (Math.abs(a[0] - b[0]) < 0.05) Ve.push([i, a, b]); } });
    let hecho = false; const S = new Set(R);
    for (const h of H) { for (const v of Ve) { const x = v[1][0], y = h[1][1]; if (x < Math.min(h[1][0], h[2][0]) - 0.1 || x > Math.max(h[1][0], h[2][0]) + 0.1 || y < Math.min(v[1][1], v[2][1]) - 0.1 || y > Math.max(v[1][1], v[2][1]) + 0.1) continue; const a = uf.f(wk(h[0])), b = uf.f(wk(v[0])); if (a === b || S.has(a) === S.has(b)) continue; uf.u(a, b); issue('warn', 'Dos líneas se cruzan sin punto de unión y una se quedaba sin alimentación: se han dado por unidas.', W[h[0]].id); hecho = true; break; } if (hecho) break; }
    if (!hecho) break; pares = calcP(); rMas = raices(0, 1); rMenos = raices(1, 0);
  }
  const sg = mas ? 1 : -1, M = p => sg * mn(p);

  /* ---- 5. Repartir los textos: cuál es de cada aparato, de cada circuito y de cada cable ---- */
  const tieneSrc = cand.some(p => p.cls === 'src');
  const posDe = p => Math.min(...p.T.map(M));
  const raizNets = new Set(tieneSrc ? cand.filter(p => p.cls === 'src').map(p => net(p, 0)) : (mas ? rMas : rMenos));
  const finales = [];
  cand.forEach(p => { if (p.imp && p.g.length === 1 && p.f.c !== 'sw') { const n = net(p, 0); const primera = raizNets.has(n) && !tieneSrc && M(p.T[0]) <= Math.min(...cand.filter(q => q !== p && q.g.length > 1 && (net(q, 0) === n || net(q, 1) === n)).map(posDe).concat([1e9])) - 0.5 && p.f.c !== 'sob' && p.f.c !== 'earth'; if (primera) { p.cls = 'src'; p.p = {nombre:'Red', tension:'', sistema:''}; } finales.push({pc:p, n, c:cr([(p.bb[0] + p.bb[2]) / 2, (p.bb[1] + p.bb[3]) / 2]), m:Math.max(M([p.bb[0], p.bb[1]]), M([p.bb[2], p.bb[3]])), lines:p.lines, src:primera}); } });
  libre.forEach(q => { const n = uf.f(wk(q.i)); const cabeza = raizNets.has(n) && M(q.p) < M(q.a) - 0.2; finales.push({fin:q, n, c:cr(q.p), m:M(q.p), lines:[], src:cabeza, hacia:M(q.p) >= M(q.a) - 0.05}); });
  cand.filter(p => !p.imp && p.cls === 'src').forEach(p => finales.push({pc:p, n:net(p, 0), c:cr(p.T[0]), m:-1e9, lines:[], src:true, nat:true}));
  const devs = cand.filter(p => (p.imp && p.cls !== 'src' && (p.g.length >= 2 || p.f.c !== 'arrow')) || (!p.imp && p.cls === 'dev'));
  const cbb = b => V ? [b[0], b[2]] : [b[1], b[3]], mbb = b => { const q = V ? [b[1], b[3]] : [b[0], b[2]]; return sg > 0 ? q : [-q[1], -q[0]]; };
  const bl = bloques(textos), wtx = new Map();
  bl.forEach(b => { b.a = resolverC(leerTextos(b.lines, true), true); b.t = tipoDeTexto(b.lines, b.a); b.el = !!(b.a.ins.length || b.a.sens != null || b.a.pdc || b.a.curva || b.a.polos || (b.t && b.t !== 'ext')); /* «C6», «C10» o «C13» con un cable o una descripción es el nombre de un circuito, no una curva; si va solo, puede ser las dos cosas. */
    if (b.a.soloC && !b.a.polos && !b.a.pdc && b.a.sens == null && b.a.ins.length === 1) { if (b.a.dudaC ? b.a.cable || b.a.rest.length : b.a.cable && b.a.rest.length) b.el = false; else if (b.a.dudaC) b.amb = true; }
    b.c = cbb(b.bb); b.m = mbb(b.bb); });
  const lat = (b, p) => { const c = cbb(p.bb), m = mbb(p.bb), ov = Math.min(b.m[1], m[1] + 3 * K) - Math.max(b.m[0], m[0] - 3 * K); if (ov <= 0) return null; const cen = (b.c[0] + b.c[1]) / 2, dc = (c[0] + c[1]) / 2, der = cen >= dc; return {der, g:Math.max(0, der ? b.c[0] - c[1] : c[0] - b.c[1])}; };
  const LIM = 24 * K;
  const mejor = (b, der) => { let r = null; devs.forEach(p => { const l = lat(b, p); if (!l || l.der !== der || l.g > LIM) return; if (!r || l.g < r.g) r = {p, g:l.g}; }); return r; };
  let votoD = 0, votoI = 0;
  [true, false].forEach(der => { const got = new Map(); let sum = 0; bl.filter(b => b.el).forEach(b => { const r = mejor(b, der); if (!r) return; got.set(r.p, (got.get(r.p) || 0) + 1); sum += r.g; }); let sc = 0; got.forEach(n => { sc += 1 - 0.35 * (n - 1); }); sc -= 0.03 * sum / K; if (der) votoD = sc; else votoI = sc; });
  const ladoD = votoD >= votoI;
  const vivos = finales.filter(f => !f.nat);
  bl.forEach(b => {
    const cs = [];
    [true, false].forEach(der => { const r = mejor(b, der); if (r) cs.push({q:'d', p:r.p, k:der === ladoD ? r.g : r.g * 1.7 + 2.5}); });
    devs.forEach(p => { const g = gapBB(b.bb, p.bb); if (g < 9 * K && !lat(b, p)) cs.push({q:'d', p, k:g * 1.6 + 3}); });
    if (!b.el || b.amb || !cs.length) {
      vivos.forEach(f => {
        if (!f.src && f.fin && !f.hacia) return;
        const off = Math.max(0, b.c[0] - f.c, f.c - b.c[1]), al = f.src ? f.m - b.m[1] : b.m[0] - f.m;
        if (al < -7 * K || al > 90 * K || off > 14 * K) return;
        const otro = vivos.some(g => g !== f && g.src === f.src && Math.abs(g.m - f.m) < 25 * K && Math.max(0, b.c[0] - g.c, g.c - b.c[1]) < off - 0.05); if (otro) return;
        const enMedio = devs.some(p => { const c = cbb(p.bb), m = mbb(p.bb); return f.pc !== p && c[0] - 1 < f.c && c[1] + 1 > f.c && m[0] > f.m + 1 && m[1] < b.m[0]; }); if (enMedio) return;
        cs.push({q:'f', f, k:off + 0.12 * Math.max(0, al) + 0.6});
      });
      W.forEach((w, i) => { for (let j = 0; j + 1 < w.pts.length; j++) { const g = gapBB(b.bb, bbOf([w.pts[j], w.pts[j + 1]])); if (g < 5 * K) cs.push({q:'w', i, k:g + 1.1}); } });
    } else if (b.a.sens == null && !b.t && !b.a.curva && !b.a.pdc && b.a.cable) W.forEach((w, i) => { for (let j = 0; j + 1 < w.pts.length; j++) { const g = gapBB(b.bb, bbOf([w.pts[j], w.pts[j + 1]])); if (g < 5 * K) cs.push({q:'w', i, k:g + 1.1}); } });
    if (!cs.length) return;
    cs.sort((p, q) => p.k - q.k);
    const z = cs[0]; b.z = z;
    if (z.q === 'd') { if (z.p.imp || !nz(z.p.p && z.p.p.In)) z.p.lines.push(...b.lines); }
    else if (z.q === 'f') z.f.lines.push(...b.lines);
    else { const n = uf.f(wk(z.i)); if (!wtx.has(n)) wtx.set(n, []); wtx.get(n).push({lines:b.lines, i:z.i}); }
  });
  W.forEach((w, i) => { if (!w.txt) return; const n = uf.f(wk(i)); if (!wtx.has(n)) wtx.set(n, []); wtx.get(n).push({lines:w.txt.split('\n'), i}); });

  /* ---- 6. Qué es cada símbolo importado ---- */
  const FN = {cont:'un contactor', pia:'un magnetotérmico', dif:'un diferencial', mtd:'un magnetotérmico diferencial', fus:'un fusible', sob:'un protector de sobretensiones', secc:'un interruptor'};
  const OK = {cont:['cont'], pia:['pia', 'iga', 'icp', 'mccb', 'gm', 'mtd'], dif:['dif', 'difr', 'mtd'], mtd:['mtd', 'dif', 'pia', 'difr'], fus:['fus', 'sob'], sob:['sob'], secc:['secc', 'pia', 'iga', 'icp', 'dif', 'difr', 'mtd', 'cont', 'hora', 'tele', 'gm', 'mccb', 'fus']};
  cand.filter(p => p.imp && p.cls !== 'src').forEach(p => {
    const all = p.dentro.concat(p.lines), a = resolverC(leerTextos(all, true), true), f = p.f, den = p.dentro.map(plain).join(' '), t = tipoDeTexto(all, a) || (f.nr && /^(tr|tl)$/.test(den) ? 'tele' : f.nr && /f\s?~|^~.*~$|vfd/.test(den) ? 'vf' : null);
    p.a = a; p.duda = [];
    let s = f.c === 'sw' ? (f.cross && f.toro ? 'mtd' : f.toro ? 'dif' : f.cross ? 'pia' : f.arcs && f.arcs <= 2 ? 'cont' : 'secc') : f.c === 'fuse' && !p.dentro.length ? 'fus' : f.c === 'sob' ? 'sob' : null;
    if (s === 'mtd' && a.sens != null && !a.curva && a.ins.length < 2) s = 'dif';
    const solo = p.g.length === 1;
    if (solo && f.c === 'circ' && /^(v|hz|cos.*)$/.test(den)) { p.cls = 'dev'; p.k = den === 'v' ? 'volt' : 'extl'; p.p = {ref:a.ref || '', nombre:den === 'v' ? '' : den === 'hz' ? 'Frecuencímetro' : 'Cosfímetro'}; return; }
    /* Al final de la línea: un receptor, una toma de tierra o un protector de sobretensiones. */
    if (solo && f.c !== 'sw' && t !== 'sob' && s !== 'sob' && !(t && !TY[t].leaf && t !== 'ext' && t !== 'kwh' && f.c === 'box')) {
      if (f.c === 'earth' || /toma de tierra|puesta a tierra/.test(plain(all.join(' ')))) { p.cls = 'load'; p.k = 'tt'; p.p = {desc:all.join(' ') || 'Toma de tierra'}; return; }
      p.cls = 'load'; p.k = 'circ'; p.motor = /^m\b|motor/.test(den); p.sigla = p.dentro.join(' '); p.fases = p.motor ? (/1\s*[~∼]/.test(den) ? 1 : /3/.test(den) ? 3 : 0) : 0; p.lin = p.motor ? p.lines : p.lines.length ? p.lines : all; return;
    }
    let k = null;
    if (t && s) { k = t; if (!(OK[s] || []).includes(t)) p.duda.push(`Por el dibujo parece ${FN[s] || 'otra cosa'}, pero el texto dice «${all.join(' · ').slice(0, 60)}».`); }
    else k = t || s;
    if (s === 'secc' && !t) { if (a.In != null) { k = 'pia'; p.duda.push('El símbolo es un interruptor y no dice si es magnetotérmico.'); } else p.duda.push('El símbolo es un interruptor sin datos escritos.'); }
    if (!t && f.c === 'circ' && /^(kwh|wh|w)\b/.test(den)) k = 'kwh';
    if (!t && !solo && f.c === 'box') { if (a.rango && !p.dentro.length) k = 'term'; }
    if (k === 'dif' && den === 'r') k = 'difr';
    if (k === 'mtd' && a.ins.length > 1) p.duda.push(`Aquí hay escritas dos intensidades (${a.ins.map(es).join(' A y ')} A): puede que sean dos aparatos pegados, un diferencial y un magnetotérmico.`);
    else if (a.ins.length > 1) p.duda.push(`Hay escritas varias intensidades (${a.ins.map(es).join(' A, ')} A). Se ha cogido ${a.In} A.`);
    if (a.dudaC && k !== 'dif' && !hermanosCurva(cand, p)) p.duda.push(`«${a.dudaC}» se ha leído como curva C de ${a.In} A. Si es el nombre del circuito, corrígelo.`);
    if (!k) { k = solo ? 'extl' : 'ext'; p.nose = true; }
    p.cls = 'dev'; p.k = k;
    const nom = sinTipo(a.rest.join(' '));
    if (k === 'sob') { const z = plain(all.join(' ')), tp = /tipo\s*(1\s?\+\s?2|2\s?\+\s?3|1|2|3)/.exec(z); p.cls = 'dev'; p.k = k; p.p = {ref:a.ref || '', tipo:tp ? tp[1].replace(/\s/g, '') : '', imax:a.pdc || '', up:(/([\d.,]+)\s*kv/.exec(z) || [])[1] || '', nota:/perman/.test(z) && !/trans/.test(z) ? 'Permanentes' : ''}; return; }
    p.p = {ref:a.ref || (k === 'iga' ? 'IGA' : ''), In:a.In || '', curva:a.curva || '', polos:normPol(a.polos), pdc:a.pdc || '', sens:a.sens || '', clase:a.clase || '', rango:a.rango || (k === 'gm' || k === 'term' ? a.In || '' : ''), tipo:/\bgg\b/i.test(all.join(' ')) ? 'gG' : '', nombre:k === 'ext' || k === 'extl' ? (all.join(' ').slice(0, 60)) : nom, bob:a.bob || ''};
    if (k === 'ext' && p.p.In) { p.p.nota = (/fus/.test(plain(all.join(' '))) ? 'Fusibles ' : '') + p.p.In + ' A'; p.p.nombre = (/\b(CGP|CPM)\b/i.exec(all.join(' ')) || [p.p.nombre])[0]; p.p.In = ''; }
    if (k === 'hora') p.p.tipo = /minut/.test(plain(all.join(' '))) ? 'Minutero' : /astro/.test(plain(all.join(' '))) ? 'Astronómico' : /crep|foto/.test(plain(all.join(' '))) ? 'Crepuscular' : 'Horario';
    if (k === 'vf' || k === 'arr') p.p.kw = (/([\d.,]+)\s*kW/i.exec(a.pot || '') || [])[1] || '';
    if (k === 'ext' && /\b(cgp|cpm|caja general|caja de proteccion)\b/.test(plain(all.join(' ')))) p.out = 1;
    if (a.cable) p.cable = a.cable; if (a.circ) p.circ = a.circ; if (a.pot) p.pot = a.pot; p.nom = ['hora', 'tele', 'cont', 'kwh', 'ext', 'ti', 'rdif', 'chg', 'term'].includes(k) ? '' : nom;
    /* Rayitas sobre el cable: el número de polos, si no está escrito. */
    if (!p.p.polos && f.marks) p.p.polos = f.marks + 'P';
    if (!p.p.polos) { const m = marcas.filter(q => q.n >= 2 && q.n <= 4).map(q => ({q, d:gapBB([q.c[0], q.c[1], q.c[0], q.c[1]], p.bb)})).filter(z => z.d < 9 * K).sort((x, y) => x.d - y.d)[0]; if (m) p.p.polos = m.q.n + 'P'; }
  });
  cand.filter(p => !p.imp && p.cls === 'dev' && p.lines.length).forEach(p => { const a = resolverC(leerTextos(p.lines, true), true); p.duda = p.duda || []; ['In', 'curva', 'sens', 'polos', 'clase', 'pdc'].forEach(k => { if (a[k] && k in p.p && !nz(p.p[k])) { p.p[k] = k === 'polos' ? normPol(a[k]) : a[k]; p.duda.push(`${{In:'La intensidad', curva:'La curva', sens:'La sensibilidad', polos:'Los polos', clase:'El tipo', pdc:'El poder de corte'}[k]} (${a[k]}) se ha leído de un texto que está al lado.`); } }); if (a.cable) p.cable = a.cable; if (a.circ) p.circ = a.circ; p.nom = sinTipo(a.rest.join(' ')); });

  /* ---- 7. Seguir los cables desde la entrada ---- */
  const at = new Map(); const ponN = (n, x) => { if (!at.has(n)) at.set(n, []); at.get(n).push(x); };
  cand.forEach(p => { if (p.cls === 'dev' || p.cls === 'load' || p.cls === 'src' || p.cls === 'rem') p.g.forEach((g, gi) => { if (g.length) ponN(net(p, gi), {p, gi}); }); });
  const visto = new Set(), dueno = new Map(), nodos = out.nodes, usada = new Set();
  let nid = 0;
  const cpos = p => cr([(p.bb[0] + p.bb[2]) / 2, (p.bb[1] + p.bb[3]) / 2]);
  const bajar = (n, par, raiz) => {
    if (dueno.has(n)) return; dueno.set(n, {par, raiz});
    const L = (at.get(n) || []).filter(x => !visto.has(x.p) || x.p.chg).sort((x, y) => cpos(x.p) - cpos(y.p) || M(x.p.T[0]) - M(y.p.T[0]));
    const hijos = [], cargas = [];
    L.forEach(({p, gi}) => {
      if (p.cls === 'src') { visto.add(p); if (raiz.src !== p) cargas.push({p, fuente:true}); return; }
      if (p.chg) { if (gi === 2 || visto.has(p)) return; }
      if (p.cls === 'rem') { visto.add(p); if (raiz.src !== p) cargas.push({p, rem:true}); return; }
      if (p.cls === 'load') { visto.add(p); cargas.push({p}); return; }
      visto.add(p);
      const nd = {id:'n' + (++nid), k:p.k, par:par ? par.id : null, raiz:raiz.i, p:Object.assign({}, p.p), sup:{}, duda:(p.duda || []).slice(), el:[p.el.id], imp:!!p.imp, nose:!!p.nose, cable:p.cable || '', pcirc:p.circ || '', pnom:p.nom || '', ppot:p.pot || '', out:p.out || 0, bb:p.bb, fases:p.fases || 0};
      if (traza && traza.get(p)) nd.ph = traza.get(p);
      nodos.push(nd); hijos.push({nd, p, gi});
    });
    /* Los rótulos del cable que alimenta a cada uno */
    const wt = wtx.get(n) || [];
    wt.forEach(t => {
      const w = W[t.i], cab = resolverC(leerTextos(t.lines, false), false);
      const toc = hijos.filter(h => h.p.g[h.gi].some(j => w && dPoly(h.p.T[j], w.pts) <= TOLI)), txt = t.lines.join(' ');
      const dst = toc.length === 1 ? toc[0].nd : hijos.length === 1 ? hijos[0].nd : null;
      if (!par && !dst || (!par && hijos.length <= 1)) { raiz.di = jn(raiz.di, txt); return; }
      if (dst && !cargas.length) { if (cab.cable && !dst.cable) dst.cable = cab.cable; else if (!cab.cable) dst.rot = jn(dst.rot, txt); return; }
      t.libre = true;
    });
    const sueltos = wt.filter(t => t.libre).flatMap(t => t.lines);
    ponCargas(n, par, raiz, hijos, cargas, sueltos);
    hijos.forEach(({nd, p, gi}) => { if (p.chg) { bajar(net(p, 2), nd, raiz); return; } p.g.forEach((g, j) => { if (j === gi || !g.length) return; const m = net(p, j); if (m === n) { issue('ko', `${nombre(nd)}: tiene la entrada y la salida unidas por un cable (está puenteado). En el 2D no se puede cablear así.`, nd.id); return; } if (dueno.has(m)) { nd.bucle = true; issue('ko', `${nombre(nd)}: su salida vuelve a un cable que ya viene de otro sitio (hay un bucle en el esquema). Revisa esa unión.`, nd.id); return; } bajar(m, nd, raiz); }); });
  };
  const ponCargas = (n, par, raiz, hijos, cargas, sueltos) => {
    const deLineas = L => { const a = resolverC(leerTextos(L, false), false); const tubo = a.rest.filter(x => /\btubo\b|Ø|\bbajo\b|\bpvc\b|\bxlpe\b|\brz1|\bh07|\bes07|\blong|\bl\s?=/i.test(x)), de = a.rest.filter(x => !tubo.includes(x)); return {circ:a.circ || a.ref || '', desc:jn(...de).slice(0, 80), cable:a.cable || '', pot:a.pot || '', extra:jn(...tubo).slice(0, 80)}; };
    const mk = (p, x) => { const nd = Object.assign({id:'n' + (++nid), k:'circ', par:par ? par.id : null, raiz:raiz.i, p, sup:{}, duda:[], el:[], cable:'', fases:0}, x || {}); nodos.push(nd); return nd; };
    const otros = [];
    cargas.forEach(({p, fuente, rem}) => {
      const x = {el:[p.el.id], bb:p.bb, imp:!!p.imp, fases:p.fases || 0};
      if (fuente) { mk({circ:p.p.ref || '', desc:p.p.nombre, cable:'', pot:p.p.pot || ''}, Object.assign(x, {gen:1})); return; }
      if (rem) { mk({circ:'', desc:'A ' + (p.dest || 'otra hoja') + (p.key ? ' (' + p.key + ')' : ''), cable:'', pot:''}, x); return; }
      if (p.k === 'tt') { mk(Object.assign({}, p.p), Object.assign(x, {k:'tt'})); return; }
      if (p.lin) { const q = deLineas(p.lin); if (p.motor) q.desc = jn('Motor' + (p.fases ? ' ' + p.fases + '~' : ''), q.desc); if (!q.circ && !q.desc && !q.cable && !q.pot) q.vacio = 1; otros.push([q, x]); return; }
      if (p.salida) { mk(Object.assign({}, p.p), Object.assign(x, {salida:1})); return; }
      otros.push([Object.assign({}, p.p), x]);
    });
    /* Extremos de cable sin nada dibujado: es un circuito si cuelga de un aparato y no hay más debajo, o si lleva su rótulo. */
    finales.filter(f => f.fin && f.n === n && !f.src && f.hacia).forEach(f => { const q = f.lines.length ? deLineas(f.lines) : null; if (q && (q.circ || q.cable || q.desc) && par) mk(q, {bb:[f.fin.p[0] - 1, f.fin.p[1] - 1, f.fin.p[0] + 1, f.fin.p[1] + 1], imp:true}); else if (!q && par && !hijos.length && !cargas.length) f.suelto = true; });
    const nuevos = nodos.filter(x => x.par === (par ? par.id : null) && x.k === 'circ' && x.raiz === raiz.i);
    if (otros.length && otros.every(o => o[0].vacio)) mk({circ:'', desc:'', cable:'', pot:''}, otros[0][1]);
    else if (otros.length) {
      const con = otros.filter(o => !o[0].vacio), tieneN = con.filter(o => o[0].circ && /^C\d/.test(o[0].circ));
      /* Varios receptores en el mismo cable son un solo circuito; si cada uno trae su nombre de circuito, van aparte. */
      if (con.length === 1 || tieneN.length === con.length) con.forEach(o => mk(o[0], o[1]));
      else mk({circ:'', desc:con.map(o => jn(o[0].circ, o[0].desc)).join(', ').slice(0, 80), cable:(con.find(o => o[0].cable) || [{}])[0].cable || '', pot:''}, Object.assign({}, con[0][1], {el:con.flatMap(o => o[1].el), fases:con.some(o => o[1].fases === 3) ? 3 : 0}));
    } else if (par && !hijos.length && !cargas.length && !nuevos.length && finales.some(f => f.n === n && f.fin && f.suelto)) mk({circ:'', desc:'', cable:'', pot:''}, {});
    if (sueltos.length && par) {
      const mios = nodos.filter(x => x.par === par.id && x.k === 'circ'), q = deLineas(sueltos);
      if (mios.length === 1) { ['circ', 'desc', 'cable', 'pot'].forEach(k => { if (q[k] && !nz(mios[0].p[k])) mios[0].p[k] = q[k]; }); }
      else if (!mios.length && !hijos.length) mk(q, {});
    }
  };
  const nombre = nd => nz(nd.p.ref) ? nd.p.ref + ' (' + TY[nd.k].n.toLowerCase().replace(/ \(.*\)$/, '') + ')' : TY[nd.k].n.replace(/ \(.*\)$/, '');
  out.raices = [];
  const abrir = (n, src) => { const r = {i:out.raices.length, src:src || null, di:'', red:src && src.p ? src.p : null}; const antes = nodos.length; out.raices.push(r); bajar(n, null, r); if (src && (at.get(n) || []).some(x => x.p.chg)) return true; if (nodos.length === antes || !nodos.slice(antes).some(x => !TY[x.k].load)) { nodos.length = antes; out.raices.pop(); return false; } return true; };
  const alcance = n => { const v = new Set(), q = [n]; let c = 0; while (q.length) { const x = q.pop(); if (v.has(x)) continue; v.add(x); (at.get(x) || []).forEach(({p, gi}) => { if (p.cls !== 'dev') return; c++; p.g.forEach((g, j) => { if (j !== gi && g.length) q.push(net(p, j)); }); }); } return c; };
  const srcs = cand.filter(p => p.cls === 'src').sort((a, b) => (a.fv ? 1 : 0) - (b.fv ? 1 : 0) || alcance(net(b, 0)) - alcance(net(a, 0)));
  const srcSolas = [];
  srcs.forEach(p => { if (!visto.has(p)) { visto.add(p); if (!abrir(net(p, 0), p)) srcSolas.push(p); } });
  /* Lo que no cuelga de ninguna alimentación dibujada: se entra por arriba del todo (o por la izquierda). */
  for (let i = 0; i < 40; i++) {
    const rest = cand.filter(p => p.cls === 'dev' && !visto.has(p) && p.g.length); if (!rest.length) break;
    const R = (mas ? rMas : rMenos).filter(n => !dueno.has(n) && rest.some(p => p.g.some((g, gi) => g.length && net(p, gi) === n)));
    const cs = (R.length ? R : [...new Set(rest.map(p => net(p, 0)))].filter(n => !dueno.has(n))).map(n => ({n, a:alcance(n), m:Math.min(...rest.filter(p => p.g.some((g, gi) => g.length && net(p, gi) === n)).map(posDe))})).sort((x, y) => y.a - x.a || x.m - y.m);
    if (!cs.length) break;
    const rm = (at.get(cs[0].n) || []).find(x => x.p.cls === 'rem' && !visto.has(x.p));
    abrir(cs[0].n, rm ? rm.p : null);
    if (rm) { visto.add(rm.p); const r = out.raices[out.raices.length - 1]; if (r) r.di = 'Viene de ' + (rm.p.dest || 'otra hoja'); }
  }
  /* Segunda entrada de los conmutadores red - grupo */
  cand.filter(p => p.chg && visto.has(p)).forEach(p => { const nd = nodos.find(x => x.el[0] === p.el.id); if (!nd) return; [0, 1].forEach(gi => { const d = dueno.get(net(p, gi)); const a = d ? {par:d.par ? d.par.id : null, raiz:d.raiz.i} : null; if (gi === 0) nd.e1 = a; else nd.e2 = a; }); if (!nd.e1 || !nd.e2) issue('warn', `${nombre(nd)}: solo tiene alimentada una de sus dos entradas.`, nd.id); });
  finales.filter(f => f.src && f.lines.length).forEach(f => { const d = dueno.get(f.n), r = d && !d.par ? d.raiz : null; if (r) r.txt = jn(r.txt, ...f.lines); });

  /* ---- 8. Lo que no se ha podido seguir ---- */
  const sinUnir = cand.filter(p => p.cls === 'dev' && !visto.has(p));
  if (sinUnir.length) issue('ko', `${sinUnir.length === 1 ? 'Hay un aparato que no está unido' : 'Hay ' + sinUnir.length + ' aparatos que no están unidos'} por cable a la alimentación: ${sinUnir.length === 1 ? 'no saldrá' : 'no saldrán'} en el 2D.`, sinUnir[0].el.id);
  const rot = p => jn(p.p && p.p.circ, p.p && (p.p.desc || p.p.nombre || p.p.ref), p.lin ? p.lin.join(' ') : '', p.dest).slice(0, 60);
  if (nodos.length) cand.filter(p => (p.cls === 'load' || p.cls === 'rem') && !visto.has(p)).slice(0, 25).forEach((p, i) => issue(p.imp ? 'warn' : 'ko', `${p.cls === 'rem' ? 'Una llamada a otra hoja' : 'Un final de línea'}${rot(p) ? ' («' + rot(p) + '»)' : ' (el ' + (i + 1) + 'º)'} no está unido por cable a ningún aparato: no saldrá en el 2D.`, p.el.id));
  if (nodos.length) finales.filter(f => f.fin && !f.src && !f.lines.length && !f.suelto && dueno.has(f.n) && Math.hypot(f.fin.p[0] - f.fin.a[0], f.fin.p[1] - f.fin.a[1]) > 3 * K).slice(0, 12).forEach((f, i) => issue('warn', `Un cable${i ? ' más' : ''} acaba sin llegar a ningún sitio${i ? ' (' + (i + 1) + ')' : ''}. Si ahí falta algo, no saldrá en el 2D.`, W[f.fin.i].id, f.fin.p));
  if (nodos.length && out.d2) issue('warn', `${out.d2 === 1 ? 'Hay un símbolo que ya está dibujado en 2D: no se lee' : 'Hay ' + out.d2 + ' símbolos que ya están dibujados en 2D: no se leen'} como parte del unifilar.`);
  if (nodos.length) srcSolas.forEach((p, i) => issue('warn', `El símbolo de entrada${rot(p) ? ' («' + rot(p) + '»)' : i ? ' (el ' + (i + 1) + 'º)' : ''} no está unido por cable a ningún aparato.`, p.el.id));
  const nCtrl = pieces.filter(p => p.cls === 'ctrl').length;
  if (nCtrl) out.notes.push(`${nCtrl === 1 ? 'Un símbolo de mando (pulsador, bobina, contacto…) no se pasa' : nCtrl + ' símbolos de mando (pulsadores, bobinas, contactos…) no se pasan'}: no son del unifilar de fuerza.`);
  pieces.filter(p => p.cls === 'skip' && p.why).forEach(p => out.notes.push(`No se pasa ${p.why}.`));
  if (nodos.length === 1 && out.raices.length === 1 && !nodos.some(n => !TY[n.k].load)) nodos.length = 0;
  /* Recuadros con nombre que rodean aparatos: cada uno es un cuadro. */
  nodos.forEach(nd => { if (TY[nd.k].load || !nd.bb) return; const c = [(nd.bb[0] + nd.bb[2]) / 2, (nd.bb[1] + nd.bb[3]) / 2]; const f = frames.filter(q => inBB(c, q.bb, 0)).sort((a, b) => a.a - b.a)[0]; nd.fr = f ? frames.indexOf(f) : -1; });
  out.frames = frames.map(f => f.s);
  out.K = K;
  /* Textos del plano que no se han podido asignar a nada: se enseñan, por si alguno importa. */
  out.sobran = impS.length ? bl.filter(b => !b.z).map(b => b.lines.join(' · ').slice(0, 90)).filter(s => s.length > 1).slice(0, 30) : [];
  if (impS.length && nodos.length) {
    /* En un plano de fuera, lo que parece un aparato o los datos de un circuito y no se ha usado, se avisa. */
    const zb = nodos.filter(n => n.bb).map(n => n.bb).reduce((a, b) => a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : b.slice(), null), dentro = (b, G) => zb && b[0] < zb[2] + G && b[2] > zb[0] - G && b[1] < zb[3] + G && b[3] > zb[1] - G;
    const sl = pieces.filter(p => p.cls === 'suelta' && !p.deco && p.f && !['dot', 'marks', 'earth'].includes(p.f.c) && dentro(p.bb, 30 * K));
    if (sl.length > 3) issue('warn', `Hay ${sl.length} dibujos que no están unidos por cable a ningún aparato: no saldrán en el 2D.`, sl[0].el.id);
    else sl.forEach((p, i) => issue('warn', `Hay un dibujo suelto${i ? ' (' + (i + 1) + ')' : ''}, sin unir por cable a ningún aparato: no saldrá en el 2D.`, p.el.id));
    const dat = bl.filter(b => { if (b.z || !dentro(b.bb, 60 * K)) return false; const a = resolverC(leerTextos(b.lines, false), false); return /^C\d/.test(a.circ || '') || a.cable || (a.In && (a.curva || a.polos || a.sens)); }).map(b => b.lines.join(' · ').slice(0, 70));
    if (dat.length) issue('warn', `${dat.length === 1 ? 'Hay un texto con datos que no se ha podido asignar' : 'Hay ' + dat.length + ' textos con datos que no se han podido asignar'} a ningún aparato ni circuito: ${dat.slice(0, 6).map(s => '«' + s + '»').join(', ')}${dat.length > 6 ? '…' : ''}.`);
  }
  afinar(out);
  return out;
}
/* «C10» como curva: segura si a sus vecinos también se les ha leído la curva y la intensidad en la misma forma. */
function hermanosCurva(cand, p){ return cand.some(q => q !== p && q.a && q.a.curva && q.a.In != null && (!q.a.dudaC || q.a.In !== p.a.In) && AMPS.has(numv(q.a.In)) && numv(q.a.In) > 13); }
/* En los esquemas multifilares, de qué fase es cada polo: se sigue hilo a hilo desde la alimentación. */
function trazaHilos(cand, uf, tk){
  const src = cand.filter(p => p.cade); if (!src.length) return null;
  const lab = new Map(), m = new Map(), q = [];
  src.forEach(p => p.T.forEach((_, i) => { const n = uf.f(tk(p, i)); if (!lab.has(n) && p.cade[i]) { lab.set(n, p.cade[i]); q.push(n); } }));
  const pares = []; cand.filter(p => p.multi && p.cls === 'dev' && p.g.length === 2 && p.g[0].length === p.g[1].length).forEach(p => p.g[0].forEach((a, i) => pares.push([uf.f(tk(p, a)), uf.f(tk(p, p.g[1][i]))])));
  while (q.length) { const n = q.pop(); pares.forEach(([a, b]) => { [[a, b], [b, a]].forEach(([x, y]) => { if (x === n && !lab.has(y)) { lab.set(y, lab.get(n)); q.push(y); } }); }); }
  cand.forEach(p => { if (p.cls !== 'dev' && p.cls !== 'load') return; const L = [...new Set(p.T.map((_, i) => lab.get(uf.f(tk(p, i)))).filter(x => /^L[123]$/.test(x || '')))]; if (L.length === 1) m.set(p, L[0]); });
  return m;
}

