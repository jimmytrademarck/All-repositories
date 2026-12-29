/* ===================== Editor ===================== */
(function(){
"use strict";
/* ---------- Marcas y referencias de los aparatos (tu propio catálogo) ----------
   Se escriben una vez en la lista de materiales y la app se acuerda: salen solas en los esquemas siguientes que tengan
   el mismo aparato (mismo nombre y características). Van también dentro del esquema y en la copia de seguridad, para
   que lleguen a otro aparato. */
const K_MARCAS = 'unifilar:marcas', MK_MAX = 1500;
const mkClean = v => (v == null || typeof v === 'object') ? '' : String(v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
function mkCleanMap(o){
  const out = {};
  if (!o || typeof o !== 'object' || Array.isArray(o)) return out;
  Object.keys(o).slice(0, MK_MAX).forEach(k => {
    const v = o[k];
    if (!k || k.length > 300 || !v || typeof v !== 'object' || Array.isArray(v)) return;
    const m = mkClean(v.m), r = mkClean(v.r);
    if (m || r) out[k] = {m, r, t:isFinite(+v.t) && +v.t > 0 ? +v.t : 0};
  });
  return out;
}
let MARCAS = (() => { try { return mkCleanMap(JSON.parse(localStorage.getItem(K_MARCAS) || '{}')); } catch (e) { return {}; } })();
const mkTrim = () => { const ks = Object.keys(MARCAS); if (ks.length > MK_MAX) ks.sort((a, b) => (MARCAS[a].t || 0) - (MARCAS[b].t || 0)).slice(0, ks.length - MK_MAX).forEach(k => { delete MARCAS[k]; }); };
const mkSave = () => { try { localStorage.setItem(K_MARCAS, JSON.stringify(MARCAS)); } catch (e) {} };
/* Lo que trae un esquema o una copia de seguridad: se añade lo que no tengas; lo tuyo no se toca. */
function mkLearn(o){ const c = mkCleanMap(o); let n = 0; Object.keys(c).forEach(k => { if (!MARCAS[k]) { MARCAS[k] = c[k]; n++; } }); if (n) { mkTrim(); mkSave(); } return n; }
/* La del esquema manda (la puso quien lo hizo); si no tiene, la de tu catálogo. */
function mkGet(key, docs){
  for (const d of docs || []) { const v = d && d.marcas && d.marcas[key]; if (v && (v.m || v.r)) return {m:v.m || '', r:v.r || ''}; }
  const v = MARCAS[key]; return v ? {m:v.m, r:v.r} : null;
}
const mkTxt = v => v ? [v.m, v.r].filter(Boolean).join(' · ') : '';

const NS = 'http://www.w3.org/2000/svg';
/* Mando (en el editor): cálculo de números, referencias y regleta */
var MANDO_PASS = new Set(['borne', 'derivacion', 'csRegQ', 'csReg1', 'csReg2', 'csReg3', 'csReg4']);
const isStrip = k => k === 'borne' || k === 'csRegQ' || /^csReg[1-4]$/.test(k);
const refNorm = s => String(s == null ? '' : s).trim().toUpperCase().replace(/^-+/, '');
const refToks = r => { const m = String(r || '').match(/[A-Z]{1,4}\d+[A-Z]?/g); return m ? [...new Set(m)] : []; };
/* Regleta y número de un borne: «X1» y «3», también si se escribió todo junto en la referencia («X1:3»). */
function stripId(s){
  const r = refNorm(s.p && s.p.ref), m = /^(.+?)\s*:\s*(\d+)$/.exec(r);
  return m && !String((s.p && s.p.num) || '').trim() ? {r:m[1], n:m[2]} : {r, n:String((s.p && s.p.num) || '').trim()};
}
/* Qué está unido con qué, en todas las hojas a la vez. split: los bornes no unen sus dos lados (para la regleta). */
function mandoNets(sheets, split){
  const par = {};
  const find = x => { if (par[x] === undefined) par[x] = x; while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  const uni = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) par[ra] = rb; };
  const T = [], WR = [], rem = {};
  sheets.forEach((d, di) => {
    const els = Array.isArray(d && d.els) ? d.els : [];
    const syms = els.filter(e => e && e.type === 'sym' && SYM[e.k] && !SYM[e.k].d2);
    const wires = els.filter(e => e && e.type === 'wire' && e.k !== 'disc' && e.k !== 'cable' && Array.isArray(e.pts) && e.pts.length > 1);
    const tk = (s, i) => 't:' + di + ':' + s.id + ':' + i, wk = w => 'w:' + di + ':' + w.id;
    const byKey = {}, mine = [];
    syms.forEach(s => symTerms(s).forEach((t, i) => {
      const k = tk(s, i); find(k);
      const o = {d, di, s, i, k, x:t.x, y:t.y}; T.push(o); mine.push(o);
      const key = t.x.toFixed(2) + ',' + t.y.toFixed(2);
      if (byKey[key]) uni(k, byKey[key]); else byKey[key] = k;
    }));
    const at = wireIndex(wires);
    mine.forEach(t => at([t.x, t.y]).forEach(w => { if (onWire([t.x, t.y], w.pts)) uni(t.k, wk(w)); }));
    wires.forEach(w1 => {
      find(wk(w1)); WR.push({d, di, w:w1, k:wk(w1)});
      [w1.pts[0], w1.pts[w1.pts.length - 1]].forEach(p => at(p).forEach(w2 => { if (w2 !== w1 && onWire(p, w2.pts)) uni(wk(w1), wk(w2)); }));
    });
    syms.forEach(s => {
      const D = SYM[s.k], n = symTerms(s).length;
      if (s.k === 'remision' || D.rem) { const r = String((s.p && s.p.txt) || '').trim().toUpperCase(); if (r && n) { if (rem[r]) uni(tk(s, 0), rem[r]); else rem[r] = tk(s, 0); } }
      if (s.k === 'derivacion') { for (let i = 1; i < n; i++) uni(tk(s, 0), tk(s, i)); }
      else if (!split && MANDO_PASS.has(s.k)) {
        if (D.conn) D.conn(true).forEach(([a, b]) => { if (a < n && b < n) uni(tk(s, a), tk(s, b)); });
        else for (let i = 1; i < n; i++) uni(tk(s, 0), tk(s, i));
      }
    });
  });
  return {find, T, WR};
}
/* Números de cable. on: hojas (por su posición) que los llevan. */
function mandoNumbers(sheets, on){
  const N = mandoNets(sheets, false), nets = new Map();
  N.WR.forEach(r => {
    if (!on.has(r.di)) return;
    const root = N.find(r.k);
    let o = nets.get(root);
    if (!o) nets.set(root, o = {ws:[], term:false, pe:false});
    o.ws.push(r);
    if (r.w.col === 'pe') o.pe = true;
  });
  /* Solo los circuitos de mando: los que llegan a un aparato de mando (pulsadores, contactos, bobinas, pilotos…)
     o a un símbolo de CADe. Las líneas de potencia del unifilar (una raya por varios hilos) no se numeran. */
  N.T.forEach(t => {
    const o = nets.get(N.find(t.k)); if (!o) return;
    const D = SYM[t.s.k];
    if (D.cs || D.coil || D.cat === 'mando' || D.cat === 'senal') o.term = true;
    if (D.kind === 'earth') o.pe = true;
  });
  const list = [...nets.entries()].filter(([, o]) => o.term).map(([root, o]) => {
    const di = Math.min(...o.ws.map(r => r.di)); let x = Infinity, y = Infinity;
    o.ws.forEach(r => { if (r.di !== di) return; r.w.pts.forEach(p => { if (p[0] < x - 1e-6 || (Math.abs(p[0] - x) < 1e-6 && p[1] < y)) { x = p[0]; y = p[1]; } }); });
    return {root, o, di, x:Math.round(x), y};
  }).sort((a, b) => a.di - b.di || a.x - b.x || a.y - b.y);
  const lab = new Map(); let n = 0;
  list.forEach(e => lab.set(e.root, e.o.pe ? 'PE' : String(++n)));
  const wn = sheets.map(() => new Map());
  list.forEach(e => {
    const s = lab.get(e.root), bySheet = new Map();
    e.o.ws.forEach(r => { if (!bySheet.has(r.di)) bySheet.set(r.di, []); bySheet.get(r.di).push(r); });
    bySheet.forEach((rs, di) => {
      const m = rs.map(r => ({r, L:wireMid(r.w.pts).len}));
      const pick = m.filter(q => q.L >= 8);
      (pick.length ? pick : [m.sort((a, b) => b.L - a.L)[0]]).forEach(q => wn[di].set(q.r.w.id, s));
    });
  });
  return {wn, lab, N};
}
/* Referencias cruzadas entre bobinas y contactos. on: hojas que las llevan. */
function mandoXref(sheets, on){
  const coils = new Map(), cons = [];
  const each = fn => sheets.forEach((d, di) => (Array.isArray(d && d.els) ? d.els : []).forEach(s => { if (s && s.type === 'sym' && SYM[s.k] && !SYM[s.k].d2) fn(d, di, s, SYM[s.k]); }));
  each((d, di, s, D) => { if (!D.coil) return; const r = refNorm(s.p && s.p.ref); if (!r) return; if (!coils.has(r)) coils.set(r, []); coils.get(r).push({di, s, col:xcolOf(d, s.x)}); });
  each((d, di, s, D) => {
    if (D.coil) return;
    const m = D.mode;
    if (!(m === 'cno' || m === 'cnc' || m === 'tno' || m === 'tnc' || s.k === 'estrella')) return;
    const r = refNorm(s.p && s.p.ref); if (!r) return;
    const toks = coils.has(r) ? [r] : refToks(r).filter(t => coils.has(t));
    if (!toks.length) return;
    const tp = /(NANC|CO)$/.test(s.k) ? 'NANC' : (m === 'cnc' || m === 'tnc') ? 'NC' : 'NA';
    cons.push({di, s, col:xcolOf(d, s.x), y:s.y, toks, tp});
  });
  const loc = (from, di, col) => '/' + (from === di ? '' : (di + 1) + '.') + col;
  const xl = sheets.map(() => new Map());
  coils.forEach((list, r) => {
    const cs = cons.filter(c => c.toks.indexOf(r) >= 0).sort((a, b) => a.di - b.di || a.col - b.col || a.y - b.y);
    if (!cs.length) return;
    list.forEach(c => {
      if (!on.has(c.di)) return;
      const lines = [];
      [['NA', cs.filter(k => k.tp !== 'NC')], ['NC', cs.filter(k => k.tp !== 'NA')]].forEach(([t, ks]) => {
        const L = ks.map(k => loc(c.di, k.di, k.col));
        for (let i = 0; i < L.length; i += 4) lines.push((i ? '' : t + ' ') + L.slice(i, i + 4).join(' '));
      });
      if (lines.length) xl[c.di].set(c.s.id, lines);
    });
  });
  cons.forEach(k => {
    if (!on.has(k.di)) return;
    const parts = k.toks.map(t => { const c = coils.get(t)[0]; return (k.toks.length > 1 ? t + ' ' : '') + loc(k.di, c.di, c.col); });
    xl[k.di].set(k.s.id, [parts.join(' · ')]);
  });
  return xl;
}
/* Hojas que van juntas: las del proyecto (en su orden) o solo esa. Las que no están abiertas se leen una vez. */
var SHEETC = new Map();
function annoSheets(d){
  const p = projOf(d); if (!p) return [d];
  let list = [];
  try {
    list = Store.idx().filter(x => x.pj === p.id).map(x => {
      if (doc && x.id === doc.id) return doc;
      if (x.id === d.id) return d;
      const c = SHEETC.get(x.id); if (c && c.u === x.updated) return c.d;
      const s = Store.load(x.id); if (s) SHEETC.set(x.id, {u:x.updated, d:s}); return s;
    }).filter(s => s && projOf(s) && s.proj.id === p.id);
  } catch (e) { list = []; }
  if (list.indexOf(d) < 0) { const i = list.findIndex(s => s.id === d.id); if (i >= 0) list[i] = d; else list.push(d); }
  return list.sort((a, b) => (a.hoja || 0) - (b.hoja || 0) || (a.created || 0) - (b.created || 0));
}
var ANNOC = null;
function annoFor(d){
  if (!d || !d.page || !(d.page.numCab || d.page.xref)) return ANNO0;
  let sheets;
  try { sheets = annoSheets(d); } catch (e) { return ANNO0; }
  if (!sheets.some(s => s.page && (s.page.numCab || s.page.xref))) return ANNO0;
  const key = sheets.map(s => s.id + '@' + (s === doc ? 'abierta' : s.updated) + (s.page.numCab ? 'n' : '') + (s.page.xref ? 'x' : '') + (s.page.fmt || '') + (s.page.orient || '')).join('|');
  const hasDoc = sheets.indexOf(doc) >= 0;
  if (ANNOC && ANNOC.key === key && (!hasDoc || ANNOC.snap === lastSnap)) return ANNOC.res.get(d.id) || ANNO0;
  let res = new Map();
  try {
    const nOn = new Set(), xOn = new Set();
    sheets.forEach((s, i) => { if (s.page.numCab) nOn.add(i); if (s.page.xref) xOn.add(i); });
    const wn = nOn.size ? mandoNumbers(sheets, nOn).wn : null, xl = xOn.size ? mandoXref(sheets, xOn) : null;
    sheets.forEach((s, i) => {
      const a = {wn:wn ? wn[i] : new Map(), xl:xl ? xl[i] : new Map()};
      a.sig = JSON.stringify([[...a.wn], [...a.xl]]);
      res.set(s.id, a);
    });
  } catch (e) { res = new Map(); }
  ANNOC = {key, snap:hasDoc ? lastSnap : null, res};
  return res.get(d.id) || ANNO0;
}
/* Dibuja una hoja (PDF, PNG, DXF, proyecto) con sus números y referencias, sin tocar los de la hoja abierta. */
function withAnno(d, fn){
  const prev = ANNO;
  try { ANNO = d === doc ? annoFor(doc) : annoFor(d); } catch (e) { ANNO = ANNO0; }
  try { return fn(); } finally { ANNO = prev; }
}
/* Tras cada cambio: si cambian los números o las referencias, se vuelve a dibujar. */
function annoCommit(){
  if (!doc) return;
  let a; try { a = annoFor(doc); } catch (e) { a = ANNO0; }
  if (a.sig !== ANNO.sig) renderEls();
}
/* Poner o quitar los números o las referencias: en un proyecto, en todas sus hojas a la vez. */
function mandoSet(k, on){
  if (!doc) return;
  if (on) doc.page[k] = true; else delete doc.page[k];
  const p = projOf(doc); if (!p) return;
  projSheets(p.id).forEach(d => {
    if (d === doc || !!d.page[k] === on) return;
    if (on) d.page[k] = true; else delete d.page[k];
    d.updated = Date.now(); Store.save(d);
  });
}

/* ---------- Regleta de bornes ---------- */
const natCmp = (a, b) => String(a).localeCompare(String(b), 'es', {numeric:true, sensitivity:'base'});
function regOf(sheets){
  const S = mandoNets(sheets, true), groups = new Map();
  S.T.forEach(t => { const r = S.find(t.k); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(t); });
  const numOn = sheets.some(s => s.page && s.page.numCab);
  const NB = numOn ? mandoNumbers(sheets, new Set(sheets.map((s, i) => s.page && s.page.numCab ? i : -1).filter(i => i >= 0))) : null;
  const cable = t => { if (!NB) return ''; return NB.lab.get(NB.N.find(t.k)) || ''; };
  const desc = (t, from) => {
    const D = SYM[t.s.k], p = t.s.p || {};
    let s;
    if (isStrip(t.s.k)) { const id = stripId(t.s), nn = /^csReg[1-4]$/.test(t.s.k) ? stripNum(t.s, t.i) : id.n; s = (id.r || 'X') + (nn ? ':' + nn : ''); }
    else if (t.s.k === 'remision' || D.rem) s = '→ ' + (String(p.dest || '').trim() || 'otra hoja') + (p.txt ? ' (' + p.txt + ')' : '');
    else if (D.kind === 'earth') s = 'Tierra';
    else {
      const r = refNorm(p.ref);
      let nm = D.tn ? csNames(p, D.tn)[t.i] : '';
      /* Contactos y bobinas con sus bornes en el texto («13-14», «A1-A2»): KM1:13, KM1:A1… */
      if (!nm && Array.isArray(D.t) && D.t.length === 2) { const m = /^\s*([A-Z]{0,2}\d{1,3})\s*[-–]\s*([A-Z]{0,2}\d{1,3})\s*$/i.exec(String(p.nombre || '')); if (m) nm = (t.i === 0 ? m[1] : m[2]).toUpperCase(); }
      s = (r || D.n) + (nm ? ':' + nm : '');
    }
    return s + (t.di !== from ? ' (hoja ' + (t.di + 1) + ')' : '');
  };
  const side = (t, s, di) => {
    const g = groups.get(S.find(t.k)) || [];
    return [...new Set(g.filter(o => o !== t && !(o.s === s && o.di === di)).map(o => desc(o, di)))].sort(natCmp);
  };
  const strips = new Map();
  sheets.forEach((d, di) => (Array.isArray(d && d.els) ? d.els : []).forEach(s => {
    if (!s || s.type !== 'sym' || !isStrip(s.k) || !SYM[s.k]) return;
    const id = stripId(s), name = id.r || '', T = S.T.filter(t => t.s === s && t.di === di);
    const top = T.filter(t => SYM[s.k].t[t.i] && SYM[s.k].t[t.i][2] === 'n'), bot = T.filter(t => SYM[s.k].t[t.i] && SYM[s.k].t[t.i][2] === 's');
    if (!strips.has(name)) strips.set(name, []);
    top.forEach((a, j) => {
      const b = bot[j] || null, nn = /^csReg[1-4]$/.test(s.k) ? stripNum(s, j) : id.n;
      strips.get(name).push({num:nn, di, x:s.x + (a.x - s.x), y:s.y, cab:cable(a) || (b ? cable(b) : ''), up:side(a, s, di), dn:b ? side(b, s, di) : []});
    });
  }));
  const out = [...strips.entries()].map(([name, rows]) => ({name, rows:rows.sort((a, b) => (a.num && b.num ? natCmp(a.num, b.num) : 0) || a.di - b.di || a.x - b.x || a.y - b.y)}));
  out.sort((a, b) => (!a.name) - (!b.name) || natCmp(a.name, b.name));
  return {strips:out, numOn, total:out.reduce((n, s) => n + s.rows.length, 0), sheets:sheets.length};
}
/* Borne nuevo (o pegado): va a la misma regleta que el último puesto, con el número siguiente. */
function nextStrip(r){
  const list = doc ? doc.els.filter(e => e && e.type === 'sym' && isStrip(e.k)) : [];
  r = r || (list.length ? stripId(list[list.length - 1]).r : '') || 'X1';
  let mx = 0;
  list.forEach(e => { const id = stripId(e); if ((id.r || 'X1') !== r) return; const cnt = /^csReg[1-4]$/.test(e.k) ? +e.k.slice(5) : 1, n0 = parseInt(id.n, 10); if (isFinite(n0)) mx = Math.max(mx, n0 + cnt - 1); });
  return {r, n:String(mx + 1)};
}
function stripNum(s, j){ const n0 = parseInt(s.p && s.p.num, 10); return isFinite(n0) ? String(n0 + j) : String((s.p && s.p.num) || ''); }
/* Numera los bornes 1, 2, 3… en cada regleta (de izquierda a derecha y de arriba abajo, hoja a hoja).
   Los que no tienen regleta pasan a una nueva (X1 o la primera libre). */
function regNumber(sheets){
  const all = [];
  sheets.forEach((d, di) => (d.els || []).forEach(s => { if (s && s.type === 'sym' && isStrip(s.k)) all.push({d, di, s}); }));
  if (!all.length) return {n:0, changed:new Set()};
  const changed = new Set(), used = new Set(all.map(o => stripId(o.s).r).filter(Boolean));
  let free = null;
  const freeName = () => { if (!free) { let i = 1; while (used.has('X' + i)) i++; free = 'X' + i; used.add(free); } return free; };
  const groups = new Map();
  all.forEach(o => {
    const id = stripId(o.s); let r = id.r;
    if (!r) r = freeName();
    if (refNorm(o.s.p.ref) !== r || String(o.s.p.ref) !== r) { o.s.p.ref = r; changed.add(o.d); }
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(o);
  });
  let total = 0;
  groups.forEach(list => {
    list.sort((a, b) => a.di - b.di || a.s.x - b.s.x || a.s.y - b.s.y);
    let n = 1;
    list.forEach(o => {
      const cnt = /^csReg[1-4]$/.test(o.s.k) ? +o.s.k.slice(5) : 1, v = String(n);
      if (String(o.s.p.num == null ? '' : o.s.p.num) !== v) { o.s.p.num = v; changed.add(o.d); }
      n += cnt; total += cnt;
    });
  });
  return {n:total, changed};
}
function regRows(R){
  const proj = R.sheets > 1, out = [];
  R.strips.forEach(st => st.rows.forEach(r => out.push([st.name || '(sin nombre)', r.num || '', proj ? String(r.di + 1) : null, R.numOn ? r.cab : null, r.up.join(', '), r.dn.join(', ')].filter(v => v !== null))));
  return out;
}
const regHead = R => ['Regleta', 'Borne'].concat(R.sheets > 1 ? ['Hoja'] : [], R.numOn ? ['Cable'] : [], ['Arriba', 'Abajo']);
function regCSV(t, R){
  const q = v => { const s = String(v == null ? '' : v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const out = [['Regleta de bornes', t.name || ''].map(q).join(';'), '', regHead(R).join(';')].concat(regRows(R).map(r => r.map(q).join(';')));
  return new Blob(['\ufeff' + out.join('\r\n') + '\r\n'], {type:'text/csv;charset=utf-8'});
}
function regPDF(t, R){
  const W = 210, H = 297, M = 15, proj = R.sheets > 1;
  const cols = [[M, 13, 'end', 'Borne']];
  let x = M + 16;
  if (proj) { cols.push([x, 10, 'end', 'Hoja']); x += 13; }
  if (R.numOn) { cols.push([x, 13, 'end', 'Cable']); x += 17; }
  const half = (W - M - x - 4) / 2;
  cols.push([x, half, 'start', 'Arriba'], [x + half + 4, half, 'start', 'Abajo']);
  const pages = []; let pr = null, y = 0;
  const T = (xx, yy, s, size, bold, anchor, c) => pr.push({t:'x', x:xx, y:yy, s:String(s), size, bold:!!bold, anchor:anchor || 'start', base:'alpha', rot:0, c:c || '#111'});
  const L = (x0, y0, x1, y1, w, c) => pr.push({t:'p', pts:[[x0, y0], [x1, y1]], w:w || 0.2, c:c || '#999', fill:'none'});
  const wrap = (s, w, size, bold) => {
    const out = []; let cur = '';
    String(s || '').split(/\s+/).filter(Boolean).forEach(word => { const tt = cur ? cur + ' ' + word : word; if (cur && textW(tt, size, bold) > w) { out.push(cur); cur = word; } else cur = tt; });
    if (cur) out.push(cur);
    return out.length ? out : [''];
  };
  const fecha = new Date().toLocaleDateString('es-ES', {day:'2-digit', month:'2-digit', year:'numeric'});
  const newPage = () => {
    pr = []; pages.push(pr);
    if (pages.length === 1) { T(M, 24, 'Regleta de bornes', 7, true); T(M, 31, (t.info && t.info.titulo) || t.name || '', 3.6, false, 'start', '#333'); T(W - M, 24, fecha, 3.2, false, 'end', '#555'); y = 40; }
    else y = 22;
  };
  const header = () => { cols.forEach(([xx, w, a, l]) => T(a === 'end' ? xx + w : xx, y, l, 2.8, true, a, '#555')); y += 2; L(M, y, W - M, y, 0.35, '#222'); y += 4.6; };
  newPage();
  R.strips.forEach(st => {
    if (y > H - 40) newPage();
    T(M, y, 'Regleta ' + (st.name || '(sin nombre)') + ' · ' + st.rows.length + (st.rows.length === 1 ? ' borne' : ' bornes'), 4.4, true); y += 6;
    header();
    st.rows.forEach(r => {
      const cells = [r.num || '—'].concat(proj ? [String(r.di + 1)] : [], R.numOn ? [r.cab || '—'] : [], [r.up.join(', ') || '—', r.dn.join(', ') || '—']);
      const size = 3.1, lh = size * 1.4, wr = cells.map((s, i) => wrap(s, cols[i][1], size, i === 0)), n = Math.max(...wr.map(w => w.length));
      if (y + n * lh > H - 18) { newPage(); header(); }
      wr.forEach((ls, i) => ls.forEach((l, j) => T(cols[i][2] === 'end' ? cols[i][0] + cols[i][1] : cols[i][0], y + j * lh, l, size, i === 0, cols[i][2])));
      const sep = y + (n - 1) * lh + size * 0.55 + 0.6;
      L(M, sep, W - M, sep, 0.15, '#ccc');
      y = sep + size * 0.8 + 1;
    });
    y += 6;
  });
  pages.forEach((p, i) => p.push({t:'x', x:W - M, y:H - 10, s:'Regleta de bornes · ' + (t.name || '') + ' · ' + (i + 1) + ' / ' + pages.length, size:2.6, bold:false, anchor:'end', base:'alpha', rot:0, c:'#777'}));
  return pdfOf(pages, W, H, {title:'Regleta de bornes · ' + (t.name || '')});
}
function regSheets(){ const p = projOf(doc); return p ? projSheets(p.id) : [doc]; }
function regOpen(){
  if (!doc) return;
  if (sim) setSim(false);
  commit();
  const p = projOf(doc), sheets = regSheets();
  let R;
  try { R = regOf(sheets); } catch (er) { toast('No se pudo hacer la regleta de bornes.'); return; }
  regOpen.last = R; regOpen.target = p ? {name:p.name, info:{titulo:p.name}} : doc;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]));
  const proj = R.sheets > 1, dash = '<span class="mute">—</span>';
  const body = $('#reg-body');
  if (!R.total) {
    body.innerHTML = '<p class="hint" style="margin-top:0">Este esquema todavía no tiene bornes. Ponlos desde «Símbolos» → «Borne» (o las regletas de CADe), con su regleta en la referencia (X1, X2…), y vuelve aquí.</p>';
  } else {
    const sinNum = R.strips.some(st => !st.name || st.rows.some(r => !r.num));
    body.innerHTML = `<p class="hint" style="margin-top:0">${R.total} ${R.total === 1 ? 'borne' : 'bornes'} en ${R.strips.length} ${R.strips.length === 1 ? 'regleta' : 'regletas'}${p ? ' del proyecto «' + esc(p.name) + '»' : ''}. «Arriba» y «Abajo» dicen a qué va cada lado del borne.${R.numOn ? '' : ' Pon «Números de cable» en la Hoja para ver también el número de cada cable.'}${sinNum ? ' <b>Hay bornes sin número o sin regleta:</b> pulsa «Numerar los bornes».' : ''}</p>`
      + R.strips.map(st => `<h3 class="bom-h">Regleta ${esc(st.name || '(sin nombre)')} · ${st.rows.length} ${st.rows.length === 1 ? 'borne' : 'bornes'}</h3>
      <div class="bom-wrap"><table class="bom"><thead><tr><th class="n">Borne</th>${proj ? '<th class="n">Hoja</th>' : ''}${R.numOn ? '<th class="n">Cable</th>' : ''}<th>Arriba</th><th>Abajo</th></tr></thead><tbody>
      ${st.rows.map(r => `<tr><td class="n">${esc(r.num) || dash}</td>${proj ? `<td class="n">${r.di + 1}</td>` : ''}${R.numOn ? `<td class="n">${esc(r.cab) || dash}</td>` : ''}<td>${esc(r.up.join(', ')) || dash}</td><td>${esc(r.dn.join(', ')) || dash}</td></tr>`).join('')}
      </tbody></table></div>`).join('');
  }
  ['#reg-copy', '#reg-csv', '#reg-pdf', '#reg-num'].forEach(s => { $(s).disabled = !R.total; });
  closeModals(); openModal('#m-reg');
}

const $ = s => document.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const snapG = (v, g) => Math.round(v / (g || GRID)) * (g || GRID);
const eqp = (a, b) => Math.abs(a[0] - b[0]) < 0.01 && Math.abs(a[1] - b[1]) < 0.01;
const hesc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clone = o => JSON.parse(JSON.stringify(o));
const today = () => { const d = new Date(); return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(); };
const MM = 96 / 25.4;
/* Lo más pequeño que puede quedar un símbolo: 1:20 (los aparatos 2D se pueden reducir mucho). */
const SCMIN = 0.05;

const svg = $('#cv'), gSheet = $('#g-sheet'), gEls = $('#g-els'), gDots = $('#g-dots'), gOvl = $('#g-ovl'), gGuide = $('#g-guide');
const pageRect = $('#page'), pgrid = $('#pgrid'), stage = $('#stage');

/* ---------- Si algo falla, la app se recupera: suelta el gesto a medias y vuelve a dibujar ---------- */
let errAt = 0;
function recover(){
  try { act = null; ptrs.clear(); $('#szbadge').hidden = true; guideKey = ''; gGuide.innerHTML = ''; placePt = null; simPress.clear(); $('#app').classList.remove('dragging'); gOvl.removeAttribute('transform'); gDots.style.opacity = ''; vg = null; svg.style.transform = ''; svg.classList.remove('vgest'); } catch (e) {}
  try { if (doc) { renderAll(); renderProps(); } } catch (e) {}
  if (Date.now() - errAt > 8000) { errAt = Date.now(); try { toast('Algo ha fallado, pero la app se ha recuperado. Tu esquema sigue guardado.', 5000); } catch (e) {} }
}
window.addEventListener('error', () => recover());
window.addEventListener('unhandledrejection', () => recover());

/* ---------- Avisos ---------- */
let toastT = 0;
function toast(msg, ms, btn){
  const t = $('#toast');
  t.innerHTML = '';
  const s = document.createElement('span'); s.textContent = msg; t.appendChild(s);
  if (btn) { const b = document.createElement('button'); b.type = 'button'; b.textContent = btn.label; b.onclick = () => { t.hidden = true; btn.fn(); }; t.appendChild(b); }
  t.hidden = false;
  clearTimeout(toastT);
  toastT = setTimeout(() => { t.hidden = true; }, ms || 2600);
}

/* ---------- App de escritorio (Mac y Windows) ----------
   La versión instalada en el Mac o en Windows avisa con window.unifilarNative. Allí no hay Apple Pencil ni palma:
   el ratón, el trackpad y una pantalla táctil dibujan siempre, y los archivos se guardan con la ventana del sistema. */
const NATIVE = (() => { try { const n = window.unifilarNative; return n && typeof n === 'object' ? n : null; } catch (e) { return null; } })();
const NATIVE_WIN = !!(NATIVE && NATIVE.platform === 'win32');
const ON_MAC = NATIVE ? NATIVE.platform === 'darwin' : /Mac|iPad|iPhone/.test(navigator.platform || navigator.userAgent);
const MODK = ON_MAC ? '⌘' : 'Ctrl+';
if (NATIVE) window.__unifilarNote = msg => { try { toast(String(msg).slice(0, 300), 9000); } catch (e) {} };

/* ---------- Guardar o compartir archivos (en iPad abre el menú Compartir) ---------- */
const FileOut = (function(){
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function download(blob, name){
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  async function save(blob, name, mime){
    /* En la app de escritorio: ventana «Guardar» del Mac o de Windows. Si algo falla, se descarga como siempre. */
    if (NATIVE && typeof NATIVE.saveFile === 'function') {
      try {
        const r = await NATIVE.saveFile(String(name), new Uint8Array(await blob.arrayBuffer()), String(mime || blob.type || ''));
        if (r && r.ok) return 'saved:' + (r.name || name);
        if (r && r.cancelled) return 'cancelled';
      } catch (e) {}
    }
    if (isIOS && navigator.canShare && navigator.share) {
      let file = null;
      try { file = new File([blob], name, {type: mime || blob.type || 'application/octet-stream'}); } catch (e) { file = null; }
      let ok = false;
      try { ok = !!file && navigator.canShare({files:[file]}); } catch (e) { ok = false; }
      if (ok) {
        try { await navigator.share({files:[file], title:name}); return 'shared'; }
        catch (e) {
          if (e && e.name === 'AbortError') return 'cancelled';
          if (e && e.name === 'NotAllowedError') return 'needs-tap';
        }
      }
    }
    download(blob, name);
    return 'downloaded';
  }
  return {save, isIOS};
})();
function deliver(blob, name, mime, what){
  FileOut.save(blob, name, mime).then(r => {
    if (r === 'downloaded') toast(what + ' guardado: ' + name, 3500);
    else if (typeof r === 'string' && r.indexOf('saved:') === 0) toast(what + ' guardado: ' + r.slice(6), 3500);
    else if (r === 'needs-tap') toast(what + ' listo', 15000, {label:'Compartir', fn:() => deliver(blob, name, mime, what)});
  });
}
const safeName = s => String(s || 'esquema').replace(/[\\/:*?"<>|]+/g, '-').trim().slice(0, 80) || 'esquema';

/* ---------- Almacenamiento en el iPad ---------- */
const K_IDX = 'unifilar:index', K_DOC = 'unifilar:doc:', K_LAST = 'unifilar:last', K_PREF = 'unifilar:prefs';
const Store = {
  idx(){ try { const a = JSON.parse(localStorage.getItem(K_IDX) || '[]'); return Array.isArray(a) ? a.filter(x => x && typeof x.id === 'string') : []; } catch (e) { return []; } },
  /* Lee un esquema y lo comprueba: si está dañado devuelve null en vez de romper la app. */
  load(id){
    try {
      const d = normDoc(JSON.parse(localStorage.getItem(K_DOC + id)));
      if (d) d.id = id;
      return d;
    } catch (e) { return null; }
  },
  /* Todos los esquemas guardados, aunque se haya perdido el índice. */
  ids(){
    const set = new Set(Store.idx().map(x => x.id));
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf(K_DOC) === 0) set.add(k.slice(K_DOC.length)); } } catch (e) {}
    return [...set];
  },
  save(d){
    try {
      d.lib = IMP.lib.forDoc(d.els);
      localStorage.setItem(K_DOC + d.id, JSON.stringify(d));
      const idx = Store.idx().filter(x => x.id !== d.id);
      idx.push(Object.assign({id:d.id, name:d.name, updated:d.updated}, d.proj && d.proj.id ? {pj:d.proj.id, hj:d.hoja || 0} : {}));
      localStorage.setItem(K_IDX, JSON.stringify(idx));
      return true;
    } catch (e) { return false; }
  },
  del(id){ try { localStorage.removeItem(K_DOC + id); localStorage.setItem(K_IDX, JSON.stringify(Store.idx().filter(x => x.id !== id))); } catch (e) {} },
  all(){ return Store.ids().map(id => Store.load(id)).filter(Boolean); }
};
IMP.lib.loadMis();
const prefs = Object.assign({grid:true, lib:true, props:true}, (() => { try { return JSON.parse(localStorage.getItem(K_PREF) || '{}'); } catch (e) { return {}; } })());
const savePrefs = () => { try { localStorage.setItem(K_PREF, JSON.stringify(prefs)); } catch (e) {} };
/* Los símbolos ahora se sacan del menú desplegable «Símbolos»: el panel fijo de la izquierda queda oculto
   para dejar más sitio a la hoja (se puede volver a fijar desde el mismo menú). */
if (!prefs.dd1) { prefs.dd1 = 1; prefs.lib = false; savePrefs(); }
/* Dónde se guarda: el texto dice el aparato real (iPad, iPhone o Mac). */
const DEVN = NATIVE ? (NATIVE.platform === 'darwin' ? 'este Mac' : 'este ordenador') : /iPhone|iPod/.test(navigator.userAgent) ? 'este iPhone' : (/iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) ? 'este iPad' : /Mac/.test(navigator.platform || navigator.userAgent) ? 'este Mac' : 'este equipo';

function newDoc(name){
  const d = {app:'unifilar', v:1, id:uid(), name:name || 'Esquema sin título', created:Date.now(), updated:Date.now(),
    page:{fmt:'a4', orient:'l', cajetin:true},
    info:{titulo:'', emplazamiento:'', titular:'', autor:'', fecha:today(), plano:'', escala:'S/E', hoja:'1/1'},
    els:[]};
  /* El logotipo que hayas elegido para los esquemas nuevos */
  try { if (prefs.logo && LOGO_RE.test(prefs.logo.src || '')) { d.info.logo = prefs.logo.src; d.info.logoW = +prefs.logo.w || 1; d.info.logoH = +prefs.logo.h || 1; } } catch (e) {}
  return d;
}
/* Comprueba y limpia un esquema leído del iPad o de un archivo: lo que esté roto se descarta en vez de romper la app. */
const isNum = v => typeof v === 'number' && isFinite(v);
const cleanP = p => { const o = {}; if (p && typeof p === 'object') Object.keys(p).forEach(k => { const v = p[k]; if (v == null || typeof v === 'object') return; o[k] = String(v).slice(0, k === 'tor' ? 3000 : 300); }); return o; };
function normDoc(d){
  if (!d || typeof d !== 'object' || !Array.isArray(d.els)) return null;
  d.app = 'unifilar'; d.v = 1;
  d.id = typeof d.id === 'string' && d.id ? d.id.slice(0, 40) : uid();
  d.name = String(d.name || 'Esquema').trim().slice(0, 120) || 'Esquema';
  d.created = isNum(d.created) ? d.created : Date.now();
  d.updated = isNum(d.updated) ? d.updated : Date.now();
  const pg = d.page && typeof d.page === 'object' ? d.page : {};
  d.page = {fmt: pg.fmt === 'a3' ? 'a3' : pg.fmt === 'custom' ? 'custom' : 'a4', orient: pg.orient === 'p' ? 'p' : 'l', cajetin: pg.cajetin !== false};
  /* Hoja «Original»: la medida exacta del plano importado (se guarda aunque se cambie a A4 o A3, para poder volver). */
  if (isNum(+pg.w) && isNum(+pg.h) && +pg.w >= 20 && +pg.h >= 20) { d.page.w = Math.round(clamp(+pg.w, 20, 5000) * 100) / 100; d.page.h = Math.round(clamp(+pg.h, 20, 5000) * 100) / 100; }
  if (d.page.fmt === 'custom' && !d.page.w) d.page.fmt = 'a4';
  /* Marco de la app: se puede quitar (por ejemplo, si el plano importado ya trae el suyo). */
  if (pg.marco === false) d.page.marco = false;
  /* Números de cable y referencias cruzadas */
  if (pg.numCab === true) d.page.numCab = true;
  if (pg.xref === true) d.page.xref = true;
  /* Datos de la memoria técnica que el esquema no sabe */
  if (d.marcas) { const mm = mkCleanMap(d.marcas); Object.keys(mm).forEach(k => { delete mm[k].t; }); if (Object.keys(mm).length) d.marcas = mm; else delete d.marcas; }
  if (d.memo && typeof d.memo === 'object' && !Array.isArray(d.memo)) { const mm = {}; ['empresa', 'registro', 'instalador', 'potencia', 'obs'].forEach(k => { const v = d.memo[k]; if (v != null && typeof v !== 'object' && String(v).trim()) mm[k] = String(v).trim().slice(0, k === 'obs' ? 2000 : 200); }); if (Object.keys(mm).length) d.memo = mm; else delete d.memo; } else delete d.memo;
  /* Datos de los cálculos de caída de tensión y cortocircuito */
  if (d.calc && typeof d.calc === 'object' && !Array.isArray(d.calc)) {
    const c = {};
    ['uso', 'diLim', 'diSec', 'diLen', 'lgaSec', 'lgaLen', 'icc'].forEach(k => { const v = d.calc[k]; if (v != null && typeof v !== 'object' && String(v).trim()) c[k] = String(v).trim().slice(0, 20); });
    if (d.calc.len && typeof d.calc.len === 'object') { const L = {}; Object.keys(d.calc.len).slice(0, 500).forEach(k => { const v = d.calc.len[k]; if (v != null && typeof v !== 'object' && String(v).trim()) L[String(k).slice(0, 40)] = String(v).trim().slice(0, 12); }); if (Object.keys(L).length) c.len = L; }
    ['t', 'fase'].forEach(g => { const o = d.calc[g]; if (o && typeof o === 'object' && !Array.isArray(o)) { const L = {}; Object.keys(o).slice(0, 500).forEach(k => { const v = o[k]; if (v != null && typeof v !== 'object' && String(v).trim()) L[String(k).slice(0, 40)] = String(v).trim().slice(0, 12); }); if (Object.keys(L).length) c[g] = L; } });
    if (Object.keys(c).length) d.calc = c; else delete d.calc;
  } else delete d.calc;
  const inf = d.info && typeof d.info === 'object' ? d.info : {};
  d.info = {};
  ['titulo', 'emplazamiento', 'titular', 'autor', 'fecha', 'plano', 'escala', 'hoja'].forEach(k => { d.info[k] = inf[k] == null || typeof inf[k] === 'object' ? (k === 'hoja' ? '1/1' : k === 'escala' ? 'S/E' : '') : String(inf[k]).slice(0, 300); });
  /* Logotipo del cajetín: una imagen PNG o JPG pequeña */
  if (typeof inf.logo === 'string' && inf.logo.length < 600000 && LOGO_RE.test(inf.logo)) { d.info.logo = inf.logo; d.info.logoW = clamp(+inf.logoW || 1, 1, 5000); d.info.logoH = clamp(+inf.logoH || 1, 1, 5000); }
  /* Puntos donde el plano original une cables (para leerlo sin confundir una unión con un cruce) */
  if (Array.isArray(d.uni)) d.uni = d.uni.slice(0, 4000).filter(q => Array.isArray(q) && isNum(+q[0]) && isNum(+q[1])).map(q => [+q[0], +q[1]]); else delete d.uni;
  if (Array.isArray(d.shx) && d.shx.length) d.shx = d.shx.slice(0, 5000).filter(q => Array.isArray(q) && q[0] && q.slice(1, 6).every(v => isNum(+v))).map(q => [String(q[0]).slice(0, 300)].concat(q.slice(1, 6).map(Number))); else delete d.shx;
  /* Símbolos importados de otros programas, guardados dentro del propio esquema */
  d.lib = IMP.lib.fromDoc(d.lib);
  const ids = new Set(), out = [];
  d.els.forEach(e => {
    if (!e || typeof e !== 'object') return;
    const id = typeof e.id === 'string' && e.id && !ids.has(e.id) ? e.id.slice(0, 40) : uid();
    const x = +e.x, y = +e.y;
    let n = null;
    if (e.type === 'sym' && typeof e.k === 'string' && SYM[e.k] && isNum(x) && isNum(y)) {
      n = {type:'sym', id, k:e.k, x, y, r:(((parseInt(e.r, 10) || 0) % 4) + 4) % 4, p:Object.assign(defaults(e.k), cleanP(e.p))};
      if (e.ls === 1 || e.ls === -1 || e.ls === 0) n.ls = e.ls;
      const sc = +e.sc; if (isNum(sc) && Math.abs(sc - 1) > 1e-6) n.sc = clamp(Math.round(sc * 1000) / 1000, SCMIN, 5);
    } else if (e.type === 'wire' && Array.isArray(e.pts)) {
      const pts = simplify(e.pts.filter(q => Array.isArray(q) && isNum(+q[0]) && isNum(+q[1])).map(q => [+q[0], +q[1]]));
      if (pts.length >= 2) n = {type:'wire', id, pts, k:['linea', 'barra', 'disc', 'cable'].indexOf(e.k) >= 0 ? e.k : 'linea', n:String(e.n == null ? '' : e.n).replace(/[^0-9]/g, '').slice(0, 2), txt:String(e.txt == null ? '' : e.txt).slice(0, 300), col:typeof e.col === 'string' && (WCOL[e.col] || /^#[0-9a-f]{6}$/i.test(e.col)) ? e.col : 'negro'};
      if (n && n.k === 'cable' && isNum(+e.cw) && +e.cw > 0) n.cw = clamp(Math.round(+e.cw * 1000) / 1000, 0.15, 3);
      /* Línea de un plano importado: su grosor, discontinuo, puntas y esquinas exactos, y sin puntos de unión automáticos. */
      if (n && n.k !== 'cable') {
        if (isNum(+e.lw) && +e.lw >= 0 && e.lw !== '' && e.lw != null) n.lw = clamp(+e.lw, 0, 10);
        if (Array.isArray(e.dash) && e.dash.length && e.dash.length <= 12 && e.dash.every(v => isNum(+v) && +v >= 0) && e.dash.some(v => +v > 0)) n.dash = e.dash.map(v => Math.round(+v * 1000) / 1000);
        if (n.dash && isNum(+e.dp) && +e.dp) n.dp = Math.round(+e.dp * 1000) / 1000;
        if (['butt', 'round', 'square'].includes(e.cap)) n.cap = e.cap;
        if (['miter', 'round', 'bevel'].includes(e.join)) n.join = e.join;
        if (e.nd) n.nd = 1;
      }
    } else if (e.type === 'text' && isNum(x) && isNum(y)) {
      n = {type:'text', id, x, y, s:e.s == null || typeof e.s === 'object' ? 'Texto' : String(e.s).slice(0, 2000), size:clamp(+e.size || 3.5, 1, 100), b:!!e.b, rot:e.rot === -90 ? -90 : 0};
      /* Color, tipo de letra, cursiva y subrayado (los de la app y los de los planos importados) */
      if (typeof e.col === 'string' && /^#[0-9a-f]{6}$/i.test(e.col) && e.col.toLowerCase() !== '#000000') n.col = e.col.toLowerCase();
      if (e.ff === 'serif' || e.ff === 'mono') n.ff = e.ff;
      if (e.it === true || e.it === 1) n.it = true;
      if (e.u === true || e.u === 1) n.u = true;
      /* Texto de un plano importado: en su sitio exacto (línea base), con su giro, color, letra y ancho originales. */
      if (e.ang != null && isNum(+e.ang)) {
        n.ang = Math.round(+e.ang * 1000) / 1000; n.size = clamp(+e.size || 3.5, 0.2, 300);
        if (typeof e.col === 'string' && /^#[0-9a-f]{6}$/i.test(e.col)) n.col = e.col;
        if (e.ff === 'serif' || e.ff === 'mono') n.ff = e.ff;
        if (isNum(+e.fw) && +e.fw > 0 && typeof e.fws === 'string') { n.fw = Math.round(+e.fw * 1000) / 1000; n.fws = e.fws.slice(0, 2000); }
      }
    } else if (e.type === 'frame' && isNum(x) && isNum(y) && isNum(+e.w) && isNum(+e.h)) {
      n = {type:'frame', id, x, y, w:clamp(+e.w, 5, 2000), h:clamp(+e.h, 5, 2000), s:String(e.s == null ? '' : e.s).slice(0, 200), dash:e.dash !== false};
      if (typeof e.col === 'string' && /^#[0-9a-f]{6}$/i.test(e.col) && e.col.toLowerCase() !== '#000000') n.col = e.col.toLowerCase();
      if (isNum(+e.tx) && +e.tx > 0) n.tx = Math.round(Math.min(+e.tx, n.w) * 100) / 100;
    }
    /* Orden de dibujo del plano original (lo que va encima y lo que va debajo, como en el archivo) */
    if (n && isNum(+e.zo) && e.zo !== '' && e.zo != null && +e.zo >= 0 && +e.zo < 1e6) n.zo = Math.round(+e.zo);
    if (n) { ids.add(n.id); out.push(n); }
  });
  d.els = out;
  d.lib = IMP.lib.forDoc(d.els);
  /* Proyecto con varias hojas: a cuál pertenece y en qué orden va */
  if (d.proj && typeof d.proj === 'object' && typeof d.proj.id === 'string' && d.proj.id) {
    d.proj = {id:d.proj.id.slice(0, 40), name:String(d.proj.name || d.name).trim().slice(0, 120) || d.name};
    d.hoja = isNum(+d.hoja) ? clamp(+d.hoja, 0, 100000) : 0;
  } else { delete d.proj; delete d.hoja; }
  return d;
}

