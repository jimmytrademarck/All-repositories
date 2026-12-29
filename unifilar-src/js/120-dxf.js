/* ======================= DXF ======================= */
const ACI = (() => {
  const t = ['#000000', '#ff0000', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#ff00ff', '#000000', '#808080', '#c0c0c0'];
  const hsv = (h, s, v) => { const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return '#' + [f(5), f(3), f(1)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join(''); };
  for (let i = 10; i < 250; i++) { const h = Math.floor((i - 10) / 10) * 15, v = (i - 10) % 10, lv = [1, 0.8, 0.6, 0.5, 0.3][v >> 1]; t[i] = hsv(h, v & 1 ? 0.5 : 1, lv); }
  [0.2, 0.31, 0.41, 0.51, 0.75, 0.9].forEach((g, i) => { const x = Math.round(g * 255).toString(16).padStart(2, '0'); t[250 + i] = '#' + x + x + x; });
  return t;
})();
function mtextClean(s){
  let bold = false;
  s = String(s || '');
  s = s.replace(/\\U\+([0-9A-Fa-f]{4})/g, (m, h) => String.fromCharCode(parseInt(h, 16)));
  s = s.replace(/\\f[^;]*\|b1[^;]*;/gi, () => { bold = true; return ''; });
  s = s.replace(/\\[fFHWQTACp][^;\\]*;/g, '');
  s = s.replace(/\\S([^;^#\/]*)[\^#\/]([^;]*);/g, '$1/$2');
  s = s.replace(/\\[LlOoKk]/g, '').replace(/\\~/g, ' ').replace(/\\P/g, '\n').replace(/\\N/g, '\n').replace(/\\X/g, '\n');
  s = s.replace(/\\\\/g, '\u0001').replace(/\\\{/g, '\u0002').replace(/\\\}/g, '\u0003').replace(/[{}]/g, '').replace(/\u0001/g, '\\').replace(/\u0002/g, '{').replace(/\u0003/g, '}');
  return {s:pct(s), bold};
}
const pct = s => String(s || '').replace(/%%[cC]/g, 'Ø').replace(/%%[dD]/g, '°').replace(/%%[pP]/g, '±').replace(/%%%/g, '%').replace(/%%[uUoOkK]/g, '').replace(/\\U\+([0-9A-Fa-f]{4})/g, (m, h) => String.fromCharCode(parseInt(h, 16)));

IMP.dxf = function(txt){
  if (/^AutoCAD Binary DXF/.test(txt)) return {error:'dxfbin'};
  const L = txt.split(/\r\n|\r|\n/);
  const codes = [], vals = [];
  for (let i = 0; i + 1 < L.length; i += 2) { const c = parseInt(L[i], 10); if (!isFinite(c)) { i--; continue; } codes.push(c); vals.push(L[i + 1]); }
  const N = codes.length;
  const H = {}, layers = {}, ltypes = {}, blocks = {};
  let ents = [], i = 0;
  /* Lee una entidad: sus pares (código, valor) hasta el siguiente 0. */
  const readEnt = () => { const e = {type:vals[i].trim(), g:[]}; i++; while (i < N && codes[i] !== 0) { e.g.push([codes[i], vals[i]]); i++; } return e; };
  while (i < N) {
    if (codes[i] === 0 && vals[i].trim() === 'SECTION') {
      i++; const name = i < N && codes[i] === 2 ? vals[i].trim() : ''; i++;
      if (name === 'HEADER') {
        let v = null;
        while (i < N && !(codes[i] === 0 && vals[i].trim() === 'ENDSEC')) { if (codes[i] === 9) { v = vals[i].trim(); H[v] = {}; } else if (v) H[v][codes[i]] = vals[i].trim(); i++; }
      } else if (name === 'TABLES') {
        while (i < N && !(codes[i] === 0 && vals[i].trim() === 'ENDSEC')) {
          if (codes[i] === 0 && (vals[i].trim() === 'LAYER' || vals[i].trim() === 'LTYPE')) {
            const e = readEnt(), get = c => { const q = e.g.find(x => x[0] === c); return q ? q[1].trim() : null; };
            const nm = get(2); if (!nm) continue;
            if (e.type === 'LAYER') layers[nm.toUpperCase()] = {col:parseInt(get(62) || '7', 10), flags:parseInt(get(70) || '0', 10), lt:(get(6) || 'CONTINUOUS').toUpperCase(), lw:parseInt(get(370) || '-3', 10), tc:get(420)};
            else ltypes[nm.toUpperCase()] = e.g.filter(x => x[0] === 49).map(x => Math.abs(fnum(x[1])));
          } else i++;
        }
      } else if (name === 'BLOCKS') {
        let cur = null;
        while (i < N && !(codes[i] === 0 && vals[i].trim() === 'ENDSEC')) {
          if (codes[i] !== 0) { i++; continue; }
          const e = readEnt();
          if (e.type === 'BLOCK') { const get = c => { const q = e.g.find(x => x[0] === c); return q ? q[1].trim() : null; }; cur = {name:get(2) || '', base:[fnum(get(10)), fnum(get(20))], ents:[], flags:parseInt(get(70) || '0', 10)}; blocks[cur.name.toUpperCase()] = cur; }
          else if (e.type === 'ENDBLK') cur = null;
          else if (cur) cur.ents.push(e);
        }
      } else if (name === 'ENTITIES') {
        while (i < N && !(codes[i] === 0 && vals[i].trim() === 'ENDSEC')) { if (codes[i] === 0) ents.push(readEnt()); else i++; }
      } else {
        while (i < N && !(codes[i] === 0 && vals[i].trim() === 'ENDSEC')) i++;
      }
    }
    i++;
  }
  const unitsF = {0:1, 1:25.4, 2:304.8, 4:1, 5:10, 6:1000, 14:100, 8:0.0000254, 9:0.0254, 10:914.4};
  const U = unitsF[parseInt((H.$INSUNITS || {})[70] || '0', 10)] || 1;
  const LTS = fnum((H.$LTSCALE || {})[40]) || 1;
  /* Espacio modelo; si está vacío, el espacio papel */
  const ms = ents.filter(e => !e.g.some(x => x[0] === 67 && x[1].trim() === '1'));
  if (ms.length) ents = ms;
  const items = [], texts = [], outBlocks = [], notes = {img:0, cut:false};
  const OUT = [U, 0, 0, -U, 0, 0];
  const layerOf = n => layers[String(n || '0').toUpperCase()] || {col:7, flags:0, lt:'CONTINUOUS', lw:-3};
  const tcHex = v => { const n = parseInt(v, 10); return isFinite(n) ? '#' + (n & 0xffffff).toString(16).padStart(6, '0') : null; };
  /* Color, grosor y tipo de línea de cada entidad (con «por capa» y «por bloque») */
  function styleOf(e, par){
    const get = c => { const q = e.g.find(x => x[0] === c); return q ? q[1].trim() : null; };
    const lyName = get(8) || '0', ly = layerOf(lyName);
    let col = get(62) != null ? parseInt(get(62), 10) : 256, hex = tcHex(get(420));
    if (!hex) {
      if (col === 0 && par) hex = par.c;
      else if (col === 256 || col == null || isNaN(col)) hex = lyName === '0' && par ? par.c : (tcHex(ly.tc) || ACI[Math.abs(ly.col) % 256] || '#000000');
      else hex = ACI[Math.abs(col) % 256] || '#000000';
    }
    let lw = get(370) != null ? parseInt(get(370), 10) : -1;
    if (lw === -1) lw = lyName === '0' && par ? par.lw100 : ly.lw;
    if (lw === -2) lw = par ? par.lw100 : -3;
    let lt = (get(6) || 'BYLAYER').toUpperCase();
    if (lt === 'BYLAYER') lt = lyName === '0' && par ? par.lt : ly.lt;
    if (lt === 'BYBLOCK') lt = par ? par.lt : 'CONTINUOUS';
    const pat = ltypes[lt], ls = (fnum(get(48)) || 1) * LTS;
    const dash = pat && pat.length >= 2 && pat.some(v => v > 0) ? pat.map(v => Math.max(0.2, v * ls * U)) : (lt !== 'CONTINUOUS' && /DASH|HIDDEN|CENTER|PHANTOM|DOT|BORDER|DIVIDE/.test(lt) ? [1.6, 1] : null);
    const off = ly.col < 0 || (ly.flags & 1);
    return {c:hex, lw100:lw, w:lw > 0 ? lw / 100 : 0.25, d:dash, lt, off};
  }
  let budget = 0, dseq = 0;
  function emitEnt(e, M, par, sink, depth){
    if (++budget > 400000) { notes.cut = true; return; }
    const get = c => { const q = e.g.find(x => x[0] === c); return q ? q[1] : null; };
    const num = (c, d) => { const v = get(c); return v == null ? (d || 0) : fnum(v); };
    const st = styleOf(e, par);
    if (st.off && depth === 0) return;
    const P = (x, y) => ap(M, x, y);
    const base = {c:st.c, w:st.w, d:st.d, cap:'round', join:'round', o:dseq++};
    const S = sc(M);
    const pushP = (pts, close, fill) => { if (pts.length >= 2) sink.items.push(Object.assign({t:'p', pts:pts.map(q => P(q[0], q[1])), close:!!close}, base, fill ? {f:st.c, c:null, w:0} : {})); };
    switch (e.type) {
      case 'LINE': pushP([[num(10), num(20)], [num(11), num(21)]]); break;
      case 'LWPOLYLINE': {
        const v = []; let cur = null;
        e.g.forEach(([c, x]) => { if (c === 10) { cur = {x:fnum(x), y:0, b:0}; v.push(cur); } else if (c === 20 && cur) cur.y = fnum(x); else if (c === 42 && cur) cur.b = fnum(x); });
        if (!v.length) break;
        const closed = (parseInt(get(70) || '0', 10) & 1) === 1, pts = [];
        v.forEach((p, k) => { if (!k) pts.push([p.x, p.y]); else { const a = v[k - 1]; if (a.b) bulgePts([a.x, a.y], [p.x, p.y], a.b, pts); else pts.push([p.x, p.y]); } });
        if (closed && v.length > 1 && v[v.length - 1].b) bulgePts([v[v.length - 1].x, v[v.length - 1].y], [v[0].x, v[0].y], v[v.length - 1].b, pts);
        const cw = num(43); if (cw > 0) base.w = cw * U * S;
        pushP(pts, closed && !v[v.length - 1].b, false); break;
      }
      case 'POLYLINE': {
        const fl = parseInt(get(70) || '0', 10); if (fl & 80) break;
        const v = (e.verts || []).map(q => ({x:q.x, y:q.y, b:q.b})), pts = [];
        v.forEach((p, k) => { if (!k) pts.push([p.x, p.y]); else { const a = v[k - 1]; if (a.b) bulgePts([a.x, a.y], [p.x, p.y], a.b, pts); else pts.push([p.x, p.y]); } });
        if ((fl & 1) && v.length > 1 && v[v.length - 1].b) bulgePts([v[v.length - 1].x, v[v.length - 1].y], [v[0].x, v[0].y], v[v.length - 1].b, pts);
        pushP(pts, (fl & 1) && !(v.length && v[v.length - 1].b), false); break;
      }
      case 'CIRCLE': {
        const c = [num(10), num(20)], r = num(40); if (!(r > 0)) break;
        if (similar(M)) { const q = P(c[0], c[1]); sink.items.push(Object.assign({t:'c', x:q[0], y:q[1], r:r * S}, base)); }
        else { const pts = []; for (let k = 0; k <= 48; k++) { const t = k / 48 * 2 * Math.PI; pts.push([c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)]); } pushP(pts, true); }
        break;
      }
      case 'ARC': {
        const c = [num(10), num(20)], r = num(40); if (!(r > 0)) break;
        let a0 = num(50), a1 = num(51); if (!isFinite(a0) || !isFinite(a1) || Math.abs(a0) > 1e6 || Math.abs(a1) > 1e6) break; a1 = a0 + ((((a1 - a0) % 360) + 360) % 360 || 360);
        const pt = a => [c[0] + r * Math.cos(a * D2R), c[1] + r * Math.sin(a * D2R)];
        if (similar(M)) { const cc = P(c[0], c[1]); sink.items.push(Object.assign(arcOut(cc, r * S, P(...pt(a0)), P(...pt((a0 + a1) / 2)), P(...pt(a1))), base)); }
        else { const pts = []; const n = Math.max(4, Math.ceil((a1 - a0) / 7.5)); for (let k = 0; k <= n; k++) pts.push(pt(a0 + (a1 - a0) * k / n)); pushP(pts, false); }
        break;
      }
      case 'ELLIPSE': {
        const c = [num(10), num(20)], mx = num(11), my = num(21), ra = num(40) || 1;
        let t0 = num(41), t1 = get(42) == null ? 2 * Math.PI : num(42); if (Math.abs(t0) > 1e6 || Math.abs(t1) > 1e6) break; t1 = t0 + ((((t1 - t0) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) || 2 * Math.PI);
        const pts = [], n = Math.max(8, Math.ceil((t1 - t0) / (Math.PI / 24)));
        for (let k = 0; k <= n; k++) { const t = t0 + (t1 - t0) * k / n, ct = Math.cos(t), stt = Math.sin(t); pts.push([c[0] + mx * ct - my * ra * stt, c[1] + my * ct + mx * ra * stt]); }
        const full = Math.abs(t1 - t0 - 2 * Math.PI) < 1e-3;
        const it = IMP.shape({s:P(pts[0][0], pts[0][1]), ops:pts.slice(1).map(q => [0, ...P(q[0], q[1])]), closed:full});
        sink.items.push(Object.assign(it, base)); break;
      }
      case 'SPLINE': {
        const deg = parseInt(get(71) || '3', 10), knots = e.g.filter(x => x[0] === 40).map(x => fnum(x[1]));
        const cp = [], fp = []; let curC = null, curF = null;
        e.g.forEach(([c, x]) => { if (c === 10) { curC = [fnum(x), 0]; cp.push(curC); } else if (c === 20 && curC) curC[1] = fnum(x); else if (c === 11) { curF = [fnum(x), 0]; fp.push(curF); } else if (c === 21 && curF) curF[1] = fnum(x); });
        let pts = [];
        if (cp.length > deg && knots.length === cp.length + deg + 1) {
          const lo = knots[deg], hi = knots[cp.length], n = Math.min(400, cp.length * 8);
          for (let k = 0; k <= n; k++) {
            const t = Math.min(hi - 1e-9, lo + (hi - lo) * k / n);
            let s = deg; while (s < cp.length - 1 && t >= knots[s + 1]) s++;
            const d = []; for (let j = 0; j <= deg; j++) d.push(cp[s - deg + j].slice());
            for (let r = 1; r <= deg; r++) for (let j = deg; j >= r; j--) { const ii = s - deg + j, den = knots[ii + deg - r + 1] - knots[ii], al = den ? (t - knots[ii]) / den : 0; d[j] = [(1 - al) * d[j - 1][0] + al * d[j][0], (1 - al) * d[j - 1][1] + al * d[j][1]]; }
            pts.push(d[deg]);
          }
        } else pts = fp.length ? fp : cp;
        pushP(pts, (parseInt(get(70) || '0', 10) & 1) === 1); break;
      }
      case 'SOLID': case 'TRACE': case '3DFACE': {
        const q = [[num(10), num(20)], [num(11), num(21)], [num(13), num(23)], [num(12), num(22)]];
        pushP(q, true, e.type !== '3DFACE'); break;
      }
      case 'LEADER': { const pts = []; let cur = null; e.g.forEach(([c, x]) => { if (c === 10) { cur = [fnum(x), 0]; pts.push(cur); } else if (c === 20 && cur) cur[1] = fnum(x); }); pushP(pts, false); break; }
      case 'HATCH': {
        if (get(70) == null || parseInt(get(70), 10) !== 1) break;
        const g = e.g; let k = g.findIndex(x => x[0] === 91); if (k < 0) break;
        const np = Math.min(parseInt(g[k][1], 10) || 0, 1000); k++;
        for (let pth = 0; pth < np && k < g.length; pth++) {
          while (k < g.length && g[k][0] !== 92) k++;
          if (k >= g.length) break;
          const flags = parseInt(g[k][1], 10); k++;
          const pts = [];
          if (flags & 2) {
            let hasB = false, nv = 0;
            while (k < g.length && g[k][0] !== 93) { if (g[k][0] === 72) hasB = g[k][1].trim() === '1'; k++; }
            nv = Math.min(parseInt((g[k] || [0, '0'])[1], 10) || 0, g.length); k++;
            const v = [];
            for (let j = 0; j < nv && k < g.length; j++) { const p = {x:0, y:0, b:0}; if (g[k][0] === 10) { p.x = fnum(g[k][1]); k++; } if (k < g.length && g[k][0] === 20) { p.y = fnum(g[k][1]); k++; } if (hasB && k < g.length && g[k][0] === 42) { p.b = fnum(g[k][1]); k++; } v.push(p); }
            v.forEach((p, j) => { if (!j) pts.push([p.x, p.y]); else { const a = v[j - 1]; if (a.b) bulgePts([a.x, a.y], [p.x, p.y], a.b, pts); else pts.push([p.x, p.y]); } });
          } else {
            while (k < g.length && g[k][0] !== 93) k++;
            const ne = Math.min(parseInt((g[k] || [0, '0'])[1], 10) || 0, g.length); k++;
            for (let j = 0; j < ne && k < g.length; j++) {
              while (k < g.length && g[k][0] !== 72) k++;
              const et = parseInt((g[k] || [0, '0'])[1], 10); k++;
              const rd = c => { while (k < g.length && g[k][0] !== c && g[k][0] !== 72 && g[k][0] !== 97) k++; if (k < g.length && g[k][0] === c) return fnum(g[k++][1]); return 0; };
              if (et === 1) { const x1 = rd(10), y1 = rd(20), x2 = rd(11), y2 = rd(21); if (!pts.length) pts.push([x1, y1]); pts.push([x2, y2]); }
              else if (et === 2) { const cx = rd(10), cy = rd(20), r = rd(40); const a0 = rd(50); let a1 = rd(51); const sg = rd(73) ? 1 : -1; if (Math.abs(a0) > 1e6 || Math.abs(a1) > 1e6) break; a1 = a0 + ((((a1 - a0) % 360) + 360) % 360 || 360); const n = Math.max(4, Math.ceil((a1 - a0) / 10)); for (let m = 0; m <= n; m++) { const a = sg * (a0 + (a1 - a0) * m / n) * D2R; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } }
              else break;
            }
          }
          if (pts.length > 2) pushP(pts, true, true);
        }
        break;
      }
      case 'TEXT': case 'ATTRIB': {
        if (e.type === 'ATTRIB' && (parseInt(get(70) || '0', 10) & 1)) break;
        const s = pct(get(1)); if (!s.trim()) break;
        const h = num(40) || 2.5, rot = num(50), xs = num(41) || 1, ha = parseInt(get(72) || '0', 10), va = parseInt(get(74) || get(73) || '0', 10);
        const size = h * 1.38;
        const p1 = [num(10), num(20)], p2 = get(11) != null ? [num(11), num(21)] : p1;
        const u = [Math.cos(rot * D2R), Math.sin(rot * D2R)], up = [-u[1], u[0]];
        const w = textW(s, size, false) * xs;
        let base0 = (ha || va) ? p2 : p1;
        let dx = 0, dy = 0;
        if (ha === 1 || ha === 4) dx = -w / 2; else if (ha === 2) dx = -w;
        if (ha === 3 || ha === 5) { base0 = p1; dx = 0; }
        if (ha === 4 || va === 2) dy = -h / 2; else if (va === 3) dy = -h; else if (va === 1) dy = h * 0.2;
        const bp = [base0[0] + u[0] * dx + up[0] * dy, base0[1] + u[1] * dx + up[1] * dy];
        pushText(sink, s, bp, u, up, size, w, false, st.c, M, e.type === 'ATTRIB');
        break;
      }
      case 'MTEXT': {
        let raw = e.g.filter(x => x[0] === 3).map(x => x[1]).join('') + (get(1) || '');
        const cl = mtextClean(raw); if (!cl.s.trim()) break;
        const h = num(40) || 2.5, size = h * 1.38, att = parseInt(get(71) || '1', 10), lsf = num(44) || 1;
        let u = get(11) != null ? [num(11), num(21)] : [Math.cos(num(50)), Math.sin(num(50))];
        const ul = Math.hypot(u[0], u[1]) || 1; u = [u[0] / ul, u[1] / ul];
        const up = [-u[1], u[0]], ins = [num(10), num(20)];
        const lines = cl.s.split('\n'), n = lines.length, ls = h * 5 / 3 * lsf, blockH = h + (n - 1) * ls;
        const row = Math.floor((att - 1) / 3), col = (att - 1) % 3;
        lines.forEach((ln, k) => {
          if (!ln.trim()) return;
          const w = textW(ln, size, cl.bold);
          const dx = col === 1 ? -w / 2 : col === 2 ? -w : 0;
          let dy = -h - k * ls; if (row === 1) dy += blockH / 2; else if (row === 2) dy += blockH;
          pushText(sink, ln, [ins[0] + u[0] * dx + up[0] * dy, ins[1] + u[1] * dx + up[1] * dy], u, up, size, w, cl.bold, st.c, M, false);
        });
        break;
      }
      case 'INSERT': {
        const bn = (get(2) || '').trim(), bl = blocks[bn.toUpperCase()];
        if (!bl || depth > 8) break;
        const ins = [num(10), num(20)], sx = get(41) == null ? 1 : num(41), sy = get(42) == null ? 1 : num(42), r = num(50) * D2R;
        const cols = Math.max(1, Math.min(50, parseInt(get(70) || '1', 10) || 1)), rows = Math.max(1, Math.min(50, parseInt(get(71) || '1', 10) || 1)), cs = num(44), rs = num(45);
        const parSt = {c:st.c, lw100:st.lw100, lt:st.lt};
        for (let ci = 0; ci < cols; ci++) for (let ri = 0; ri < rows; ri++) {
          const off = [ci * cs, ri * rs];
          let Mb = [1, 0, 0, 1, -bl.base[0], -bl.base[1]];
          Mb = mul(Mb, [sx, 0, 0, sy, 0, 0]);
          Mb = mul(Mb, [1, 0, 0, 1, off[0], off[1]]);
          Mb = mul(Mb, [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]);
          Mb = mul(Mb, [1, 0, 0, 1, ins[0], ins[1]]);
          const M2 = mul(Mb, M);
          const tgt = depth === 0 && !/^\*[DdTtXx]/.test(bn) ? {name:bn, items:[], texts:[], attrs:[]} : sink;
          bl.ents.forEach(be => { if (be.type === 'ATTDEF') return; try { emitEnt(be, M2, parSt, tgt, depth + 1); } catch (er) {} });
          (e.attribs || []).forEach(a => { try { emitEnt(a, M, parSt, tgt === sink ? sink : {items:tgt.items, texts:tgt.attrs, blocks:null}, depth + 1); } catch (er) {} });
          if (tgt !== sink) { if (tgt.items.length || tgt.texts.length || tgt.attrs.length) outBlocks.push(tgt); }
        }
        break;
      }
      case 'DIMENSION': {
        const bn = (get(2) || '').trim(), bl = blocks[bn.toUpperCase()];
        if (bl && depth < 8) bl.ents.forEach(be => { try { emitEnt(be, M, {c:st.c, lw100:st.lw100, lt:st.lt}, sink, depth + 1); } catch (er) {} });
        break;
      }
      case 'IMAGE': notes.img++; break;
      default: break;
    }
  }
  function pushText(sink, s, bp, u, up, size, w, bold, c, M, attr){
    const p = ap(M, bp[0], bp[1]), vu = lin(M, u[0], u[1]), vup = lin(M, up[0], up[1]);
    const ku = Math.hypot(vu[0], vu[1]) || 1, kup = Math.hypot(vup[0], vup[1]) || 1;
    sink.texts.push({s:s.replace(/\s+$/, ''), x:p[0], y:p[1], size:size * kup, rot:Math.atan2(vu[1], vu[0]) / D2R, bold, c:c === '#000000' || !c ? '#000000' : c, w:w * ku, o:dseq++});
  }
  /* POLYLINE con sus VERTEX, e INSERT con sus ATTRIB, se juntan antes de dibujar */
  const group = list => {
    const out = [];
    for (let k = 0; k < list.length; k++) {
      const e = list[k];
      if (e.type === 'POLYLINE') {
        e.verts = [];
        while (k + 1 < list.length && list[k + 1].type === 'VERTEX') { k++; const v = list[k], gv = c => { const q = v.g.find(x => x[0] === c); return q ? fnum(q[1]) : 0; }; if (!(parseInt((v.g.find(x => x[0] === 70) || [0, '0'])[1], 10) & 16)) e.verts.push({x:gv(10), y:gv(20), b:gv(42)}); }
        if (k + 1 < list.length && list[k + 1].type === 'SEQEND') k++;
      } else if (e.type === 'INSERT') {
        e.attribs = [];
        while (k + 1 < list.length && list[k + 1].type === 'ATTRIB') { k++; e.attribs.push(list[k]); }
        if (k + 1 < list.length && list[k + 1].type === 'SEQEND') k++;
      }
      out.push(e);
    }
    return out;
  };
  Object.keys(blocks).forEach(k => { blocks[k].ents = group(blocks[k].ents); });
  ents = group(ents);
  const sink = {items, texts};
  let n = 0;
  for (const e of ents) { if (++n > 300000 || items.length > 200000) { notes.cut = true; break; } try { emitEnt(e, OUT, null, sink, 0); } catch (er) {} }
  return {items, texts, blocks:outBlocks, merged:true, notes};
};

/* Medida en píxeles de una imagen PNG o JPEG metida en «data:» (sin pintarla). */
function imgSize(src){
  try {
    const b64 = src.slice(src.indexOf(',') + 1), head = atob(b64.slice(0, 40000).replace(/[^A-Za-z0-9+/]/g, '').slice(0, 40000 - 40000 % 4));
    const B = i => head.charCodeAt(i) & 255;
    if (head.slice(1, 4) === 'PNG') { const w = (B(16) << 24 | B(17) << 16 | B(18) << 8 | B(19)) >>> 0, h = (B(20) << 24 | B(21) << 16 | B(22) << 8 | B(23)) >>> 0; return w && h ? [w, h] : null; }
    for (let i = 2; i + 9 < head.length;) {
      if (B(i) !== 0xFF) { i++; continue; }
      const mk = B(i + 1), L = B(i + 2) * 256 + B(i + 3);
      if (mk >= 0xC0 && mk <= 0xCF && mk !== 0xC4 && mk !== 0xC8 && mk !== 0xCC) { const h = B(i + 5) * 256 + B(i + 6), w = B(i + 7) * 256 + B(i + 8); return w && h ? [w, h] : null; }
      i += mk === 0xD8 || (mk >= 0xD0 && mk <= 0xD7) ? 2 : 2 + L;
    }
  } catch (e) {}
  return null;
}
