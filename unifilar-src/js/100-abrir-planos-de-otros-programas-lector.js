/* ===================== Abrir planos de otros programas: lector de PDF =====================
   Lee el PDF aquí mismo, sin internet ni librerías: saca sus líneas, círculos, arcos, rellenos y textos
   en mm (y hacia abajo, como la hoja de la app). Luego imp_conv.js los convierte en un esquema editable.
   Si algo del archivo está roto, se salta esa parte y se sigue con lo demás. */
const IMP = {};
(function(){
"use strict";
const MMPT = 25.4 / 72;

/* ---------- Descompresión «Flate» (zlib), por si el PDF va comprimido (casi todos) ---------- */
const inflate = (() => {
  const LB = [3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
  const LE = [0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
  const DB = [1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
  const DE = [0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
  const CO = [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
  const table = (len, n) => {
    const cnt = new Uint16Array(16), off = new Uint16Array(16), sym = new Uint16Array(n);
    for (let i = 0; i < n; i++) cnt[len[i]]++;
    cnt[0] = 0;
    for (let i = 1; i < 16; i++) off[i] = off[i - 1] + cnt[i - 1];
    for (let i = 0; i < n; i++) if (len[i]) sym[off[len[i]]++] = i;
    return {cnt, sym};
  };
  let FL = null, FD = null;
  const LIMIT = 1 << 27;
  return function(src, start){
    let pos = start || 0, bb = 0, bc = 0, op = 0;
    let out = new Uint8Array(Math.min(Math.max(4096, (src.length - pos) * 4), 1 << 24));
    const grow = n => {
      if (op + n <= out.length) return;
      if (op + n > LIMIT) throw 0;
      let L = out.length * 2; while (L < op + n) L *= 2;
      const o = new Uint8Array(Math.min(L, LIMIT)); o.set(out.subarray(0, op)); out = o;
    };
    const bits = n => { while (bc < n) { if (pos >= src.length) throw 0; bb |= src[pos++] << bc; bc += 8; } const v = bb & ((1 << n) - 1); bb >>>= n; bc -= n; return v; };
    const dec = t => { let code = 0, first = 0, idx = 0; for (let l = 1; l < 16; l++) { code |= bits(1); const c = t.cnt[l]; if (code - c < first) return t.sym[idx + code - first]; idx += c; first = (first + c) << 1; code <<= 1; } throw 0; };
    try {
      let last;
      do {
        last = bits(1); const type = bits(2);
        if (type === 0) {
          bb = 0; bc = 0;
          if (pos + 4 > src.length) throw 0;
          const len = src[pos] | (src[pos + 1] << 8); pos += 4;
          const m = Math.min(len, src.length - pos);
          grow(m); out.set(src.subarray(pos, pos + m), op); op += m; pos += m;
          if (m < len) throw 0;
        } else if (type === 1 || type === 2) {
          let lt, dt;
          if (type === 1) {
            if (!FL) { const l = new Uint8Array(288); l.fill(8, 0, 144); l.fill(9, 144, 256); l.fill(7, 256, 280); l.fill(8, 280, 288); FL = table(l, 288); FD = table(new Uint8Array(30).fill(5), 30); }
            lt = FL; dt = FD;
          } else {
            const hl = bits(5) + 257, hd = bits(5) + 1, hc = bits(4) + 4;
            const cl = new Uint8Array(19); for (let i = 0; i < hc; i++) cl[CO[i]] = bits(3);
            const ct = table(cl, 19), ll = new Uint8Array(hl + hd);
            for (let i = 0; i < hl + hd;) {
              const s = dec(ct);
              if (s < 16) { ll[i++] = s; continue; }
              let rep, v = 0;
              if (s === 16) { if (!i) throw 0; v = ll[i - 1]; rep = 3 + bits(2); }
              else if (s === 17) rep = 3 + bits(3); else rep = 11 + bits(7);
              if (i + rep > hl + hd) throw 0;
              while (rep--) ll[i++] = v;
            }
            lt = table(ll.subarray(0, hl), hl); dt = table(ll.subarray(hl), hd);
          }
          for (;;) {
            const s = dec(lt);
            if (s < 256) { grow(1); out[op++] = s; }
            else if (s === 256) break;
            else {
              const i = s - 257; if (i >= 29) throw 0;
              const len = LB[i] + bits(LE[i]);
              const di = dec(dt); if (di >= 30) throw 0;
              const dist = DB[di] + bits(DE[di]);
              if (dist > op) throw 0;
              grow(len);
              for (let k = 0; k < len; k++) { out[op] = out[op - dist]; op++; }
            }
          }
        } else throw 0;
      } while (!last);
    } catch (e) { /* Si el final está roto, nos quedamos con lo que se pudo leer. */ }
    return out.subarray(0, op);
  };
})();
const unzlib = b => inflate(b, b.length > 2 && (b[0] & 15) === 8 && ((b[0] << 8) | b[1]) % 31 === 0 ? 2 : 0);
IMP.inflate = unzlib;

function unpredict(d, parms){
  const P = +parms.Predictor || 1; if (P < 10) return d;
  const colors = +parms.Colors || 1, bpc = +parms.BitsPerComponent || 8, cols = +parms.Columns || 1;
  const bpp = Math.max(1, Math.ceil(colors * bpc / 8)), rb = Math.ceil(colors * bpc * cols / 8);
  const rows = Math.floor(d.length / (rb + 1)), out = new Uint8Array(rows * rb);
  let prev = new Uint8Array(rb);
  for (let r = 0; r < rows; r++) {
    const ft = d[r * (rb + 1)], row = out.subarray(r * rb, (r + 1) * rb), src = d.subarray(r * (rb + 1) + 1, (r + 1) * (rb + 1));
    for (let i = 0; i < rb; i++) {
      const a = i >= bpp ? row[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let v = src[i];
      if (ft === 1) v += a; else if (ft === 2) v += b; else if (ft === 3) v += (a + b) >> 1;
      else if (ft === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      row[i] = v & 255;
    }
    prev = row;
  }
  return out;
}
function unlzw(d, early){
  const res = []; let dict, cw, prev, bp = 0;
  const reset = () => { dict = []; for (let i = 0; i < 256; i++) dict.push([i]); dict.push(null, null); cw = 9; prev = null; };
  reset();
  const total = d.length * 8;
  while (bp + cw <= total) {
    let c = 0; for (let i = 0; i < cw; i++, bp++) c = (c << 1) | ((d[bp >> 3] >> (7 - (bp & 7))) & 1);
    if (c === 256) { reset(); continue; }
    if (c === 257) break;
    let e;
    if (c < dict.length && dict[c]) e = dict[c]; else if (c === dict.length && prev) e = prev.concat([prev[0]]); else break;
    for (const x of e) res.push(x);
    if (prev && dict.length < 4096) dict.push(prev.concat([e[0]]));
    prev = e;
    const n = dict.length + early;
    cw = n >= 2048 ? 12 : n >= 1024 ? 11 : n >= 512 ? 10 : 9;
    if (res.length > LIM_BYTES) break;
  }
  return Uint8Array.from(res);
}
const LIM_BYTES = 1 << 26;
function un85(d){
  const out = []; let n = 0, c = 0;
  for (let i = 0; i < d.length; i++) {
    const ch = d[i];
    if (ch === 126) break;
    if (ch <= 32) continue;
    if (ch === 122 && c === 0) { out.push(0, 0, 0, 0); continue; }
    if (ch < 33 || ch > 117) continue;
    n = n * 85 + (ch - 33); c++;
    if (c === 5) { out.push((n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255); n = 0; c = 0; }
  }
  if (c > 1) { for (let k = c; k < 5; k++) n = n * 85 + 84; const b = [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]; for (let k = 0; k < c - 1; k++) out.push(b[k]); }
  return Uint8Array.from(out);
}
const hexv = ch => ch >= 48 && ch <= 57 ? ch - 48 : ch >= 65 && ch <= 70 ? ch - 55 : ch >= 97 && ch <= 102 ? ch - 87 : -1;
function unhex(d){ const out = []; let hi = -1; for (const ch of d) { if (ch === 62) break; const v = hexv(ch); if (v < 0) continue; if (hi < 0) hi = v; else { out.push(hi * 16 + v); hi = -1; } } if (hi >= 0) out.push(hi * 16); return Uint8Array.from(out); }
function unrl(d){ const out = []; for (let i = 0; i < d.length;) { const l = d[i++]; if (l === 128) break; if (l < 128) { for (let k = 0; k <= l && i < d.length; k++) out.push(d[i++]); } else { const b = d[i++]; for (let k = 0; k < 257 - l; k++) out.push(b); } } return Uint8Array.from(out); }

/* ---------- Trocear el PDF en piezas (números, nombres, textos, listas, diccionarios…) ---------- */
const WS = new Uint8Array(256); [0, 9, 10, 12, 13, 32].forEach(c => { WS[c] = 1; });
const DL = new Uint8Array(256); '()<>[]{}/%'.split('').forEach(c => { DL[c.charCodeAt(0)] = 1; });
function skipWS(L){
  const b = L.b; let p = L.p;
  for (;;) {
    while (p < b.length && WS[b[p]]) p++;
    if (p < b.length && b[p] === 37) { while (p < b.length && b[p] !== 10 && b[p] !== 13) p++; } else break;
  }
  L.p = p;
}
/* Tipos: 0 fin, 1 número, 2 nombre, 3 texto (bytes), 4 [, 5 ], 6 <<, 7 >>, 8 palabra, 9 {, 10 } */
function next(L){
  for (;;) {
    skipWS(L);
    const b = L.b; let p = L.p;
    if (p >= b.length) return 0;
    const c = b[p];
    if (c === 47) {
      p++; let s = '';
      while (p < b.length && !WS[b[p]] && !DL[b[p]]) {
        if (b[p] === 35 && p + 2 < b.length) { const h1 = hexv(b[p + 1]), h2 = hexv(b[p + 2]); if (h1 >= 0 && h2 >= 0) { s += String.fromCharCode(h1 * 16 + h2); p += 3; continue; } }
        s += String.fromCharCode(b[p++]);
      }
      L.p = p; L.v = s; return 2;
    }
    if (c === 40) {
      p++; let depth = 1; const out = [];
      while (p < b.length) {
        let ch = b[p++];
        if (ch === 92) {
          ch = b[p++];
          if (ch === 110) out.push(10); else if (ch === 114) out.push(13); else if (ch === 116) out.push(9); else if (ch === 98) out.push(8); else if (ch === 102) out.push(12);
          else if (ch === 13) { if (b[p] === 10) p++; }
          else if (ch === 10) {}
          else if (ch >= 48 && ch <= 55) { let v = ch - 48; for (let k = 0; k < 2 && b[p] >= 48 && b[p] <= 55; k++) v = v * 8 + b[p++] - 48; out.push(v & 255); }
          else if (ch !== undefined) out.push(ch);
          continue;
        }
        if (ch === 40) depth++;
        else if (ch === 41 && !--depth) break;
        out.push(ch);
      }
      L.p = p; L.v = out; return 3;
    }
    if (c === 60) {
      if (b[p + 1] === 60) { L.p = p + 2; return 6; }
      p++; const out = []; let hi = -1;
      while (p < b.length && b[p] !== 62) { const v = hexv(b[p++]); if (v < 0) continue; if (hi < 0) hi = v; else { out.push(hi * 16 + v); hi = -1; } }
      if (hi >= 0) out.push(hi * 16);
      L.p = p + 1; L.v = out; return 3;
    }
    if (c === 62) { if (b[p + 1] === 62) { L.p = p + 2; return 7; } L.p = p + 1; continue; }
    if (c === 91) { L.p = p + 1; return 4; }
    if (c === 93) { L.p = p + 1; return 5; }
    if (c === 123) { L.p = p + 1; return 9; }
    if (c === 125) { L.p = p + 1; return 10; }
    if (c === 41) { L.p = p + 1; continue; }
    const s0 = p;
    while (p < b.length && !WS[b[p]] && !DL[b[p]]) p++;
    if (p === s0) { L.p = p + 1; continue; }
    L.p = p;
    if ((c >= 48 && c <= 57) || c === 43 || c === 45 || c === 46) {
      let s = ''; for (let i = s0; i < p; i++) s += String.fromCharCode(b[i]);
      const v = parseFloat(s.replace(/^([+-])[+-]+/, '$1'));
      if (!isNaN(v)) { L.v = v; return 1; }
      L.v = s; return 8;
    }
    let s = ''; for (let i = s0; i < p && i - s0 < 64; i++) s += String.fromCharCode(b[i]);
    L.v = s; return 8;
  }
}
function val(L, t, depth, noRef){
  if (depth > 60) throw 0;
  switch (t) {
    case 1: {
      const v = L.v;
      if (noRef || !Number.isInteger(v) || v < 0) return v;
      const save = L.p;
      if (next(L) === 1 && Number.isInteger(L.v)) { const g = L.v; if (next(L) === 8 && L.v === 'R') return {r:v, g}; }
      L.p = save; return v;
    }
    case 2: return L.v;
    case 3: return {s:L.v};
    case 4: { const a = []; for (let n = 0; n < 1e6; n++) { const t2 = next(L); if (t2 === 5 || t2 === 0) break; a.push(val(L, t2, depth + 1, noRef)); } return a; }
    case 6: {
      const d = Object.create(null);
      for (let n = 0; n < 1e5; n++) {
        const t2 = next(L); if (t2 === 7 || t2 === 0) break;
        if (t2 !== 2) continue;
        const k = L.v, t3 = next(L); if (t3 === 7) break;
        d[k] = val(L, t3, depth + 1, noRef);
      }
      return d;
    }
    case 8: { const w = L.v; if (w === 'true') return true; if (w === 'false') return false; if (w === 'null') return null; return {w}; }
    default: return null;
  }
}
const parseObj = L => val(L, next(L), 0, false);
const bstr = a => { let s = ''; for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return s; };
IMP.bstr = bstr;

/* ---------- El archivo: objetos, páginas y flujos ---------- */
function openPDF(bytes){
  const str = new TextDecoder('latin1').decode(bytes);
  const objs = new Map();
  const re = /(\d{1,10})[ \t\r\n\f\0]+(\d{1,5})[ \t\r\n\f\0]+obj\b/g;
  let m;
  while ((m = re.exec(str))) {
    const num = +m[1], pos = m.index;
    const L = {b:bytes, p:re.lastIndex};
    let v, end, st = null;
    try {
      v = parseObj(L);
      const save = L.p;
      if (next(L) === 8 && L.v === 'stream') {
        let a = L.p; if (bytes[a] === 13) a++; if (bytes[a] === 10) a++;
        const len = v && typeof v.Length === 'number' ? v.Length : -1;
        let b = -1;
        if (len >= 0 && a + len <= bytes.length && /^[\s\0]*endstream/.test(str.substr(a + len, 40))) b = a + len;
        if (b < 0) { const e = str.indexOf('endstream', a); b = e < 0 ? bytes.length : e; if (b > a && bytes[b - 1] === 10) b--; if (b > a && bytes[b - 1] === 13) b--; }
        st = {a, b};
        const e2 = str.indexOf('endstream', b); end = e2 < 0 ? bytes.length : e2 + 9;
      } else end = save;
    } catch (e) { continue; }
    re.lastIndex = Math.max(end, re.lastIndex);
    const old = objs.get(num);
    if (!old || old.pos <= pos) objs.set(num, {pos, v, st});
  }
  const R = (v, n) => { n = n || 0; while (v && typeof v === 'object' && v.r !== undefined && n++ < 20) { const o = objs.get(v.r); v = o ? o.v : null; } return v; };
  const REC = v => v && typeof v === 'object' && v.r !== undefined ? objs.get(v.r) || null : null;
  const data = rec => {
    if (!rec || !rec.st) return null;
    let d = bytes.subarray(rec.st.a, rec.st.b);
    let f = R(rec.v.Filter), p = R(rec.v.DecodeParms || rec.v.DP);
    if (!f) return d;
    if (!Array.isArray(f)) { f = [f]; p = [p]; }
    if (!Array.isArray(p)) p = [p];
    for (let i = 0; i < f.length; i++) {
      const name = R(f[i]), parms = R(p[i]) || {};
      if (name === 'FlateDecode' || name === 'Fl') d = unpredict(unzlib(d), parms);
      else if (name === 'LZWDecode' || name === 'LZW') d = unpredict(unlzw(d, parms.EarlyChange === 0 ? 0 : 1), parms);
      else if (name === 'ASCII85Decode' || name === 'A85') d = un85(d);
      else if (name === 'ASCIIHexDecode' || name === 'AHx') d = unhex(d);
      else if (name === 'RunLengthDecode' || name === 'RL') d = unrl(d);
      else if (name === 'Crypt') {}
      else return null;
    }
    return d;
  };
  /* Objetos guardados dentro de otros (PDF 1.5 y posteriores) */
  for (const [, o] of [...objs]) {
    if (!o.v || o.v.Type !== 'ObjStm' || !o.st) continue;
    let d; try { d = data(o); } catch (e) { d = null; }
    if (!d) continue;
    const n = Math.min(+o.v.N || 0, 1e5), first = +o.v.First || 0, L = {b:d, p:0}, pairs = [];
    for (let i = 0; i < n; i++) { if (next(L) !== 1) break; const on = L.v; if (next(L) !== 1) break; pairs.push([on, L.v]); }
    pairs.forEach(q => {
      const old = objs.get(q[0]); if (old && old.pos > o.pos) return;
      try { const v = parseObj({b:d, p:first + q[1]}); objs.set(q[0], {pos:o.pos + 0.5, v, st:null}); } catch (e) {}
    });
  }
  /* La raíz del documento: el último «trailer» (o la última tabla en flujo) que la tenga. */
  let root = null, rootPos = -1, enc = false;
  const tre = /trailer[\s\0]*<</g;
  while ((m = tre.exec(str))) {
    try { const d = parseObj({b:bytes, p:m.index + m[0].length - 2}); if (d && d.Root && m.index > rootPos) { root = d.Root; rootPos = m.index; enc = !!d.Encrypt; } } catch (e) {}
  }
  for (const o of objs.values()) if (o.v && o.v.Type === 'XRef' && o.v.Root && o.pos > rootPos) { root = o.v.Root; rootPos = o.pos; enc = !!o.v.Encrypt; }
  let cat = R(root);
  if (!cat || cat.Type !== 'Catalog') { cat = null; let best = -1; for (const o of objs.values()) if (o.v && o.v.Type === 'Catalog' && o.pos > best) { best = o.pos; cat = o.v; } }
  const pages = [];
  const seen = new Set();
  const walk = (ref, inh, depth) => {
    if (depth > 40 || pages.length > 500) return;
    if (ref && ref.r !== undefined) { if (seen.has(ref.r)) return; seen.add(ref.r); }
    const node = R(ref); if (!node || typeof node !== 'object') return;
    const h = {Resources:node.Resources || inh.Resources, MediaBox:node.MediaBox || inh.MediaBox, CropBox:node.CropBox || inh.CropBox, Rotate:node.Rotate != null ? node.Rotate : inh.Rotate};
    const kids = R(node.Kids);
    if (node.Type !== 'Page' && Array.isArray(kids)) kids.forEach(k => walk(k, h, depth + 1));
    else if (node.Type === 'Page' || node.Contents) pages.push(Object.assign({node}, h));
  };
  if (cat) walk(cat.Pages, {}, 0);
  if (!pages.length) [...objs.values()].filter(o => o.v && o.v.Type === 'Page').sort((a, b) => a.pos - b.pos).forEach(o => pages.push({node:o.v, Resources:o.v.Resources, MediaBox:o.v.MediaBox, CropBox:o.v.CropBox, Rotate:o.v.Rotate}));
  return {objs, R, REC, data, cat, pages, enc, bytes};
}

/* ---------- Letras: de los códigos del PDF a texto normal ---------- */
const WIN = (() => { const t = [], dec = new TextDecoder('windows-1252'); for (let i = 0; i < 256; i++) t.push(i >= 32 ? dec.decode(new Uint8Array([i])) : ''); return t; })();
const MACR = 'ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûü†°¢£§•¶ß®©™´¨≠ÆØ∞±≤≥¥µ∂∑∏π∫ªºΩæø¿¡¬√ƒ≈∆«»… ÀÃÕŒœ–—“”‘’÷◊ÿŸ⁄€‹›ﬁﬂ‡·‚„‰ÂÊÁËÈÍÎÏÌÓÔÒÚÛÙıˆ˜¯˘˙˚¸˝˛ˇ';
IMP.MACR = MACR;
const MAC = (() => { const t = WIN.slice(0, 128); for (let i = 0; i < 128; i++) t.push(MACR[i] || ''); return t; })();
const STD = (() => { const t = WIN.slice(); t[39] = '’'; t[96] = '‘'; for (let i = 128; i < 256; i++) t[i] = ''; return t; })();
/* Fuente «Symbol» (la que usa esta app para Ω, Δ, μ…): sus códigos son otras letras. */
const SYMT = (() => { const t = WIN.slice(0, 128); for (let i = 128; i < 256; i++) t.push(''); const G = 'ΑΒΧΔΕΦΓΗΙϑΚΛΜΝΟΠΘΡΣΤΥςΩΞΨΖ'; for (let i = 0; i < 26; i++) t[65 + i] = G[i]; const g = 'αβχδεφγηιϕκλμνοπθρστυϖωξψζ'; for (let i = 0; i < 26; i++) t[97 + i] = g[i]; if (typeof SYMF === 'object') Object.keys(SYMF).forEach(k => { const c = SYMF[k][0]; if (c >= 128 || !t[c] || /[A-Za-z]/.test(WIN[c])) t[c] = k; }); return t; })();
const GL = {space:' ', exclam:'!', quotedbl:'"', numbersign:'#', dollar:'$', percent:'%', ampersand:'&', quotesingle:"'", quoteright:'’', quoteleft:'‘',
  parenleft:'(', parenright:')', asterisk:'*', plus:'+', comma:',', hyphen:'-', minus:'−', period:'.', slash:'/', zero:'0', one:'1', two:'2', three:'3',
  four:'4', five:'5', six:'6', seven:'7', eight:'8', nine:'9', colon:':', semicolon:';', less:'<', equal:'=', greater:'>', question:'?', at:'@',
  bracketleft:'[', backslash:'\\', bracketright:']', asciicircum:'^', underscore:'_', grave:'`', braceleft:'{', bar:'|', braceright:'}', asciitilde:'~',
  degree:'°', plusminus:'±', mu:'µ', mu1:'µ', multiply:'×', divide:'÷', ordfeminine:'ª', ordmasculine:'º', questiondown:'¿', exclamdown:'¡', endash:'–', emdash:'—',
  quotedblleft:'“', quotedblright:'”', quotesinglbase:'‚', quotedblbase:'„', bullet:'•', ellipsis:'…', Omega:'Ω', Delta:'Δ', twosuperior:'²',
  threesuperior:'³', onesuperior:'¹', periodcentered:'·', section:'§', paragraph:'¶', copyright:'©', registered:'®', trademark:'™', Euro:'€',
  germandbls:'ß', AE:'Æ', ae:'æ', OE:'Œ', oe:'œ', Oslash:'Ø', oslash:'ø', dotlessi:'ı', fi:'fi', fl:'fl', nbspace:' ', sterling:'£', yen:'¥',
  cent:'¢', currency:'¤', brokenbar:'¦', dieresis:'¨', macron:'¯', acute:'´', cedilla:'¸', guillemotleft:'«', guillemotright:'»', logicalnot:'¬',
  onehalf:'½', onequarter:'¼', threequarters:'¾', arrowright:'→', arrowleft:'←', arrowup:'↑', arrowdown:'↓', lessequal:'≤', greaterequal:'≥',
  notequal:'≠', approxequal:'≈', infinity:'∞', radical:'√', phi:'φ', Phi:'Φ', alpha:'α', beta:'β', pi:'π', dagger:'†', daggerdbl:'‡', perthousand:'‰',
  florin:'ƒ', circumflex:'ˆ', tilde:'˜', Eth:'Ð', eth:'ð', Thorn:'Þ', thorn:'þ', Lslash:'Ł', lslash:'ł', Ydieresis:'Ÿ', guilsinglleft:'‹', guilsinglright:'›'};
const ACC = {acute:'́', grave:'̀', circumflex:'̂', dieresis:'̈', tilde:'̃', cedilla:'̧', ring:'̊', caron:'̌'};
function glyphUni(name){
  name = String(name || '');
  if (GL[name] != null) return GL[name];
  let m = /^uni([0-9A-Fa-f]{4})/.exec(name); if (m) return String.fromCharCode(parseInt(m[1], 16));
  m = /^u([0-9A-Fa-f]{4,6})$/.exec(name); if (m) { const c = parseInt(m[1], 16); return c < 0x110000 ? String.fromCodePoint(c) : ''; }
  if (/^[A-Za-z]$/.test(name)) return name;
  m = /^([A-Za-z])(acute|grave|circumflex|dieresis|tilde|cedilla|ring|caron)$/.exec(name); if (m) return (m[1] + ACC[m[2]]).normalize('NFC');
  const dot = name.indexOf('.'); if (dot > 0) return glyphUni(name.slice(0, dot));
  const us = name.indexOf('_'); if (us > 0) return name.split('_').map(glyphUni).join('');
  return '';
}
IMP.glyphUni = glyphUni;
/* Mapa «ToUnicode» o de codificación (CMap): qué letra es cada código y cuántos bytes ocupa. */
function parseCMap(d){
  const L = {b:d, p:0}, uni = new Map(), cs = [], cid = new Map(), stack = [];
  const num = a => { let v = 0; for (let i = 0; i < a.length; i++) v = v * 256 + a[i]; return v; };
  const u16 = a => { let s = ''; for (let i = 0; i + 1 < a.length; i += 2) s += String.fromCharCode(a[i] * 256 + a[i + 1]); if (a.length % 2) s += String.fromCharCode(a[a.length - 1]); return s; };
  for (let n = 0; n < 2e6; n++) {
    const t = next(L); if (!t) break;
    if (t !== 8) { stack.push(t === 4 ? val(L, t, 0, true) : t === 3 ? L.v : t === 1 ? L.v : null); if (stack.length > 8) stack.shift(); continue; }
    const w = L.v; stack.length = 0;
    if (w === 'begincodespacerange') {
      for (;;) { const a = next(L); if (a !== 3) break; const lo = L.v; if (next(L) !== 3) break; const hi = L.v; cs.push([lo.length, num(lo), num(hi)]); }
    } else if (w === 'beginbfchar') {
      for (;;) { const a = next(L); if (a !== 3) break; const src = L.v; const b2 = next(L); if (b2 === 3) uni.set(num(src) + ':' + src.length, u16(L.v)); else if (b2 === 2) uni.set(num(src) + ':' + src.length, glyphUni(L.v)); else break; }
    } else if (w === 'beginbfrange') {
      for (;;) {
        const a = next(L); if (a !== 3) break; const lo = L.v; if (next(L) !== 3) break; const hi = L.v;
        const t3 = next(L), n0 = num(lo), n1 = Math.min(num(hi), n0 + 65535);
        if (t3 === 3) { const base = L.v.slice(); for (let c = n0; c <= n1; c++) { uni.set(c + ':' + lo.length, u16(base)); base[base.length - 1]++; if (base[base.length - 1] > 255 && base.length > 1) { base[base.length - 1] = 0; base[base.length - 2]++; } } }
        else if (t3 === 4) { const arr = val(L, 4, 0, true); for (let c = n0; c <= n1 && c - n0 < arr.length; c++) if (arr[c - n0] && arr[c - n0].s) uni.set(c + ':' + lo.length, u16(arr[c - n0].s)); }
        else break;
      }
    } else if (w === 'begincidrange') {
      for (;;) { const a = next(L); if (a !== 3) break; const lo = L.v; if (next(L) !== 3) break; const hi = L.v; if (next(L) !== 1) break; const c0 = L.v; const n0 = num(lo), n1 = Math.min(num(hi), n0 + 65535); for (let c = n0; c <= n1; c++) cid.set(c, c0 + c - n0); if (!cs.length) cs.push([lo.length, 0, Math.pow(256, lo.length) - 1]); }
    } else if (w === 'begincidchar') {
      for (;;) { const a = next(L); if (a !== 3) break; const src = L.v; if (next(L) !== 1) break; cid.set(num(src), L.v); }
    }
  }
  return {uni, cs, cid};
}

/* ---------- Colores ---------- */
const hex2 = v => { v = Math.round(Math.max(0, Math.min(1, v)) * 255); return (v < 16 ? '0' : '') + v.toString(16); };
const rgbHex = c => '#' + hex2(c[0]) + hex2(c[1]) + hex2(c[2]);
IMP.rgbHex = rgbHex;
function cmyk(c, m, y, k){ return [(1 - c) * (1 - k), (1 - m) * (1 - k), (1 - y) * (1 - k)]; }

/* ---------- Una página: se recorren sus órdenes de dibujo y se apunta cada pieza en mm ---------- */
function mul(A, B){ return [A[0] * B[0] + A[1] * B[2], A[0] * B[1] + A[1] * B[3], A[2] * B[0] + A[3] * B[2], A[2] * B[1] + A[3] * B[3], A[4] * B[0] + A[5] * B[2] + B[4], A[4] * B[1] + A[5] * B[3] + B[5]]; }
const ap = (M, x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];
function numArr(a, n){ if (!Array.isArray(a) || a.length < n) return null; const o = a.slice(0, n).map(Number); return o.every(isFinite) ? o : null; }

/* Un trazo del PDF pasa a pieza: círculo, elipse o arco si lo es de verdad; si no, línea (las curvas, en tramitos). */
function shapeOf(sp){
  const s = sp.s, ops = sp.ops;
  const hasC = ops.some(o => o.length > 3);
  if (!hasC) {
    const pts = [s]; ops.forEach(o => pts.push([o[1], o[2]]));
    return {t:'p', pts, close:!!sp.closed};
  }
  const samp = [s]; let prev = s;
  ops.forEach(o => {
    if (o.length <= 3) { samp.push([o[1], o[2]]); prev = [o[1], o[2]]; return; }
    for (let k = 1; k <= 4; k++) { const t = k / 4, u = 1 - t; samp.push([u * u * u * prev[0] + 3 * u * u * t * o[1] + 3 * u * t * t * o[3] + t * t * t * o[5], u * u * u * prev[1] + 3 * u * u * t * o[2] + 3 * u * t * t * o[4] + t * t * t * o[6]]); }
    prev = [o[5], o[6]];
  });
  const end = samp[samp.length - 1], closedG = sp.closed || Math.hypot(end[0] - s[0], end[1] - s[1]) < 0.05;
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  samp.forEach(q => { bx0 = Math.min(bx0, q[0]); by0 = Math.min(by0, q[1]); bx1 = Math.max(bx1, q[0]); by1 = Math.max(by1, q[1]); });
  const cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2, rx = (bx1 - bx0) / 2, ry = (by1 - by0) / 2;
  if (closedG && rx > 0.05 && ry > 0.05 && samp.every(q => Math.abs(Math.hypot((q[0] - cx) / rx, (q[1] - cy) / ry) - 1) < 0.04)) {
    if (Math.abs(rx - ry) / Math.max(rx, ry) < 0.04) return {t:'c', x:cx, y:cy, r:(rx + ry) / 2};
    return {t:'e', x:cx, y:cy, rx, ry};
  }
  if (!closedG && samp.length >= 5) {
    const A = samp[0], B = samp[Math.floor(samp.length / 2)], C = end;
    const d = 2 * (A[0] * (B[1] - C[1]) + B[0] * (C[1] - A[1]) + C[0] * (A[1] - B[1]));
    if (Math.abs(d) > 1e-6) {
      const a2 = A[0] * A[0] + A[1] * A[1], b2 = B[0] * B[0] + B[1] * B[1], c2 = C[0] * C[0] + C[1] * C[1];
      const ux = (a2 * (B[1] - C[1]) + b2 * (C[1] - A[1]) + c2 * (A[1] - B[1])) / d, uy = (a2 * (C[0] - B[0]) + b2 * (A[0] - C[0]) + c2 * (B[0] - A[0])) / d;
      const r = Math.hypot(A[0] - ux, A[1] - uy);
      if (r > 0.1 && r < 500 && samp.every(q => Math.abs(Math.hypot(q[0] - ux, q[1] - uy) - r) < Math.max(0.02, r * 0.03))) {
        let sweep = 0; for (let i = 1; i < samp.length; i++) { let da = Math.atan2(samp[i][1] - uy, samp[i][0] - ux) - Math.atan2(samp[i - 1][1] - uy, samp[i - 1][0] - ux); while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; sweep += da; }
        let a0 = Math.atan2(A[1] - uy, A[0] - ux) * 180 / Math.PI, sw = sweep * 180 / Math.PI;
        if (sw < 0) { a0 = a0 + sw; sw = -sw; }
        if (sw > 1 && sw < 359) return {t:'a', x:ux, y:uy, r, a0, a1:a0 + sw};
      }
    }
  }
  /* Curva cualquiera: se pasa a tramos rectos cortos. */
  const pts = [s]; prev = s;
  ops.forEach(o => {
    if (o.length <= 3) { pts.push([o[1], o[2]]); prev = [o[1], o[2]]; return; }
    const len = Math.hypot(o[1] - prev[0], o[2] - prev[1]) + Math.hypot(o[3] - o[1], o[4] - o[2]) + Math.hypot(o[5] - o[3], o[6] - o[4]);
    const n = Math.max(3, Math.min(24, Math.ceil(len / 0.6)));
    for (let k = 1; k <= n; k++) { const t = k / n, u = 1 - t; pts.push([u * u * u * prev[0] + 3 * u * u * t * o[1] + 3 * u * t * t * o[3] + t * t * t * o[5], u * u * u * prev[1] + 3 * u * u * t * o[2] + 3 * u * t * t * o[4] + t * t * t * o[6]]); }
    prev = [o[5], o[6]];
  });
  return {t:'p', pts, close:!!sp.closed, curve:true};
}

IMP.shape = shapeOf;

function readPage(P, pg, opt){
  const R = P.R;
  let box = numArr(R(pg.CropBox), 4) || numArr(R(pg.MediaBox), 4) || [0, 0, 612, 792];
  const mb = numArr(R(pg.MediaBox), 4);
  if (mb && numArr(R(pg.CropBox), 4)) box = [Math.max(Math.min(box[0], box[2]), Math.min(mb[0], mb[2])), Math.max(Math.min(box[1], box[3]), Math.min(mb[1], mb[3])), Math.min(Math.max(box[0], box[2]), Math.max(mb[0], mb[2])), Math.min(Math.max(box[1], box[3]), Math.max(mb[1], mb[3]))];
  const x0 = Math.min(box[0], box[2]), y0 = Math.min(box[1], box[3]), pw = Math.abs(box[2] - box[0]) || 612, ph = Math.abs(box[3] - box[1]) || 792;
  const rot = ((Math.round((+R(pg.Rotate) || 0) / 90) % 4) + 4) % 4;
  let PM, W, H;
  if (rot === 1) { PM = [0, 1, 1, 0, -y0, -x0]; W = ph; H = pw; }
  else if (rot === 2) { PM = [-1, 0, 0, 1, pw + x0, -y0]; W = pw; H = ph; }
  else if (rot === 3) { PM = [0, -1, -1, 0, ph + y0, pw + x0]; W = ph; H = pw; }
  else { PM = [1, 0, 0, -1, -x0, ph + y0]; W = pw; H = ph; }
  PM = PM.map(v => v * MMPT); W *= MMPT; H *= MMPT;
  const items = [], texts = [];
  const notes = {img:0, cut:false, ops:0};
  const fonts = new Map();
  /* Capas ocultas del PDF (las que el programa de origen dejó apagadas) no se traen. */
  const off = new Set();
  try { const oc = R(P.cat && P.cat.OCProperties), dd = oc && R(oc.D), arr = dd && R(dd.OFF); if (Array.isArray(arr)) arr.forEach(r => { if (r && r.r !== undefined) off.add(r.r); }); } catch (e) {}

  function loadFont(ref){
    const key = ref && ref.r !== undefined ? 'r' + ref.r : null;
    if (key && fonts.has(key)) return fonts.get(key);
    const F = R(ref) || {};
    const f = {two:false, cs:null, cid:null, uni:null, enc:null, w:new Map(), dw:500, bold:false, fm:[0.001, 0, 0, 0.001], t3:false, mono:false};
    const base = String(R(F.BaseFont) || '');
    f.bold = /bold|black|heavy|semibold|demi/i.test(base);
    f.mono = /courier|mono/i.test(base);
    /* Tipo de letra del original: de máquina, con serifa o sin serifa (la que más se parece de las que hay siempre). */
    f.ff = /courier|mono|consol|typewriter|lucida ?console/i.test(base) ? 'mono' : /sans|arial|helvet|verdana|tahoma|calibri|segoe|iso|gothic|dejavu|liberation/i.test(base) ? '' : /times|roman|serif|georgia|garamond|cambria|bookman|palatino|century|minion|batang|mincho/i.test(base) ? 'serif' : '';
    const sub = R(F.Subtype);
    try {
      const tu = P.REC(F.ToUnicode); if (tu) { const d = P.data(tu); if (d) f.uni = parseCMap(d).uni; }
    } catch (e) {}
    if (sub === 'Type0') {
      f.two = true;
      const encR = F.Encoding, encN = R(encR);
      if (encN && typeof encN === 'object' && P.REC(encR) && P.REC(encR).st) { try { const cm = parseCMap(P.data(P.REC(encR))); if (cm.cs.length) f.cs = cm.cs; if (cm.cid.size) f.cid = cm.cid; } catch (e) {} }
      else if (typeof encN === 'string' && /UCS2|UTF16/i.test(encN)) f.ucs = true;
      const df = R((R(F.DescendantFonts) || [])[0]) || {};
      f.dw = +R(df.DW) || 1000;
      const Wa = R(df.W);
      if (Array.isArray(Wa)) {
        for (let i = 0; i < Wa.length && i < 200000;) {
          const c = +R(Wa[i]), n2 = R(Wa[i + 1]);
          if (Array.isArray(n2)) { n2.forEach((w, j) => f.w.set(c + j, +R(w) || 0)); i += 2; }
          else { const c2 = +n2, w = +R(Wa[i + 2]) || 0; for (let k = c; k <= c2 && k - c < 65536; k++) f.w.set(k, w); i += 3; }
        }
      }
      const fd = R(df.FontDescriptor); if (fd && ((+R(fd.FontWeight) || 0) >= 600 || ((+R(fd.Flags) || 0) & 262144))) f.bold = true;
      if (/bold|black|heavy/i.test(String(R(df.BaseFont) || ''))) f.bold = true;
    } else {
      if (sub === 'Type3') { f.t3 = true; const fm = numArr(R(F.FontMatrix), 4); if (fm) f.fm = fm; }
      const encR = R(F.Encoding);
      let table = WIN;
      const fd = R(F.FontDescriptor);
      const symbolic = fd && ((+R(fd.Flags) || 0) & 4) && !((+R(fd.Flags) || 0) & 32);
      if (fd && ((+R(fd.FontWeight) || 0) >= 600 || ((+R(fd.Flags) || 0) & 262144))) f.bold = true;
      const baseName = typeof encR === 'string' ? encR : encR && R(encR.BaseEncoding);
      if (baseName === 'MacRomanEncoding') table = MAC; else if (baseName === 'StandardEncoding') table = STD; else if (!baseName && /Symbol/i.test(base)) table = SYMT; else if (!baseName && /Dingbat/i.test(base)) table = null;
      else if (!baseName && symbolic && !f.uni) table = WIN;
      f.enc = table ? table.slice() : WIN.slice();
      if (encR && typeof encR === 'object' && Array.isArray(R(encR.Differences))) {
        let c = 0; R(encR.Differences).forEach(x => { x = R(x); if (typeof x === 'number') c = x; else if (typeof x === 'string') { if (c >= 0 && c < 256) f.enc[c] = glyphUni(x); c++; } });
      }
      const fc = +R(F.FirstChar) || 0, Wa = R(F.Widths);
      if (Array.isArray(Wa)) Wa.forEach((w, i) => f.w.set(fc + i, +R(w) || 0));
      else if (!f.t3) { f.std = true; }
      f.dw = f.t3 ? 0 : (f.mono ? 600 : 500);
    }
    if (key) fonts.set(key, f);
    return f;
  }
  /* Ancho de cada letra (en milésimas del tamaño) cuando el PDF no lo dice: el de Helvetica. */
  const stdW = (f, u) => {
    if (f.mono || f.ff === 'mono') return 600;
    const c = u ? u.charCodeAt(0) : 32;
    if (f.ff === 'serif') { const T = f.bold ? TBW : TW; return c >= 32 && c < 127 ? T[c - 32] : 500; }
    const T = f.bold ? HBW : HW; return c >= 32 && c - 32 < T.length ? T[c - 32] : 556;
  };
  function glyphs(f, bytes){
    const out = [];
    for (let i = 0; i < bytes.length;) {
      let code, len = 1;
      if (f.two) {
        len = 2;
        if (f.cs) { len = 0; for (let l = 1; l <= 4 && !len; l++) { let v = 0; for (let k = 0; k < l && i + k < bytes.length; k++) v = v * 256 + bytes[i + k]; if (f.cs.some(r => r[0] === l && v >= r[1] && v <= r[2])) len = l; } if (!len) len = Math.min(2, bytes.length - i); }
        code = 0; for (let k = 0; k < len && i + k < bytes.length; k++) code = code * 256 + bytes[i + k];
      } else code = bytes[i];
      i += len;
      let u = f.uni ? f.uni.get(code + ':' + len) : undefined;
      if (u === undefined && f.uni && f.two) u = f.uni.get(code + ':2');
      if (u === undefined) u = f.two ? (f.ucs ? String.fromCharCode(code) : '') : (f.enc ? f.enc[code] || '' : String.fromCharCode(code));
      const cidv = f.two && f.cid ? (f.cid.get(code) != null ? f.cid.get(code) : code) : code;
      let w = f.w.get(cidv);
      if (w === undefined) w = f.std ? stdW(f, u) : f.dw;
      if (f.t3) w = w * f.fm[0] * 1000;
      out.push({u:u.replace(/[\u0000-\u001F]/g, ''), w:w / 1000, sp:!f.two && code === 32});
    }
    return out;
  }

  const csInfo = (name, res) => {
    if (name === 'DeviceGray' || name === 'G' || name === 'CalGray') return {t:'g', n:1};
    if (name === 'DeviceRGB' || name === 'RGB' || name === 'CalRGB') return {t:'rgb', n:3};
    if (name === 'DeviceCMYK' || name === 'CMYK') return {t:'cmyk', n:4};
    if (name === 'Pattern') return {t:'pat', n:0};
    let c = typeof name === 'string' ? R((R(res && res.ColorSpace) || {})[name]) : R(name);
    if (typeof c === 'string') return csInfo(c, null);
    if (!Array.isArray(c)) return {t:'g', n:1};
    const k = R(c[0]);
    if (k === 'ICCBased') { const s = R(c[1]); const n = s ? +R(s.N) : 3; return n === 1 ? {t:'g', n:1} : n === 4 ? {t:'cmyk', n:4} : {t:'rgb', n:3}; }
    if (k === 'CalRGB' || k === 'Lab') return {t:'rgb', n:3};
    if (k === 'CalGray') return {t:'g', n:1};
    if (k === 'Separation') return {t:'sep', n:1};
    if (k === 'DeviceN') { const nm = R(c[1]); return {t:'sep', n:Array.isArray(nm) ? nm.length : 1}; }
    if (k === 'Indexed') {
      const b = csInfo(R(c[1]), res); let lk = R(c[3]); let bytesL = null;
      if (lk && lk.s) bytesL = lk.s; else { const rr = P.REC(c[3]); if (rr) { const d = P.data(rr); if (d) bytesL = d; } }
      return {t:'idx', n:1, base:b, lk:bytesL};
    }
    if (k === 'Pattern') return {t:'pat', n:0};
    return {t:'g', n:1};
  };
  const toRGB = (cs, v) => {
    const g = i => +v[i] || 0;
    switch (cs.t) {
      case 'g': return [g(0), g(0), g(0)];
      case 'rgb': return [g(0), g(1), g(2)];
      case 'cmyk': return cmyk(g(0), g(1), g(2), g(3));
      case 'sep': { let t = 0; for (let i = 0; i < cs.n; i++) t = Math.max(t, g(i)); return [1 - t, 1 - t, 1 - t]; }
      case 'idx': { const i = Math.round(g(0)), b = cs.base, lk = cs.lk; if (!lk) return [0, 0, 0]; const q = []; for (let k = 0; k < b.n; k++) q.push((lk[i * b.n + k] || 0) / 255); return toRGB(b, q); }
      default: return [0.55, 0.55, 0.55];
    }
  };

  /* Color inicial al cambiar de espacio de color: negro (o la tinta entera). */
  const initCol = cs => cs.t === 'cmyk' ? [0, 0, 0] : cs.t === 'sep' ? [0, 0, 0] : cs.t === 'idx' ? toRGB(cs, [0]) : cs.t === 'pat' ? [0.55, 0.55, 0.55] : [0, 0, 0];
  let gs = {m:[1, 0, 0, 1, 0, 0], lw:1, dash:null, dph:0, cap:0, join:0, ml:10, sc:[0, 0, 0], fc:[0, 0, 0], scs:{t:'g', n:1}, fcs:{t:'g', n:1}, font:null, fs:0, tc:0, tw:0, th:1, tl:0, ts:0, tr:0, CA:1, ca:1};
  let seq = 0;
  const CAPS = ['butt', 'round', 'square'], JOINS = ['miter', 'round', 'bevel'];
  /* Trazo con varias partes → lista de partes con sus puntos (las curvas, en tramos cortos). */
  const flat = sp => { const it = shapeOf(sp); if (it.t === 'p') return {pts:it.pts, close:it.close || sp.closed}; const pts = []; if (it.t === 'c' || it.t === 'e') { const rx = it.r || it.rx, ry = it.r || it.ry; for (let k = 0; k < 48; k++) { const t = k / 48 * 2 * Math.PI; pts.push([it.x + rx * Math.cos(t), it.y + ry * Math.sin(t)]); } return {pts, close:true}; } for (let k = 0; k <= 24; k++) { const t = (it.a0 + (it.a1 - it.a0) * k / 24) * Math.PI / 180; pts.push([it.x + it.r * Math.cos(t), it.y + it.r * Math.sin(t)]); } return {pts, close:sp.closed}; };
  const stack = [];
  const dev = (x, y) => { const u = ap(gs.m, x, y); return ap(PM, u[0], u[1]); };
  const scaleOf = M => Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2])) || 1;
  let path = [], cur = null, curU = null, startU = null;
  const MAXI = opt && opt.maxItems || 150000;

  function emitPath(stroke, fill, eo){
    if (!path.length) return;
    if (items.length > MAXI) { notes.cut = true; path = []; return; }
    const w = gs.lw > 0 ? gs.lw * scaleOf(gs.m) * MMPT : 0;
    const sc = stroke && gs.CA > 0.05 ? rgbHex(gs.sc) : null, fc = fill && gs.ca > 0.05 ? (gs.fcs.t === 'pat' ? '#bbbbbb' : rgbHex(gs.fc)) : null;
    if (!sc && !fc) { path = []; return; }
    const dash = sc && gs.dash && gs.dash.length && gs.dash.some(v => v > 0) ? (gs.dash.length % 2 ? gs.dash.concat(gs.dash) : gs.dash).map(v => Math.max(0.01, v * scaleOf(gs.m) * MMPT)) : null;
    const style = {w:sc ? (w > 0 ? w : 0.1) : 0, c:sc, f:fc, d:dash, cap:CAPS[gs.cap] || 'butt', join:JOINS[gs.join] || 'miter', o:seq++};
    if (gs.join === 0) style.ml = Math.max(1, gs.ml || 10);
    if (dash && gs.dph) style.dp = gs.dph * scaleOf(gs.m) * MMPT;
    if (eo && fc) style.rule = 'evenodd';
    const subs = path.filter(sp => sp.ops.length || sp.closed);
    /* Un relleno con varias partes (con huecos) va entero en una sola pieza, para que se vea igual. */
    if (fc && subs.length > 1) { items.push(Object.assign({t:'q', subs:subs.map(flat)}, style)); path = []; return; }
    subs.forEach(sp => { items.push(Object.assign(shapeOf(sp), style)); });
    path = [];
  }
  function showText(bytes, tjAdjust){
    const f = gs.font; if (!f || !gs.fs) return;
    if (gs.tr === 3 || gs.tr === 7) { advanceOnly(f, bytes); return; }
    const gl = glyphs(f, bytes);
    if (!gl.length) return;
    let run = null;
    const startRun = () => {
      const Trm = mul([gs.fs * gs.th, 0, 0, gs.fs, 0, gs.ts], mul(gs.tm, gs.m));
      const o = ap(PM, ...ap(Trm, 0, 0)), ax = ap(PM, ...ap(Trm, 1, 0)), ay = ap(PM, ...ap(Trm, 0, 1));
      const vx = [ax[0] - o[0], ax[1] - o[1]], vy = [ay[0] - o[0], ay[1] - o[1]];
      const size = Math.hypot(vy[0], vy[1]) * (f.t3 ? Math.abs(f.fm[3]) * 1000 : 1);
      run = {s:'', x:o[0], y:o[1], size, rot:Math.atan2(vx[1], vx[0]) * 180 / Math.PI, bold:f.bold || gs.tr === 2, c:rgbHex(gs.tr === 1 ? gs.sc : gs.fc), flip:(vx[0] * vy[1] - vx[1] * vy[0]) > 0, ff:f.ff, o:seq++};
    };
    for (const g of gl) {
      if (!run) startRun();
      run.s += g.u;
      const tx = (g.w * gs.fs + gs.tc + (g.sp ? gs.tw : 0)) * gs.th;
      gs.tm = mul([1, 0, 0, 1, tx, 0], gs.tm);
    }
    if (run) {
      const Trm = mul([gs.fs * gs.th, 0, 0, gs.fs, 0, gs.ts], mul(gs.tm, gs.m));
      const e = ap(PM, ...ap(Trm, 0, 0)); run.ex = e[0]; run.ey = e[1];
      if (run.s.trim() && run.size > 0.2 && run.size < 200) texts.push(run);
    }
  }
  function advanceOnly(f, bytes){ glyphs(f, bytes).forEach(g => { gs.tm = mul([1, 0, 0, 1, (g.w * gs.fs + gs.tc + (g.sp ? gs.tw : 0)) * gs.th, 0], gs.tm); }); }

  function run(d, res, depth){
    if (!d || depth > 12) return;
    const L = {b:d, p:0};
    const st = [];
    let hidden = 0; const mc = [];
    for (;;) {
      if (++notes.ops > 4e6) { notes.cut = true; return; }
      const t = next(L);
      if (!t) break;
      if (t !== 8) { st.push(val(L, t, 0, true)); if (st.length > 64) st.shift(); continue; }
      const op = L.v, a = st; const n = i => +a[a.length - i] || 0;
      try {
        switch (op) {
          case 'q': stack.push(gs); gs = Object.assign({}, gs); if (stack.length > 300) stack.shift(); break;
          case 'Q': if (stack.length) gs = stack.pop(); break;
          case 'cm': if (a.length >= 6) gs.m = mul([n(6), n(5), n(4), n(3), n(2), n(1)], gs.m); break;
          case 'w': gs.lw = Math.abs(n(1)); break;
          case 'J': gs.cap = Math.max(0, Math.min(2, Math.round(n(1)))); break;
          case 'j': gs.join = Math.max(0, Math.min(2, Math.round(n(1)))); break;
          case 'M': gs.ml = Math.max(1, Math.min(100, n(1))); break;
          case 'd': { const arr = a[a.length - 2]; gs.dash = Array.isArray(arr) ? arr.map(Number).filter(v => isFinite(v) && v >= 0) : null; gs.dph = Math.abs(n(1)) || 0; break; }
          case 'gs': {
            const g = R((R(res && res.ExtGState) || {})[a[a.length - 1]]);
            if (g) { if (g.LW != null) gs.lw = Math.abs(+R(g.LW)) || 0; if (g.LC != null) gs.cap = Math.max(0, Math.min(2, +R(g.LC) | 0)); if (g.LJ != null) gs.join = Math.max(0, Math.min(2, +R(g.LJ) | 0)); if (g.ML != null) gs.ml = Math.max(1, +R(g.ML) || 10); if (g.CA != null) gs.CA = +R(g.CA); if (g.ca != null) gs.ca = +R(g.ca); const D = R(g.D); if (Array.isArray(D) && Array.isArray(R(D[0]))) { gs.dash = R(D[0]).map(v => +R(v)).filter(isFinite); gs.dph = Math.abs(+R(D[1])) || 0; } }
            break;
          }
          case 'm': { const x = n(2), y = n(1); curU = [x, y]; startU = [x, y]; path.push({s:dev(x, y), ops:[], closed:false}); break; }
          case 'l': { if (!path.length) { path.push({s:dev(n(2), n(1)), ops:[], closed:false}); startU = [n(2), n(1)]; } else path[path.length - 1].ops.push([0, ...dev(n(2), n(1))]); curU = [n(2), n(1)]; break; }
          case 'c': { if (!path.length) break; const p1 = dev(n(6), n(5)), p2 = dev(n(4), n(3)), p3 = dev(n(2), n(1)); path[path.length - 1].ops.push([1, ...p1, ...p2, ...p3]); curU = [n(2), n(1)]; break; }
          case 'v': { if (!path.length || !curU) break; const p1 = dev(curU[0], curU[1]), p2 = dev(n(4), n(3)), p3 = dev(n(2), n(1)); path[path.length - 1].ops.push([1, ...p1, ...p2, ...p3]); curU = [n(2), n(1)]; break; }
          case 'y': { if (!path.length) break; const p1 = dev(n(4), n(3)), p3 = dev(n(2), n(1)); path[path.length - 1].ops.push([1, ...p1, ...p3, ...p3]); curU = [n(2), n(1)]; break; }
          case 'h': if (path.length) { path[path.length - 1].closed = true; if (startU) curU = startU.slice(); } break;
          case 're': {
            const x = n(4), y = n(3), w = n(2), h = n(1);
            path.push({s:dev(x, y), ops:[[0, ...dev(x + w, y)], [0, ...dev(x + w, y + h)], [0, ...dev(x, y + h)]], closed:true});
            curU = [x, y]; startU = [x, y]; break;
          }
          case 'S': if (!hidden) emitPath(true, false); path = []; break;
          case 's': if (path.length) path[path.length - 1].closed = true; if (!hidden) emitPath(true, false); path = []; break;
          case 'f': case 'F': case 'f*': if (!hidden) emitPath(false, true, op === 'f*'); path = []; break;
          case 'B': case 'B*': if (!hidden) emitPath(true, true, op === 'B*'); path = []; break;
          case 'b': case 'b*': path.forEach(sp => { sp.closed = true; }); if (!hidden) emitPath(true, true, op === 'b*'); path = []; break;
          case 'n': path = []; break;
          case 'W': case 'W*': break;
          case 'G': gs.scs = {t:'g', n:1}; gs.sc = toRGB(gs.scs, [n(1)]); break;
          case 'g': gs.fcs = {t:'g', n:1}; gs.fc = toRGB(gs.fcs, [n(1)]); break;
          case 'RG': gs.scs = {t:'rgb', n:3}; gs.sc = [n(3), n(2), n(1)]; break;
          case 'rg': gs.fcs = {t:'rgb', n:3}; gs.fc = [n(3), n(2), n(1)]; break;
          case 'K': gs.scs = {t:'cmyk', n:4}; gs.sc = cmyk(n(4), n(3), n(2), n(1)); break;
          case 'k': gs.fcs = {t:'cmyk', n:4}; gs.fc = cmyk(n(4), n(3), n(2), n(1)); break;
          case 'CS': gs.scs = csInfo(a[a.length - 1], res); gs.sc = initCol(gs.scs); break;
          case 'cs': gs.fcs = csInfo(a[a.length - 1], res); gs.fc = initCol(gs.fcs); break;
          case 'SC': case 'SCN': { const nums = a.filter(v => typeof v === 'number'); if (gs.scs.t === 'pat' && !nums.length) gs.sc = [0.55, 0.55, 0.55]; else gs.sc = toRGB(gs.scs, nums.slice(-Math.max(1, gs.scs.n))); break; }
          case 'sc': case 'scn': { const nums = a.filter(v => typeof v === 'number'); if (gs.fcs.t !== 'pat') gs.fc = toRGB(gs.fcs, nums.slice(-Math.max(1, gs.fcs.n))); break; }
          case 'BT': gs.tm = [1, 0, 0, 1, 0, 0]; gs.tlm = [1, 0, 0, 1, 0, 0]; break;
          case 'ET': break;
          case 'Tf': { const fr = (R(res && res.Font) || {})[a[a.length - 2]]; gs.font = fr ? loadFont(fr) : null; gs.fs = n(1); break; }
          case 'Tc': gs.tc = n(1); break;
          case 'Tw': gs.tw = n(1); break;
          case 'Tz': gs.th = n(1) / 100; break;
          case 'TL': gs.tl = n(1); break;
          case 'Ts': gs.ts = n(1); break;
          case 'Tr': gs.tr = n(1); break;
          case 'Td': gs.tlm = mul([1, 0, 0, 1, n(2), n(1)], gs.tlm || [1, 0, 0, 1, 0, 0]); gs.tm = gs.tlm.slice(); break;
          case 'TD': gs.tl = -n(1); gs.tlm = mul([1, 0, 0, 1, n(2), n(1)], gs.tlm || [1, 0, 0, 1, 0, 0]); gs.tm = gs.tlm.slice(); break;
          case 'Tm': if (a.length >= 6) { gs.tlm = [n(6), n(5), n(4), n(3), n(2), n(1)]; gs.tm = gs.tlm.slice(); } break;
          case 'T*': gs.tlm = mul([1, 0, 0, 1, 0, -gs.tl], gs.tlm || [1, 0, 0, 1, 0, 0]); gs.tm = gs.tlm.slice(); break;
          case 'Tj': { if (!gs.tm) gs.tm = [1, 0, 0, 1, 0, 0]; const s = a[a.length - 1]; if (s && s.s && !hidden) showText(s.s); else if (s && s.s && gs.font) advanceOnly(gs.font, s.s); break; }
          case "'": case '"': {
            if (op === '"') { gs.tw = n(3); gs.tc = n(2); }
            gs.tlm = mul([1, 0, 0, 1, 0, -gs.tl], gs.tlm || [1, 0, 0, 1, 0, 0]); gs.tm = gs.tlm.slice();
            const s = a[a.length - 1]; if (s && s.s) { if (!hidden) showText(s.s); else if (gs.font) advanceOnly(gs.font, s.s); }
            break;
          }
          case 'TJ': {
            if (!gs.tm) gs.tm = [1, 0, 0, 1, 0, 0];
            const arr = a[a.length - 1]; if (!Array.isArray(arr)) break;
            /* Un TJ es una sola palabra o frase: sus trozos van juntos; los huecos grandes son espacios. */
            let buf = [];
            const flush = () => { if (buf.length) { if (!hidden) showText(buf); else if (gs.font) advanceOnly(gs.font, buf); buf = []; } };
            for (const x of arr) {
              if (x && x.s) { buf = buf.concat(x.s); continue; }
              const v = +x; if (!isFinite(v) || !v) continue;
              flush();
              gs.tm = mul([1, 0, 0, 1, -v / 1000 * gs.fs * gs.th, 0], gs.tm);
            }
            flush();
            break;
          }
          case 'Do': {
            const nm = a[a.length - 1], xr = (R(res && res.XObject) || {})[nm], rec = P.REC(xr), xo = rec ? rec.v : R(xr);
            if (!xo) break;
            if (xo.OC && xo.OC.r !== undefined && off.has(xo.OC.r)) break;
            if (R(xo.Subtype) === 'Form' && rec) {
              if (hidden) break;
              const d2 = P.data(rec); if (!d2) break;
              stack.push(gs); gs = Object.assign({}, gs);
              const M = numArr(R(xo.Matrix), 6); if (M) gs.m = mul(M, gs.m);
              const savePath = path; path = [];
              run(d2, R(xo.Resources) || res, depth + 1);
              path = savePath;
              gs = stack.pop() || gs;
            } else if (R(xo.Subtype) === 'Image') {
              if (hidden) break;
              /* Imagen (el logotipo del cajetín, por ejemplo): se trae tal cual, en su sitio. */
              let src = null; try { src = imageOf(rec, res); } catch (er) { src = null; }
              if (src) { const c = gs.m; items.push({t:'i', m:mul([c[0], c[1], -c[2], -c[3], c[2] + c[4], c[3] + c[5]], PM), src, o:seq++}); notes.imgOk = (notes.imgOk || 0) + 1; }
              else notes.img++;
            }
            break;
          }
          case 'BI': {
            /* Imagen metida en el propio dibujo: se salta. */
            const b = L.b; let p = L.p;
            const id = /\bID[\s]/; let s = ''; const lim = Math.min(b.length, p + 4096);
            for (let i = p; i < lim; i++) s += String.fromCharCode(b[i]);
            const mm = id.exec(s); if (!mm) break;
            p += mm.index + 3;
            for (; p < b.length - 1; p++) if (b[p] === 69 && b[p + 1] === 73 && WS[b[p - 1]] && (p + 2 >= b.length || WS[b[p + 2]])) break;
            L.p = p + 2; notes.img++;
            break;
          }
          case 'BDC': case 'BMC': {
            let hid = false;
            if (op === 'BDC' && a[a.length - 2] === 'OC') { let pr = a[a.length - 1]; if (typeof pr === 'string') pr = (R(res && res.Properties) || {})[pr]; if (pr && pr.r !== undefined && off.has(pr.r)) hid = true; }
            mc.push(hid); if (hid) hidden++; break;
          }
          case 'EMC': if (mc.length && mc.pop()) hidden--; break;
          default: break;
        }
      } catch (e) {}
      st.length = 0;
    }
  }
  /* Imagen del PDF → «data:image/...» (JPEG tal cual; las demás, se pintan en un lienzo y salen en PNG). */
  function imageOf(rec, res){
    if (!rec || !rec.st) return null;
    const d = rec.v, W = +R(d.Width) | 0, H = +R(d.Height) | 0;
    if (!(W > 0 && H > 0) || W * H > 8e6) return null;
    let f = R(d.Filter); if (f && !Array.isArray(f)) f = [f]; f = (f || []).map(R);
    const last = f[f.length - 1];
    if (last === 'JPXDecode' || last === 'JBIG2Decode' || last === 'CCITTFaxDecode') return null;
    const cs0 = R(d.ColorSpace), csI = d.ImageMask ? null : csInfo(cs0 || 'DeviceGray', res);
    let sm = null;
    if (d.SMask) { const sr = P.REC(d.SMask); if (sr && sr.v && R(sr.v.Subtype) === 'Image') sm = sr; }
    if (last === 'DCTDecode' || last === 'DCT') {
      if (sm || (csI && csI.t === 'cmyk')) return null;
      let raw = P.bytes.subarray(rec.st.a, rec.st.b);
      if (f.length > 1) { const tmp = {st:rec.st, v:Object.assign({}, d, {Filter:f.slice(0, -1)})}; raw = P.data(tmp); if (!raw) return null; }
      if (raw.length > 4e6) return null;
      let b = ''; for (let i = 0; i < raw.length; i += 8192) b += String.fromCharCode.apply(null, raw.subarray(i, i + 8192));
      return 'data:image/jpeg;base64,' + btoa(b);
    }
    if (typeof document === 'undefined') return null;
    const px = P.data(rec); if (!px) return null;
    const bpc = d.ImageMask ? 1 : (+R(d.BitsPerComponent) || 8), nc = d.ImageMask ? 1 : Math.max(1, csI.t === 'idx' ? 1 : csI.n || 1);
    if ([1, 2, 4, 8, 16].indexOf(bpc) < 0) return null;
    const rowB = Math.ceil(W * nc * bpc / 8);
    if (px.length < rowB * H) return null;
    const sample = (row, i) => { if (bpc === 8) return row[i]; if (bpc === 16) return row[i * 2]; const bit = i * bpc, by = row[bit >> 3], sh = 8 - bpc - (bit & 7); return ((by >> sh) & ((1 << bpc) - 1)) * 255 / ((1 << bpc) - 1); };
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const cx = cv.getContext('2d'); if (!cx) return null;
    const out = cx.createImageData(W, H), o = out.data;
    const dec = R(d.Decode), inv = Array.isArray(dec) && +R(dec[0]) === 1;
    const mc = gs.fc;
    let alpha = null;
    if (sm) { const sd = sm.v, sw = +R(sd.Width) | 0, sh2 = +R(sd.Height) | 0, sb = +R(sd.BitsPerComponent) || 8, sp = P.data(sm); if (sp && sw === W && sh2 === H && sb === 8 && sp.length >= W * H) alpha = sp; }
    /* Lo más corriente (8 bits, color o grises): copia directa, rápida también en imágenes grandes. */
    if (!d.ImageMask && !inv && !Array.isArray(dec) && bpc === 8 && (csI.t === 'rgb' || csI.t === 'g')) {
      const n = csI.t === 'rgb' ? 3 : 1;
      for (let i = 0, j = 0, k = 0, N = W * H; k < N; k++, i += n, j += 4) { o[j] = px[i]; o[j + 1] = px[i + n - (n === 3 ? 2 : 1)]; o[j + 2] = px[i + n - 1]; o[j + 3] = alpha ? alpha[k] : 255; }
      cx.putImageData(out, 0, 0);
      const u0 = cv.toDataURL('image/png'); return u0.length < 6e6 ? u0 : null;
    }
    for (let y = 0; y < H; y++) {
      const row = px.subarray(y * rowB, (y + 1) * rowB);
      for (let x = 0; x < W; x++) {
        const k = (y * W + x) * 4;
        if (d.ImageMask) { const v = sample(row, x) > 127 ? 1 : 0, on = inv ? v === 1 : v === 0; o[k] = mc[0] * 255; o[k + 1] = mc[1] * 255; o[k + 2] = mc[2] * 255; o[k + 3] = on ? 255 : 0; continue; }
        const v = []; for (let c = 0; c < nc; c++) v.push(sample(row, x * nc + c) / 255);
        const rgb = csI.t === 'idx' ? toRGB(csI, [Math.round(v[0] * ((1 << Math.min(bpc, 8)) - 1))]) : toRGB(csI, v);
        o[k] = rgb[0] * 255; o[k + 1] = rgb[1] * 255; o[k + 2] = rgb[2] * 255; o[k + 3] = alpha ? alpha[y * W + x] : 255;
      }
    }
    cx.putImageData(out, 0, 0);
    const url = cv.toDataURL('image/png');
    return url.length < 6e6 ? url : null;
  }
  const node = pg.node;
  let cont = R(node.Contents);
  const parts = [];
  const list = Array.isArray(cont) ? cont : [node.Contents];
  list.forEach(r => { const rec = P.REC(r); if (rec) { try { const d = P.data(rec); if (d) parts.push(d); } catch (e) {} } });
  let total = 0; parts.forEach(p => { total += p.length + 1; });
  const all = new Uint8Array(total); let o = 0; parts.forEach(p => { all.set(p, o); o += p.length; all[o++] = 10; });
  run(all, R(pg.Resources) || {}, 0);
  /* AutoCAD dibuja sus letras SHX a rayas y deja lo que dicen en unas notas ocultas del PDF: se leen para «Convertir a 2D». */
  const shx = [];
  try {
    const A = R(node.Annots);
    if (Array.isArray(A)) A.slice(0, 5000).forEach(r => {
      const a = R(r); if (!a) return; const T = R(a.T), C = R(a.Contents), q = numArr(R(a.Rect), 4); if (!q || !C || !C.s || !T || !T.s || !/SHX/i.test(bstr(T.s))) return;
      const u = C.s[0] === 254 && C.s[1] === 255; let s = ''; if (u) for (let i = 2; i + 1 < C.s.length; i += 2) s += String.fromCharCode(C.s[i] * 256 + C.s[i + 1]); else s = bstr(C.s);
      s = s.replace(/[\r\n]+/g, ' ').trim(); if (!s) return;
      const p = ap(PM, q[0], q[1]), z = ap(PM, q[2], q[3]), x0 = Math.min(p[0], z[0]), x1 = Math.max(p[0], z[0]), y0 = Math.min(p[1], z[1]), y1 = Math.max(p[1], z[1]), w = x1 - x0, h = y1 - y0;
      const vert = h > 1.6 * w && s.length > 2, sz = Math.max(0.5, (vert ? w : h) / 1.05);
      shx.push(vert ? [s, x1 - 0.2 * sz, y1, h, sz, -90] : [s, x0, y1 - 0.2 * sz, w, sz, 0]);
    });
  } catch (e) {}
  return {W, H, items, texts, notes, shx};
}

