/* ===================== Esquemas preestablecidos: recarga de vehículo eléctrico y motores y bombas =====================
   Igual que el cuadro de vivienda: se elige una instalación, se ajustan sus datos y se crea el esquema ya dibujado,
   con los aparatos y los cables calculados según el REBT. Recarga: ITC-BT-52 (esquemas 1a a 4b). Motores y bombas:
   ITC-BT-47 (cables al 125 %, protecciones y arranque), ITC-BT-31 en piscinas y caídas de tensión de la ITC-BT-19. */

/* ---------- Cables: intensidad admisible y caída de tensión ----------
   Cobre. UNE-HD 60364-5-52:2014, tabla C.52.1 bis (aire a 40 °C) y C.52.2 bis (enterrado a 25 °C): las mismas tablas
   que la calculadora Iz. Caída con el cobre a su temperatura de servicio (70 °C PVC, 90 °C XLPE), sin reactancia. */
const CAB = (function(){
  const SCU = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240, 300];
  const COLS = ['2', '3', '4', '5a', '5b', '6a', '6b', '7a', '7b', '8a', '8b', '9a', '9b', '10a', '10b', '11', '12', '13'];
  const T52 = [[11,11.5,12.5,13.5,14,14.5,15.5,16,16.5,17,17.5,19,20,20,20,21,23,25],[15,15.5,17,18,19,20,20,21,22,23,24,26,27,26,28,30,32,34],[20,20,22,24,25,26,28,29,30,31,32,34,36,36,38,40,44,46],[25,26,29,31,32,34,36,37,39,40,41,44,46,46,49,52,57,59],[33,36,40,43,45,46,49,52,54,54,57,60,63,65,68,72,78,82],[45,48,53,59,61,63,66,69,72,73,77,81,85,87,91,97,104,110],[59,63,69,77,80,82,86,87,91,95,100,103,108,110,115,122,135,146],[72,77,86,95,100,101,106,109,114,119,124,127,133,137,143,153,168,182],[86,94,103,116,121,122,128,133,139,145,151,155,162,167,174,188,204,220],[109,118,130,148,155,155,162,170,178,185,193,199,208,214,223,243,262,282],[131,143,156,180,188,187,196,207,216,224,234,241,252,259,271,298,320,343],[150,164,179,207,217,216,226,240,251,260,272,280,293,301,314,350,373,397],[171,188,196,224,236,247,259,276,289,299,313,322,337,343,359,401,430,458],[194,213,222,256,268,281,294,314,329,341,356,368,385,391,409,460,493,523],[227,249,258,299,315,330,345,368,385,401,419,435,455,468,489,545,583,617],[259,285,295,343,360,398,396,432,414,461,468,516,524,547,549,630,674,713]];
  const MAP = {B1:{PVC3:'5a', PVC2:'6a', XLPE3:'8b', XLPE2:'10b'}, B2:{PVC3:'4', PVC2:'5a', XLPE3:'7b', XLPE2:'8b'}, C:{PVC3:'6a', PVC2:'8a', XLPE3:'9b', XLPE2:'11'}, E:{PVC3:'7a', PVC2:'9a', XLPE3:'10b', XLPE2:'12'}};
  const DCU = {PVC2:[20,27,36,44,59,76,98,118,140,173,205,233,264,296,342,387], PVC3:[17,22,29,37,49,63,81,97,115,143,170,192,218,245,282,319], XLPE2:[24,32,42,53,70,91,116,140,166,204,241,275,311,348,402,455], XLPE3:[21,27,35,44,58,75,96,117,138,170,202,230,260,291,336,380]};
  const MET = [['B1', 'Unipolares en tubo, empotrado o en superficie'], ['B2', 'Manguera en tubo'], ['C', 'Manguera grapada a la pared'], ['E', 'Manguera en bandeja perforada'], ['D1', 'Enterrado bajo tubo']];
  /* Casillas con valor en la tabla (las demás son «–» en la norma) */
  const inTab = (c, s) => { if (s > 240) return false; if (c === '2' || c === '3' || c === '4') return s <= 25; if (c === '5a' || c === '5b') return s <= 120; return true; };
  function iz(met, ins, n, s){
    const i = SCU.indexOf(s); if (i < 0) return 0;
    const key = (ins === 'XLPE' ? 'XLPE' : 'PVC') + (n >= 3 ? '3' : '2');
    if (met === 'D1') return DCU[key][i];
    const c = (MAP[met] || MAP.B1)[key];
    return inTab(c, s) ? T52[i][COLS.indexOf(c)] : 0;
  }
  const du = (I, L, s, tri, cosf, ins) => (tri ? Math.sqrt(3) : 2) * Math.max(0, L) * Math.max(0, I) * (cosf || 1) / ((ins === 'XLPE' ? 44 : 48) * s * (tri ? 400 : 230)) * 100;
  /* La sección más pequeña que lleva la corriente (Iz ≥ Ib y Iz ≥ In de la protección) sin pasar de la caída. */
  function elegir(o){
    const n = o.tri ? 3 : 2, need = Math.max(+o.Ib || 0, +o.In || 0), L = isFinite(+o.L) ? Math.max(0, +o.L) : 0;
    for (const s of SCU) {
      if (s < (o.min || 1.5)) continue;
      const z = iz(o.met, o.ins, n, s); if (!z || z < need) continue;
      const d = du(o.I != null ? o.I : need, L, s, o.tri, o.cosf, o.ins);
      if (o.dumax && d > o.dumax) continue;
      return {s, iz:z, du:d};
    }
    return null;
  }
  /* Rótulo del cable: conductores activos y tierra (ITC-BT-18, tabla 2: igual a la fase hasta 16 mm²). */
  const txt = (s, nc) => { const pe = s <= 16 ? '' : s <= 35 ? '16' : fmtN(s / 2); return `${nc}×${fmtN(s)}+T${pe} mm²`; };
  const metLab = m => (MET.find(x => x[0] === m) || MET[0])[1];
  return {MET, iz, du, elegir, txt, metLab, SCU};
})();
const fmt1 = v => String(Math.round(v * 10) / 10).replace('.', ',');
const fmt2 = v => String(Math.round(v * 100) / 100).replace('.', ',');

/* ---------- Dibujo: aparatos en cadena de arriba abajo, con ramas, recuadros y notas ----------
   Todos los aparatos de dos bornes los tienen a 10 mm arriba y abajo de su centro: cada uno se pone con su borne de
   arriba a «gap» mm del de abajo del anterior y se unen con un cable, así todo queda conectado de verdad (también
   para la simulación y para «Convertir unifilar a 2D»). */
function esqDraw(d){
  const els = d.els;
  const S = (k, x, y, p) => { const e = {type:'sym', id:uid(), k, x, y, r:0, p:Object.assign(defaults(k), p || {})}; els.push(e); return e; };
  const W = (pts, txt) => {
    const q = pts.filter((p, i) => i === 0 || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]);
    if (q.length > 1) els.push({type:'wire', id:uid(), pts:q.map(p => [p[0], p[1]]), k:'linea', n:'', txt:txt || ''});
  };
  const two = k => SYM[k] && SYM[k].t.length > 1;
  /* it: {k, p, w: texto del cable que llega, gap} · devuelve la y del borne de abajo (null si acaba en un receptor) */
  function chain(x, y, items){
    let yb = y;
    for (const it of items) {
      if (!it) continue;
      if (yb == null) break;
      const top = yb + (it.gap != null ? it.gap : 4);
      W([[x, yb], [x, top]], it.w);
      S(it.k, x, top + 10, it.p);
      yb = two(it.k) ? top + 20 : null;
    }
    return yb;
  }
  /* Barra horizontal que reparte a varias ramas */
  const bus = (y, xs) => { const a = Math.min(...xs), b = Math.max(...xs); if (b > a) W([[a, y], [b, y]]); };
  /* Bajada corta desde el último aparato hasta la barra que reparte */
  const drop = (x, y, dy) => { W([[x, y], [x, y + dy]]); return y + dy; };
  /* Recuadro; lx: la línea que entra por arriba, y el título va a su derecha para que no lo cruce (el recuadro se ensancha si el título no cabe) */
  const F = (x0, y0, x1, y1, s, lx) => {
    const tx = lx != null ? Math.round(lx - x0 + 2) : 0, tw = textW(String(s || ''), 2.8, true);
    const f = {type:'frame', id:uid(), x:Math.round(x0), y:Math.round(y0), w:Math.round(Math.max(x1, x0 + tx + 1.6 + tw + 3) - x0), h:Math.round(y1 - y0), s, dash:true};
    if (tx > 0) f.tx = tx;
    els.unshift(f);
  };
  const T = (x, y, s, size, b) => els.push({type:'text', id:uid(), x, y, s:String(s), size:size || 2.5, b:!!b, rot:0});
  return {S, W, chain, bus, drop, F, T, els};
}
/* Notas de normativa abajo a la izquierda, al lado del cajetín (A3) */
function esqNotas(D, lines, y0){
  const L = lines.filter(Boolean);
  if (!L.length) return;
  const wrap = (s, n) => { const out = []; let cur = ''; String(s).split(' ').forEach(w => { if (cur && (cur + ' ' + w).length > n) { out.push(cur); cur = '  ' + w; } else cur = cur ? cur + ' ' + w : w; }); if (cur) out.push(cur); return out; };
  const txt = ['Notas:'].concat(...L.map(s => wrap('· ' + s, 150)));
  D.T(20, y0 || 256, txt.slice(0, 10).join('\n'), 2.2);
}

/* ---------- Circuito de mando (escalera entre L y N, 230 V) ----------
   Cada escalón baja desde la barra L con sus contactos y acaba en una bobina o un piloto sobre la barra N.
   Pasos: {k, p} un aparato · {par:[A, B]} dos ramas en paralelo (la segunda, la realimentación) · {bus:[…]} varias
   columnas que salen del mismo punto. Las bobinas y los pilotos quedan alineados abajo, como en un esquema real.
   Los contactos llevan la referencia de su bobina (KM1, KT1…): así funciona en «Simular». */
function esqMando(D, x0, yL, rungs, titulo){
  const CW = 26, P = 24;
  /* Primero se mide cada escalón para saber dónde va la barra N */
  const hSeq = seq => seq.reduce((h, it) => h + (it.par ? Math.max(hSeq(it.par[0]), hSeq(it.par[1])) + 4 : it.bus ? Math.max(...it.bus.map(hSeq)) : it.end ? (it.end.k === 'piloto' ? 18 : 28) : P), 0);
  /* Separación entre columnas en mm: lo que ocupa a la derecha la de la izquierda (su etiqueta más larga) más lo que
     ocupa a la izquierda la siguiente (el accionamiento de un pulsador, por ejemplo): así ninguna línea cruza un texto */
  const ext = it => { const e = it.end || it, d = SYM[e.k]; if (!d) return [0, 0]; const l = labelOf({type:'sym', id:'', k:e.k, x:0, y:0, p:Object.assign(defaults(e.k), e.p)}); return [Math.max(0, -Math.min(d.bb[0], l ? l.bb[0] : 0)), Math.max(d.bb[2], l ? l.bb[2] : 0)]; };
  const lSeq = seq => seq.reduce((m, it) => Math.max(m, it.par ? lSeq(it.par[0]) : it.bus ? lSeq(it.bus[0]) : ext(it)[0]), 0);
  const step = (A, B) => Math.max(CW, Math.ceil(rSeq(A) + lSeq(B) + 3));
  const offs = list => { const o = [0]; for (let i = 1; i < list.length; i++) o.push(o[i - 1] + step(list[i - 1], list[i])); return o; };
  function rSeq(seq){ return seq.reduce((w, it) => Math.max(w, it.par ? step(it.par[0], it.par[1]) + rSeq(it.par[1]) : it.bus ? offs(it.bus)[it.bus.length - 1] + rSeq(it.bus[it.bus.length - 1]) : ext(it)[1]), 0); }
  const yN = Math.min(252, Math.max(yL + 90, yL + Math.max(...rungs.map(hSeq)) + 6));
  const ends = [];
  function place(seq, x, y){
    let yb = y;
    for (const it of seq) {
      if (it.par) {
        const xa = x, xb = x + step(it.par[0], it.par[1]);
        if (yb !== yL) D.W([[xa, yb], [xb, yb]]);
        const ya = place(it.par[0], xa, yb), yb2 = place(it.par[1], xb, yb), yj = Math.max(ya, yb2) + 4;
        D.W([[xa, ya], [xa, yj]]); D.W([[xb, yb2], [xb, yj], [xa, yj]]);
        yb = yj;
      } else if (it.bus) {
        const xs = offs(it.bus).map(o => x + o);
        D.bus(yb, xs);
        it.bus.forEach((s, i) => place(s, xs[i], yb));
        return yN;
      } else if (it.end) {
        const pil = it.end.k === 'piloto', top = pil ? yN - 14 : yN - 24;
        D.W([[x, yb], [x, top]]);
        D.S(it.end.k, x, top + 10, it.end.p);
        if (!pil) D.W([[x, yN - 4], [x, yN]]);
        ends.push(x);
        return yN;
      } else {
        D.W([[x, yb], [x, yb + 4]]);
        D.S(it.k, x, yb + 14, it.p);
        yb += P;
      }
    }
    return yb;
  }
  /* Alimentación: L con su fusible arriba y N abajo */
  const y0 = yL - 26;
  D.S('csL', x0, y0, {txt:'L', fn:''});
  D.W([[x0, y0], [x0, y0 + 3]]);
  D.S('fusible', x0, y0 + 13, {ref:'F0', In:'2', tipo:'gG'});
  D.W([[x0, y0 + 23], [x0, yL]]);
  const xs = offs(rungs).map(o => x0 + 22 + o);
  rungs.forEach((r, i) => place(r, xs[i], yL));
  const xr = Math.max(...xs, ...ends), right = Math.max(...rungs.map((r, i) => xs[i] + rSeq(r) + 3));
  D.W([[x0, yL], [xr, yL]]);
  D.S('csN', x0, yN, {txt:'N', fn:''});
  D.W([[x0, yN], [xr, yN]]);
  /* Solo el título, sin recuadro: los aparatos de mando van dentro del mismo cuadro (y así el 2D sale en un solo cuadro) */
  D.T(x0 - 6, y0 - 19, titulo || 'Circuito de mando · 230 V', 2.8, true);
  return {yN, xr};
}

