/* ---------- Imágenes para el PDF: de «data:image/...;base64» a una imagen del PDF ---------- */
function pdfImage(src){
  const m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(src || ''); if (!m) return null;
  const bin = atob(m[2]), B = i => bin.charCodeAt(i) & 255;
  if (m[1] === 'jpeg') {
    for (let i = 2; i + 9 < bin.length;) {
      if (B(i) !== 0xFF) { i++; continue; }
      const mk = B(i + 1), L = B(i + 2) * 256 + B(i + 3);
      if (mk >= 0xC0 && mk <= 0xCF && mk !== 0xC4 && mk !== 0xC8 && mk !== 0xCC) {
        const h = B(i + 5) * 256 + B(i + 6), w = B(i + 7) * 256 + B(i + 8), nc = B(i + 9);
        if (!w || !h) return null;
        return {w, h, bpc:8, cs:nc === 1 ? '/DeviceGray' : nc === 4 ? '/DeviceCMYK' : '/DeviceRGB', filter:'/DCTDecode', data:bin};
      }
      if (mk === 0xD8 || (mk >= 0xD0 && mk <= 0xD7) || mk === 0x01) i += 2; else i += 2 + L;
    }
    return null;
  }
  if (bin.slice(1, 4) !== 'PNG') return null;
  const U32 = i => ((B(i) << 24) | (B(i + 1) << 16) | (B(i + 2) << 8) | B(i + 3)) >>> 0;
  let i = 8, w = 0, h = 0, bd = 8, ct = 0, il = 0, plte = '', idat = '', trns = false;
  while (i + 8 <= bin.length) {
    const L = U32(i), t = bin.slice(i + 4, i + 8), d = bin.slice(i + 8, i + 8 + L);
    if (t === 'IHDR') { w = U32(i + 8); h = U32(i + 12); bd = B(i + 16); ct = B(i + 17); il = B(i + 20); }
    else if (t === 'PLTE') plte = d; else if (t === 'IDAT') idat += d; else if (t === 'tRNS') trns = true; else if (t === 'IEND') break;
    i += 12 + L;
  }
  if (!w || !h || il || w * h > 25e6) return null;
  const nc = {0:1, 2:3, 3:1, 4:2, 6:4}[ct]; if (!nc) return null;
  if ((ct === 0 || ct === 2 || ct === 3) && bd <= 8 && !(ct !== 3 && bd !== 8 && ct !== 0) && !(ct === 3 && trns)) {
    /* Sin transparencia: los datos comprimidos del PNG valen tal cual para el PDF. */
    const cs = ct === 2 ? '/DeviceRGB' : ct === 0 ? '/DeviceGray' : `[/Indexed /DeviceRGB ${Math.max(0, plte.length / 3 - 1)} <${[...plte].map(c => (c.charCodeAt(0) & 255).toString(16).padStart(2, '0')).join('')}>]`;
    return {w, h, bpc:bd, cs, filter:'/FlateDecode', parms:`<< /Predictor 15 /Colors ${nc} /BitsPerComponent ${bd} /Columns ${w} >>`, data:idat};
  }
  /* Con transparencia (o 16 bits): se descomprime y se separan el color y la transparencia. */
  if (typeof IMP !== 'object' || !IMP.inflate || bd !== 8 || ct === 3) return null;
  const zz = new Uint8Array(idat.length); for (let k = 0; k < idat.length; k++) zz[k] = idat.charCodeAt(k) & 255;
  const raw = IMP.inflate(zz), bpp = nc, rb = w * bpp;
  if (raw.length < h * (rb + 1)) return null;
  const px = new Uint8Array(h * rb); let prev = new Uint8Array(rb);
  for (let y = 0; y < h; y++) {
    const ft = raw[y * (rb + 1)], row = px.subarray(y * rb, (y + 1) * rb);
    for (let x = 0; x < rb; x++) {
      const a = x >= bpp ? row[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0; let v = raw[y * (rb + 1) + 1 + x];
      if (ft === 1) v += a; else if (ft === 2) v += b; else if (ft === 3) v += (a + b) >> 1; else if (ft === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      row[x] = v & 255;
    }
    prev = row;
  }
  const col = nc - 1, cParts = [], aParts = [];
  let cs = '', as = '';
  for (let k = 0, n = w * h; k < n; k++) {
    for (let j = 0; j < col; j++) cs += String.fromCharCode(px[k * nc + j]);
    as += String.fromCharCode(px[k * nc + col]);
    if (cs.length > 60000) { cParts.push(cs); cs = ''; }
    if (as.length > 60000) { aParts.push(as); as = ''; }
  }
  cParts.push(cs); aParts.push(as);
  return {w, h, bpc:8, cs:col === 1 ? '/DeviceGray' : '/DeviceRGB', data:cParts.join(''), smask:aParts.join('')};
}

/* ---------- PDF vectorial (Helvetica estándar, sin librerías) ---------- */
function pdfOf(pagesPrims, W, H, meta){
  const K = 72 / 25.4, SZ = meta && Array.isArray(meta.sizes) ? meta.sizes : null, dims = [];
  let PW = W * K, PH = H * K;
  const n = v => { const r = Math.round(v * 100) / 100; return !isFinite(r) || Object.is(r, -0) ? '0' : String(r); };
  const X = x => n(x * K), Y = y => n(PH - y * K);
  const n3 = v => { const r = Math.round(v * 1000) / 1000; return !isFinite(r) || Object.is(r, -0) ? '0' : String(r); };
  const CAP = {butt:0, round:1, square:2}, JOIN = {miter:0, round:1, bevel:2};
  /* Letras del PDF: normal, negrita, cursiva y negrita cursiva de Helvetica (h), Times (s) y Courier (m). */
  const PFONT = {h:'/F1', hb:'/F2', s:'/F4', sb:'/F5', m:'/F6', mb:'/F7', hi:'/F8', hbi:'/F9', si:'/F10', sbi:'/F11', mi:'/F12', mbi:'/F13'};
  /* Imágenes (logotipos de los planos importados): JPEG tal cual; PNG con sus datos comprimidos tal cual
     o, si lleva transparencia, separando color y transparencia. */
  const imgs = [], imgKey = new Map();
  const addImg = src => {
    if (imgKey.has(src)) return imgKey.get(src);
    let res = null;
    try { res = pdfImage(src); } catch (e) { res = null; }
    const name = res ? '/Im' + (imgs.length + 1) : null;
    if (res) imgs.push(Object.assign(res, {name}));
    imgKey.set(src, name);
    return name;
  };
  /* Color del PDF: #rgb, #rrggbb o rgb(r, g, b); cualquier otro valor sale en negro, nunca rompe el archivo. */
  const NAMED = {black:'000000', white:'ffffff', red:'ff0000', green:'008000', blue:'0000ff', gray:'808080', grey:'808080'};
  const rgb = c => {
    const s = String(c || '#000').trim().toLowerCase();
    let m = /^#?([0-9a-f]{6})$/.exec(s) || /^#?([0-9a-f]{3})$/.exec(s), h = m ? m[1] : NAMED[s] || null;
    if (!h) { const q = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(s); if (q) return [q[1], q[2], q[3]].map(v => n(Math.min(255, +v) / 255)).join(' '); h = '000000'; }
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    return [0, 2, 4].map(i => n3(parseInt(h.slice(i, i + 2), 16) / 255)).join(' ');
  };
  const noPaint = c => !c || /^(none|transparent)$/i.test(String(c).trim());
  const esc = codes => { let s = ''; for (const c of codes) { if (c === 40 || c === 41 || c === 92) s += '\\' + String.fromCharCode(c); else if (c < 32 || c > 126) s += '\\' + c.toString(8).padStart(3, '0'); else s += String.fromCharCode(c); } return s; };
  const bez = (x, y, rx, ry) => { const k = 0.5523; return `${X(x + rx)} ${Y(y)} m ${X(x + rx)} ${Y(y + ry * k)} ${X(x + rx * k)} ${Y(y + ry)} ${X(x)} ${Y(y + ry)} c ${X(x - rx * k)} ${Y(y + ry)} ${X(x - rx)} ${Y(y + ry * k)} ${X(x - rx)} ${Y(y)} c ${X(x - rx)} ${Y(y - ry * k)} ${X(x - rx * k)} ${Y(y - ry)} ${X(x)} ${Y(y - ry)} c ${X(x + rx * k)} ${Y(y - ry)} ${X(x + rx)} ${Y(y - ry * k)} ${X(x + rx)} ${Y(y)} c h`; };
  const arc = (x, y, r, a0, a1) => {
    const segs = Math.max(1, Math.ceil((a1 - a0) / 90)), da = (a1 - a0) / segs * Math.PI / 180;
    let a = a0 * Math.PI / 180, s = `${X(x + r * Math.cos(a))} ${Y(y + r * Math.sin(a))} m`;
    for (let i = 0; i < segs; i++) {
      const b = a + da, k = 4 / 3 * Math.tan(da / 4);
      const p1 = [x + r * (Math.cos(a) - k * Math.sin(a)), y + r * (Math.sin(a) + k * Math.cos(a))];
      const p2 = [x + r * (Math.cos(b) + k * Math.sin(b)), y + r * (Math.sin(b) - k * Math.cos(b))];
      s += ` ${X(p1[0])} ${Y(p1[1])} ${X(p2[0])} ${Y(p2[1])} ${X(x + r * Math.cos(b))} ${Y(y + r * Math.sin(b))} c`;
      a = b;
    }
    return s;
  };
  const contents = pagesPrims.map((prims, pi) => {
    const sz = SZ && SZ[pi] && isFinite(SZ[pi][0]) && isFinite(SZ[pi][1]) ? SZ[pi] : [W, H];
    PW = sz[0] * K; PH = sz[1] * K; dims[pi] = [PW, PH];
    const ops = ['1 J 1 j'];
    for (const p of prims) {
      if (p.t === 'x') {
        const rs = textRuns(p.s); if (!rs.length) continue;
        let w0 = 0; rs.forEach(r => { w0 += runW(r, p.bold, p.ff) * p.size; });
        /* Con ancho fijo (planos importados), el texto se estira o se encoge para ocupar lo mismo que en el original. */
        const hz = p.fw > 0 && w0 > 0 ? Math.max(10, Math.min(1000, p.fw / w0 * 100)) : 100, w = w0 * hz / 100;
        const dx = p.anchor === 'end' ? -w : p.anchor === 'middle' ? -w / 2 : 0, dy = p.base === 'mid' ? p.size * 0.355 : 0;
        const th = (p.rot || 0) * Math.PI / 180, co = Math.cos(th), si = Math.sin(th);
        let ox = p.x + dx * co - dy * si, oy = p.y + dx * si + dy * co;
        let s = 'BT ' + rgb(p.c) + ' rg ' + n(hz) + ' Tz';
        rs.forEach(r => {
          const f = r.sym ? '/F3' : PFONT[(p.ff === 'serif' ? 's' : p.ff === 'mono' ? 'm' : 'h') + (p.bold ? 'b' : '') + (p.it ? 'i' : '')] || '/F1';
          s += ` ${f} ${n(p.size * K)} Tf ${n(co)} ${n(-si)} ${n(si)} ${n(co)} ${X(ox)} ${Y(oy)} Tm (${esc(r.codes)}) Tj`;
          const adv = runW(r, p.bold, p.ff) * p.size * hz / 100; ox += adv * co; oy += adv * si;
        });
        ops.push(s + ' ET');
        continue;
      }
      if (p.t === 'i') {
        const nm = p.m && p.m.length === 6 && p.m.every(isFinite) ? addImg(p.src) : null; if (!nm) continue;
        const [a, b, c, d, e, f] = p.m;
        ops.push(`q ${n3(a * K)} ${n3(-b * K)} ${n3(-c * K)} ${n3(d * K)} ${n3((c + e) * K)} ${n3(PH - (d + f) * K)} cm ${nm} Do Q`);
        continue;
      }
      const stroke = p.w > 0 && !(p.c && noPaint(p.c)), fill = !noPaint(p.fill);
      if (!stroke && !fill) continue;
      let g = '';
      if (stroke) g += `${n(p.w * K)} w ${rgb(p.c)} RG ${p.dash ? '[' + p.dash.map(v => n(v * K)).join(' ') + '] ' + n((p.dp || 0) * K) + ' d' : '[] 0 d'} ${CAP[p.cap] != null ? CAP[p.cap] : 1} J ${JOIN[p.join] != null ? JOIN[p.join] : 1} j ${p.join === 'miter' ? n(p.ml || 10) + ' M ' : ''}`;
      if (fill) g += `${rgb(p.fill)} rg `;
      let path = '';
      if (p.t === 'p') path = p.pts.map((q, i) => `${X(q[0])} ${Y(q[1])} ${i ? 'l' : 'm'}`).join(' ') + (p.close ? ' h' : '');
      else if (p.t === 'q') path = p.subs.map(sb => sb.pts.map((q, i) => `${X(q[0])} ${Y(q[1])} ${i ? 'l' : 'm'}`).join(' ') + (sb.close ? ' h' : '')).join(' ');
      else if (p.t === 'c') path = bez(p.x, p.y, p.r, p.r);
      else if (p.t === 'e') path = bez(p.x, p.y, p.rx, p.ry);
      else if (p.t === 'a') path = arc(p.x, p.y, p.r, p.a0, p.a1) + (fill ? ' h' : '');
      const op = (stroke && fill ? 'B' : fill ? 'f' : 'S') + (fill && p.rule === 'evenodd' ? '*' : '');
      ops.push(g + path + ' ' + op);
    }
    return ops.join('\n');
  });
  const parts = []; let len = 0; const offs = [];
  const enc = s => { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255; return b; };
  const push = s => { const b = enc(s); parts.push(b); len += b.length; };
  const obj = (k, body) => { offs[k] = len; push(`${k} 0 obj\n${body}\nendobj\n`); };
  const str = s => { let o = ''; for (const ch of String(s || '')) { const c = ch.codePointAt(0); if (c === 40 || c === 41 || c === 92) o += '\\' + ch; else if (c >= 32 && c < 127) o += ch; else if (c >= 160 && c <= 255) o += '\\' + c.toString(8).padStart(3, '0'); else o += '?'; } return '(' + o + ')'; };
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const np = contents.length, first = 16, info = first + np * 2;
  /* El esquema de la app va dentro del PDF (sin que se vea): al abrir ese PDF en la app sale editable tal cual. */
  let bin = '';
  if (meta && meta.data) { try { const u8 = new TextEncoder().encode(meta.data); for (let i = 0; i < u8.length; i += 8192) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); } catch (e) { bin = ''; } }
  obj(1, `<< /Type /Catalog /Pages 2 0 R${bin ? ` /UnifilarData ${info + 1} 0 R` : ''} >>`);
  obj(2, `<< /Type /Pages /Kids [${contents.map((_, i) => `${first + i * 2} 0 R`).join(' ')}] /Count ${np} >>`);
  obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  obj(5, '<< /Type /Font /Subtype /Type1 /BaseFont /Symbol >>');
  obj(6, '<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>');
  obj(7, '<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>');
  obj(8, '<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>');
  obj(9, '<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>');
  ['Helvetica-Oblique', 'Helvetica-BoldOblique', 'Times-Italic', 'Times-BoldItalic', 'Courier-Oblique', 'Courier-BoldOblique'].forEach((f, i) => obj(10 + i, `<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`));
  /* Números de las imágenes (después de la información y de los datos del esquema) */
  let nextObj = info + (bin ? 2 : 1);
  imgs.forEach(im => { im.num = nextObj++; if (im.smask) im.snum = nextObj++; });
  const xres = imgs.length ? ` /XObject << ${imgs.map(im => `${im.name} ${im.num} 0 R`).join(' ')} >>` : '';
  contents.forEach((c, i) => {
    obj(first + i * 2, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(dims[i][0])} ${n(dims[i][1])}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R /F5 7 0 R /F6 8 0 R /F7 9 0 R /F8 10 0 R /F9 11 0 R /F10 12 0 R /F11 13 0 R /F12 14 0 R /F13 15 0 R >>${xres} >> /Contents ${first + i * 2 + 1} 0 R >>`);
    obj(first + i * 2 + 1, `<< /Length ${c.length} >>\nstream\n${c}\nendstream`);
  });
  const d = new Date(), p2 = v => String(v).padStart(2, '0');
  obj(info, `<< /Producer (Esquemas unifilares) /Title ${str(meta && meta.title)} /CreationDate (D:${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}) >>`);
  if (bin) obj(info + 1, `<< /Type /UnifilarData /Length ${bin.length} >>\nstream\n${bin}\nendstream`);
  imgs.forEach(im => {
    if (im.smask) obj(im.snum, `<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceGray /BitsPerComponent 8 /Length ${im.smask.length} >>\nstream\n${im.smask}\nendstream`);
    obj(im.num, `<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace ${im.cs} /BitsPerComponent ${im.bpc}${im.filter ? ' /Filter ' + im.filter : ''}${im.parms ? ' /DecodeParms ' + im.parms : ''}${im.smask ? ` /SMask ${im.snum} 0 R` : ''} /Length ${im.data.length} >>\nstream\n${im.data}\nendstream`);
  });
  const last = nextObj - 1;
  const xref = len;
  let x = `xref\n0 ${last + 1}\n0000000000 65535 f \n`;
  for (let k = 1; k <= last; k++) x += String(offs[k]).padStart(10, '0') + ' 00000 n \n';
  push(x + `trailer\n<< /Size ${last + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, {type:'application/pdf'});
}

