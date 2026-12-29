/* ---------- Teclado (Mac o teclado del iPad) ---------- */
document.addEventListener('keydown', e => {
  /* Mientras se escribe en un campo, las teclas son para escribir: ningún atajo se dispara. */
  const t = e.target || {}, tag = (t.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || t.isContentEditable || ed) return;
  if (e.isComposing || e.keyCode === 229 || !e.key) return;
  if (!dd.hidden) { if (e.key === 'Escape') ddClose(); return; }
  const om = [...document.querySelectorAll('.modal:not([hidden])')];
  if (om.length && e.key === 'Escape') { e.preventDefault(); om.sort((a, b) => (+getComputedStyle(a).zIndex || 0) - (+getComputedStyle(b).zIndex || 0))[om.length - 1].hidden = true; return; }
  if (!$('#home').hidden || om.length) return;
  const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
  /* Con un texto seleccionado basta con empezar a escribir; Enter (o F2) lo abre para cambiarlo. */
  if (!mod && !sim && sel.size === 1) {
    const el = byId([...sel][0]);
    if (el && (el.type === 'text' || el.type === 'frame')) {
      if (e.key === 'Enter' || e.key === 'F2') { e.preventDefault(); edOpen(el.type, el.id); return; }
      if (el.type === 'text' && e.key.length === 1) { e.preventDefault(); edOpen('text', el.id, {append:e.key}); return; }
      if (el.type === 'text' && e.key === 'Dead') { edOpen('text', el.id); return; }
    }
  }
  if (mod && k === 'f') { e.preventDefault(); findOpen(); }
  else if (mod && k === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
  else if (mod && k === 'y') { e.preventDefault(); redo(); }
  else if (mod && k === 'c') { copySel(); }
  else if (mod && k === 'x') { copySel(); deleteSel(); }
  else if (mod && k === 'v') { e.preventDefault(); pasteClip(); }
  else if (mod && k === 'd') { e.preventDefault(); duplicateSel(); }
  else if (mod && k === 'a') { e.preventDefault(); sel = new Set(doc.els.map(x => x.id)); renderOverlay(); renderProps(); }
  else if (k === 'delete' || k === 'backspace') { e.preventDefault(); deleteSel(); }
  else if (!mod && k.startsWith('arrow') && sel.size && !sim && !wireDraft) {
    e.preventDefault();
    const st = e.shiftKey ? 5 : 1;
    nudgeSel(k === 'arrowleft' ? -st : k === 'arrowright' ? st : 0, k === 'arrowup' ? -st : k === 'arrowdown' ? st : 0);
  }
  else if (k === 'escape') { if (wireDraft) { wireDraft = null; hoverPt = null; hideSize(); renderOverlay(); updateBanner(); } else if (tool !== 'sel') setTool('sel'); else if (sim) setSim(false); else { sel.clear(); renderOverlay(); renderProps(); } }
  else if (k === 'enter' && wireDraft) finishDraft();
  else if (k === 'r') { if (tool === 'place') { placeRot = (placeRot + 1) % 4; updateBanner(); } else rotateSel(e.shiftKey ? -1 : 1); }
  else if (k === 'w') setTool('wire');
  else if (k === 'v') setTool('sel');
  else if (k === 'h') setTool(tool === 'hand' ? 'sel' : 'hand');
  else if (k === 'e') setTool(tool === 'erase' ? 'sel' : 'erase');
  else if (k === 't') setTool('text');
  else if (k === 's' && !mod) setSim(!sim);
  else if (k === '+' || k === '=') zoomAt(1.25);
  else if (k === '-') zoomAt(0.8);
  else if (k === '0') fit();
  else if (k.startsWith('arrow') && sel.size) {
    e.preventDefault();
    const st = e.shiftKey ? GRID * 2 : GRID, dx = k === 'arrowleft' ? -st : k === 'arrowright' ? st : 0, dy = k === 'arrowup' ? -st : k === 'arrowdown' ? st : 0;
    act = Object.assign({w0:[0, 0]}, prepareDrag()); act.dx = dx; act.dy = dy; endDrag(); act = null;
  }
});

/* ---------- Exportar ---------- */
function docPrims(d){ return withAnno(d, () => docPrims0(d)); }
function docPrims0(d){
  const prims = sheetPrims(d, []);
  sorted(d.els).forEach(e => elPrims(e, null, prims));
  junctions(d.els).forEach(p => prims.push({t:'c', x:p[0], y:p[1], r:0.75, w:0, c:'#000', fill:'#000'}));
  return prims;
}
function docSVG(d, ppm){
  const [W, H] = pageSize(d.page);
  return `<svg xmlns="${NS}"${ppm ? ` width="${Math.round(W * ppm)}" height="${Math.round(H * ppm)}"` : ''} viewBox="0 0 ${W} ${H}" font-family="Helvetica,Arial,sans-serif" stroke-linecap="round" stroke-linejoin="round"><rect width="${W}" height="${H}" fill="#fff"/>${svgOf(docPrims(d))}</svg>`;
}
function exportPDF(){
  commit();
  const [W, H] = pageSize(doc.page);
  let blob;
  /* El PDF lleva dentro el esquema: al abrirlo otra vez en la app sale tal cual, editable. */
  doc.lib = IMP.lib.forDoc(doc.els);
  let data = ''; try { data = JSON.stringify({app:'unifilar', v:1, doc}); } catch (er) {}
  try { blob = pdfOf([docPrims(doc)], W, H, {title:doc.info.titulo || doc.name, data}); }
  catch (er) { toast('No se pudo crear el PDF.'); return; }
  deliver(blob, safeName(doc.name) + '.pdf', 'application/pdf', 'PDF');
}
function exportPNG(){
  commit();
  const [pw0, ph0] = pageSize(doc.page), ppm = Math.max(1, Math.min(9, 2940 / Math.max(pw0, ph0)));
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0);
    c.toBlob(b => { if (!b) { toast('No se pudo crear la imagen.'); return; } deliver(b, safeName(doc.name) + '.png', 'image/png', 'Imagen'); }, 'image/png');
  };
  img.onerror = () => toast('No se pudo crear la imagen.');
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(docSVG(doc, ppm));
}
function exportJSON(d){
  d.lib = IMP.lib.forDoc(d.els);
  const blob = new Blob([JSON.stringify({app:'unifilar', v:1, doc:d})], {type:'application/json'});
  deliver(blob, safeName(d.name) + '.json', 'application/json', 'Archivo');
}
/* ---------- DXF (AutoCAD, LibreCAD, QCAD, DraftSight…) ----------
   DXF R12 en texto: lo abren todos los programas de CAD. En milímetros y a tamaño real de la hoja, con una capa
   para cada cosa (hoja y cajetín, cables, aparatos, textos, recuadros) y cada aparato como un bloque, para moverlo
   de una vez. Los colores salen con el color de AutoCAD más parecido. */
const DXF_LAYERS = [['HOJA', 7], ['CABLES', 7], ['APARATOS', 7], ['TEXTOS', 7], ['RECUADROS', 8], ['DIBUJO', 7]];
const DXF_ACI = (() => {
  const t = [null, [255, 0, 0], [255, 255, 0], [0, 255, 0], [0, 255, 255], [0, 0, 255], [255, 0, 255], null, [128, 128, 128], [192, 192, 192]];
  const lv = [1, 0.65, 0.5, 0.3, 0.15];
  for (let i = 10; i < 250; i++) {
    const h = Math.floor((i - 10) / 10) * 15, v = (i - 10) % 10, b = lv[v >> 1], s = v & 1 ? 0.5 : 1;
    const f = n => { const k = (n + h / 60) % 6; return b * (1 - s * Math.max(0, Math.min(k, 4 - k, 1))); };
    t[i] = [f(5), f(3), f(1)].map(x => Math.round(x * 255));
  }
  [51, 80, 105, 130, 190, 255].forEach((g, k) => { t[250 + k] = [g, g, g]; });
  return t;
})();
function dxfColor(c){
  const s = String(c || '#000').trim().toLowerCase();
  const NAMED = {black:'000000', white:'ffffff', red:'ff0000', green:'008000', blue:'0000ff', gray:'808080', grey:'808080'};
  let rgbv = null, m = /^#?([0-9a-f]{6})$/.exec(s) || /^#?([0-9a-f]{3})$/.exec(s);
  let h = m ? m[1] : NAMED[s] || null;
  if (h) { if (h.length === 3) h = h.split('').map(x => x + x).join(''); rgbv = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); }
  else { const q = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(s); rgbv = q ? [q[1], q[2], q[3]].map(v => Math.min(255, +v)) : [0, 0, 0]; }
  const [r, g, b] = rgbv;
  /* Negro y blanco (y casi): el 7 de AutoCAD, que sale negro sobre fondo blanco y blanco sobre fondo negro. */
  if (Math.max(r, g, b) < 40 || Math.min(r, g, b) > 235) return 7;
  let best = 7, bd = Infinity;
  for (let i = 1; i < 256; i++) {
    const t = DXF_ACI[i]; if (!t) continue;
    const d = (t[0] - r) * (t[0] - r) * 0.3 + (t[1] - g) * (t[1] - g) * 0.59 + (t[2] - b) * (t[2] - b) * 0.11;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}
/* Textos: Windows-1252 (lo normal en España) y, lo que no esté ahí, como \U+XXXX, que entienden AutoCAD y LibreCAD. */
const DXF_1252 = {0x20AC:0x80, 0x201A:0x82, 0x0192:0x83, 0x201E:0x84, 0x2026:0x85, 0x2020:0x86, 0x2021:0x87, 0x02C6:0x88, 0x2030:0x89, 0x0160:0x8A, 0x2039:0x8B, 0x0152:0x8C, 0x017D:0x8E, 0x2018:0x91, 0x2019:0x92, 0x201C:0x93, 0x201D:0x94, 0x2022:0x95, 0x2013:0x96, 0x2014:0x97, 0x02DC:0x98, 0x2122:0x99, 0x0161:0x9A, 0x203A:0x9B, 0x0153:0x9C, 0x017E:0x9E, 0x0178:0x9F};
function dxfText(s){
  let o = '';
  for (const ch of String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').replace(/%%/g, '% %')) {
    const c = ch.codePointAt(0);
    if (c < 32) continue;
    if (c < 127 || (c >= 160 && c <= 255) || DXF_1252[c]) o += ch;
    else o += '\\U+' + c.toString(16).toUpperCase().padStart(4, '0');
  }
  return o;
}
function dxfBytes(str){
  const b = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); b[i] = c < 256 ? c : (DXF_1252[c] || 63); }
  return b;
}
/* Triángulos de un polígono sencillo (para rellenarlo con SOLID, que es lo que hay en R12). */
function dxfTriangles(pts){
  const P = pts.slice();
  if (P.length > 2 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 1e-6) P.pop();
  if (P.length < 3) return [];
  let area = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const ccw = area > 0, idx = P.map((_, i) => i), out = [];
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inside = (p, a, b, c) => { const d1 = cross(a, b, p), d2 = cross(b, c, p), d3 = cross(c, a, p); return ccw ? d1 > 1e-9 && d2 > 1e-9 && d3 > 1e-9 : d1 < -1e-9 && d2 < -1e-9 && d3 < -1e-9; };
  let guard = 0;
  while (idx.length > 3 && guard++ < 5000) {
    let cut = false;
    for (let k = 0; k < idx.length; k++) {
      const ia = idx[(k + idx.length - 1) % idx.length], ib = idx[k], ic = idx[(k + 1) % idx.length];
      const a = P[ia], b = P[ib], c = P[ic], cr = cross(a, b, c);
      if (ccw ? cr <= 1e-12 : cr >= -1e-12) continue;
      if (idx.some(j => j !== ia && j !== ib && j !== ic && inside(P[j], a, b, c))) continue;
      out.push([a, b, c]); idx.splice(k, 1); cut = true; break;
    }
    if (!cut) break;
  }
  if (idx.length === 3) out.push(idx.map(j => P[j]));
  else if (idx.length > 3) for (let k = 1; k + 1 < idx.length; k++) out.push([P[idx[0]], P[idx[k]], P[idx[k + 1]]]);
  return out;
}
function dxfOf(d){ return withAnno(d, () => dxfOf0(d)); }
function dxfOf0(d){
  const [W, H] = pageSize(d.page);
  const f = v => { const r = Math.round(v * 10000) / 10000; return !isFinite(r) || Object.is(r, -0) ? '0' : String(r); };
  const Y = y => H - y;
  const lines = [];
  const g = (code, val) => { lines.push(String(code)); lines.push(String(val)); };
  let skipped = 0;
  /* Una lista de primitivas (las mismas del PDF) a entidades DXF, en la capa dada. */
  const ents = (prims, layer) => {
    const out = [];
    const G = (code, val) => { out.push(String(code)); out.push(String(val)); };
    const head = (type, c) => { G(0, type); G(8, layer); const k = dxfColor(c); if (k !== 7) G(62, k); };
    const line = (a, b, c) => { head('LINE', c); G(10, f(a[0])); G(20, f(Y(a[1]))); G(30, 0); G(11, f(b[0])); G(21, f(Y(b[1]))); G(31, 0); };
    const poly = (pts, closed, c, w, bulges) => {
      if (pts.length === 2 && !closed && !(w > 0) && !bulges) { line(pts[0], pts[1], c); return; }
      head('POLYLINE', c); G(66, 1); G(10, 0); G(20, 0); G(30, 0); G(70, closed ? 1 : 0);
      if (w > 0) { G(40, f(w)); G(41, f(w)); }
      pts.forEach((q, i) => { G(0, 'VERTEX'); G(8, layer); G(10, f(q[0])); G(20, f(Y(q[1]))); G(30, 0); if (bulges && bulges[i]) G(42, f(bulges[i])); });
      G(0, 'SEQEND'); G(8, layer);
    };
    /* Con raya discontinua: se dibuja cada trazo, para que se vea igual en cualquier programa. */
    const dashed = (pts, closed, c, dash, off) => {
      const P = closed ? pts.concat([pts[0]]) : pts, pat = dash.filter(v => v > 0);
      if (!pat.length) { poly(pts, closed, c); return; }
      let k = 0, left = pat[0], on = true, skip = off || 0, segs = 0;
      while (skip > 0 && segs < 1000) { if (skip >= left) { skip -= left; k = (k + 1) % pat.length; left = pat[k]; on = !on; } else { left -= skip; skip = 0; } segs++; }
      for (let i = 0; i + 1 < P.length; i++) {
        let a = P[i]; const b = P[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let done = 0;
        while (done < L - 1e-9 && segs < 20000) {
          const step = Math.min(left, L - done), t = (done + step) / L, q = [P[i][0] + (b[0] - P[i][0]) * t, P[i][1] + (b[1] - P[i][1]) * t];
          if (on && step > 1e-6) line(a, q, c);
          a = q; done += step; left -= step; segs++;
          if (left <= 1e-9) { k = (k + 1) % pat.length; left = pat[k]; on = !on; }
        }
      }
    };
    const solid = (tri, c) => { const [a, b, cc] = tri; head('SOLID', c); G(10, f(a[0])); G(20, f(Y(a[1]))); G(30, 0); G(11, f(b[0])); G(21, f(Y(b[1]))); G(31, 0); G(12, f(cc[0])); G(22, f(Y(cc[1]))); G(32, 0); G(13, f(cc[0])); G(23, f(Y(cc[1]))); G(33, 0); };
    const fillPoly = (pts, c) => dxfTriangles(pts).forEach(t => solid(t, c));
    const disc = (x, y, r, c) => poly([[x - r / 2, y], [x + r / 2, y]], true, c, r, [1, 1]);
    const ellPts = (x, y, rx, ry) => { const o = []; for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; o.push([x + rx * Math.cos(a), y + ry * Math.sin(a)]); } return o; };
    const arcPts = (x, y, r, a0, a1) => { const o = [], n = Math.max(4, Math.ceil(Math.abs(a1 - a0) / 7.5)); for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; o.push([x + r * Math.cos(a), y + r * Math.sin(a)]); } return o; };
    const noPaint = c => !c || /^(none|transparent)$/i.test(String(c).trim());
    for (const p of prims) {
      if (!p) continue;
      if (p.t === 'x') {
        const txt = dxfText(p.s); if (!txt.trim() || !(p.size > 0)) continue;
        const h = p.size * 0.716, rot = -(p.rot || 0);
        const ha = p.anchor === 'end' ? 2 : p.anchor === 'middle' ? 1 : 0, va = p.base === 'mid' ? 2 : 0;
        let wf = 1;
        if (p.fw > 0) { const w0 = textW(String(p.s), p.size, !!p.bold); if (w0 > 0) wf = Math.max(0.1, Math.min(10, p.fw / w0)); }
        head('TEXT', p.c); G(10, f(p.x)); G(20, f(Y(p.y))); G(30, 0); G(40, f(h)); G(1, txt);
        if (rot) G(50, f(((rot % 360) + 360) % 360));
        if (Math.abs(wf - 1) > 1e-3) G(41, f(wf));
        G(7, p.bold ? 'ARIAL_NEGRITA' : 'ARIAL');
        if (ha) G(72, ha);
        if (ha || va) { G(11, f(p.x)); G(21, f(Y(p.y))); G(31, 0); }
        if (va) G(73, va);
        continue;
      }
      if (p.t === 'i') { skipped++; continue; }
      const stroke = p.w > 0 && !(p.c && noPaint(p.c)), fill = !noPaint(p.fill);
      if (!stroke && !fill) continue;
      const wid = stroke && p.w >= 0.6 ? p.w : 0;
      if (p.t === 'p' && Array.isArray(p.pts) && p.pts.length) {
        const pts = p.pts.filter(q => q && isFinite(q[0]) && isFinite(q[1]));
        if (pts.length < 2) continue;
        if (fill) fillPoly(pts, p.fill);
        if (stroke) { if (p.dash && p.dash.length) dashed(pts, !!p.close, p.c, p.dash, p.dp); else poly(pts, !!p.close, p.c, wid); }
      } else if (p.t === 'q' && Array.isArray(p.subs)) {
        const subs = p.subs.filter(sb => sb && Array.isArray(sb.pts) && sb.pts.length > 1);
        if (fill && subs.length === 1) fillPoly(subs[0].pts, p.fill);
        subs.forEach(sb => { if (stroke || fill) poly(sb.pts, !!sb.close || fill, stroke ? p.c : p.fill, wid); });
      } else if (p.t === 'c' && p.r > 0) {
        if (fill) disc(p.x, p.y, p.r, p.fill);
        if (stroke && !(fill && dxfColor(p.fill) === dxfColor(p.c))) { head('CIRCLE', p.c); G(10, f(p.x)); G(20, f(Y(p.y))); G(30, 0); G(40, f(p.r)); }
      } else if (p.t === 'e' && p.rx > 0 && p.ry > 0) {
        const pts = ellPts(p.x, p.y, p.rx, p.ry);
        if (fill) fillPoly(pts, p.fill);
        if (stroke) poly(pts, true, p.c, wid);
      } else if (p.t === 'a' && p.r > 0) {
        if (fill) fillPoly(arcPts(p.x, p.y, p.r, p.a0, p.a1), p.fill);
        if (stroke) {
          /* En la hoja los ángulos van hacia abajo; en el DXF, hacia arriba. */
          const s0 = ((-p.a1 % 360) + 360) % 360, s1 = ((-p.a0 % 360) + 360) % 360;
          if (Math.abs(p.a1 - p.a0) >= 359.999) { head('CIRCLE', p.c); G(10, f(p.x)); G(20, f(Y(p.y))); G(30, 0); G(40, f(p.r)); }
          else { head('ARC', p.c); G(10, f(p.x)); G(20, f(Y(p.y))); G(30, 0); G(40, f(p.r)); G(50, f(s0)); G(51, f(s1)); }
        }
      }
    }
    return out;
  };
  /* Por elementos, para ponerlos en su capa y los aparatos como bloques */
  const all = [], blocks = [];
  all.push(...ents(sheetPrims(d, []), 'HOJA'));
  let nb = 0;
  sorted(d.els).forEach(e => {
    const pr = []; elPrims(e, null, pr);
    if (e.type === 'sym') {
      const body = ents(pr, 'APARATOS'); if (!body.length) return;
      const name = ('AP_' + String(e.p && e.p.ref || e.k || 'X').replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 20) + '_' + (++nb)).toUpperCase();
      blocks.push({name, body});
      all.push('0', 'INSERT', '8', 'APARATOS', '2', name, '10', '0', '20', '0', '30', '0');
    } else {
      const layer = e.type === 'wire' ? 'CABLES' : e.type === 'text' ? 'TEXTOS' : e.type === 'frame' ? 'RECUADROS' : 'DIBUJO';
      all.push(...ents(pr, layer));
    }
  });
  const jn = junctions(d.els).map(p => ({t:'c', x:p[0], y:p[1], r:0.75, w:0, c:'#000', fill:'#000'}));
  all.push(...ents(jn, 'CABLES'));
  /* Cabecera, tablas, bloques y entidades */
  g(999, 'Esquemas unifilares - ' + dxfText(d.name || 'esquema'));
  g(0, 'SECTION'); g(2, 'HEADER');
  g(9, '$ACADVER'); g(1, 'AC1009');
  g(9, '$DWGCODEPAGE'); g(3, 'ANSI_1252');
  g(9, '$INSBASE'); g(10, 0); g(20, 0); g(30, 0);
  g(9, '$EXTMIN'); g(10, 0); g(20, 0); g(30, 0);
  g(9, '$EXTMAX'); g(10, f(W)); g(20, f(H)); g(30, 0);
  g(9, '$LIMMIN'); g(10, 0); g(20, 0);
  g(9, '$LIMMAX'); g(10, f(W)); g(20, f(H));
  g(9, '$LUNITS'); g(70, 2);
  g(9, '$LUPREC'); g(70, 2);
  g(9, '$TEXTSTYLE'); g(7, 'ARIAL');
  g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'TABLES');
  g(0, 'TABLE'); g(2, 'LTYPE'); g(70, 1);
  g(0, 'LTYPE'); g(2, 'CONTINUOUS'); g(70, 0); g(3, 'Solid line'); g(72, 65); g(73, 0); g(40, '0.0');
  g(0, 'ENDTAB');
  g(0, 'TABLE'); g(2, 'LAYER'); g(70, DXF_LAYERS.length + 1);
  [['0', 7]].concat(DXF_LAYERS).forEach(([n, c]) => { g(0, 'LAYER'); g(2, n); g(70, 0); g(62, c); g(6, 'CONTINUOUS'); });
  g(0, 'ENDTAB');
  g(0, 'TABLE'); g(2, 'STYLE'); g(70, 3);
  [['STANDARD', 'txt'], ['ARIAL', 'arial.ttf'], ['ARIAL_NEGRITA', 'arialbd.ttf']].forEach(([n, font]) => { g(0, 'STYLE'); g(2, n); g(70, 0); g(40, '0.0'); g(41, '1.0'); g(50, '0.0'); g(71, 0); g(42, '2.5'); g(3, font); g(4, ''); });
  g(0, 'ENDTAB');
  g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'BLOCKS');
  blocks.forEach(b => {
    g(0, 'BLOCK'); g(8, '0'); g(2, b.name); g(70, 0); g(10, 0); g(20, 0); g(30, 0); g(3, b.name);
    lines.push(...b.body);
    g(0, 'ENDBLK'); g(8, '0');
  });
  g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'ENTITIES');
  lines.push(...all);
  g(0, 'ENDSEC');
  g(0, 'EOF');
  return {bytes: dxfBytes(lines.join('\r\n') + '\r\n'), skipped, blocks: blocks.length};
}
function exportDXF(){
  commit();
  let r;
  try { r = dxfOf(doc); } catch (er) { toast('No se pudo crear el DXF.'); return; }
  deliver(new Blob([r.bytes], {type:'application/dxf'}), safeName(doc.name) + '.dxf', 'application/dxf', 'DXF');
  if (r.skipped) setTimeout(() => toast('Las imágenes (logotipos) no van en el DXF: el resto, sí.', 4500), 3600);
}

const openModal = id => { $(id).hidden = false; };
/* ---------- Del plano al unifilar (ITC-BT-25) ----------
   Lee los puntos de luz, las tomas y los receptores del plano de la vivienda. Cada estancia es un «Recuadro» con su
   nombre (Salón, Cocina, Baño…); por la estancia y el texto de cada toma (Lavadora, Frigorífico…) se sabe a qué
   circuito va. Con los límites de la Tabla 1 se reparten (30 puntos de luz en C1, 20 tomas en C2…) y se crea el
   cuadro con el generador de siempre, en una hoja nueva del mismo proyecto. */
const PL_LUZ = new Set(['lampara', 'lineal', 'downlight', 'proyector', 'emergencia']);
const PL_REC = {horno:'C3', placa:'C3', lavadora:'C4', lavavajillas:'C4', termo:'C4', secadora:'C10', clima:'C9', aerotermia:'C9', resistencia:'C8', ve:'C13'};
const PL_MAX = {C1:30, C2:20, C3:2, C4:3, C5:6};
const PL_DESC = {C1:'Iluminación', C2:'Tomas de uso general', C3:'Cocina y horno', C4:'Lavadora, lavavajillas y termo', C5:'Baño y cocina', C6:'Iluminación (adicional)', C7:'Tomas de uso general (adicional)', C8:'Calefacción', C9:'Aire acondicionado', C10:'Secadora', C12:'Adicional', C13:'Recarga del vehículo eléctrico'};
const plNorm = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function plKind(name){
  const s = plNorm(name);
  return /bano|aseo/.test(s) ? 'bano' : /cocina|office/.test(s) ? 'cocina' : /lavadero|tendedero|plancha/.test(s) ? 'lavadero' : /garaje|cochera|parking|aparcamiento/.test(s) ? 'garaje'
    : /salon|comedor|estar/.test(s) ? 'salon' : /dormitorio|habitacion|cuarto|alcoba/.test(s) ? 'dorm' : /pasillo|distribuidor|vestibulo|recibidor|hall|entrada/.test(s) ? 'paso'
    : /terraza|balcon|exterior|jardin|patio|porche/.test(s) ? 'ext' : 'otro';
}
/* Por el texto: lo que el instalador escribe en la toma o en el receptor */
function plByText(t){
  t = plNorm(t);
  return /horno|vitro|placa|induccion|cocina electrica/.test(t) ? 'C3' : /lavadora|lavavajillas|termo|acumulador/.test(t) ? 'C4' : /secadora/.test(t) ? 'C10'
    : /aire|clima|split|bomba de calor|aerotermia/.test(t) ? 'C9' : /calefac|radiador|emisor|suelo radiante/.test(t) ? 'C8' : /recarga|vehiculo|coche|wallbox/.test(t) ? 'C13'
    : /frigo|nevera|congelador|extractor|campana/.test(t) ? 'C2' : '';
}
function plOf(d, big, tri){
  const els = (d && d.els) || [];
  const frames = els.filter(e => e && e.type === 'frame' && isFinite(e.x) && isFinite(e.y) && isFinite(e.w) && isFinite(e.h) && String(e.s || '').trim())
    .map(f => ({f, name:String(f.s).trim().replace(/\s+/g, ' ').slice(0, 60), a:f.w * f.h}));
  const roomOf = e => { let best = null; frames.forEach(r => { if (e.x >= r.f.x && e.x <= r.f.x + r.f.w && e.y >= r.f.y && e.y <= r.f.y + r.f.h && (!best || r.a < best.a)) best = r; }); return best; };
  const rooms = new Map(), skipped = [], pts = {}, ve = [], tf = [];
  const room = r => { const nm = r ? r.name : 'Fuera de las estancias'; if (!rooms.has(nm)) rooms.set(nm, {name:nm, kind:r ? plKind(nm) : 'otro', luz:0, tomas:0, otros:[], ids:[], fuera:!r}); return rooms.get(nm); };
  frames.forEach(r => room(r));
  const add = (c, R, id) => { (pts[c] = pts[c] || []).push({room:R.name, id}); R.ids.push(id); };
  els.forEach(e => {
    if (!e || e.type !== 'sym' || !SYM[e.k] || !isFinite(e.x) || !isFinite(e.y)) return;
    const k = e.k, p = e.p || {}, txt = [p.ref, p.nombre, p.sigla].filter(Boolean).join(' ');
    if (PL_LUZ.has(k)) { const R = room(roomOf(e)); R.luz++; add('C1', R, e.id); return; }
    if (k === 'toma') {
      const R = room(roomOf(e)), tipo = plNorm(p.tipo);
      if (/3p/.test(tipo)) {
        if (tri) { R.tomas++; R.ids.push(e.id); tf.push({k:'toma', In:/32/.test(tipo) ? 32 : 16, txt, room:R.name, id:e.id}); }
        else skipped.push({n:'Toma trifásica' + (txt ? ' «' + txt + '»' : ''), room:R.name, id:e.id, tri:true});
        return;
      }
      let c = /25/.test(tipo) ? 'C3' : plByText(txt);
      if (c === 'C8' || c === 'C9' || c === 'C13') c = c; else if (!c) c = (R.kind === 'bano' || R.kind === 'cocina') ? 'C5' : 'C2';
      R.tomas++; add(c, R, e.id); if (c === 'C13') ve.push({pot:NaN, id:e.id, room:R.name});
      return;
    }
    let c = PL_REC[k] || '';
    if (k === 'carga') c = plByText(txt);
    if (k === 'termo' || k === 'clima') c = PL_REC[k];
    if (c) { const R = room(roomOf(e)); R.otros.push(String(p.nombre || SYM[k].n).slice(0, 40)); if (c === 'C13') ve.push({pot:numOf(p.pot), id:e.id, room:R.name}); else add(c, R, e.id); return; }
    /* Motores trifásicos: con suministro trifásico, cada uno con su circuito (ITC-BT-47) */
    if (k === 'motor' && /3/.test(String(p.fases || '3~'))) {
      const R = room(roomOf(e));
      if (tri) { R.otros.push('Motor' + (p.ref ? ' ' + p.ref : '')); R.ids.push(e.id); tf.push({k:'motor', kw:numOf(p.pot), txt:String(p.ref || ''), room:R.name, id:e.id}); }
      else skipped.push({n:'Motor trifásico' + (p.ref ? ' ' + p.ref : ''), room:R.name, id:e.id, tri:true});
      return;
    }
    /* Lo que no es de una vivienda: se avisa para ponerlo a mano */
    const cat = SYM[k].cat;
    if (cat === 'rec' && !BOM_SKIP.has(k)) skipped.push({n:String(p.nombre || SYM[k].n), room:room(roomOf(e)).name, id:e.id});
  });
  /* Circuitos con los límites de la Tabla 1 */
  const T = REG.circuitos || {}, circ = [];
  const cab = c => { const mm = T[c] && T[c].mm2; return mm ? '2×' + fmtN(mm) + '+T mm²' : '2×2,5+T mm²'; };
  const amp = c => String(T[c] && T[c].A || 16);
  const put = (c, base, list, desc) => circ.push({c, base, d:desc || PL_DESC[c] || c, In:amp(base), cable:cab(base), n:list.length, rooms:[...new Set(list.map(x => x.room))], ids:list.map(x => x.id)});
  const chunk = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o.length ? o : [[]]; };
  let n12 = 0;
  const c12 = () => (++n12 === 1 ? 'C12' : 'C12.' + n12);
  ['C1', 'C2', 'C3', 'C4', 'C5'].forEach(c => {
    const parts = chunk(pts[c] || [], PL_MAX[c]);
    parts.forEach((list, i) => {
      if (!i) put(c, c, list);
      else if (c === 'C1') put(i === 1 ? 'C6' : 'C6.' + i, 'C1', list, PL_DESC.C6);
      else if (c === 'C2') put(i === 1 ? 'C7' : 'C7.' + i, 'C2', list, PL_DESC.C7);
      else put(c12(), c, list, 'Adicional de ' + c + ' (' + PL_DESC[c].toLowerCase() + ')');
    });
  });
  ['C8', 'C9', 'C10'].forEach(c => { if (pts[c] && pts[c].length) { if (c === 'C10' && pts[c].length > 1) { put('C10', 'C10', pts[c].slice(0, 1)); put(c12(), 'C10', pts[c].slice(1), 'Adicional de C10 (secadora)'); } else put(c, c, pts[c]); } });
  ve.forEach((v, i) => { const big7 = v.pot >= 7000; circ.push({c:ve.length > 1 ? 'C13.' + (i + 1) : 'C13', base:'C13', d:PL_DESC.C13, In:big7 ? '32' : '16', cable:big7 ? '2×6+T mm²' : '2×2,5+T mm²', n:1, rooms:[v.room], ids:[v.id], ve:true}); });
  /* Trifásicos: tomas de 16 o 32 A (3P+N+T) y motores, cada uno en su circuito de 4 polos */
  let nT = 0, nM = 0;
  tf.forEach(t => {
    if (t.k === 'toma') {
      const cb = CAB.elegir({Ib:t.In, In:t.In, tri:true, met:'B1', ins:'PVC', min:2.5});
      circ.push({c:'TF' + (++nT), base:'TF', d:'Toma trifásica ' + t.In + ' A' + (t.txt ? ' ' + t.txt : ''), In:String(t.In), cable:cb ? CAB.txt(cb.s, 4) : '4×2,5+T mm²', n:1, rooms:[t.room], ids:[t.id], polos:'4P', curva:'C', tf:true});
    } else {
      const kw = t.kw > 0 ? t.kw : 0, f = kw ? blFuerza('M' + (nM + 1), 'Motor', kw * 1000, true, 20, true) : null;
      circ.push({c:'M' + (++nM), base:'M', d:'Motor ' + (kw ? fmtN(kw) + ' kW' : 'trifásico') + (t.txt ? ' ' + t.txt : ''), In:f ? f.In : '16', cable:f && f.cable ? f.cable : '4×2,5+T mm²', n:1, rooms:[t.room], ids:[t.id], polos:'4P', curva:'D', tf:true, pot:kw ? String(Math.round(kw * 1000)) : ''});
    }
  });
  const cn = c => { const m = /^C(\d+)(?:\.(\d+))?/.exec(c); return m ? +m[1] * 100 + (+m[2] || 0) : /^TF/.test(c) ? 9000 + (+c.slice(2) || 0) : 9500 + (+String(c).replace(/\D/g, '') || 0); };
  circ.sort((a, b) => cn(a.c) - cn(b.c));
  /* Electrificación (ITC-BT-25, 2.3): elevada con circuitos adicionales, calefacción, aire, secadora, recarga o más de 160 m² */
  const elevada = !!big || circ.some(x => /^C(6|7|8|9|10|11|12|13)/.test(x.c));
  /* Lo mínimo de cada estancia (Tabla 2), para avisar */
  const notes = [];
  const minT = {salon:3, dorm:3, bano:1, paso:1, garaje:1};
  rooms.forEach(R => {
    if (R.fuera) { if (R.ids.length) notes.push(`${R.ids.length} ${R.ids.length === 1 ? 'punto está' : 'puntos están'} fuera de los recuadros de las estancias: cuentan igual, pero no se puede revisar su estancia.`); return; }
    if (!R.luz && R.kind !== 'otro') notes.push(`${R.name}: no tiene punto de luz (la Tabla 2 pide al menos uno).`);
    const mt = minT[R.kind]; if (mt && R.tomas < mt) notes.push(`${R.name}: tiene ${R.tomas} ${R.tomas === 1 ? 'toma' : 'tomas'} y la Tabla 2 pide ${mt} como mínimo.`);
    if (R.kind === 'cocina') {
      const has = c => (pts[c] || []).some(x => x.room === R.name);
      if (!has('C3')) notes.push(`${R.name}: falta la toma de la cocina y el horno (C3, 25 A).`);
      if (!has('C2')) notes.push(`${R.name}: la Tabla 2 pide 2 tomas en C2 (frigorífico y extractor). Escribe «Frigorífico» o «Extractor» en la referencia de esas tomas.`);
    }
  });
  if (!frames.length) notes.unshift('No hay estancias: pon cada una en un «Recuadro» con su nombre (Salón, Cocina, Baño…). Así se sabe qué tomas son del baño y de la cocina (C5).');
  ['C3', 'C4', 'C5'].forEach(c => { if (!(pts[c] || []).length) notes.push(`${c} (${PL_DESC[c].toLowerCase()}) no tiene puntos en el plano, pero es de la electrificación básica: se pone igual.`); });
  if (skipped.length) notes.push('No se pasan solos (ponlos a mano en el unifilar): ' + skipped.map(s => s.n + ' (' + s.room + ')').join(', ') + '.');
  if (skipped.some(s => s.tri)) notes.push('Para pasar las tomas y los motores trifásicos, elige «Trifásico 400 V»: cada uno sale con su circuito de 4 polos.');
  const nPts = Object.values(pts).reduce((a, l) => a + l.length, 0) + ve.length;
  return {rooms:[...rooms.values()], circ, elevada, tri:!!tri, iga:tri ? '25' : elevada ? '40' : '25', pot:elevada ? 9200 : 5750, notes, skipped, nPts:nPts + tf.length, frames:frames.length};
}
/* Diferenciales: como mucho 5 circuitos cada uno; la recarga, con el suyo propio (ITC-BT-52) */
function plCfg(d, P){
  const max = (REG.dif && REG.dif.maxCircuitos) || 5, C = P.circ.map(x => {
    const o = {c:x.c, d:x.d + (x.n > 1 && !x.ve ? ' · ' + x.n + (x.base === 'C1' ? ' puntos' : ' tomas') : ''), In:x.In, cable:x.cable};
    if (x.polos) o.polos = x.polos; if (x.curva) o.curva = x.curva; if (x.pot) o.pot = x.pot;
    return o;
  });
  const by = re => C.filter(x => re.test(x.c));
  const fam = [by(/^C(1|2|5|6|7)(\.|$)/), by(/^C(3|4|10|12)(\.|$)/), by(/^C(8|9)(\.|$)/), by(/^(TF|M)\d/)];
  const grupos = [];
  fam.forEach(f => { for (let i = 0; i < f.length; i += max) { const cs = f.slice(i, i + max), mx = Math.max(40, ...cs.map(x => +x.In || 0)); grupos.push({In:String(DIF_STD.find(v => v >= mx) || 125), sens:'30', clase:'A', circ:cs}); } });
  by(/^C13/).forEach(x => grupos.push({In:'40', sens:'30', clase:'A', circ:[x]}));
  /* Trifásico: IGA y diferenciales de 4 polos, derivación de 4 conductores y los circuitos de una fase repartidos entre L1, L2 y L3 */
  if (P.tri) fasesAuto(grupos);
  return {name:(projOf(d) ? projOf(d).name : d.name) + ' · unifilar', tri:!!P.tri, iga:P.iga, sob:true, di:'DI ' + (P.tri ? '4×6+T' : P.elevada ? '2×10+T' : '2×6+T') + ' mm²', grupos};
}
function plCreate(){
  if (!doc) return;
  const P = plOf(doc, plOpen.big, plOpen.tri);
  if (!P.nPts) { toast('El plano no tiene puntos de luz, tomas ni receptores.'); return; }
  commit();
  let d;
  try { d = normDoc(clone(generate(plCfg(doc, P)))); } catch (er) { toast('No se pudo crear el unifilar. Tu plano está intacto.'); return; }
  if (!d) { toast('No se pudo crear el unifilar. Tu plano está intacto.'); return; }
  ['titular', 'emplazamiento', 'autor', 'fecha'].forEach(k => { if (doc.info && doc.info[k]) d.info[k] = doc.info[k]; });
  if (hasLogo(doc)) { d.info.logo = doc.info.logo; d.info.logoW = doc.info.logoW; d.info.logoH = doc.info.logoH; }
  /* En el mismo proyecto que el plano, en la hoja siguiente */
  if (!projOf(doc)) { doc.proj = {id:uid(), name:doc.name}; doc.hoja = 1; }
  const list = projSheets(doc.proj.id);
  d.proj = clone(doc.proj); d.hoja = list.length + 1; d.name = 'Unifilar';
  Store.save(doc); Store.save(d);
  projRenumber(d.proj.id);
  closeModals();
  goSheet(d.id);
  toast('Unifilar creado en la hoja ' + d.hoja + ' del proyecto «' + d.proj.name + '»: ' + P.circ.length + ' circuitos con ' + P.nPts + ' puntos. Revísalo con «REBT».', 6000);
}
function plOpen(){
  if (!doc) return;
  if (sim) setSim(false);
  if (wireDraft) finishDraft();
  const P = plOf(doc, plOpen.big, plOpen.tri), e = s => hesc(String(s == null ? '' : s));
  const R = P.rooms.filter(r => r.ids.length || r.otros.length || !r.fuera);
  const body = !P.nPts ? `<p class="hint" style="margin:0">Este esquema no tiene puntos de luz, tomas ni receptores de vivienda. Dibuja el plano con los símbolos de «Planos de vivienda», «Receptores» y «Alumbrado», pon cada estancia en un «Recuadro» con su nombre y vuelve aquí.</p>`
    : `<p class="hint" style="margin:0">Cuenta los puntos de luz, las tomas y los receptores de cada estancia (cada estancia es un «Recuadro» con su nombre) y los reparte en los circuitos de la ITC-BT-25 con los límites de la Tabla 1. Lo que escribas en la referencia de una toma (Lavadora, Frigorífico, Horno…) dice a qué circuito va.</p>
    <div class="pl-two">
      <div class="bom-wrap"><table class="bom"><thead><tr><th>Estancia</th><th class="n">Luces</th><th class="n">Tomas</th><th>Otros</th></tr></thead><tbody>
      ${R.map(r => `<tr${r.fuera ? ' class="mute"' : ''}><td><b>${e(r.name)}</b></td><td class="n">${r.luz}</td><td class="n">${r.tomas}</td><td>${e(r.otros.join(', ')) || '<span class="mute">—</span>'}</td></tr>`).join('')}
      </tbody></table></div>
      <div class="bom-wrap"><table class="bom"><thead><tr><th>Circuito</th><th class="n">Puntos</th><th class="nw">PIA</th><th class="nw">Cable</th></tr></thead><tbody>
      ${P.circ.map(c => `<tr><td><b>${e(c.c)}</b> ${e(c.d)}</td><td class="n">${c.n}</td><td class="nw">${e(c.In)} A</td><td class="nw">${e(c.cable)}</td></tr>`).join('')}
      </tbody></table></div>
    </div>
    <div class="chips" role="group" aria-label="Superficie útil"><span class="fl" style="align-self:center">Más de 160 m² útiles</span><button class="chip" type="button" data-plbig="0" aria-pressed="${String(!plOpen.big)}">No</button><button class="chip" type="button" data-plbig="1" aria-pressed="${String(!!plOpen.big)}">Sí</button></div>
    <div class="chips" role="group" aria-label="Suministro"><span class="fl" style="align-self:center">Suministro</span><button class="chip" type="button" data-pltri="0" aria-pressed="${String(!plOpen.tri)}">Monofásico 230 V</button><button class="chip" type="button" data-pltri="1" aria-pressed="${String(!!plOpen.tri)}">Trifásico 400 V</button></div>
    <p class="pl-sum"><b>Electrificación ${P.elevada ? 'elevada' : 'básica'}</b>: ${fmtW(P.pot)}, ${P.tri ? `trifásico 400/230 V, IGA de ${P.iga} A de 4 polos, derivación individual de 4×6+T mm², ${plCfg(doc, P).grupos.length} diferenciales de 4 polos de 30 mA tipo A (como mucho 5 circuitos cada uno${P.circ.some(c => c.ve) ? '; la recarga con el suyo' : ''}) y los circuitos de una fase repartidos entre L1, L2 y L3` : `IGA de ${P.iga} A, derivación individual de ${P.elevada ? '10' : '6'} mm² y ${plCfg(doc, P).grupos.length} diferenciales de 30 mA tipo A (como mucho 5 circuitos cada uno${P.circ.some(c => c.ve) ? '; la recarga con el suyo' : ''})`}.</p>
    ${P.notes.length ? `<ul class="rl">${P.notes.map(n => `<li class="ri warn"><span class="rico">!</span><div><p>${e(n)}</p></div></li>`).join('')}</ul>` : ''}`;
  $('#pl-body').innerHTML = body;
  $('#pl-go').disabled = !P.nPts;
  if ($('#m-plano').hidden) { closeModals(); openModal('#m-plano'); }
}

$('#pl-body').addEventListener('click', e => {
  const b = e.target.closest('[data-plbig]'); if (b) { plOpen.big = b.dataset.plbig === '1'; plOpen(); return; }
  const t = e.target.closest('[data-pltri]'); if (t) { plOpen.tri = t.dataset.pltri === '1'; plOpen(); }
});
$('#pl-go').addEventListener('click', plCreate);
$('#rebt-body').addEventListener('click', e => { if (e.target.closest('[data-plano]')) plOpen(); });

