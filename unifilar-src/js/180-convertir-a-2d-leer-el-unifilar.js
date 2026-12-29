/* ===================== Convertir a 2D: leer el unifilar =====================
   Lee un esquema unifilar (dibujado con los símbolos de la app o abierto de un PDF, DXF, SVG…) siguiendo sus
   cables desde la entrada, y lo deja como un árbol: cada aparato, sus datos y de cuál cuelga.
   Nada se inventa: lo que no está escrito en el plano queda como dato que falta, y lo que se supone (por ejemplo,
   los polos cuando no se indican) queda apuntado para que se confirme antes de dibujar el 2D. */
const U2D = (function(){
"use strict";
const nz = s => String(s == null ? '' : s).trim();
const plain = s => nz(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const numv = v => { const m = /\d+(?:[.,]\d+)?/.exec(nz(v)); return m ? parseFloat(m[0].replace(',', '.')) : NaN; };
const es = v => String(v).replace('.', ',');

/* ---------- Tipos de aparato ----------
   f: datos que se ven (y se cambian) en la revisión. leaf: aparato del cuadro que no alimenta a nada.
   load: lo que está al final de la línea (sale del cuadro como circuito). */
const F_MT = ['ref', 'In', 'curva', 'polos', 'pdc'], F_ID = ['ref', 'In', 'sens', 'polos', 'clase'];
const TY = {
  iga:{n:'IGA (interruptor general)', f:F_MT, req:['In']},
  pia:{n:'Magnetotérmico (PIA)', f:F_MT, req:['In']},
  icp:{n:'ICP', f:['ref', 'In', 'polos'], req:['In']},
  dif:{n:'Diferencial', f:F_ID, req:['In', 'sens']},
  difr:{n:'Diferencial con rearme automático', f:F_ID, req:['In', 'sens']},
  mtd:{n:'Magnetotérmico diferencial', f:['ref', 'In', 'curva', 'sens', 'polos', 'clase'], req:['In', 'sens']},
  mccb:{n:'Automático de caja moldeada', f:['ref', 'In', 'polos', 'icu'], req:['In']},
  fus:{n:'Fusible', f:['ref', 'In', 'tipo', 'polos'], req:['In']},
  gm:{n:'Guardamotor', f:['ref', 'rango', 'polos'], req:['rango']},
  term:{n:'Relé térmico', f:['ref', 'rango'], req:['rango']},
  secc:{n:'Interruptor o seccionador', f:['ref', 'In', 'polos'], req:[]},
  cont:{n:'Contactor', f:['ref', 'In', 'polos', 'bob'], req:[]},
  tele:{n:'Telerruptor', f:['ref', 'In'], req:[]},
  hora:{n:'Reloj, minutero o crepuscular', f:['ref', 'tipo'], req:[]},
  chg:{n:'Conmutador de dos entradas', f:['ref', 'In', 'polos'], req:[]},
  kwh:{n:'Contador', f:['ref', 'nombre'], req:[]},
  bor:{n:'Bornas', f:['ref'], req:[]},
  traf:{n:'Transformador de maniobra', f:['ref', 'va', 'us'], req:[]},
  fte:{n:'Fuente de alimentación', f:['ref', 'v'], req:[]},
  vf:{n:'Variador de frecuencia', f:['ref', 'kw'], req:[]},
  arr:{n:'Arrancador suave', f:['ref', 'kw'], req:[]},
  ti:{n:'Transformador de intensidad', f:['ref', 'rel'], req:[]},
  rdif:{n:'Relé diferencial con toroidal', f:['ref', 'sens'], req:['sens']},
  ext:{n:'Otro aparato (caja con su nombre)', f:['ref', 'nombre', 'polos'], req:['nombre']},
  sob:{n:'Protector de sobretensiones', leaf:1, f:['ref', 'tipo', 'imax', 'up'], req:[]},
  volt:{n:'Voltímetro', leaf:1, f:['ref'], req:[]},
  horas:{n:'Contador de horas', leaf:1, f:['ref'], req:[]},
  relu:{n:'Relé de tensión o de fases', leaf:1, f:['ref'], req:[]},
  vig:{n:'Vigilante de aislamiento', leaf:1, f:['ref'], req:[]},
  pil:{n:'Piloto', leaf:1, f:['ref', 'color'], req:[]},
  extl:{n:'Otro aparato sin salida', leaf:1, f:['ref', 'nombre'], req:['nombre']},
  circ:{n:'Circuito o receptor', load:1, f:['circ', 'desc', 'cable', 'pot'], req:[]},
  tt:{n:'Toma de tierra', load:1, f:['desc'], req:[]},
  no:{n:'No es un aparato: quitarlo', f:[], req:[]}
};
const PSET = {'1P':1, '1P+N':2, '2P':2, '3P':3, '3P+N':4, '4P':4};
const normPol = v => { const t = nz(v).toUpperCase().replace(/\s+/g, ''); return PSET[t] ? t : ''; };

/* ---------- Leer los textos de un aparato ----------
   Reconoce intensidad, curva, polos, sensibilidad, tipo, poder de corte, cable, potencia, circuito y referencia
   en las formas en que lo escriben los programas y los instaladores: «C16», «16 A curva C», «2x40A/30mA», «II 25 A»,
   «40/2/30 mA», «In=16A», «2x2,5+T mm²»… */
const AMPS = new Set([0.5, 1, 1.6, 2, 2.5, 3, 4, 5, 6, 6.3, 7.5, 8, 9, 10, 12, 13, 15, 16, 18, 20, 25, 30, 32, 35, 38, 40, 45, 50, 60, 63, 65, 70, 75, 80, 90, 95, 100, 115, 125, 150, 160, 200, 225, 250, 300, 315, 320, 350, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3200, 4000]);
const SECS = new Set([0.5, 0.75, 1, 1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240, 300]);
const SENSV = new Set([6, 10, 30, 100, 300, 500, 1000, 3000, 5000, 10000, 30000]);
const ROM = {I:1, II:2, III:3, IV:4, IIII:4};
const fnum = s => parseFloat(String(s).replace(',', '.'));
/* dev: el texto es de un aparato (así «2x16» son polos y amperios, no un cable). */
function leerTextos(lines, dev){
  const o = {ins:[], rest:[], raw:lines.slice()};
  const set = (k, v) => { if (v != null && v !== '' && o[k] == null) o[k] = v; };
  lines.forEach(raw => {
    let s = ' ' + nz(raw).replace(/\s+/g, ' ') + ' ';
    if (!s.trim()) return;
    const take = (re, fn) => { const m = re.exec(s); if (!m) return false; if (fn(m) === false) return false; s = s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length); return true; };
    /* Sensibilidad */
    const hadS = take(/(?:I\s*(?:Δ|∆|d|D)\s*n?\s*[=:]?\s*)?(\d+(?:[.,]\d+)?)\s*m\s?A\b/, m => { const v = fnum(m[1]); if (!SENSV.has(v)) return false; set('sens', String(v)); })
      || take(/(?:I\s*(?:Δ|∆|d|D)\s*n?\s*[=:]?\s*)?\b0[.,](0?[135]|01|03|05)0?\s*A\b/, m => { const v = Math.round(fnum('0.' + m[1]) * 1000); if (!SENSV.has(v)) return false; set('sens', String(v)); });
    if (hadS) {
      /* «40/2/30 mA», «2/40/30 mA», «2x40/30 mA» */
      take(/\b(\d{1,3})\s*[\/x×]\s*(\d{1,3})\s*[\/-]?\s*(?=\s)/i, m => {
        const a = +m[1], b = +m[2];
        if ((a === 2 || a === 4) && AMPS.has(b) && b >= 10) { set('polos', a + 'P'); o.ins.push(b); return true; }
        if ((b === 2 || b === 4) && AMPS.has(a) && a >= 10) { set('polos', b + 'P'); o.ins.push(a); return true; }
        return false;
      });
    }
    /* Poder de corte */
    take(/(\d+(?:[.,]\d+)?)\s*k\s?A\b/, m => { set('pdc', es(fnum(m[1]))); });
    take(/\b(3000|4500|6000|10000|15000|22000|25000)\s*A?\b/, m => { set('pdc', es(+m[1] / 1000)); });
    /* Cable */
    take(/\b\d\s?G\s?\d+(?:[.,]\d+)?(?:\s*mm\s*[²2]?)?/i, m => { const v = fnum(/G\s?(\d+(?:[.,]\d+)?)/i.exec(m[0])[1]); if (!SECS.has(v)) return false; set('cable', m[0].trim()); });
    take(/\(?\b[1-5]\s?[x×]\s?\(?\s?(?:1\s?[x×]\s?)?(\d+(?:[.,]\d+)?)\)?(?:\s*mm\s*[²2]?)?(?:\s*\+\s*(?:\d\s?[x×]\s?)?(?:TT?x?|PE|CP|N)?\s*[x×]?\s*(?:\d+(?:[.,]\d+)?)?)*(?:\s*mm\s*[²2]?)?(?!\s*(?:A\b|A\/|\/|\d))/i, m => {
      const v = fnum(m[1]), sure = /mm|\+|[.,]5/.test(m[0]);
      if (!SECS.has(v) || (dev && !sure)) return false;
      set('cable', m[0].trim());
    });
    take(/(\d+(?:[.,]\d+)?)\s*mm\s*[²2]/i, m => { if (!SECS.has(fnum(m[1]))) return false; set('cable', m[0].trim()); });
    /* Polos e intensidad juntos: «2x16A» */
    take(/\b([1-4])\s?[x×]\s?(\d+(?:[.,]\d+)?)\s?A?\b/i, m => { const v = fnum(m[2]); if (!AMPS.has(v) || (!dev && !/A\s*$/i.test(m[0]))) return false; set('polos', m[1] + 'P'); o.ins.push(v); });
    /* Polos */
    take(/\b([13])\s?P\s?\+\s?N\b/i, m => { set('polos', m[1] + 'P+N'); })
      || take(/\b(3\s?F|3\s?L)\s?\+\s?N\b/i, () => { set('polos', '3P+N'); })
      || take(/\b(F|L|1\s?F)\s?\+\s?N\b/, () => { set('polos', '1P+N'); })
      || take(/\b(I{1,3})\s?\+\s?N\b/, m => { if (m[1] === 'II') return false; set('polos', ROM[m[1]] + 'P+N'); })
      || take(/\b([1-4])\s?P(?:olos?)?\b\.?/i, m => { set('polos', m[1] + 'P'); })
      || take(/\b([1-4])\s?polos?\b/i, m => { set('polos', m[1] + 'P'); })
      || take(/\b(unipolar\s?\+\s?N|unipolar|bipolar|tripolar\s?\+\s?N|tripolar|tetrapolar|omnipolar)\b/i, m => { const t = m[1].toLowerCase().replace(/\s/g, ''); if (t === 'omnipolar') return true; set('polos', {'unipolar+n':'1P+N', unipolar:'1P', bipolar:'2P', 'tripolar+n':'3P+N', tripolar:'3P', tetrapolar:'4P'}[t]); })
      || take(/(^|[\s(\/-])(II|III|IV|IIII)(?=[\s)\/,.-])/, m => { set('polos', ROM[m[2]] + 'P'); });
    /* Curva, con o sin la intensidad pegada */
    take(/\bcurva\s*[:=]?\s*["'«(]?\s*([BCDKZ])\b["'»)]?/i, m => { set('curva', m[1].toUpperCase()); });
    take(/\b(\d{1,4}(?:[.,]\d)?)\s?A\s*[-\/,.· ]?\s*\(?([BCD])\)?(?=[\s,;.)\/-])/, m => { const v = fnum(m[1]); if (!AMPS.has(v)) return false; set('curva', m[2]); o.ins.push(v); });
    take(/(^|[\s(\/])([BCD])\s?-?\s?(\d{1,3})\s?A\b/, m => { const v = +m[3]; if (!AMPS.has(v)) return false; set('curva', m[2]); o.ins.push(v); });
    /* «C16» suelto: curva C de 16 A, o el circuito C16. Se decide luego, con lo demás que haya escrito. */
    take(/(^|[\s(\/])([BCD])-?(\d{1,3})(?=[\s,;.)\/-])(?![.,]\d)/, m => { const v = +m[3]; (o.cx = o.cx || []).push({c:m[2], v}); });
    /* Tipo de diferencial */
    take(/\b(?:tipo|clase)\s*[:=]?\s*["'«(]?\s*(AC|A\s?-?\s?S\.?I|SI|HPI|A|F|B\+?)(?=[\s"'»),;.\/-])/i, m => { const t = m[1].toUpperCase().replace(/[\s.]/g, ''); set('clase', t === 'SI' || t === 'HPI' || t === 'ASI' || t === 'A-SI' ? 'A-SI' : t); });
    if (hadS || o.sens) take(/(^|[\s(\/,-])(AC|SI)(?=[\s),;.\/-])/, m => { set('clase', m[2] === 'SI' ? 'A-SI' : 'AC'); }) || take(/superinmuni\w*/i, () => { set('clase', 'A-SI'); });
    /* Margen de regulación: «4-6,3 A» */
    take(/\b(\d+(?:[.,]\d+)?)\s?(?:-|–|\.\.\.|…|a)\s?(\d+(?:[.,]\d+)?)\s?A\b/, m => { if (fnum(m[1]) >= fnum(m[2])) return false; set('rango', es(fnum(m[1])) + '-' + es(fnum(m[2]))); });
    take(/^\s*(\d+(?:[.,]\d+)?)\s?[-–]\s?(\d+(?:[.,]\d+)?)\s*$/, m => { const a = fnum(m[1]), b = fnum(m[2]); if (a >= b || b > 2500 || b > 3 * a) return false; set('rango', es(a) + '-' + es(b)); });
    /* Potencia */
    take(/(\d+(?:[.,]\d+)?)\s*(k\s?W|W|kVA|VA|CV)\b/i, m => { set('pot', m[1] + ' ' + m[2].replace(/\s/g, '')); });
    /* Intensidad */
    for (let i = 0; i < 4; i++) if (!take(/(?:\bI\s?n?\s*[=:]\s*)?(?:^|[\s(=:\/x×-])(\d{1,4}(?:[.,]\d+)?)\s?A(?:mp)?\b\.?/i, m => { const v = fnum(m[1]); if (!AMPS.has(v)) return false; o.ins.push(v); })) break;
    take(/\bI\s?n?\s*[=:]\s*(\d{1,4}(?:[.,]\d+)?)\b/, m => { const v = fnum(m[1]); if (!AMPS.has(v)) return false; o.ins.push(v); });
    take(/\bbobina\s*[:=]?\s*(\d{2,3})\s*V\b/i, m => { set('bob', m[1]); });
    /* Circuito y referencia */
    take(/(^|[\s(])C\s?[-.]?\s?(\d{1,2}(?:[.,]\d+)?)(?=[\s,;:.)\/-])/, m => { set('circ', 'C' + m[2].replace(',', '.')); });
    take(/(^|\s)[-=+]?((?:Q|QF|QM|QA|QD|KM|KA|KT|K|F|FU|FR|FT|ID|IG|IM|PIA|MT|MG|S|SA|SB|T|TR|U|G|M|H|X|XT|P|TI|KWH|I|A|D|DI|CS|V|E|L|R|C|SC|CGD|EV|MO|FV|SF)\s?-?\d{1,3}(?:\.\d+)?)(?=[\s,;:.)-])/, m => { set('ref', m[2].replace(/\s/g, '')); });
    /* Una B, C o D sola, junto a los datos del aparato, es la curva. */
    if (dev) take(/(^|[\s,;\/(])([BCD])(?=[\s,;\/)])/, m => { const solo = nz(s) === m[2]; if (!solo && !o.ins.length && !o.pdc && !o.polos) return false; if (o.curva == null) o.curva = m[2]; });
    s = s.replace(/\s+/g, ' ').replace(/^[\s\-·:;,\/|()]+|[\s\-·:;,\/|(]+$/g, '');
    if (s) o.rest.push(s);
  });
  o.ins = [...new Set(o.ins)];
  if (o.ins.length) o.In = es(o.ins[0]);
  return o;
}
/* «C16» suelto: si ya hay una intensidad escrita aparte, es el nombre del circuito; si no la hay, es curva e intensidad. */
function resolverC(a, dev){
  (a.cx || []).forEach(x => {
    const esAmp = AMPS.has(x.v) && x.v >= 1, nom = x.c + x.v;
    if (!dev) { if (x.c === 'C' && !a.circ) a.circ = nom; else a.rest.push(nom); return; }
    if (a.In == null && esAmp && !(x.c === 'C' && x.v < 6)) {
      a.In = es(x.v); a.ins.push(x.v); a.curva = a.curva || x.c;
      if (x.c === 'C') a.soloC = nom;
      if (x.c === 'C' && x.v <= 13) a.dudaC = nom;
    } else if (x.c === 'C' && !a.circ) a.circ = nom; else a.rest.push(nom);
  });
  delete a.cx;
  return a;
}
/* Quita las palabras que solo dicen qué aparato es: lo que queda es un nombre de verdad («Alumbrado cocina»). */
const sinTipo = t => nz(t).split(/\s+/).filter(w => !/^(i\.?g\.?a\.?|i\.?c\.?p\.?(-m)?|i\.?d\.?|i\.?a\.?|p\.?i\.?a\.?|i\.?\s?dif\.?|dif\.?|int\.?|interruptor|aut\.?|autom\S*|magnetot\S*|magn\.?|mag\.?|dif[ae]\S*|general|curva|tipo|clase|bipolar|unipolar|tripolar|tetrapolar|in|a|de|[-·,;:.|\/()]+)$/.test(plain(w))).join(' ').replace(/^[\s\-·,;:.]+|[\s\-·,;:]+$/g, '');
/* Qué aparato dice el texto que es (o null). */
function tipoDeTexto(lines, a){
  const t = ' ' + lines.map(plain).join(' | ') + ' ';
  const has = re => re.test(t), conA = a.In != null || a.curva;
  if (has(/sobretens|limitador|descargador|\bspd\b|\bdps\b|\bpst\b|\bpcs\b/)) return 'sob';
  if (has(/rele dif|toroid/)) return 'rdif';
  if (a.sens != null || has(/diferencial|\bdif\b|\bi\.?d\.?[\s|]|\bid\d|\bddr\b/)) {
    if (has(/magnetot[a-z]*[\s-]*dif|dif[a-z.]*[\s-]*magnetot|combinad|\brcbo\b/) || (a.curva && a.sens != null && a.In != null)) return 'mtd';
    return has(/rearm|reconec/) ? 'difr' : 'dif';
  }
  if (has(/\bi\.?g\.?a\b\.?|interruptor general|general automatico|automatico general|\biag\b/)) return 'iga';
  if (has(/\bicp(-m)?\b|\bi\.c\.p/)) return 'icp';
  if (has(/\bcgp\b|caja general|\bcpm\b|caja de proteccion/)) return 'ext';
  if (has(/guardamotor|disyuntor motor|\bdisy/)) return 'gm';
  if (has(/rele termico|\btermico\b|relé term/)) return 'term';
  if (has(/telerr/)) return 'tele';
  if (has(/contactor|\bbobina\b/) || (/^-?KM\d/.test(nz(a.ref)) && !a.curva)) return 'cont';
  if (has(/reloj|horari|astronom|minuter|crepuscul|fotocel|temporiz/)) return 'hora';
  if (has(/fusible|\bfus\b|\bgg\b|\bgl\b|\bam\b.*\bnh|\bnh\s?\d/)) return 'fus';
  if (has(/contador|\bkwh\b/)) return 'kwh';
  if (has(/caja moldeada|\bregulable\b/)) return 'mccb';
  if (has(/seccionador|corte en carga|interruptor secc/)) return 'secc';
  if (has(/variador|\bvfd\b/)) return 'vf';
  if (has(/arrancador suave|arrancador elec/)) return 'arr';
  if (has(/conmutad|red.{0,3}grupo/)) return 'chg';
  if (has(/transformador|\btrafo\b|\bsai\b|\bups\b|inversor/)) return 'ext';
  if (has(/magnetot|\bpia\b|automatico|\bi\.a\b|\baut\b|\bmagn/) || a.curva || (a.pdc && conA)) return 'pia';
  return null;
}

/* ---------- Geometría ---------- */
const dSeg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy; let t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]); };
const dPoly = (p, pts) => { let d = 1e9; for (let i = 0; i + 1 < pts.length; i++) { const v = dSeg(p, pts[i], pts[i + 1]); if (v < d) d = v; } return d; };
const bbOf = pts => pts.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [1e9, 1e9, -1e9, -1e9]);
const inBB = (p, b, g) => p[0] >= b[0] - g && p[0] <= b[2] + g && p[1] >= b[1] - g && p[1] <= b[3] + g;
const gapBB = (a, b) => Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]), Math.max(0, a[1] - b[3], b[1] - a[3]));
function UF(){ const p = new Map(); const f = x => { if (!p.has(x)) p.set(x, x); let r = x; while (p.get(r) !== r) r = p.get(r); while (p.get(x) !== r) { const n = p.get(x); p.set(x, r); x = n; } return r; }; return {f, u:(a, b) => { const x = f(a), y = f(b); if (x !== y) p.set(x, y); }}; }

/* ---------- Símbolos de la app ---------- */
const CSPOL = {'1':'1P', '1N':'1P+N', '2':'2P', '3':'3P', '3N':'3P+N', '4':'4P'};
function natural(s){
  const k = s.k, p = s.p || {}, d = SYM[k], nom = d.n.replace(/ \(.*\)$/, '');
  const D = (kk, q, x) => Object.assign({cls:'dev', k:kk, p:q}, x || {}), L = (q, x) => Object.assign({cls:'load', k:'circ', p:q}, x || {});
  const mt = kk => D(kk, {ref:nz(p.ref), In:nz(p.In), curva:nz(p.curva), polos:nz(p.polos), pdc:nz(p.pdc), nombre:/^(iga|pia|icp|ia)?$/i.test(nz(p.tipo)) ? '' : nz(p.tipo)});
  const rg = v => { v = nz(v).replace(/\s*A$/i, '').replace(/[–—]/g, '-').replace(/\s/g, ''); return v; };
  switch (k) {
    case 'iga': return mt('iga');
    case 'pia': case 'icp': return mt(/IGA/i.test(p.tipo || '') ? 'iga' : k === 'icp' || /ICP/i.test(p.tipo || '') ? 'icp' : 'pia');
    case 'magnetico': return D('pia', {ref:nz(p.ref), In:nz(p.In), curva:'', polos:nz(p.polos), pdc:'', nota:'solo magnético'});
    case 'mccb': return D('mccb', {ref:nz(p.ref), In:nz(p.In), polos:nz(p.polos), icu:nz(p.icu), nota:nz(p.ir) ? 'regulado a ' + un(p.ir, 'A') : ''});
    case 'dif': case 'difrearme': return D(k === 'dif' ? 'dif' : 'difr', {ref:nz(p.ref), In:nz(p.In), sens:nz(p.sens), polos:nz(p.polos), clase:nz(p.clase)});
    case 'mtdif': return D('mtd', {ref:nz(p.ref), In:nz(p.In), curva:nz(p.curva), sens:nz(p.sens), polos:nz(p.polos), clase:nz(p.clase)});
    case 'fusible': case 'fusec': return D('fus', {ref:nz(p.ref), In:nz(p.In), tipo:nz(p.tipo), polos:nz(p.polos), nota:k === 'fusec' ? 'seccionable' : ''});
    case 'guardamotor': return D('gm', {ref:nz(p.ref), rango:rg(p.In), polos:nz(p.polos)});
    case 'termico': return D('term', {ref:nz(p.ref), rango:rg(p.In)});
    case 'reledif': return D('rdif', {ref:nz(p.ref), sens:nz(p.sens), ret:nz(p.ret)});
    case 'interruptor': case 'seccionador': case 'intsec': return D('secc', {ref:nz(p.ref), In:nz(p.In), polos:nz(p.polos), nota:nom.toLowerCase()});
    case 'contactor': return D('cont', {ref:nz(p.ref), In:nz(p.In), polos:nz(p.polos), bob:nz(p.bobina)});
    case 'telerruptor': return D('tele', {ref:nz(p.ref), In:nz(p.In)});
    case 'horario': return D('hora', {ref:nz(p.ref), tipo:nz(p.tipo)});
    case 'fotocelula': return D('hora', {ref:nz(p.ref), tipo:'Crepuscular'});
    case 'conmutacion': case 'conmutador': return D('chg', {ref:nz(p.ref), In:nz(p.In), polos:'', nombre:nz(p.nombre)}, {groups:[[0], [1], [2]], chg:1});
    case 'contador': return D('kwh', {ref:nz(p.ref), nombre:nz(p.nombre)});
    case 'cgp': return D('ext', {ref:'', nombre:nz(p.nombre) || 'CGP', nota:nz(p.In) ? 'Fusibles ' + un(p.In, 'A') : '', polos:''}, {out:1});
    case 'cpm': return D('ext', {ref:'', nombre:nz(p.nombre) || 'CPM', nota:nz(p.In) ? 'Fusibles ' + un(p.In, 'A') : '', polos:''}, {out:1});
    case 'trafo': case 'trafo3': case 'autotrafo': case 'inversor': case 'sai': return D('ext', {ref:nz(p.ref), nombre:nom, nota:jn(un(p.pot, k === 'inversor' ? 'kW' : 'kVA'), p.rel, p.grupo), polos:''}, {out:k !== 'sai' && k !== 'inversor' ? 1 : 0});
    case 'trafoseg': return D('traf', {ref:nz(p.ref), va:nz(p.pot), us:nz(p.rel)});
    case 'fuente': return D('fte', {ref:nz(p.ref), v:nz(p.sal)});
    case 'variador': return D('vf', {ref:nz(p.ref), kw:nz(p.pot)});
    case 'arrsuave': return D('arr', {ref:nz(p.ref), kw:nz(p.pot)});
    case 'estrella': return D('ext', {ref:nz(p.ref), nombre:nom, nota:un(p.pot, 'kW'), polos:''});
    case 'ti': return D('ti', {ref:nz(p.ref), rel:nz(p.rel)});
    case 'amperimetro': case 'vatimetro': case 'analizador': case 'rectificador': case 'inductancia': case 'resLinea': case 'diodo': case 'conector':
      return D('ext', {ref:nz(p.ref), nombre:nz(p.nombre) || nom, nota:nz(p.rango || p.val), polos:''});
    case 'borne': return D('bor', {ref:nz(p.ref)});
    case 'sobret': return D('sob', {ref:nz(p.ref), tipo:'', imax:nz(p.imax), up:nz(p.up), nota:nz(p.tipo)});
    case 'descargador': return D('sob', {ref:nz(p.ref), tipo:'1', imax:nz(p.iimp), up:'', nota:'descargador tipo 1'});
    case 'voltimetro': return D('volt', {ref:nz(p.ref)});
    case 'horas': return D('horas', {ref:nz(p.ref)});
    case 'releU': return D('relu', {ref:nz(p.ref), nota:nz(p.tipo)});
    case 'vigilante': return D('vig', {ref:nz(p.ref)});
    case 'piloto': return D('pil', {ref:nz(p.ref), color:nz(p.color), nota:nz(p.nombre)});
    case 'frecuencimetro': case 'cosfimetro': case 'tt': case 'batcond': case 'condensador': case 'led':
      return D('extl', {ref:nz(p.ref), nombre:nom, nota:nz(p.kvar) ? un(p.kvar, 'kvar') : nz(p.val || p.rel)}, {groups:[[0]]});
    case 'salida': return L({circ:nz(p.circ), desc:nz(p.desc), cable:nz(p.cable), pot:nz(p.pot), extra:nz(p.extra)}, {salida:1});
    case 'derivacion': return {cls:'union'};
    case 'tierra': case 'tierraPE': case 'masa': return {cls:'load', k:'tt', p:{desc:nz(p.nombre) || 'Toma de tierra', extra:nz(p.res) ? 'R ≤ ' + un(p.res, 'Ω') : ''}};
    case 'barra': return /neutro/i.test(p.nombre || '') ? {cls:'skip', why:'la barra de neutro'} : {cls:'load', k:'tt', p:{desc:nz(p.nombre) || 'Barra de tierra'}};
    case 'remision': return {cls:'rem', key:nz(p.txt).toUpperCase(), dest:nz(p.dest)};
    case 'motor': return L({circ:nz(p.ref), desc:'Motor ' + (nz(p.fases) || '3~'), cable:'', pot:nz(p.pot) ? un(p.pot, 'kW') : ''}, {fases:/1/.test(p.fases || '') ? 1 : 3});
  }
  if (d.cs) return deCade(s, d, p);
  if (d.kind === 'source') return {cls:'src', p:{nombre:nz(p.nombre) || nom, tension:nz(p.tension), sistema:nz(p.sistema), ref:nz(p.ref), pot:nz(p.pot)}, fv:k !== 'red'};
  if (d.kind === 'coil') return D('extl', {ref:nz(p.ref), nombre:nom, nota:nz(p.nombre)}, {groups:[[0]]});
  if (d.kind === 'switch' || d.kind === 'cond') return D('ext', {ref:nz(p.ref), nombre:nz(p.nombre) || nom, polos:d.cat === 'mando' ? '1P' : ''});
  if (d.kind === 'earth') return {cls:'skip', why:nom};
  /* Lo demás son receptores: el nombre que lleven y su potencia. */
  const pot = nz(p.pot);
  return L({circ:nz(p.ref), desc:nz(p.nombre) || jn(nom, p.tipo), cable:'', pot:pot ? un(pot, /k/i.test(((d.props || []).find(q => q.k === 'pot') || {}).u || 'W') ? 'kW' : 'W') : ''});
}
/* Símbolos de CADe SIMU (una raya por hilo): los de fuerza valen igual, con todos sus hilos juntos; los de mando no son del unifilar. */
function deCade(s, d, p){
  const k = s.k, n = d.t.length, names = nz(((d.props || []).find(q => q.k === 'b') || {}).d).split(/\s+/);
  const ti = d.t.map((t, i) => [t, i]), top = ti.filter(q => q[0][2] === 'n').map(q => q[1]), bot = ti.filter(q => q[0][2] !== 'n').map(q => q[1]);
  const m = /(1N|3N|1|2|3|4)$/.exec(k), pol = m ? CSPOL[m[1]] : '', a = resolverC(leerTextos([nz(p.fn)].filter(Boolean), true), true);
  const q = {ref:nz(p.ref), In:a.In || '', curva:a.curva || '', polos:pol, sens:a.sens || '', clase:a.clase || '', pdc:a.pdc || '', nombre:a.rest.join(' ')};
  const D = (kk, x) => ({cls:'dev', k:kk, p:Object.assign(q, x || {}), groups:[top, bot], multi:1});
  if (/^csAut/.test(k)) return D(/IGA/i.test(p.ref + ' ' + p.fn) ? 'iga' : 'pia');
  if (/^csDif/.test(k)) return D('dif', {polos:/3N/.test(k) ? '4P' : '2P'});
  if (/^cs(Fus|Sec)/.test(k)) return D('fus', {tipo:''});
  if (/^csDis/.test(k)) return D('gm', {rango:a.rango || a.In || ''});
  if (k === 'csTerm3') return D('term', {rango:a.rango || a.In || ''});
  if (/^csLim/.test(k)) return {cls:'dev', k:'sob', p:{ref:nz(p.ref), tipo:'', imax:'', up:'', nota:nz(p.fn)}, groups:[top], multi:1};
  if (/^csKM/.test(k)) return D('cont', {bob:''});
  if (/^csInt\d/.test(k)) return D('secc', {nota:'interruptor'});
  if (/^csVar[23]/.test(k)) return D('vf', {kw:(/([\d.,]+)\s*kW/i.exec(a.pot || '') || [])[1] || ''});
  if (k === 'csArr') return D('arr', {kw:(/([\d.,]+)\s*kW/i.exec(a.pot || '') || [])[1] || ''});
  if (k === 'csFuente') return D('fte', {v:''});
  if (/^csMang/.test(k)) return {cls:'union', groups:[ti.map(z => z[1])]};
  if (/^csReg/.test(k)) return D('bor');
  if (d.rem) return {cls:'rem', key:nz(p.txt).toUpperCase(), dest:nz(p.dest)};
  if (k === 'csTierra') return {cls:'skip', why:''};
  if (d.kind === 'source' && k !== 'csBateria') { const L = nz(((d.props || []).find(z => z.k === 'txt') || {}).d).split(/\s+/), g = L.map((x, i) => [x, i]).filter(z => z[0] !== 'PE').map(z => z[1]); return g.length ? {cls:'src', cade:L, p:{nombre:'Red', tension:'', sistema:L.includes('L3') ? (L.includes('N') ? '3L+N+PE' : '3L+PE') : 'L+N+PE'}, groups:[g], multi:1} : {cls:'skip', why:''}; }
  if (/^csM/.test(k)) { const g = top.filter(i => names[i] !== 'PE'); return {cls:'load', k:'circ', p:{circ:nz(p.ref), desc:jn(d.n, p.fn), cable:'', pot:''}, groups:[g], fases:/3/.test(d.n) || top.length >= 3 ? 3 : 1, multi:1}; }
  if (/^cs(Cto|Man|Sen|Bob)$/.test(d.cat)) return {cls:'ctrl'};
  if (d.kind === 'load') return {cls:'load', k:'circ', p:{circ:nz(p.ref), desc:jn(d.n, p.fn), cable:'', pot:''}, groups:[top], multi:1};
  return D('ext', {nombre:d.n, polos:pol});
}

/* ---------- Símbolos de otros programas: qué son por su dibujo ---------- */
const blanco = c => !c || /^#f[a-f0-9]f[a-f0-9]f[a-f0-9]$/i.test(c);
/* Quita del dibujo de un símbolo las rayitas que son letras (textos SHX de AutoCAD). */
function sinLetras(d, e, shx){
  const c = q => { if (q[0] === 'p') { let x = 0, y = 0; const n = q[1].length / 2; for (let i = 0; i < q[1].length; i += 2) { x += q[1][i]; y += q[1][i + 1]; } return [x / n, y / n]; } return typeof q[1] === 'number' ? [q[1], q[2]] : null; };
  return Object.assign({}, d, {g:d.g.filter(q => { const p = c(q); if (!p) return true; const a = [e.x + p[0], e.y + p[1]]; return !shx.some(t => inBB(a, t.bb, 0.15)); })});
}
function forma(def, K){
  let segs = [], rects = []; const rond = [], fills = []; let arcs = 0;
  def.g.forEach(q => {
    if (q[0] === 'c') { (blanco(q[6]) ? rond : fills).push({x:q[1], y:q[2], rx:q[3], ry:q[3], round:1}); return; }
    if (q[0] === 'e') { (blanco(q[7]) ? rond : fills).push({x:q[1], y:q[2], rx:q[3], ry:q[4], round:1}); return; }
    if (q[0] === 'a') { arcs++; return; }
    if (q[0] !== 'p') { arcs++; return; }
    const pts = []; for (let i = 0; i + 1 < q[1].length; i += 2) pts.push([q[1][i], q[1][i + 1]]);
    const n = pts.length, b = bbOf(pts), end = pts[n - 1], close = q[2] || Math.hypot(end[0] - pts[0][0], end[1] - pts[0][1]) < 0.05, fill = !blanco(q[5]);
    if (close && n >= 8) {
      const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, rx = (b[2] - b[0]) / 2, ry = (b[3] - b[1]) / 2;
      if (rx > 0.1 && ry > 0.1 && pts.every(p => Math.abs(Math.hypot((p[0] - cx) / rx, (p[1] - cy) / ry) - 1) < 0.12)) { (fill ? fills : rond).push({x:cx, y:cy, rx, ry, round:1}); return; }
    }
    if (fill) { fills.push({x:(b[0] + b[2]) / 2, y:(b[1] + b[3]) / 2, rx:(b[2] - b[0]) / 2, ry:(b[3] - b[1]) / 2, n}); return; }
    if (close && n >= 4 && n <= 5 && pts.every(p => (Math.abs(p[0] - b[0]) < 0.06 || Math.abs(p[0] - b[2]) < 0.06) && (Math.abs(p[1] - b[1]) < 0.06 || Math.abs(p[1] - b[3]) < 0.06))) { rects.push(b); return; }
    if (n > 14) { arcs++; return; }
    const m = close ? n : n - 1;
    for (let i = 0; i < m; i++) { const a = pts[i], c = pts[(i + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 0.08) continue; segs.push({a, b:c, L, o:Math.abs(a[1] - c[1]) < 0.06 ? 'h' : Math.abs(a[0] - c[0]) < 0.06 ? 'v' : 'd'}); }
  });
  /* Cajas dibujadas con cuatro líneas sueltas */
  const hs = segs.filter(s => s.o === 'h'), vs = segs.filter(s => s.o === 'v'), gone = new Set(), e = 0.15;
  hs.forEach(h => hs.forEach(h2 => {
    if (h2.a[1] - h.a[1] < 0.8 || gone.has(h) || gone.has(h2)) return;
    const x0 = Math.min(h.a[0], h.b[0]), x1 = Math.max(h.a[0], h.b[0]);
    if (Math.abs(Math.min(h2.a[0], h2.b[0]) - x0) > e || Math.abs(Math.max(h2.a[0], h2.b[0]) - x1) > e) return;
    const side = x => vs.find(v => !gone.has(v) && Math.abs(v.a[0] - x) < e && Math.min(v.a[1], v.b[1]) < h.a[1] + e && Math.max(v.a[1], v.b[1]) > h2.a[1] - e);
    const v1 = side(x0), v2 = side(x1); if (!v1 || !v2 || v1 === v2) return;
    [h, h2, v1, v2].forEach(s => gone.add(s)); rects.push([x0, h.a[1], x1, h2.a[1]]);
  }));
  segs = segs.filter(s => !gone.has(s));
  const diag = segs.filter(s => s.o === 'd'), mid = s => [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2], pend = s => (s.b[1] - s.a[1]) / (s.b[0] - s.a[0]);
  const enX = new Set(); let cross = 0;
  for (let i = 0; i < diag.length; i++) for (let j = i + 1; j < diag.length; j++) {
    const p = diag[i], q = diag[j]; if (enX.has(p) || enX.has(q) || p.L > 5 * K || q.L > 5 * K || p.L / q.L > 1.7 || q.L / p.L > 1.7) continue;
    const a = mid(p), b = mid(q); if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.4 * K || pend(p) * pend(q) >= 0) continue;
    enX.add(p); enX.add(q); cross++;
  }
  const solo = diag.filter(s => !enX.has(s)), blade = solo.filter(s => s.L >= 2.8 * K), hor = segs.filter(s => s.o === 'h');
  const toro = rond.some(c => Math.max(c.rx, c.ry) >= 0.6 * K && Math.max(c.rx, c.ry) <= 5 * K);
  const par = diag.length && diag.every(s => pend(s) * pend(diag[0]) > 0 && s.L <= 5.5 * K);
  /* Rayitas paralelas cortas dentro del propio símbolo: sus polos. */
  const ray = solo.filter(s => s.L < 2.8 * K && s.L > 1.2 * K), marks = ray.length >= 2 && ray.length <= 4 && ray.every(s => pend(s) * pend(ray[0]) > 0) ? ray.length : 0;
  const dentroCaja = blade.length && rects.some(r => blade.every(s => [s.a, s.b].every(p => inBB(p, r, 0.35))));
  const o = {marks, cross, toro, blade:blade.length, diag:diag.length, nr:rects.length, rond, rects, arcs, c:'?'};
  const none = !segs.length && !rects.length && !rond.length && !arcs;
  if (none && fills.length && fills.every(f => f.round && f.rx <= 1.5 * K)) o.c = 'dot';
  else if (none && fills.length) o.c = 'arrow';
  else if (par && !cross && diag.length === segs.length && !rects.length && !rond.length && !fills.length && !arcs && diag.length <= 5) o.c = 'marks';
  else if (rects.length && diag.length && hor.length >= 3) o.c = 'sob';
  else if (!rects.length && !rond.length && !diag.length && !fills.length && hor.length >= 3 && new Set(hor.map(h => h.L.toFixed(1))).size >= 3) o.c = 'earth';
  else if (blade.length && !dentroCaja && !(rects.length && Math.max(rects[0][2] - rects[0][0], rects[0][3] - rects[0][1]) > 1.6 * blade[0].L)) o.c = 'sw';
  else if (rects.length === 1 && !rond.length && !diag.length && !arcs && (() => { const r = rects[0], w = r[2] - r[0], h = r[3] - r[1], a = Math.max(w, h) / Math.min(w, h); return a >= 1.7 && a <= 6 && Math.max(w, h) <= 18 * K && Math.min(w, h) <= 6 * K; })()) o.c = 'fuse';
  else if (rects.length) o.c = 'box';
  else if (rond.length) o.c = 'circ';
  else if (fills.length && !blade.length) o.c = 'arrow';
  return o;
}

/* ---------- Textos sueltos: sitio, tamaño y giro ---------- */
function textoPieza(x, y, w, size, rot, s){
  const th = (rot || 0) * Math.PI / 180, u = [Math.cos(th), Math.sin(th)], up = [Math.sin(th), -Math.cos(th)];
  const pts = [[0, 0.75], [w, 0.75], [w, -0.22], [0, -0.22]].map(q => [x + u[0] * q[0] + up[0] * q[1] * size, y + u[1] * q[0] + up[1] * q[1] * size]);
  const r = ((Math.round((rot || 0) / 90) % 4) + 4) % 4;
  return {s, size, rot:r, bb:bbOf(pts)};
}
/* Renglones que van juntos (mismo giro, alineados y seguidos) → un bloque. */
function bloques(tx){
  const loc = t => t.rot === 3 ? [-t.bb[3], t.bb[0], -t.bb[1], t.bb[2]] : t.rot === 1 ? [t.bb[1], -t.bb[2], t.bb[3], -t.bb[0]] : t.bb;
  const L = tx.map(t => ({t, b:loc(t)})), uf = UF();
  L.forEach((a, i) => { uf.f(i); L.forEach((c, j) => {
    if (j <= i || a.t.rot !== c.t.rot) return;
    const sz = Math.max(a.t.size, c.t.size), mn = Math.min(a.t.size, c.t.size); if (sz / mn > 1.6) return;
    const al = Math.abs(a.b[0] - c.b[0]) < 0.8 * sz || Math.abs(a.b[2] - c.b[2]) < 0.5 * sz || Math.abs((a.b[0] + a.b[2]) - (c.b[0] + c.b[2])) < 1.2 * sz;
    const cy = Math.abs((a.b[1] + a.b[3]) - (c.b[1] + c.b[3])) / 2;
    if (al && cy > 0.4 * mn && cy < 1.95 * sz) uf.u(i, j);
    /* En el mismo renglón, muy seguidos */
    else if (cy < 0.3 * mn) { const g = Math.max(a.b[0] - c.b[2], c.b[0] - a.b[2]); if (g > -0.2 * mn && g < 1.1 * sz) uf.u(i, j); }
  }); });
  const m = new Map(); L.forEach((a, i) => { const r = uf.f(i); if (!m.has(r)) m.set(r, []); m.get(r).push(a); });
  return [...m.values()].map(g => {
    g.sort((p, q) => { const d = (p.b[1] + p.b[3]) - (q.b[1] + q.b[3]); return Math.abs(d) < 0.6 * p.t.size ? p.b[0] - q.b[0] : d; });
    const out = []; let last = null;
    g.forEach(a => { const cy = (a.b[1] + a.b[3]) / 2; if (last && Math.abs(cy - last.cy) < 0.3 * a.t.size) last.s += ' ' + a.t.s; else { last = {cy, s:a.t.s}; out.push(last); } });
    return {lines:out.map(o => o.s), bb:g.reduce((b, a) => [Math.min(b[0], a.t.bb[0]), Math.min(b[1], a.t.bb[1]), Math.max(b[2], a.t.bb[2]), Math.max(b[3], a.t.bb[3])], [1e9, 1e9, -1e9, -1e9]), rot:g[0].t.rot};
  });
}

