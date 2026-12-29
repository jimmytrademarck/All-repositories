/* ======================= Conductores de cada tramo =======================
   Con el árbol y los polos se sabe qué conductores entran y salen de cada aparato. Se llama cada vez que se cambia
   algo en la revisión y devuelve los avisos: «ko» no deja dibujar, «warn» pide que se mire, «info» solo informa. */
const esF = c => c[0] === 'L' || c === '+' || c === 'a', esN = c => c === 'N' || c === '-' || c === 'b';
const NOMC = {L:'fase', N:'neutro', L1:'L1', L2:'L2', L3:'L3', '+':'+', '-':'−', a:'secundario', b:'secundario'};
/* Hilos activos que dice el rótulo del cable: 2 (fase y neutro), 3 (tres fases) o 4 (tres fases y neutro); 0 si no lo dice. */
function hilosCable(t, tri, n){
  t = nz(t); let m = /\b([2-5])\s?G\s?\d/i.exec(t); if (m) return +m[1] - 1;
  m = /\b([1-5])\s?[x×]\s?\(?\s?(?:1\s?[x×]\s?)?\d/i.exec(t); if (!m) return 0;
  const k = +m[1], conT = /\+\s*(\d\s?[x×]\s?)?(T|PE|CP|\d)/i.test(t);
  if (k === 1) return 0;
  if (!tri) return 2;
  if (k === 2) return 2;
  if (k === 3) return conT ? 3 : 2;
  if (k === 4) return conT || n ? 4 : 3;
  return 4;
}
const nomTipo = nd => { if (nd.k === 'hora') { const t = plain(nd.p.tipo); return /minut/.test(t) ? 'Minutero' : /astro/.test(t) ? 'Reloj astronómico' : /crep|foto/.test(t) ? 'Interruptor crepuscular' : 'Reloj horario'; } return TY[nd.k].n.replace(/ \(.*\)$/, ''); };
function nombreDe(m, nd){
  const t = TY[nd.k], base = nomTipo(nd);
  if (t.load) return nd.k === 'tt' ? base : jn(nd.p.circ, nd.p.desc) || 'Circuito sin nombre';
  if (nz(nd.p.ref)) return nd.k === 'iga' && /^IGA$/i.test(nz(nd.p.ref)) ? 'IGA' : nd.p.ref + ' (' + base.toLowerCase() + ')';
  const h = hijosDe(m, nd.id).filter(x => x.k === 'circ' && nz(x.p.circ)), d = nd.k === 'ext' || nd.k === 'extl' ? nz(nd.p.nombre) : '';
  if (d) return d;
  if (h.length === 1 && hijosDe(m, nd.id).length === 1) return base + ' de ' + h[0].p.circ;
  return base + (nz(nd.p.In) ? ' de ' + inA(nd.p.In) : '');
}
function hojasDe(m, i){ return m.nodes.filter(n => n.raiz === i).length; }
function resolver(m){
  const av = [], by = new Map(m.nodes.map(n => [n.id, n])), tri = !!m.sys.tri;
  const A = (lvl, msg, id, tag) => av.push({lvl, msg, id:id || null, tag:tag || ''});
  const base = m.sys.base ? m.sys.base.slice() : tri ? ['L1', 'L2', 'L3'].concat(m.sys.n === false ? [] : ['N']) : ['L', 'N'];
  const peso = {L1:0, L2:0, L3:0}, supPol = [], supFase = [];
  const hojas = nd => { const H = hijosDe(m, nd.id); return H.length ? H.reduce((s, h) => s + (TY[h.k].load ? 1 : hojas(h)), 0) || 1 : 1; };
  const tres = nd => hijosDe(m, nd.id).some(h => TY[h.k].load ? (h.fases === 3 || hilosCable(h.p.cable, true, true) >= 3) : (PSET[normPol(h.p.polos)] || 0) >= 3 || tres(h));
  const conN = nd => hijosDe(m, nd.id).some(h => TY[h.k].load ? h.k === 'circ' && h.fases !== 3 && hilosCable(h.p.cable, true, true) !== 3 : !['gm', 'term', 'vf', 'arr'].includes(h.k) && (normPol(h.p.polos) !== '3P' || conN(h)) && (h.k !== 'cont' || conN(h)));
  const fase = (nd, F, w) => {
    if (F.length === 1) { nd.phE = F[0]; return F[0]; }
    let p = F.includes(nd.ph) ? nd.ph : null;
    if (!p) { p = F.slice().sort((a, b) => (peso[a] || 0) - (peso[b] || 0) || F.indexOf(a) - F.indexOf(b))[0]; nd.sup.ph = true; supFase.push(nd); }
    if (peso[p] != null) peso[p] += w;
    nd.phE = p; return p;
  };
  const ver = (nd, cin) => {
    const t = TY[nd.k], F = cin.filter(esF), N = cin.find(esN);
    nd.sup = {}; nd.cin = cin.slice(); nd.phE = null; nd.pol = ''; nd.err = false;
    if (!cin.length) {
      /* Cuelga de algo que no tiene salida (un protector, un piloto…): hay que decir de dónde sale de verdad. */
      const p = by.get(nd.par); nd.cs = []; nd.cout = []; nd.err = true; nd.pol = normPol(nd.p.polos);
      if (p && !p.err) A('ko', `${nombreDe(m, nd)}: cuelga de ${nombreDe(m, p)}, que no tiene salida. Di de qué cuelga.`, nd.id, 'suelto');
      else if (!p) A('ko', `${nombreDe(m, nd)}: no le llega corriente de ningún sitio.`, nd.id, 'suelto');
      ordenHijos(m, nd.id).forEach(h => ver(h, [])); return;
    }
    if (t.load) {
      if (nd.k === 'tt') { nd.cs = []; nd.cout = []; return; }
      const h = F.length > 1 ? (nd.fases === 1 ? 2 : nd.fases === 3 && !hilosCable(nd.p.cable, true, !!N) ? 3 : hilosCable(nd.p.cable, true, !!N)) : 2;
      if (F.length > 1 && h === 2) { const p = fase(nd, F, 1); nd.cs = [p].concat(N ? [N] : F.filter(x => x !== p).slice(0, 1)); }
      else nd.cs = h === 3 ? F.slice() : cin.slice();
      if (nd.fases === 3 && F.length < 3) { A('ko', `${nombreDe(m, nd)}: es trifásico, pero le llega una línea monofásica. Cambia los polos de lo que lo alimenta o el tipo de red.`, nd.id); nd.err = true; }
      nd.cout = []; return;
    }
    let pol = normPol(nd.p.polos), n = PSET[pol] || 0;
    const full = cin.length >= 4 ? '4P' : cin.length === 3 ? '3P' : '2P';
    const cp = t.f.includes('polos');
    if (nd.k === 'tele' || nd.k === 'hora') { pol = '1P'; n = 1; }
    else if (['kwh', 'ti', 'rdif', 'bor', 'traf', 'fte'].includes(nd.k) || t.leaf) { pol = full; n = cin.length; }
    else if (['term', 'vf', 'arr'].includes(nd.k)) { pol = F.length >= 3 ? '3P' : '2P'; n = PSET[pol]; }
    else if (!n) {
      if (nd.k === 'ext') pol = full;
      else if (nd.k === 'pia' || nd.k === 'mtd') pol = F.length < 3 ? '1P+N' : tres(nd) ? (N && conN(nd) ? '3P+N' : '3P') : '1P+N';
      else if (nd.k === 'fus') pol = F.length < 3 ? '1P' : '3P';
      else if (nd.k === 'gm') pol = F.length < 3 ? '2P' : '3P';
      else if (nd.k === 'cont') pol = F.length < 3 ? '2P' : N && conN(nd) ? '4P' : '3P';
      else pol = full;
      n = PSET[pol]; nd.sup.polos = true; if (cp && nd.k !== 'ext' && nd.k !== 'gm') supPol.push(nd);
    }
    nd.pol = pol;
    if (n >= 3 && F.length < 3) { nd.err = true; A('ko', `${nombreDe(m, nd)}: es de ${pol}, pero le llega una línea ${tri ? 'de una sola fase' : 'monofásica'}. ${tri ? 'Cambia sus polos o los del aparato que lo alimenta.' : 'Cambia sus polos o pon la red en trifásica.'}`, nd.id); n = 2; }
    else if ((pol === '3P+N' || pol === '4P') && !N) { nd.err = true; A('ko', `${nombreDe(m, nd)}: es de ${pol}, pero la red no lleva neutro.`, nd.id); n = 3; }
    if (['traf', 'fte'].includes(nd.k)) { const p = fase(nd, F, 1); nd.cs = [p].concat(N ? [N] : F.filter(x => x !== p).slice(0, 1)); nd.cout = nd.k === 'fte' ? ['+', '-'] : ['a', 'b']; }
    else if (n === 1 || n === 2) {
      const p = fase(nd, F, hojas(nd));
      nd.cs = n === 1 ? [p] : [p].concat(N ? [N] : F.filter(x => x !== p).slice(0, 1));
      nd.cout = [p].concat(N ? [N] : n === 2 ? nd.cs.slice(1) : []);
    } else if (n === 3) { nd.cs = F.slice(0, 3); nd.cout = cin.slice(); }
    else { nd.cs = cin.slice(); nd.cout = cin.slice(); }
    if (nd.k === 'ti') { nd.cs = F.slice(); nd.cout = cin.slice(); }
    if (t.leaf) { if (['volt', 'horas', 'pil', 'extl'].includes(nd.k) && F.length > 1) nd.cs = nd.k === 'extl' ? cin.slice() : [F[0]].concat(N ? [N] : [F[1]]); nd.cout = []; }
    (t.req || []).forEach(k => { if (!nz(nd.p[k])) A('warn', `${nombreDe(m, nd)}: no pone ${{In:'la intensidad', sens:'la sensibilidad', rango:'la regulación', nombre:'qué aparato es'}[k] || k}.`, nd.id, k); });
    if (nd.nose) A('ko', `Hay un símbolo que no se reconoce${nz(nd.p.nombre) ? ' («' + nz(nd.p.nombre).slice(0, 40) + '»)' : ''}: di qué aparato es.`, nd.id, 'k');
    if (!nd.visto) (nd.duda || []).forEach(d => A('warn', (/^(Por|Aqui|Aquí|Hay|El |La |Los )/.test(d) || d[0] === '«' ? nombreDe(m, nd) + ': ' + d.charAt(0).toLowerCase() + d.slice(1) : d), nd.id, 'duda'));
    ordenHijos(m, nd.id).forEach(h => ver(h, nd.cout));
  };
  m.raices.forEach(r => ordenHijos(m, null, r.i).forEach(h => ver(h, base)));
  /* Conmutador: la segunda entrada tiene que traer los mismos conductores. */
  m.nodes.filter(n => n.k === 'chg' && n.e2).forEach(n => { const p = n.e2.par ? by.get(n.e2.par) : null, c = p ? p.cout || [] : base; n.cs2 = n.cs.map((x, i) => c.includes(x) ? x : c[i]).filter(Boolean); });
  /* Trozos sueltos: solo una parte puede empezar sin que se vea de dónde le llega la corriente. */
  const enc = i => m.nodes.filter(n => !n.par && n.raiz === i && !TY[n.k].load), deV = r => !!(r.desde || (r.src && !r.src.imp)), sinE = m.raices.filter(r => !deV(r) && enc(r.i).length), conE = m.raices.some(r => deV(r) && enc(r.i).length);
  if (!conE && sinE.length > 1) sinE.sort((a, b) => hojasDe(m, b.i) - hojasDe(m, a.i)).shift();
  if (sinE.length && (conE || m.raices.some(r => !deV(r) && !sinE.includes(r) && enc(r.i).length))) sinE.forEach(r => { const L = enc(r.i); A('warn', `${L.length === 1 ? nombreDe(m, L[0]) : L.length + ' aparatos (' + L.map(n => nombreDe(m, n)).join(', ').slice(0, 90) + ')'}: no ${L.length === 1 ? 'le' : 'les'} llega ningún cable del resto del esquema. Di de qué ${L.length === 1 ? 'cuelga' : 'cuelgan'}, o «Vale así» si ${L.length === 1 ? 'tiene' : 'tienen'} su propia entrada.`, L[0].id, 'suelto'); });
  if (m.sys.sup) A('warn', `El plano no dice si la red es monofásica o trifásica: se ha supuesto ${tri ? 'trifásica' : 'monofásica'}.`, null, 'sys');
  if (supPol.length) A('warn', `${supPol.length === 1 ? nombreDe(m, supPol[0]) + ' no pone' : supPol.length + ' aparatos no ponen'} cuántos polos ${supPol.length === 1 ? 'tiene' : 'tienen'}: se ${supPol.length === 1 ? 'ha' : 'han'} supuesto por la línea que ${supPol.length === 1 ? 'le' : 'les'} llega (están marcados).`, supPol[0].id, 'polos');
  const sinN = m.nodes.filter(n => n.k === 'circ' && !nz(n.p.circ) && !nz(n.p.desc));
  if (sinN.length) A('warn', sinN.length === 1 ? 'Hay un circuito sin nombre.' : `Hay ${sinN.length} circuitos sin nombre.`, sinN[0].id, 'circ');
  if (supFase.length) A('info', `El unifilar no dice de qué fase sale cada circuito monofásico: se han repartido entre L1, L2 y L3. Puedes cambiarlas.`, supFase[0].id, 'ph');
  if (!m.nodes.some(n => !TY[n.k].load)) A('ko', 'No hay ningún aparato que pasar a 2D.');
  /* Nombre que llevará cada aparato en su etiqueta: el suyo; si no tiene, el de su circuito; si no, uno correlativo. */
  const usados = new Set(m.nodes.map(n => nz(n.p.ref).toUpperCase()).filter(Boolean)), cnt = {};
  const auto = pre => { let i = cnt[pre] || 0, r; do { i++; r = pre + i; } while (usados.has(r)); cnt[pre] = i; usados.add(r); return r; };
  recorrer(m, nd => {
    const t = TY[nd.k]; if (t.load) return;
    if (nz(nd.p.ref)) { nd.et = nz(nd.p.ref).replace(/^-/, ''); return; }
    const H = hijosDe(m, nd.id), c = H.length === 1 && H[0].k === 'circ' ? nz(H[0].p.circ) : '';
    if (c && c.length <= 10 && (nd.k === 'pia' || nd.k === 'mtd')) { nd.et = c; return; }
    const f = {iga:'IGA', icp:'ICP', sob:'SPD'}[nd.k];
    if (f) { nd.et = usados.has(f) ? auto(f) : f; usados.add(f); return; }
    nd.et = nd.k === 'ext' || nd.k === 'extl' || nd.k === 'bor' ? '' : auto({dif:'ID', difr:'ID', cont:'KM', tele:'KT', hora:'KH', fus:'F', gm:'QM', term:'FR', kwh:'P', traf:'T', fte:'G', vf:'U', arr:'U', ti:'TI', rdif:'RD', volt:'P', horas:'P', relu:'KU', vig:'KA', pil:'H'}[nd.k] || 'Q');
  });
  m.av = av;
  return av;
}
/* Los hijos en su orden: el protector de sobretensiones primero (como se monta) y los demás de izquierda a derecha. */
function ordenHijos(m, id, raiz){ const H = m.nodes.filter(n => n.par === id && (id !== null || n.raiz === raiz)); return H.filter(h => h.k === 'sob').concat(H.filter(h => h.k !== 'sob' && !TY[h.k].load), H.filter(h => TY[h.k].load)); }
function recorrer(m, fn){ const f = (nd, d) => { fn(nd, d); ordenHijos(m, nd.id).forEach(h => f(h, d + 1)); }; m.raices.forEach(r => ordenHijos(m, null, r.i).forEach(h => f(h, 0))); }
/* Quitar algo que no es un aparato: lo que colgaba de él pasa a colgar del de arriba. */
function quitar(m, id){ const nd = m.nodes.find(n => n.id === id); if (!nd) return; m.nodes.forEach(n => { if (n.par === id) { n.par = nd.par; n.raiz = nd.raiz; } ['e1', 'e2'].forEach(k => { if (n[k] && n[k].par === id) n[k] = {par:nd.par, raiz:nd.raiz}; }); }); m.nodes = m.nodes.filter(n => n.id !== id); }
const desciende = (m, id, de) => { let n = m.nodes.find(x => x.id === id), k = 0; while (n && k++ < 999) { if (n.id === de) return true; n = m.nodes.find(x => x.id === n.par); } return false; };

