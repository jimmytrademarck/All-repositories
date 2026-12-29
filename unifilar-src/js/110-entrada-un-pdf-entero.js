/* ---------- Entrada: un PDF entero ---------- */
IMP.pdf = function(bytes, opt){
  const P = openPDF(bytes);
  /* Un PDF hecho con esta misma app lleva dentro el esquema original: se abre tal cual, sin perder nada. */
  try {
    const u = P.cat && P.REC(P.cat.UnifilarData);
    if (u) { const d = P.data(u); if (d) { const js = JSON.parse(new TextDecoder('utf-8').decode(d)); if (js && (js.doc || js.docs)) return {native:js}; } }
  } catch (e) {}
  if (P.enc) return {error:'enc'};
  if (!P.pages.length) return {error:'vacio'};
  const pages = [];
  const max = Math.min(P.pages.length, (opt && opt.maxPages) || 30);
  for (let i = 0; i < max; i++) {
    try { pages.push(readPage(P, P.pages[i], opt)); } catch (e) { pages.push(null); }
  }
  return {pages, total:P.pages.length};
};
IMP._open = openPDF;
})();

/* ===================== Abrir planos de otros programas: DXF (AutoCAD y casi todos los CAD), SVG y QElectroTech =====================
   Cada lector devuelve el dibujo en mm (y hacia abajo): {items, texts, blocks, merged:true, notes}.
   Los bloques del DXF, los <use> del SVG y los elementos de QElectroTech ya son símbolos: se respetan tal cual. */
(function(){
"use strict";
const mul = (A, B) => [A[0] * B[0] + A[1] * B[2], A[0] * B[1] + A[1] * B[3], A[2] * B[0] + A[3] * B[2], A[2] * B[1] + A[3] * B[3], A[4] * B[0] + A[5] * B[2] + B[4], A[4] * B[1] + A[5] * B[3] + B[5]];
const ap = (M, x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];
const lin = (M, x, y) => [M[0] * x + M[2] * y, M[1] * x + M[3] * y];
const det = M => M[0] * M[3] - M[1] * M[2];
const sc = M => Math.sqrt(Math.abs(det(M))) || 1;
const similar = M => Math.abs(Math.hypot(M[0], M[1]) - Math.hypot(M[2], M[3])) < 1e-6 * Math.max(1, Math.hypot(M[0], M[1])) && Math.abs(M[0] * M[2] + M[1] * M[3]) < 1e-6 * Math.max(1, M[0] * M[0] + M[1] * M[1]);
const D2R = Math.PI / 180;
const fnum = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
/* Arco ya pasado a la hoja: ángulos de inicio y fin (en el sentido de la hoja) a partir de tres puntos. */
function arcOut(c, r, ps, pm, pe){
  const ang = p => Math.atan2(p[1] - c[1], p[0] - c[0]) / D2R;
  const as = ang(ps), am = ang(pm), ae = ang(pe), m360 = v => ((v % 360) + 360) % 360;
  const d1 = m360(am - as), d2 = m360(ae - as) || 360;
  if (d1 <= d2) return {t:'a', x:c[0], y:c[1], r, a0:as, a1:as + d2};
  const sw = m360(as - ae) || 360;
  return {t:'a', x:c[0], y:c[1], r, a0:ae, a1:ae + sw};
}
function bulgePts(a, b, bulge, out){
  /* Tramo curvo de una polilínea del DXF: «bulge» = tan(ángulo/4). Se pasa a tramitos. */
  const th = 4 * Math.atan(bulge), ch = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (!ch || !isFinite(th)) { out.push(b); return; }
  const r = ch / (2 * Math.sin(th / 2)), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
  const d = r * Math.cos(th / 2), ux = -(b[1] - a[1]) / ch, uy = (b[0] - a[0]) / ch;
  const cx = mx + ux * d, cy = my + uy * d, a0 = Math.atan2(a[1] - cy, a[0] - cx);
  const n = Math.max(2, Math.min(48, Math.ceil(Math.abs(th) / (Math.PI / 16))));
  for (let i = 1; i <= n; i++) { const t = a0 + th * i / n; out.push([cx + Math.abs(r) * Math.cos(t), cy + Math.abs(r) * Math.sin(t)]); }
  out[out.length - 1] = b;
}

