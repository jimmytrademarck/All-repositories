/* ---------- Completar lo leído: circuitos, tipo de red ---------- */
const hijosDe = (m, id) => m.nodes.filter(n => n.par === id);
const CORTE = new Set(['iga', 'pia', 'icp', 'dif', 'difr', 'mtd', 'mccb', 'fus', 'gm', 'secc', 'cont', 'tele', 'hora']);
function afinar(m){
  /* La tierra que lleva dibujada el protector de sobretensiones ya va con él. */
  m.nodes = m.nodes.filter(n => { const p = n.par && m.nodes.find(x => x.id === n.par); return !(p && TY[p.k].leaf && n.k === 'tt'); });
  m.nodes.slice().forEach(nd => {
    if (TY[nd.k].load || TY[nd.k].leaf) return;
    const H = hijosDe(m, nd.id), C = H.filter(h => h.k === 'circ');
    const pc = {circ:nz(nd.pcirc), desc:nz(nd.pnom), cable:nz(nd.cable), pot:nz(nd.ppot)};
    if (!H.length && (pc.circ || pc.cable || (pc.desc && nd.imp))) { m.nodes.push({id:nd.id + 'c', k:'circ', par:nd.id, raiz:nd.raiz, p:{circ:pc.circ, desc:pc.desc, cable:pc.cable, pot:pc.pot, extra:''}, sup:{}, duda:[], el:[], cable:'', fases:0}); nd.cable = ''; }
    else if (C.length === 1 && H.length === 1) { Object.keys(pc).forEach(k => { if (pc[k] && !nz(C[0].p[k])) C[0].p[k] = pc[k]; }); if (nd.cable && C[0].p.cable === nd.cable) nd.cable = ''; }
  });
  /* Monofásico o trifásico: por la alimentación y, si no lo dice, por los polos y los receptores. */
  const T = m.raices.map(r => [r.red ? [r.red.sistema, r.red.tension].join(' ') : '', r.di || '', r.txt || ''].join(' ')).join(' ');
  const dicho = /3\s?[LF]\s?\+|3\s?[LF]\b|trif|\b400\b|\b380\b|3\s?[x×]\s?(400|380)|\b[45]\s?[x×G]\s?\d/i.test(T) ? 1 : /\bL\s?\+\s?N|\bF\s?\+\s?N|monof|\b230\b|\b220\b|\b2\s?[x×]\s?\d|\b3\s?G\s?\d/i.test(T) ? -1 : 0;
  const pol = m.nodes.map(n => PSET[normPol(n.p.polos)] || 0), hay3 = pol.some(n => n >= 3) || m.nodes.some(n => n.fases === 3), hay2 = pol.some(n => n > 0);
  const deRed = m.raices.some(r => r.red && nz(r.red.sistema));
  const tri = deRed ? dicho === 1 : hay3 || (dicho === 1 && !hay2);
  m.sys = {tri, n:!(tri && m.raices.some(r => r.red && /3L\+PE/i.test(r.red.sistema || ''))), sup:!deRed && !hay3 && !hay2 && !dicho};
}

