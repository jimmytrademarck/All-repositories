/* ======================= SVG ======================= */
const NAMED = {black:'#000000', white:'#ffffff', red:'#ff0000', green:'#008000', blue:'#0000ff', yellow:'#ffff00', gray:'#808080', grey:'#808080', orange:'#ffa500', purple:'#800080', brown:'#a52a2a', cyan:'#00ffff', magenta:'#ff00ff', lime:'#00ff00', navy:'#000080', maroon:'#800000', olive:'#808000', teal:'#008080', silver:'#c0c0c0', darkgray:'#a9a9a9', darkgrey:'#a9a9a9', lightgray:'#d3d3d3', lightgrey:'#d3d3d3', darkgreen:'#006400', darkblue:'#00008b', darkred:'#8b0000', pink:'#ffc0cb', gold:'#ffd700', violet:'#ee82ee', dimgray:'#696969', dimgrey:'#696969', orangered:'#ff4500', royalblue:'#4169e1', steelblue:'#4682b4', forestgreen:'#228b22', crimson:'#dc143c', chocolate:'#d2691e', sienna:'#a0522d', saddlebrown:'#8b4513', skyblue:'#87ceeb', yellowgreen:'#9acd32'};
function cssColor(v, cur){
  v = String(v == null ? '' : v).trim().toLowerCase();
  if (!v || v === 'none' || v === 'transparent') return null;
  if (v === 'currentcolor') return cur || '#000000';
  if (v.startsWith('url(')) return '#bbbbbb';
  if (NAMED[v]) return NAMED[v];
  let m = /^#([0-9a-f]{3})$/.exec(v); if (m) return '#' + m[1].split('').map(c => c + c).join('');
  m = /^#([0-9a-f]{6})/.exec(v); if (m) return '#' + m[1];
  m = /^rgba?\(\s*([\d.]+%?)[\s,]+([\d.]+%?)[\s,]+([\d.]+%?)(?:[\s,/]+([\d.]+%?))?/.exec(v);
  if (m) { if (m[4] != null && parseFloat(m[4]) === 0) return null; return '#' + [m[1], m[2], m[3]].map(x => Math.round(Math.max(0, Math.min(255, x.endsWith('%') ? parseFloat(x) * 2.55 : parseFloat(x)))).toString(16).padStart(2, '0')).join(''); }
  return '#000000';
}
function svgLen(v, ref){
  const m = /^\s*([-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?)\s*(mm|cm|in|pt|pc|px|em|ex|%)?\s*$/i.exec(String(v == null ? '' : v));
  if (!m) return null;
  const n = parseFloat(m[1]), u = (m[2] || 'px').toLowerCase();
  return {mm:1, cm:10, in:25.4, pt:25.4 / 72, pc:25.4 / 6, px:25.4 / 96, em:25.4 / 96 * 16, ex:25.4 / 96 * 8, '%':(ref || 0) / 100}[u] * n;
}
function parseTransform(s){
  let M = [1, 0, 0, 1, 0, 0];
  const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g; let m;
  while ((m = re.exec(String(s || '')))) {
    const a = (m[2].match(/[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) || []).map(Number);
    let T = [1, 0, 0, 1, 0, 0];
    if (m[1] === 'matrix' && a.length >= 6) T = a.slice(0, 6);
    else if (m[1] === 'translate') T = [1, 0, 0, 1, a[0] || 0, a[1] || 0];
    else if (m[1] === 'scale') T = [a[0] == null ? 1 : a[0], 0, 0, a[1] == null ? (a[0] == null ? 1 : a[0]) : a[1], 0, 0];
    else if (m[1] === 'rotate') { const r = (a[0] || 0) * D2R, c = Math.cos(r), s2 = Math.sin(r); T = [c, s2, -s2, c, 0, 0]; if (a.length >= 3) T = mul(mul([1, 0, 0, 1, -a[1], -a[2]], T), [1, 0, 0, 1, a[1], a[2]]); }
    else if (m[1] === 'skewX') T = [1, 0, Math.tan((a[0] || 0) * D2R), 1, 0, 0];
    else if (m[1] === 'skewY') T = [1, Math.tan((a[0] || 0) * D2R), 0, 1, 0, 0];
    /* «A B» se aplica primero B y luego A */
    M = mul(T, M);
  }
  return M;
}
/* Trazo «d» de un path → subtrazos con tramos rectos y curvas (cúbicas). */
function parsePath(d){
  const s = String(d || ''); let p = 0;
  const subs = []; let cur = null, x = 0, y = 0, sx = 0, sy = 0, lc = null, lq = null, cmd = '';
  const ws = () => { while (p < s.length && /[\s,]/.test(s[p])) p++; };
  const numR = /[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/y;
  const num = () => { ws(); numR.lastIndex = p; const m = numR.exec(s); if (!m) throw 0; p = numR.lastIndex; return parseFloat(m[0]); };
  const flag = () => { ws(); const c = s[p]; if (c !== '0' && c !== '1') throw 0; p++; return c === '1'; };
  const start = (nx, ny) => { cur = {s:[nx, ny], ops:[], closed:false}; subs.push(cur); x = sx = nx; y = sy = ny; };
  const line = (nx, ny) => { if (!cur) start(x, y); cur.ops.push([0, nx, ny]); x = nx; y = ny; };
  const cubic = (x1, y1, x2, y2, nx, ny) => { if (!cur) start(x, y); cur.ops.push([1, x1, y1, x2, y2, nx, ny]); x = nx; y = ny; };
  let guard = 0;
  try {
    while (p < s.length && guard++ < 1e6) {
      ws(); if (p >= s.length) break;
      if (/[a-zA-Z]/.test(s[p])) { cmd = s[p++]; if (cmd === 'Z' || cmd === 'z') { if (cur) { cur.closed = true; x = sx; y = sy; } cur = null; lc = lq = null; continue; } }
      else if (!cmd) throw 0;
      const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase(), bx = rel ? x : 0, by = rel ? y : 0;
      if (C === 'M') { start(bx + num(), by + num()); cmd = rel ? 'l' : 'L'; lc = lq = null; }
      else if (C === 'L') { line(bx + num(), by + num()); lc = lq = null; }
      else if (C === 'H') { line(bx + num(), y); lc = lq = null; }
      else if (C === 'V') { const ny = (rel ? y : 0) + num(); line(x, ny); lc = lq = null; }
      else if (C === 'C') { const a = [bx + num(), by + num(), bx + num(), by + num(), bx + num(), by + num()]; cubic(...a); lc = [a[2], a[3]]; lq = null; }
      else if (C === 'S') { const r1 = lc ? [2 * x - lc[0], 2 * y - lc[1]] : [x, y]; const a = [bx + num(), by + num(), bx + num(), by + num()]; cubic(r1[0], r1[1], ...a); lc = [a[0], a[1]]; lq = null; }
      else if (C === 'Q' || C === 'T') {
        let qx, qy; if (C === 'Q') { qx = bx + num(); qy = by + num(); } else { qx = lq ? 2 * x - lq[0] : x; qy = lq ? 2 * y - lq[1] : y; }
        const nx = bx + num(), ny = by + num();
        cubic(x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), nx + 2 / 3 * (qx - nx), ny + 2 / 3 * (qy - ny), nx, ny); lq = [qx, qy]; lc = null;
      } else if (C === 'A') {
        let rx = Math.abs(num()), ry = Math.abs(num()); const phi = num() * D2R, fa = flag(), fs = flag(), nx = bx + num(), ny = by + num();
        if (!rx || !ry) { line(nx, ny); continue; }
        const cp = Math.cos(phi), sp = Math.sin(phi), dx = (x - nx) / 2, dy = (y - ny) / 2, x1 = cp * dx + sp * dy, y1 = -sp * dx + cp * dy;
        const lam = x1 * x1 / (rx * rx) + y1 * y1 / (ry * ry); if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
        let k = Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1) / (rx * rx * y1 * y1 + ry * ry * x1 * x1))); if (fa === fs) k = -k;
        const cxp = k * rx * y1 / ry, cyp = -k * ry * x1 / rx, cx = cp * cxp - sp * cyp + (x + nx) / 2, cy = sp * cxp + cp * cyp + (y + ny) / 2;
        const ang = (ux, uy, vx, vy) => { const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy); return a; };
        const t1 = ang(1, 0, (x1 - cxp) / rx, (y1 - cyp) / ry); let dt = ang((x1 - cxp) / rx, (y1 - cyp) / ry, (-x1 - cxp) / rx, (-y1 - cyp) / ry);
        if (!fs && dt > 0) dt -= 2 * Math.PI; else if (fs && dt < 0) dt += 2 * Math.PI;
        const segs = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2))), dd = dt / segs, kk = 4 / 3 * Math.tan(dd / 4);
        let a = t1;
        const E = (t) => [cx + rx * Math.cos(t) * cp - ry * Math.sin(t) * sp, cy + rx * Math.cos(t) * sp + ry * Math.sin(t) * cp];
        const Ed = (t) => [-rx * Math.sin(t) * cp - ry * Math.cos(t) * sp, -rx * Math.sin(t) * sp + ry * Math.cos(t) * cp];
        for (let i = 0; i < segs; i++) { const b = a + dd, p0 = E(a), p3 = E(b), d0 = Ed(a), d3 = Ed(b); cubic(p0[0] + kk * d0[0], p0[1] + kk * d0[1], p3[0] - kk * d3[0], p3[1] - kk * d3[1], p3[0], p3[1]); a = b; }
        x = nx; y = ny; lc = lq = null;
      } else throw 0;
    }
  } catch (e) {}
  return subs;
}
IMP.svg = function(txt){
  let xml;
  try { xml = new DOMParser().parseFromString(txt, 'image/svg+xml'); } catch (e) { return {error:'svg'}; }
  const root = xml && xml.documentElement;
  if (!root || root.getElementsByTagName('parsererror').length || String(root.nodeName).toLowerCase() !== 'svg') return {error:'svg'};
  const vb = String(root.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  const hasVB = vb.length === 4 && vb.every(isFinite) && vb[2] > 0 && vb[3] > 0;
  const wmm = svgLen(root.getAttribute('width')), hmm = svgLen(root.getAttribute('height'));
  let k = 25.4 / 96, kx = k, ky = k;
  if (hasVB && wmm > 0) { kx = wmm / vb[2]; ky = hmm > 0 ? hmm / vb[3] : kx; } else if (hasVB && hmm > 0) { kx = ky = hmm / vb[3]; }
  const BASE = [kx, 0, 0, ky, hasVB ? -vb[0] * kx : 0, hasVB ? -vb[1] * ky : 0];
  /* Estilos de <style> sencillos: .clase, #id, etiqueta */
  const rules = [];
  Array.from(root.getElementsByTagName('style')).forEach(st => {
    String(st.textContent || '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/([^{}]+)\{([^}]*)\}/g, (m, sel, body) => { sel.split(',').forEach(x => { x = x.trim(); if (x && /^[\w.#-]+$/.test(x)) rules.push([x, body]); }); return ''; });
  });
  const ids = {};
  Array.from(root.getElementsByTagName('*')).forEach(el => { const id = el.getAttribute('id'); if (id) ids[id] = el; });
  const PROPS = ['stroke', 'fill', 'stroke-width', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'fill-rule', 'display', 'visibility', 'font-size', 'font-weight', 'font-family', 'text-anchor', 'color', 'stroke-opacity', 'fill-opacity', 'opacity'];
  let seq = 0;
  const styleFor = (el, par) => {
    const o = Object.assign({}, par);
    delete o.display; delete o.opacity;
    const tag = el.nodeName.toLowerCase(), cls = String(el.getAttribute('class') || '').split(/\s+/).filter(Boolean), id = el.getAttribute('id');
    const apply = body => String(body || '').split(';').forEach(d => { const i = d.indexOf(':'); if (i < 0) return; const kk = d.slice(0, i).trim().toLowerCase(), v = d.slice(i + 1).trim().replace(/\s*!important$/, ''); if (PROPS.includes(kk)) o[kk] = v; });
    /* Como el navegador: primero los atributos, luego las reglas de <style> y por último style="…" */
    PROPS.forEach(p => { const v = el.getAttribute(p); if (v != null) o[p] = v; });
    rules.forEach(([sel, body]) => { const m = /^(\w*)(?:\.([\w-]+))?(?:#([\w-]+))?$/.exec(sel); if (!m) return; if (m[1] && m[1] !== tag) return; if (m[2] && !cls.includes(m[2])) return; if (m[3] && m[3] !== id) return; if (sel.startsWith('#') && sel.slice(1) !== id) return; apply(body); });
    apply(el.getAttribute('style'));
    return o;
  };
  const items = [], texts = [], blocks = [], notes = {img:0, cut:false};
  let count = 0, visits = 0;
  const strokeOf = (st, M) => {
    const c = parseFloat(st['stroke-opacity']) === 0 ? null : cssColor(st.stroke, cssColor(st.color));
    const f = parseFloat(st['fill-opacity']) === 0 ? null : cssColor(st.fill == null ? 'black' : st.fill, cssColor(st.color));
    const w = (parseFloat(st['stroke-width']) >= 0 ? parseFloat(st['stroke-width']) : 1) * sc(M);
    let d = null; const da = String(st['stroke-dasharray'] || '').trim(); if (da && da !== 'none') { const a = da.split(/[\s,]+/).map(Number).filter(v => isFinite(v) && v >= 0); if (a.some(v => v > 0)) d = (a.length % 2 ? a.concat(a) : a).map(v => v * sc(M)); }
    const cap = ['butt', 'round', 'square'].includes(st['stroke-linecap']) ? st['stroke-linecap'] : 'butt', join = ['miter', 'round', 'bevel'].includes(st['stroke-linejoin']) ? st['stroke-linejoin'] : 'miter';
    const o = {c, f, w:c ? w : 0, d, cap, join};
    if (join === 'miter') o.ml = parseFloat(st['stroke-miterlimit']) > 0 ? parseFloat(st['stroke-miterlimit']) : 4;
    if (d && parseFloat(st['stroke-dashoffset'])) o.dp = parseFloat(st['stroke-dashoffset']) * sc(M);
    if (f && st['fill-rule'] === 'evenodd') o.rule = 'evenodd';
    return o;
  };
  const addSubs = (subs, M, st, sink) => {
    const S = strokeOf(st, M);
    if (!S.c && !S.f) return;
    const T = q => ap(M, q[0], q[1]);
    const tr = sp => ({s:T(sp.s), ops:sp.ops.map(o => o[0] === 0 ? [0, ...T([o[1], o[2]])] : [1, ...T([o[1], o[2]]), ...T([o[3], o[4]]), ...T([o[5], o[6]])]), closed:sp.closed});
    const st2 = Object.assign({}, S); delete st2.f;
    const real = subs.filter(sp => sp.ops.length);
    /* Relleno con varias partes (con huecos): una sola pieza, como en el original */
    if (S.f && real.length > 1) {
      const parts = real.map(sp => { const it = IMP.shape(tr(sp)); if (it.t === 'p') return {pts:it.pts, close:true}; const pts = []; if (it.t === 'a') { for (let k = 0; k <= 24; k++) { const a = (it.a0 + (it.a1 - it.a0) * k / 24) * D2R; pts.push([it.x + it.r * Math.cos(a), it.y + it.r * Math.sin(a)]); } } else { const rx = it.r || it.rx, ry = it.r || it.ry; for (let k = 0; k < 48; k++) { const a = k / 48 * 2 * Math.PI; pts.push([it.x + rx * Math.cos(a), it.y + ry * Math.sin(a)]); } } return {pts, close:true}; });
      sink.items.push(Object.assign({t:'q', subs:parts}, st2, {f:S.f, o:seq++})); count++; return;
    }
    real.forEach(sp => {
      const it = IMP.shape(tr(sp));
      /* Un trazo abierto con relleno: SVG lo rellena como si estuviera cerrado, pero la línea sigue abierta. */
      if (S.f && S.c && it.t === 'p' && !it.close) {
        sink.items.push(Object.assign({}, it, st2, {close:true, c:null, w:0, f:S.f, o:seq++}));
        sink.items.push(Object.assign(it, st2, {f:null, o:seq++})); count += 2; return;
      }
      if (S.f && it.t === 'p') it.close = true;
      sink.items.push(Object.assign(it, st2, {f:S.f && it.t !== 'a' ? S.f : null, o:seq++}));
      count++;
    });
  };
  const fa = (el, n, d) => { const v = parseFloat(el.getAttribute(n)); return isFinite(v) ? v : (d || 0); };
  const circ = (cx, cy, rx, ry) => { const K = 0.5523; return [{s:[cx + rx, cy], ops:[[1, cx + rx, cy + ry * K, cx + rx * K, cy + ry, cx, cy + ry], [1, cx - rx * K, cy + ry, cx - rx, cy + ry * K, cx - rx, cy], [1, cx - rx, cy - ry * K, cx - rx * K, cy - ry, cx, cy - ry], [1, cx + rx * K, cy - ry, cx + rx, cy - ry * K, cx + rx, cy]], closed:true}]; };
  const ptsOf = s => { const a = (String(s || '').match(/[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) || []).map(Number); const o = []; for (let i = 0; i + 1 < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
  function walk(el, M, par, sink, depth){
    if (depth > 40 || count > 200000 || ++visits > 400000) { if (count > 200000 || visits > 400000) notes.cut = true; return; }
    const tag = String(el.nodeName || '').toLowerCase().replace(/^svg:/, '');
    if (['defs', 'clippath', 'mask', 'marker', 'pattern', 'symbol', 'lineargradient', 'radialgradient', 'title', 'desc', 'metadata', 'style', 'script', 'foreignobject', 'filter'].includes(tag)) return;
    const st = styleFor(el, par);
    if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0) return;
    let Me = el.getAttribute && el.getAttribute('transform') ? mul(parseTransform(el.getAttribute('transform')), M) : M;
    switch (tag) {
      case 'svg': if (depth) { const x = fa(el, 'x'), y = fa(el, 'y'); Me = mul([1, 0, 0, 1, x, y], Me); }
      /* falls through */
      case 'g': case 'a': case 'switch': Array.from(el.children || []).forEach(ch => walk(ch, Me, st, sink, depth + 1)); break;
      case 'path': addSubs(parsePath(el.getAttribute('d')), Me, st, sink); break;
      case 'line': addSubs([{s:[fa(el, 'x1'), fa(el, 'y1')], ops:[[0, fa(el, 'x2'), fa(el, 'y2')]], closed:false}], Me, Object.assign({}, st, {fill:'none'}), sink); break;
      case 'polyline': case 'polygon': { const p = ptsOf(el.getAttribute('points')); if (p.length >= 2) addSubs([{s:p[0], ops:p.slice(1).map(q => [0, q[0], q[1]]), closed:tag === 'polygon'}], Me, st, sink); break; }
      case 'rect': { const x = fa(el, 'x'), y = fa(el, 'y'), w = fa(el, 'width'), h = fa(el, 'height'); if (w > 0 && h > 0) addSubs([{s:[x, y], ops:[[0, x + w, y], [0, x + w, y + h], [0, x, y + h]], closed:true}], Me, st, sink); break; }
      case 'circle': { const r = fa(el, 'r'); if (r > 0) addSubs(circ(fa(el, 'cx'), fa(el, 'cy'), r, r), Me, st, sink); break; }
      case 'ellipse': { const rx = fa(el, 'rx'), ry = fa(el, 'ry'); if (rx > 0 && ry > 0) addSubs(circ(fa(el, 'cx'), fa(el, 'cy'), rx, ry), Me, st, sink); break; }
      case 'image': {
        /* Imagen metida en el SVG (data:image/png o jpeg): se trae en su sitio. Las que apuntan a otro archivo, no. */
        const href = el.getAttribute('href') || el.getAttribute('xlink:href') || (el.getAttributeNS && el.getAttributeNS('http://www.w3.org/1999/xlink', 'href')) || '';
        const m = /^data:image\/(png|jpe?g);base64,\s*([A-Za-z0-9+/=\s]+)$/i.exec(href);
        const x = fa(el, 'x'), y = fa(el, 'y'), w = fa(el, 'width'), h = fa(el, 'height');
        if (!m || !(w > 0 && h > 0)) { notes.img++; break; }
        const src = 'data:image/' + (m[1].toLowerCase() === 'png' ? 'png' : 'jpeg') + ';base64,' + m[2].replace(/\s+/g, '');
        if (src.length > 6e6) { notes.img++; break; }
        /* Como el navegador: la imagen entra entera en su recuadro, centrada (salvo preserveAspectRatio="none"). */
        let X = x, Y = y, IW = w, IH = h;
        const par = String(el.getAttribute('preserveAspectRatio') || 'xMidYMid meet').trim(), nat = imgSize(src);
        if (nat && !/^none/.test(par)) {
          const sc2 = /slice/.test(par) ? Math.max(w / nat[0], h / nat[1]) : Math.min(w / nat[0], h / nat[1]);
          IW = nat[0] * sc2; IH = nat[1] * sc2;
          const ax = /xMin/.test(par) ? 0 : /xMax/.test(par) ? 1 : 0.5, ay = /YMin/.test(par) ? 0 : /YMax/.test(par) ? 1 : 0.5;
          X = x + (w - IW) * ax; Y = y + (h - IH) * ay;
          if (/slice/.test(par)) { IW = w; IH = h; X = x; Y = y; }
        }
        sink.items.push({t:'i', m:mul([IW, 0, 0, IH, X, Y], Me), src, o:seq++}); notes.imgOk = (notes.imgOk || 0) + 1;
        break;
      }
      case 'use': {
        const href = el.getAttribute('href') || el.getAttribute('xlink:href') || (el.getAttributeNS && el.getAttributeNS('http://www.w3.org/1999/xlink', 'href')) || '';
        const ref = href[0] === '#' ? ids[href.slice(1)] : null; if (!ref || depth > 20) break;
        const Mu = mul([1, 0, 0, 1, fa(el, 'x'), fa(el, 'y')], Me);
        const rtag = String(ref.nodeName).toLowerCase();
        const tgt = sink === top && (rtag === 'symbol' || rtag === 'g') ? {name:ref.getAttribute('id') || 'bloque', items:[], texts:[]} : sink;
        if (rtag === 'symbol') { let Ms = Mu; const v = String(ref.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number); if (v.length === 4 && v.every(isFinite) && v[2] > 0) { const w = fa(el, 'width', v[2]), h = fa(el, 'height', v[3]); Ms = mul([w / v[2], 0, 0, h / v[3], -v[0] * w / v[2], -v[1] * h / v[3]], Mu); } const st2 = styleFor(ref, st); Array.from(ref.children || []).forEach(ch => walk(ch, Ms, st2, tgt, depth + 1)); }
        else walk(ref, Mu, st, tgt, depth + 1);
        if (tgt !== sink && (tgt.items.length || tgt.texts.length)) blocks.push(tgt);
        break;
      }
      case 'text': {
        const fs0 = svgLen(st['font-size']) || 25.4 / 96 * 16;
        let x = fa(el, 'x'), y = fa(el, 'y');
        const runs = [];
        const take = (node, stt) => {
          Array.from(node.childNodes || []).forEach(n => {
            if (n.nodeType === 3) { const s = n.nodeValue.replace(/\s+/g, ' '); if (s.trim()) runs.push({s, x, y, st:stt}); }
            else if (n.nodeType === 1 && /tspan|textpath|a/i.test(n.nodeName)) {
              const s2 = styleFor(n, stt);
              if (n.getAttribute('x') != null) x = fa(n, 'x'); if (n.getAttribute('y') != null) y = fa(n, 'y');
              if (n.getAttribute('dx') != null) x += fa(n, 'dx'); if (n.getAttribute('dy') != null) y += fa(n, 'dy');
              take(n, s2);
            }
          });
        };
        take(el, st);
        runs.forEach(r => {
          const s = r.s.trim(); if (!s) return;
          const fsz = (svgLen(r.st['font-size']) || fs0) / (25.4 / 96);
          const bold = /bold|[6-9]00/.test(String(r.st['font-weight'] || ''));
          const p = ap(Me, r.x, r.y), vu = lin(Me, 1, 0), vup = lin(Me, 0, -1);
          const size = fsz * Math.hypot(vup[0], vup[1]), rot = Math.atan2(vu[1], vu[0]) / D2R;
          /* Tipo de letra: sin indicarlo, el navegador usa letra con serifa (Times). */
          const fam = String(r.st['font-family'] || ''), ff = /mono|courier|consol/i.test(fam) ? 'mono' : /sans|arial|helvet|verdana|tahoma|calibri|segoe|iso|dejavu|liberation|system-ui/i.test(fam) ? '' : 'serif';
          const w = textW(s, size, bold, ff), an = String(r.st['text-anchor'] || 'start'), u = [Math.cos(rot * D2R), Math.sin(rot * D2R)];
          const dx = an === 'middle' ? -w / 2 : an === 'end' ? -w : 0;
          const f = cssColor(r.st.fill == null ? 'black' : r.st.fill, cssColor(r.st.color)) || '#000000';
          sink.texts.push({s, x:p[0] + u[0] * dx, y:p[1] + u[1] * dx, size, rot, bold, c:f, w, ff, o:seq++});
          x += w / Math.max(1e-9, Math.hypot(vu[0], vu[1]));
        });
        break;
      }
      default: break;
    }
  }
  const top = {items, texts};
  walk(root, BASE, {}, top, 0);
  /* Sin ancho ni alto en mm, cm, pulgadas o px, no se sabe el tamaño real: se saca por el tamaño de sus textos. */
  const unit = s => /^\s*[\d.]+\s*(mm|cm|in|pt|pc|px)\s*$/i.test(String(s || ''));
  const unitless = !unit(root.getAttribute('width')) && !unit(root.getAttribute('height'));
  /* Medida de la hoja: la del SVG (ancho y alto, o su viewBox). */
  let W = null, H = null;
  if (hasVB) { W = vb[2] * kx; H = vb[3] * ky; } else if (wmm > 0 && hmm > 0) { W = wmm; H = hmm; }
  return {items, texts, blocks, merged:true, notes, unitless, W, H};
};

