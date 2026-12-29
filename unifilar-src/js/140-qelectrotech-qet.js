/* ======================= QElectroTech (.qet) ======================= */
IMP.qet = function(txt){
  let xml;
  try { xml = new DOMParser().parseFromString(txt, 'application/xml'); } catch (e) { return {error:'qet'}; }
  const root = xml && xml.documentElement;
  if (!root || root.getElementsByTagName('parsererror').length) return {error:'qet'};
  const K = 0.25;
  const QCOL = {black:'#000000', white:'#ffffff', red:'#ff0000', green:'#00a000', blue:'#0000ff', gray:'#808080', grey:'#808080', brown:'#8b4513', yellow:'#e8c800', cyan:'#00b0b0', magenta:'#c000c0', lightgray:'#c0c0c0', orange:'#ff8c00', purple:'#800080', none:null};
  const kids = (el, tag) => Array.from(el.children || []).filter(c => c.nodeName === tag);
  const fa = (el, n, d) => { const v = parseFloat(el.getAttribute(n)); return isFinite(v) ? v : (d || 0); };
  /* Biblioteca de elementos guardada dentro del proyecto */
  const defs = {};
  const walkCol = (el, path) => {
    Array.from(el.children || []).forEach(ch => {
      if (ch.nodeName === 'category') walkCol(ch, path.concat(ch.getAttribute('name') || ''));
      else if (ch.nodeName === 'element') { const d = kids(ch, 'definition')[0]; if (d) { const nm = ch.getAttribute('name') || ''; defs[path.concat(nm).join('/')] = d; defs['@' + nm] = d; } }
    });
  };
  Array.from(root.getElementsByTagName('collection')).forEach(c => walkCol(c, []));
  const defOf = type => { type = String(type || ''); const t = type.replace(/^embed:\/\//, ''); return defs[t] || defs['@' + t.split('/').pop()] || null; };
  const nameOf = d => { const ns = Array.from(d.getElementsByTagName('name')); const by = l => ns.find(n => n.getAttribute('lang') === l); const n = by('es') || by('en') || by('fr') || ns[0]; return n ? n.textContent.trim() : ''; };
  const parseStyle = s => { const o = {}; String(s || '').split(';').forEach(d => { const i = d.indexOf(':'); if (i > 0) o[d.slice(0, i).trim()] = d.slice(i + 1).trim(); }); return o; };
  const diagrams = Array.from(root.getElementsByTagName('diagram'));
  const pages = [];
  diagrams.forEach((dg, di) => {
    const items = [], texts = [], blocks = [];
    const els = Array.from(dg.getElementsByTagName('elements')[0] ? dg.getElementsByTagName('elements')[0].children : []).filter(e => e.nodeName === 'element');
    els.forEach(e => {
      try {
        const def = defOf(e.getAttribute('type')); if (!def) return;
        const ex = fa(e, 'x'), ey = fa(e, 'y'), o = ((parseInt(e.getAttribute('orientation') || '0', 10) % 4) + 4) % 4;
        const R = (x, y) => { let q = [x, y]; for (let k = 0; k < o; k++) q = [-q[1], q[0]]; return [(ex + q[0]) * K, (ey + q[1]) * K]; };
        const blk = {name:nameOf(def) || 'Elemento', items:[], texts:[], attrs:[], terms:[]};
        const info = {};
        Array.from(e.getElementsByTagName('elementInformation')).forEach(n => { info[n.getAttribute('name')] = n.textContent; });
        const desc = def.getElementsByTagName('description')[0]; if (!desc) return;
        Array.from(desc.children).forEach(p => {
          const st = parseStyle(p.getAttribute('style'));
          const c = QCOL[st.color || 'black'] === undefined ? '#000000' : QCOL[st.color || 'black'];
          const lw = {none:0, thin:0.13, normal:0.25, hight:0.5, eleve:1}[st['line-weight'] || 'normal'] || 0.25;
          const fill = st.filling && QCOL[st.filling] !== undefined ? QCOL[st.filling] : null;
          const d = /dash|dot/.test(st['line-style'] || '') ? [1.2, 0.8] : null;
          const base = {c:lw > 0 ? c : null, w:lw, f:fill, d};
          const tag = p.nodeName;
          if (tag === 'line') blk.items.push(Object.assign({t:'p', pts:[R(fa(p, 'x1'), fa(p, 'y1')), R(fa(p, 'x2'), fa(p, 'y2'))]}, base, {f:null}));
          else if (tag === 'rect') { const x = fa(p, 'x'), y = fa(p, 'y'), w = fa(p, 'width'), h = fa(p, 'height'); blk.items.push(Object.assign({t:'p', pts:[R(x, y), R(x + w, y), R(x + w, y + h), R(x, y + h)], close:true}, base)); }
          else if (tag === 'circle') { const dd = fa(p, 'diameter'), q = R(fa(p, 'x') + dd / 2, fa(p, 'y') + dd / 2); blk.items.push(Object.assign({t:'c', x:q[0], y:q[1], r:dd / 2 * K}, base)); }
          else if (tag === 'ellipse' || tag === 'arc') {
            const x = fa(p, 'x'), y = fa(p, 'y'), w = fa(p, 'width'), h = fa(p, 'height'), cx = x + w / 2, cy = y + h / 2;
            const a0 = tag === 'arc' ? fa(p, 'start') : 0, sw = tag === 'arc' ? fa(p, 'angle') : 360;
            const n = Math.max(6, Math.ceil(Math.abs(sw) / 7.5)), pts = [];
            for (let k = 0; k <= n; k++) { const a = -(a0 + sw * k / n) * D2R; pts.push(R(cx + w / 2 * Math.cos(a), cy + h / 2 * Math.sin(a))); }
            const it = IMP.shape({s:pts[0], ops:pts.slice(1).map(q => [0, q[0], q[1]]), closed:tag === 'ellipse'});
            blk.items.push(Object.assign(it, base, tag === 'arc' ? {f:null} : {}));
          } else if (tag === 'polygon') {
            const pts = []; for (let k = 1; k < 500 && p.getAttribute('x' + k) != null; k++) pts.push(R(fa(p, 'x' + k), fa(p, 'y' + k)));
            const closed = p.getAttribute('closed') !== 'false';
            if (pts.length >= 2) blk.items.push(Object.assign({t:'p', pts, close:closed}, base, closed ? {} : {f:null}));
          } else if (tag === 'text') {
            const s = p.getAttribute('text') || ''; if (!s.trim()) return;
            const q = R(fa(p, 'x'), fa(p, 'y')), size = (fa(p, 'size', 9) || 9) * K * 1.1;
            blk.texts.push({s, x:q[0], y:q[1], size, rot:fa(p, 'rotation') + o * 90, bold:false, c:'#000000'});
          } else if (tag === 'terminal') {
            const q = R(fa(p, 'x'), fa(p, 'y')); const dirs = 'nesw'; let di2 = dirs.indexOf(p.getAttribute('orientation') || 's'); if (di2 < 0) di2 = 2;
            blk.terms.push([q[0], q[1], dirs[(di2 + o) % 4]]);
          } else if (tag === 'input' || tag === 'dynamic_text') {
            /* Los textos variables (etiqueta Q1, etc.) se toman del propio elemento del esquema más abajo. */
          }
        });
        /* Textos del elemento en el esquema: etiqueta y demás información */
        const dyn = Array.from(e.getElementsByTagName('dynamic_elementtextitem'));
        dyn.forEach(t => {
          const from = t.getAttribute('text_from') || 'UserText';
          const tn = t.getElementsByTagName('text')[0], inf = t.getElementsByTagName('info_name')[0];
          let s = from === 'ElementInfo' && inf ? (info[inf.textContent] || '') : (tn ? tn.textContent : '');
          if (!s || !s.trim()) return;
          const q = R(fa(t, 'x'), fa(t, 'y') + 10), size = (fa(t, 'font_size', 9) || 9) * K * 1.1;
          blk.attrs.push({s, x:q[0], y:q[1], size, rot:fa(t, 'rotation'), bold:false, c:'#000000'});
        });
        Array.from(e.getElementsByTagName('input')).forEach(t => { const s = t.getAttribute('text') || ''; if (!s.trim()) return; const q = R(fa(t, 'x'), fa(t, 'y')); blk.attrs.push({s, x:q[0], y:q[1], size:9 * K * 1.1, rot:0, bold:false, c:'#000000'}); });
        if (!dyn.length && info.label && !blk.attrs.length) { const b = blk.items.reduce((a, it) => { const q = it.pts ? it.pts : [[it.x, it.y]]; q.forEach(z => { a[0] = Math.max(a[0], z[0]); a[1] = Math.min(a[1], z[1]); }); return a; }, [-Infinity, Infinity]); if (isFinite(b[0])) blk.attrs.push({s:info.label, x:b[0] + 1.5, y:b[1] + 3, size:2.5, rot:0, bold:false, c:'#000000'}); }
        blocks.push(blk);
      } catch (er) {}
    });
    Array.from(dg.getElementsByTagName('conductor')).forEach(cd => {
      try {
        let x = fa(cd, 'x'), y = fa(cd, 'y'); const pts = [[x * K, y * K]];
        kids(cd, 'segment').forEach(sg => { const L = fa(sg, 'length'); if ((sg.getAttribute('orientation') || '') === 'horizontal') x += L; else y += L; pts.push([x * K, y * K]); });
        if (pts.length < 2) return;
        const col = /^#[0-9a-f]{6}$/i.test(cd.getAttribute('color') || '') ? cd.getAttribute('color').toLowerCase() : '#000000';
        items.push({t:'p', pts, close:false, c:col, w:0.25, f:null, d:/dash/i.test(cd.getAttribute('style') || '') ? [1.2, 0.8] : null});
        const num = cd.getAttribute('num');
        if (num && num.trim()) { let bi = 0, bl = 0; for (let k = 0; k + 1 < pts.length; k++) { const l = Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]); if (l > bl) { bl = l; bi = k; } } const m = [(pts[bi][0] + pts[bi + 1][0]) / 2, (pts[bi][1] + pts[bi + 1][1]) / 2]; texts.push({s:num.trim(), x:m[0] + 1, y:m[1] - 1, size:2.2, rot:0, bold:false, c:'#000000'}); }
      } catch (er) {}
    });
    Array.from(dg.getElementsByTagName('shape')).forEach(sh => {
      const t = sh.getAttribute('type') || '', x1 = fa(sh, 'x1') * K, y1 = fa(sh, 'y1') * K, x2 = fa(sh, 'x2') * K, y2 = fa(sh, 'y2') * K;
      if (/line/i.test(t)) items.push({t:'p', pts:[[x1, y1], [x2, y2]], c:'#000000', w:0.25});
      else if (/rect/i.test(t)) items.push({t:'p', pts:[[x1, y1], [x2, y1], [x2, y2], [x1, y2]], close:true, c:'#000000', w:0.25});
    });
    const ins = dg.getElementsByTagName('inputs')[0];
    if (ins && ins.parentNode === dg) Array.from(ins.children).forEach(t => { const s = t.getAttribute('text') || ''; if (s.trim()) texts.push({s, x:fa(t, 'x') * K, y:fa(t, 'y') * K, size:9 * K * 1.1, rot:0, bold:false, c:'#000000'}); });
    if (items.length || blocks.length || texts.length) pages.push({items, texts, blocks, merged:true, notes:{img:0}, title:dg.getAttribute('title') || ('Folio ' + (di + 1))});
  });
  if (!pages.length) return {error:'vacio'};
  return {pages};
};
})();

