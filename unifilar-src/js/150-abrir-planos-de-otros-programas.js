/* ===================== Abrir planos de otros programas: del dibujo al esquema editable =====================
   Recibe las piezas sueltas (líneas, curvas, textos) de un PDF, DXF, SVG o QElectroTech y las ordena:
   · los cables pasan a cables de la app (se alargan, se mueven, cambian de color…);
   · cada símbolo pasa a un símbolo de la app con sus bornes donde le llegan los cables, y sus textos
     (Q1, 16 A, 30 mA…) se cambian desde el panel;
   · los textos sueltos pasan a textos normales; los recuadros grandes, a recuadros;
   · el marco y el cajetín del original quedan juntos en una pieza que se puede borrar de una vez.
   Los símbolos importados se guardan dentro del propio esquema (doc.lib), así el archivo se abre igual en
   cualquier iPad o Mac. Los que el usuario guarda con nombre van a «Mis símbolos». */
(function(){
"use strict";
const r2 = v => Math.round(v * 100) / 100;
const BB = () => [Infinity, Infinity, -Infinity, -Infinity];
const bbAdd = (b, x, y) => { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; };
const bbJoin = (b, c) => { if (c[0] < b[0]) b[0] = c[0]; if (c[1] < b[1]) b[1] = c[1]; if (c[2] > b[2]) b[2] = c[2]; if (c[3] > b[3]) b[3] = c[3]; return b; };
const inter = (a, b, g) => a[0] - g <= b[2] && b[0] - g <= a[2] && a[1] - g <= b[3] && b[1] - g <= a[3];
const inside = (p, b, g) => p[0] >= b[0] - g && p[0] <= b[2] + g && p[1] >= b[1] - g && p[1] <= b[3] + g;
const rdist = (a, b) => Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]), Math.max(0, a[1] - b[3], b[1] - a[3]));
function segD(p, a, b){
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  let t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]);
}
function arcBB(it){
  const b = BB(), add = a => { const r = a * Math.PI / 180; bbAdd(b, it.x + it.r * Math.cos(r), it.y + it.r * Math.sin(r)); };
  add(it.a0); add(it.a1);
  if (Math.abs(it.a0) < 1e6 && Math.abs(it.a1) < 1e6) for (let k = Math.ceil(it.a0 / 90) * 90, n = 0; k < it.a1 && n < 8; k += 90, n++) add(k);
  return b;
}
function itemBB(it){
  if (it.t === 'p') { const b = BB(); it.pts.forEach(q => bbAdd(b, q[0], q[1])); return b; }
  if (it.t === 'c') return [it.x - it.r, it.y - it.r, it.x + it.r, it.y + it.r];
  if (it.t === 'e') return [it.x - it.rx, it.y - it.ry, it.x + it.rx, it.y + it.ry];
  if (it.t === 'a') return arcBB(it);
  if (it.t === 'q') { const b = BB(); it.subs.forEach(sb => sb.pts.forEach(q => bbAdd(b, q[0], q[1]))); return b; }
  if (it.t === 'i') { const b = BB(), m = it.m; [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([u, v]) => bbAdd(b, m[0] * u + m[2] * v + m[4], m[1] * u + m[3] * v + m[5])); return b; }
  return [0, 0, 0, 0];
}
/* Recuadro de un texto: desde su línea base, con su giro. */
function textBB(t){
  const r = (t.rot || 0) * Math.PI / 180, u = [Math.cos(r), Math.sin(r)], up = [Math.sin(r), -Math.cos(r)];
  const w = t.w != null ? t.w : textW(t.s, t.size, t.bold, t.ff), A = t.size * 0.75, D = t.size * 0.22, b = BB();
  [[0, A], [w, A], [w, -D], [0, -D]].forEach(q => bbAdd(b, t.x + u[0] * q[0] + up[0] * q[1], t.y + u[1] * q[0] + up[1] * q[1]));
  return b;
}
function hash(s){
  let h1 = 0x811c9dc5, h2 = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = Math.imul(h2 ^ c, 2246822519); }
  return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
}
function UF(n){
  const p = new Int32Array(n); for (let i = 0; i < n; i++) p[i] = i;
  const f = i => { while (p[i] !== i) { p[i] = p[p[i]]; i = p[i]; } return i; };
  return {f, u(a, b){ a = f(a); b = f(b); if (a !== b) p[a] = b; }};
}
/* Rejilla para buscar rápido lo que hay cerca (miles de piezas en un plano grande). */
function Grid(cs){
  const m = new Map(), big = [];
  const key = (x, y) => x * 73856093 ^ y * 19349663;
  return {
    add(bb, v){
      const x0 = Math.floor(bb[0] / cs), y0 = Math.floor(bb[1] / cs), x1 = Math.floor(bb[2] / cs), y1 = Math.floor(bb[3] / cs);
      if (!(Math.abs(x0) < 1e7 && Math.abs(y0) < 1e7 && Math.abs(x1) < 1e7 && Math.abs(y1) < 1e7) || (x1 - x0 + 1) * (y1 - y0 + 1) > 600) { big.push(v); return; }
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const k = key(x, y); let a = m.get(k); if (!a) m.set(k, a = []); a.push(v); }
    },
    near(bb, cb){
      const seen = new Set();
      const x0 = Math.floor(bb[0] / cs), y0 = Math.floor(bb[1] / cs), x1 = Math.floor(bb[2] / cs), y1 = Math.floor(bb[3] / cs);
      if (Math.abs(x0) < 1e7 && Math.abs(y0) < 1e7 && Math.abs(x1) < 1e7 && Math.abs(y1) < 1e7 && (x1 - x0 + 1) * (y1 - y0 + 1) <= 2500) {
        for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const a = m.get(key(x, y)); if (a) for (const v of a) if (!seen.has(v)) { seen.add(v); cb(v); } }
      } else for (const a of m.values()) for (const v of a) if (!seen.has(v)) { seen.add(v); cb(v); }
      for (const v of big) if (!seen.has(v)) { seen.add(v); cb(v); }
    },
    cells(){ return m.values(); }
  };
}
/* Color de un cable del original → color de la paleta de la app (o el mismo color si no se parece a ninguno). */
function wireKey(hex){
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return 'negro';
  const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  if (Math.max(...v) < 80) return 'negro';
  let best = 'negro', bd = 1e9;
  Object.keys(WCOL).forEach(k => { if (k === 'pe' || k === 'blanco') return; const c = WCOL[k].c, q = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); const d = Math.hypot(v[0] - q[0], v[1] - q[1], v[2] - q[2]); if (d < bd) { bd = d; best = k; } });
  return bd < 70 ? best : hex.toLowerCase();
}

