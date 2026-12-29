/* ======================= Símbolos importados: definición, comprobación y registro ======================= */
/* Formato guardado (JSON pequeño):
   {n:nombre, g:[piezas], t:[[x,y,'n'|'s'|'e'|'w'], ...], s:[{x,y,z,r,b,c,l,d}, ...], bb:[x0,y0,x1,y1], bg:1 si va detrás}
   pieza: ['p', [x,y,x,y…], cerrada, grosor, color, relleno, discontinua] · ['c', x, y, r, grosor, color, relleno, disc]
          ['e', x, y, rx, ry, grosor, color, relleno, disc] · ['a', x, y, r, a0, a1, grosor, color, disc] */
const ULIB = Object.create(null);
const fin = v => typeof v === 'number' && isFinite(v) && Math.abs(v) < 1e5;
const colOk = c => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c) ? c : '';
const dashOk = d => Array.isArray(d) && d.length && d.length <= 8 && d.every(v => fin(v) && v >= 0) && d.some(v => v > 0) ? d.map(r2) : 0;
const stOk = o => {
  /* Estilo exacto: puntas, esquinas, límite de esquina, inicio del discontinuo y regla de relleno */
  if (!o || typeof o !== 'object') return 0;
  const r = {};
  if (['butt', 'round', 'square'].includes(o.cap)) r.cap = o.cap;
  if (['miter', 'round', 'bevel'].includes(o.join)) r.join = o.join;
  if (fin(o.ml) && o.ml >= 1 && o.ml <= 100) r.ml = r2(o.ml);
  if (fin(o.dp) && o.dp) r.dp = r2(o.dp);
  if (o.rule === 'evenodd') r.rule = 'evenodd';
  return Object.keys(r).length ? r : 0;
};
const wOk = v => fin(v) ? Math.max(0, Math.min(10, Math.round(v * 1000) / 1000)) : 0.35;
const flatOk = f => { if (!Array.isArray(f) || f.length < 4 || f.length > 40000) return null; const pts = []; for (let i = 0; i + 1 < f.length; i += 2) { if (!fin(f[i]) || !fin(f[i + 1])) return null; pts.push(r2(f[i]), r2(f[i + 1])); } return pts; };
const IMGRE = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/;
function cleanPrim(q){
  if (!Array.isArray(q)) return null;
  const t = q[0];
  if (t === 'p') { const pts = flatOk(q[1]); return pts ? ['p', pts, q[2] ? 1 : 0, wOk(q[3]), colOk(q[4]), colOk(q[5]), dashOk(q[6]), stOk(q[7])] : null; }
  if (t === 'q') {
    if (!Array.isArray(q[1]) || !q[1].length || q[1].length > 2000) return null;
    const subs = q[1].map(flatOk); if (subs.some(x => !x)) return null;
    const cl = Array.isArray(q[2]) ? subs.map((x, i) => q[2][i] ? 1 : 0) : subs.map(() => 1);
    return ['q', subs, cl, wOk(q[3]), colOk(q[4]), colOk(q[5]), dashOk(q[6]), stOk(q[7])];
  }
  if (t === 'i') return Array.isArray(q[1]) && q[1].length === 6 && q[1].every(fin) && typeof q[2] === 'string' && q[2].length < 6e6 && IMGRE.test(q[2]) ? ['i', q[1].map(v => Math.round(v * 10000) / 10000), q[2]] : null;
  if (t === 'c') return fin(q[1]) && fin(q[2]) && fin(q[3]) && q[3] > 0 ? ['c', r2(q[1]), r2(q[2]), r2(q[3]), wOk(q[4]), colOk(q[5]), colOk(q[6]), dashOk(q[7]), stOk(q[8])] : null;
  if (t === 'e') return fin(q[1]) && fin(q[2]) && fin(q[3]) && fin(q[4]) && q[3] > 0 && q[4] > 0 ? ['e', r2(q[1]), r2(q[2]), r2(q[3]), r2(q[4]), wOk(q[5]), colOk(q[6]), colOk(q[7]), dashOk(q[8]), stOk(q[9])] : null;
  if (t === 'a') return fin(q[1]) && fin(q[2]) && fin(q[3]) && fin(q[4]) && fin(q[5]) && q[3] > 0 && q[5] > q[4] ? ['a', r2(q[1]), r2(q[2]), r2(q[3]), r2(q[4]), r2(Math.min(q[5], q[4] + 360)), fin(q[6]) ? wOk(q[6]) : 0.35, colOk(q[7]), dashOk(q[8]), stOk(q[9])] : null;
  return null;
}
function cleanDef(d){
  if (!d || typeof d !== 'object' || !Array.isArray(d.g)) return null;
  const g = d.g.slice(0, 30000).map(cleanPrim).filter(Boolean);
  const s = (Array.isArray(d.s) ? d.s : []).slice(0, 120).filter(x => x && fin(x.x) && fin(x.y) && fin(x.z) && x.z > 0).map(x => Object.assign({x:r2(x.x), y:r2(x.y), z:Math.max(0.2, Math.min(300, Math.round(x.z * 1000) / 1000)), r:fin(x.r) ? r2(x.r) : 0, b:x.b ? 1 : 0, c:colOk(x.c), l:String(x.l == null ? '' : x.l).slice(0, 40), d:String(x.d == null ? '' : x.d).slice(0, 300)},
    fin(x.fw) && x.fw > 0 ? {fw:Math.round(x.fw * 1000) / 1000} : {}, x.ff === 'serif' || x.ff === 'mono' ? {ff:x.ff} : {}, x.it ? {it:1} : {}));
  if (!g.length && !s.length) return null;
  const t = (Array.isArray(d.t) ? d.t : []).slice(0, 200).filter(q => Array.isArray(q) && fin(q[0]) && fin(q[1])).map(q => [r2(q[0]), r2(q[1]), 'nsew'.indexOf(q[2]) >= 0 && q[2] ? q[2] : 's']);
  let bb = Array.isArray(d.bb) && d.bb.length === 4 && d.bb.every(fin) && d.bb[2] >= d.bb[0] && d.bb[3] >= d.bb[1] ? d.bb.map(r2) : null;
  if (!bb) bb = defBB(g, s, t);
  return {n:String(d.n || 'Símbolo importado').trim().slice(0, 60) || 'Símbolo importado', g, t, s, bb, bg:d.bg ? 1 : 0};
}
function defBB(g, s, t){
  const b = BB();
  g.forEach(q => {
    if (q[0] === 'p') for (let i = 0; i + 1 < q[1].length; i += 2) bbAdd(b, q[1][i], q[1][i + 1]);
    else if (q[0] === 'c') { bbAdd(b, q[1] - q[3], q[2] - q[3]); bbAdd(b, q[1] + q[3], q[2] + q[3]); }
    else if (q[0] === 'e') { bbAdd(b, q[1] - q[3], q[2] - q[4]); bbAdd(b, q[1] + q[3], q[2] + q[4]); }
    else if (q[0] === 'a') bbJoin(b, arcBB({x:q[1], y:q[2], r:q[3], a0:q[4], a1:q[5]}));
    else if (q[0] === 'q') q[1].forEach(f => { for (let i = 0; i + 1 < f.length; i += 2) bbAdd(b, f[i], f[i + 1]); });
    else if (q[0] === 'i') { const m = q[1]; [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([u, v]) => bbAdd(b, m[0] * u + m[2] * v + m[4], m[1] * u + m[3] * v + m[5])); }
  });
  (s || []).forEach(x => bbJoin(b, textBB({x:x.x, y:x.y, size:x.z, rot:x.r, s:x.d || 'XX', bold:!!x.b, w:x.fw ? x.fw : undefined, ff:x.ff})));
  (t || []).forEach(q => bbAdd(b, q[0], q[1]));
  if (!isFinite(b[0])) return [-2, -2, 2, 2];
  return [r2(b[0] - 0.3), r2(b[1] - 0.3), r2(b[2] + 0.3), r2(b[3] + 0.3)];
}
/* La clave depende solo del dibujo: el mismo símbolo, venga de donde venga, es el mismo. */
function defKey(d){
  const q = v => typeof v === 'number' ? Math.round(v * 8) / 8 : v;
  const g = d.g.map(p => p.map(v => Array.isArray(v) ? v.map(q) : q(v)));
  return 'u:' + hash(JSON.stringify([g, d.s.map(x => [q(x.x), q(x.y), q(x.z), q(x.r), x.b])]));
}
let MIS = Object.create(null);
function register(k, d){
  if (typeof k !== 'string' || k.slice(0, 2) !== 'u:' || !d) return false;
  ULIB[k] = d;
  const n = MIS[k] ? MIS[k].n : d.n;
  const labs = d.s.map((x, i) => x.l || 'Texto ' + (i + 1));
  SYM[k] = {
    n, cat:MIS[k] ? 'mis' : 'imp', kind:'imp', u:true, pre:'', t:d.t.map(q => q.slice()), bb:d.bb.slice(), layer:d.bg ? -0.5 : undefined,
    props:d.s.map((x, i) => ({k:'t' + i, l:labs[i], d:x.d || ''})),
    draw(g, p){
      const o = (w, c, f, dash, st) => Object.assign({w:c ? w : 0, c:c || '#000000', fill:f || null, dash:dash || null}, st || {});
      for (const q of d.g) {
        if (q[0] === 'p') { const pts = []; for (let i = 0; i + 1 < q[1].length; i += 2) pts.push([q[1][i], q[1][i + 1]]); g.p(pts, Object.assign(o(q[3], q[4], q[5], q[6], q[7]), {close:!!q[2]})); }
        else if (q[0] === 'q') g.q(q[1].map((f, j) => { const pts = []; for (let i = 0; i + 1 < f.length; i += 2) pts.push([f[i], f[i + 1]]); return {pts, close:!!q[2][j]}; }), o(q[3], q[4], q[5], q[6], q[7]));
        else if (q[0] === 'i') g.i(q[1], q[2]);
        else if (q[0] === 'c') g.c(q[1], q[2], q[3], o(q[4], q[5], q[6], q[7], q[8]));
        else if (q[0] === 'e') g.e(q[1], q[2], q[3], q[4], o(q[5], q[6], q[7], q[8], q[9]));
        else if (q[0] === 'a') g.a(q[1], q[2], q[3], q[4], q[5], Object.assign({w:q[6], c:q[7] || '#000000', dash:q[8] || null}, q[9] || {}));
      }
      /* Sus textos: en su sitio exacto; si el texto es el del original, también con su mismo ancho. */
      d.s.forEach((x, i) => {
        const v = p && p['t' + i] != null ? String(p['t' + i]) : x.d; if (!v || !v.trim()) return;
        /* Ancho exacto: el de este símbolo en el original (f, o) o el del dibujo, mientras el texto no se cambie. */
        const fw = p && p['f' + i] && v === p['o' + i] ? +p['f' + i] : x.fw && v === x.d && !(p && p['f' + i]) ? x.fw : 0;
        g.t(x.x, x.y, v, Object.assign({size:x.z, anchor:'start', base:'alpha', bold:!!x.b, c:x.c || '#000000', rot:x.r}, fw > 0 ? {fw} : {}, x.ff ? {ff:x.ff} : {}, x.it ? {it:1} : {}));
      });
    }
  };
  if (SYM[k].layer === undefined) delete SYM[k].layer;
  return true;
}
const K_MIS = 'unifilar:mis';
function loadMis(){
  MIS = Object.create(null);
  try { const o = JSON.parse(localStorage.getItem(K_MIS) || '{}'); if (o && typeof o === 'object') Object.keys(o).forEach(k => { const d = cleanDef(o[k]); if (d && k.slice(0, 2) === 'u:') MIS[k] = d; }); } catch (e) {}
  Object.keys(MIS).forEach(k => register(k, ULIB[k] ? Object.assign({}, ULIB[k], {n:MIS[k].n}) : MIS[k]));
}
function saveMis(){ try { localStorage.setItem(K_MIS, JSON.stringify(MIS)); return true; } catch (e) { return false; } }
IMP.lib = {
  ULIB, get MIS(){ return MIS; }, clean:cleanDef, key:defKey, register, loadMis, saveMis, bb:defBB,
  /* Lee la biblioteca guardada en un esquema y registra sus símbolos. Devuelve la versión limpia. */
  fromDoc(lib){
    const out = {};
    if (!lib || typeof lib !== 'object') return out;
    Object.keys(lib).slice(0, 3000).forEach(k => { if (typeof k !== 'string' || k.slice(0, 2) !== 'u:') return; const d = cleanDef(lib[k]); if (d && register(k, d)) out[k] = d; });
    return out;
  },
  /* Lo que el esquema necesita guardar: solo los símbolos importados que usa. */
  forDoc(els){ const o = {}; (els || []).forEach(e => { if (e && e.type === 'sym' && typeof e.k === 'string' && e.k.slice(0, 2) === 'u:' && ULIB[e.k]) o[e.k] = Object.assign({}, ULIB[e.k], {n:SYM[e.k] ? SYM[e.k].n : ULIB[e.k].n}); }); return o; },
  addMis(k, name){ const d = ULIB[k]; if (!d) return false; MIS[k] = Object.assign({}, d, {n:String(name).trim().slice(0, 60) || d.n}); if (!saveMis()) { delete MIS[k]; return false; } register(k, Object.assign({}, d, {n:MIS[k].n})); return true; },
  rename(k, name){ name = String(name || '').trim().slice(0, 60); if (!name || !ULIB[k]) return false; ULIB[k] = Object.assign({}, ULIB[k], {n:name}); if (MIS[k]) { MIS[k] = Object.assign({}, MIS[k], {n:name}); saveMis(); } register(k, ULIB[k]); return true; },
  delMis(k){ if (!MIS[k]) return; delete MIS[k]; saveMis(); if (ULIB[k]) register(k, ULIB[k]); },
  /* Un símbolo nuevo a partir de piezas ya en coordenadas locales. */
  make(n, g, s, t, bg){ const d = cleanDef({n, g, s, t, bg}); if (!d) return null; const k = defKey(d); if (ULIB[k]) { const old = ULIB[k]; const tt = old.t.slice(); d.t.forEach(q => { if (!tt.some(o => Math.abs(o[0] - q[0]) < 0.05 && Math.abs(o[1] - q[1]) < 0.05)) tt.push(q); }); if (tt.length !== old.t.length) { register(k, Object.assign({}, old, {t:tt, bb:defBB(old.g, old.s, tt)})); } return k; } register(k, d); return k; }
};

/* Piezas de la app (las que salen de symPrims, wirePrims…) → formato guardado, relativas a (ox, oy). */
const stOf = p => { const o = {}; ['cap', 'join', 'ml', 'dp', 'rule'].forEach(k => { if (p[k]) o[k] = p[k]; }); return Object.keys(o).length ? o : 0; };
function primToDef(p, ox, oy){
  const c = p.w > 0 ? (colOk(p.c) || (/^#[0-9a-f]{3}$/i.test(p.c || '') ? '#' + p.c.slice(1).split('').map(x => x + x).join('') : '#000000')) : '';
  const f = colOk(p.fill) || (/^#[0-9a-f]{3}$/i.test(p.fill || '') ? '#' + p.fill.slice(1).split('').map(x => x + x).join('') : '');
  if (p.t === 'p') { const fl = []; p.pts.forEach(q => fl.push(q[0] - ox, q[1] - oy)); return ['p', fl, p.close ? 1 : 0, p.w || 0, c, f, p.dash || 0, stOf(p)]; }
  if (p.t === 'q') return ['q', p.subs.map(sb => { const fl = []; sb.pts.forEach(q => fl.push(q[0] - ox, q[1] - oy)); return fl; }), p.subs.map(sb => sb.close ? 1 : 0), p.w || 0, c, f, p.dash || 0, stOf(p)];
  if (p.t === 'i') return ['i', [p.m[0], p.m[1], p.m[2], p.m[3], p.m[4] - ox, p.m[5] - oy], p.src];
  if (p.t === 'c') return ['c', p.x - ox, p.y - oy, p.r, p.w || 0, c, f, p.dash || 0, stOf(p)];
  if (p.t === 'e') return ['e', p.x - ox, p.y - oy, p.rx, p.ry, p.w || 0, c, f, p.dash || 0, stOf(p)];
  if (p.t === 'a') return ['a', p.x - ox, p.y - oy, p.r, p.a0, p.a1, p.w || 0.35, c || '#000000', p.dash || 0, stOf(p)];
  return null;
}
IMP.primToDef = primToDef;
/* Pieza leída de un archivo → formato guardado (con su estilo exacto). */
function itemToDef(it, ox, oy){
  const c = it.c && it.w > 0 ? it.c : '', f = it.f || '', st = stOf(it);
  if (it.t === 'p') { const fl = []; it.pts.forEach(q => fl.push(q[0] - ox, q[1] - oy)); return ['p', fl, it.close ? 1 : 0, c ? it.w : 0, c, f, it.d || 0, st]; }
  if (it.t === 'q') return ['q', it.subs.map(sb => { const fl = []; sb.pts.forEach(q => fl.push(q[0] - ox, q[1] - oy)); return fl; }), it.subs.map(sb => sb.close ? 1 : 0), c ? it.w : 0, c, f, it.d || 0, st];
  if (it.t === 'i') return ['i', [it.m[0], it.m[1], it.m[2], it.m[3], it.m[4] - ox, it.m[5] - oy], it.src];
  if (it.t === 'c') return ['c', it.x - ox, it.y - oy, it.r, c ? it.w : 0, c, f, it.d || 0, st];
  if (it.t === 'e') return ['e', it.x - ox, it.y - oy, it.rx, it.ry, c ? it.w : 0, c, f, it.d || 0, st];
  if (it.t === 'a') return ['a', it.x - ox, it.y - oy, it.r, it.a0, it.a1, it.w || 0.25, it.c || '#000000', it.d || 0, st];
  return null;
}

