/* ---------- Dejar solo el cajetín ---------- */
function onlyCajetin(){
  if (sim) setSim(false);
  if (wireDraft) { wireDraft = null; hoverPt = null; }
  edClose(true);
  if (!doc.els.length && doc.page.cajetin !== false) { toast('La hoja ya está en blanco, solo con el cajetín.'); return; }
  doc.els = []; doc.page.cajetin = true; sel.clear();
  setTool('sel'); commit(); renderAll(); renderProps(); fit();
  toast('Listo: en la hoja solo queda el cajetín.', 8000, {label:'Deshacer', fn:undo});
}

/* ---------- Panel de propiedades ---------- */
function openCajetin(){
  sel.clear(); renderOverlay();
  if (isNarrow()) propsManual = true; else if (!prefs.props) { prefs.props = true; savePrefs(); }
  setPropsMin(false);
  renderProps();
  const f = document.querySelector('#sect-caj');
  if (f) f.scrollIntoView({block:'start'});
}
const isNarrow = () => window.matchMedia('(max-width:999px)').matches;
let propsManual = false;
const isPhone = () => window.matchMedia('(max-width:700px)').matches;
let libPhone = false;
function updatePanels(){
  const libOn = isPhone() ? libPhone : prefs.lib;
  if (libOn && $('#lib').hidden) buildLib($('#lib-q').value);
  $('#lib').hidden = !libOn;
  const show = isNarrow() ? (sel.size > 0 || propsManual) : prefs.props;
  $('#props').hidden = !show;
  $('#b-props').setAttribute('aria-pressed', String(show));
  requestAnimationFrame(applyView);
}
window.matchMedia('(max-width:700px)').addEventListener('change', updatePanels);
$('#b-props').addEventListener('click', () => {
  if (isNarrow()) { const vis = !$('#props').hidden; if (vis) { propsManual = false; if (sel.size) { sel.clear(); renderOverlay(); renderProps(); } } else propsManual = true; }
  else { prefs.props = !prefs.props; savePrefs(); }
  updatePanels();
});
$('#props-x').addEventListener('click', () => {
  if (isNarrow()) { propsManual = false; if (sel.size) { sel.clear(); renderOverlay(); renderProps(); } }
  else { prefs.props = false; savePrefs(); }
  updatePanels();
});
window.matchMedia('(max-width:999px)').addEventListener('change', updatePanels);
/* En vertical, el panel de propiedades se pliega tocando su cabecera para ver la hoja entera. */
let propsMin = false;
function setPropsMin(v){ propsMin = v; $('#props').classList.toggle('min', v); }
$('#props-head').addEventListener('click', e => { if (!isNarrow() || e.target.closest('#props-x')) return; setPropsMin(!propsMin); });

function swStyle(k){
  if (k === 'pe') return 'background:repeating-linear-gradient(135deg,#2E9E44 0 6px,#F2C200 6px 12px)';
  return 'background:' + wireColor(k) + (k === 'blanco' ? ';box-shadow:inset 0 0 0 1px #888' : '');
}
function paletteHTML(scope, cur){
  cur = cur || 'negro';
  const hx = /^#/.test(cur), inPal = hx && PAL_ALL.some(c => c[0] === cur.toLowerCase());
  return `<div class="f"><span class="fl">Color del cable</span><div class="pal">${Object.keys(WCOL).map(k => `<button type="button" class="sw${cur === k ? ' on' : ''}" data-scope="${scope}" data-k="col" data-v="${k}" style="${swStyle(k)}" title="${hesc(wireColName(k))}" aria-label="${hesc(wireColName(k))}"></button>`).join('')}</div>${palGridHTML(hx ? cur : '', c => `data-scope="${scope}" data-k="col" data-v="${c}"`)}<div class="pal-any"><label class="sw sw-any${hx && !inPal ? ' on' : ''}" title="Otro color"${hx && !inPal ? ` style="background:${cur}"` : ''}><input type="color" data-scope="${scope}" data-k="col" value="${hx ? cur : '#ff00aa'}" aria-label="Otro color"></label><span>Otro color</span></div><p class="hint" style="margin:0">${hesc(hx ? palName(cur) : wireColName(cur))}${scope === 'el' ? ' · <button type="button" class="linkbtn" data-act="wcdef">Usar este color en los cables nuevos</button>' : ''}</p></div>`;
}
function chipsHTML(scope, k, val, chips, labels){
  return `<div class="chips">${chips.map((c, i) => `<button class="chip" type="button" data-scope="${scope}" data-k="${k}" data-v="${hesc(c)}" aria-pressed="${String(val) === String(c)}">${hesc(labels ? labels[i] : c)}</button>`).join('')}</div>`;
}
function fieldHTML(scope, k, label, val, o){
  o = o || {};
  const unit = o.u ? `<small>${hesc(o.u)}</small>` : '';
  const inp = o.area ? `<textarea data-scope="${scope}" data-k="${k}" rows="3">${hesc(val)}</textarea>`
    : `<input type="${o.num ? 'number' : 'text'}" ${o.num ? 'inputmode="decimal"' : ''} data-scope="${scope}" data-k="${k}" value="${hesc(val)}" placeholder="${hesc(o.ph || '')}" autocomplete="off" autocapitalize="off" spellcheck="false">`;
  return `<label class="f"><span class="fl">${hesc(label)}${unit}</span>${inp}</label>${o.chips && o.chips.length ? chipsHTML(scope, k, val, o.chips, o.cl) : ''}`;
}
const segHTML = (label, scope, k, val, vals, labels) => `<div class="f"><span class="fl">${hesc(label)}</span>${chipsHTML(scope, k, val, vals, labels)}</div>`;
const NUDGE = `<div class="f"><span class="fl">Mover 1 mm</span><div class="nudge" role="group" aria-label="Mover 1 mm"><button class="btn" type="button" data-act="nu-l" aria-label="1 mm a la izquierda">←</button><button class="btn" type="button" data-act="nu-u" aria-label="1 mm arriba">↑</button><button class="btn" type="button" data-act="nu-d" aria-label="1 mm abajo">↓</button><button class="btn" type="button" data-act="nu-r" aria-label="1 mm a la derecha">→</button></div></div>`
  + `<p class="hint" style="margin-top:-4px">Mantén pulsado para seguir moviendo.${navigator.maxTouchPoints > 0 ? ' Con teclado' : ' También con'} las flechas (con ⇧, de 5 en 5 mm).</p>`;
const ACTS = (rot) => NUDGE + `<div class="row">${rot ? '<button class="btn grow1" type="button" data-act="rotl">↺ Girar</button><button class="btn grow1" type="button" data-act="rotr">Girar ↻</button>' : ''}</div><div class="row"><button class="btn grow1" type="button" data-act="dup">Duplicar</button><button class="btn del grow1" type="button" data-act="del">Borrar</button></div>`;
const CABLES = ['2×1,5+T mm²', '2×2,5+T mm²', '2×4+T mm²', '2×6+T mm²', '2×10+T mm²', '4×6+T mm²', '4×10+T mm²', '4×16+T mm²'];
function renderProps(){
  cleanSel();
  const body = $('#props-body'), title = $('#props-title');
  let h = '';
  if (sim) {
    title.textContent = 'Simulación';
    h = '<p class="hint">Toca un IGA, diferencial, magnetotérmico, interruptor, selector, final de carrera o detector para abrirlo o cerrarlo. Los pulsadores funcionan mientras los mantienes pulsados.</p><p class="hint">Las bobinas mueven los contactos, contactores y telerruptores que tienen su misma referencia (por ejemplo KM1). La bobina temporizada cambia sus contactos temporizados cuando pasa su tiempo, y la de telerruptor cambia en cada impulso.</p><p class="hint">Las llegadas y salidas a otra hoja con el mismo texto dentro se unen entre sí.</p><p class="hint">La simulación no cambia el esquema: al salir, todo vuelve a quedar como estaba.</p>';
  } else if (sel.size === 0) {
    title.textContent = 'Hoja';
    const I = doc.info, P = doc.page;
    h = fieldHTML('doc', 'name', 'Nombre del esquema', doc.name)
      + '<div class="row"><button class="btn grow1" type="button" data-act="find">Buscar y reemplazar</button></div>'
      + (plOf(doc).nPts ? '<div class="row"><button class="btn grow1" type="button" data-act="plano">Pasar el plano a unifilar</button></div>' : '')
      + '<div class="row"><button class="btn grow1" type="button" data-act="onlycaj">Dejar solo el cajetín</button></div><p class="hint" style="margin-top:-4px">Quita todo lo dibujado y deja la hoja en blanco con su cajetín. Se puede deshacer.</p>'
      + (P.w ? segHTML('Tamaño', 'page', 'fmt', P.fmt, ['a4', 'a3', 'custom'], ['A4', 'A3', 'Original ' + String(Math.round(P.w)) + '×' + String(Math.round(P.h))]) : segHTML('Tamaño', 'page', 'fmt', P.fmt, ['a4', 'a3'], ['A4', 'A3']))
      + (P.fmt === 'custom' ? '' : segHTML('Orientación', 'page', 'orient', P.orient, ['l', 'p'], ['Horizontal', 'Vertical']))
      + segHTML('Marco de la hoja', 'page', 'marco', String(P.marco !== false), ['true', 'false'], ['Sí', 'No'])
      + segHTML('Rejilla en pantalla', 'pref', 'grid', String(prefs.grid), ['true', 'false'], ['Sí', 'No'])
      + segHTML('Paso al dibujar y mover', 'pref', 'wstep', String(wstep()), ['1', '5'], ['1 mm', '5 mm'])
      + (!NATIVE && navigator.maxTouchPoints > 0 ? segHTML('Dibujar en el plano con', 'pref', 'input', pencilOnly() ? 'pencil' : 'touch', ['pencil', 'touch'], ['Solo Apple Pencil', 'Pencil y dedo']) + '<p class="hint" style="margin-top:-4px">Con «Solo Apple Pencil», los dedos solo amplían y mueven el plano (con dos dedos) y la palma no hace nada.</p>' : '')
      + `<p class="sect" id="sect-mando">Mando</p>`
      + segHTML('Números de cable', 'page', 'numCab', String(!!P.numCab), ['true', 'false'], ['Sí', 'No'])
      + segHTML('Referencias cruzadas', 'page', 'xref', String(!!P.xref), ['true', 'false'], ['Sí', 'No'])
      + `<p class="hint" style="margin-top:-4px">Números de cable: en los circuitos de mando, cada conexión lleva su número (la de tierra, «PE») y se ponen solos al cablear. Referencias cruzadas: la hoja se divide en columnas numeradas; cada bobina dice dónde están sus contactos («NA /3 /5») y cada contacto, dónde está su bobina («/4»; «/2.4» es hoja 2, columna 4).${projOf(doc) ? ' Valen para todas las hojas del proyecto.' : ''}</p>`
      + '<div class="row"><button class="btn grow1" type="button" data-act="regleta">Regleta de bornes</button></div>'
      + `<p class="sect" id="sect-caj">Cajetín</p>`
      + segHTML('Cajetín en el esquema', 'page', 'cajetin', String(P.cajetin !== false), ['true', 'false'], ['Sí, ponerlo', 'No, quitarlo'])
      + (P.cajetin === false
        ? '<p class="hint" style="margin-top:-4px">Este esquema va sin cajetín: no sale ni en la hoja ni en el PDF. Sus datos se guardan; si lo vuelves a poner, salen como estaban.</p>'
        : '<p class="hint" style="margin-top:-4px">El cajetín está abajo a la derecha de la hoja. Puedes escribir aquí o directamente en él: toca una casilla del cajetín y escribe. Sale igual en el PDF.</p>'
        + (hasLogo(doc) ? '<div class="row"><button class="btn grow1" type="button" data-act="logo-put">Cambiar el logotipo</button><button class="btn del" type="button" data-act="logo-del">Quitar logotipo</button></div>'
          + segHTML('Logotipo en los esquemas nuevos', 'pref', 'logoDef', String(!!(prefs.logo && prefs.logo.src === doc.info.logo)), ['true', 'false'], ['Sí', 'No'])
          : '<div class="row"><button class="btn grow1" type="button" data-act="logo-put">Poner logotipo (PNG o JPG)</button></div><p class="hint" style="margin-top:-4px">Va en una casilla a la izquierda del cajetín y sale en el PDF y en la imagen.</p>')
        + fieldHTML('info', 'titulo', 'Título', I.titulo, {ph:doc.name})
        + fieldHTML('info', 'emplazamiento', 'Emplazamiento', I.emplazamiento, {ph:'Calle, número, localidad'})
        + fieldHTML('info', 'titular', 'Titular', I.titular)
        + fieldHTML('info', 'autor', 'Instalador / autor', I.autor)
        + `<div class="two"><div>${fieldHTML('info', 'fecha', 'Fecha', I.fecha)}</div><div>${fieldHTML('info', 'plano', 'Plano nº', I.plano)}</div></div>`
        + `<div class="two"><div>${fieldHTML('info', 'escala', 'Escala', I.escala, {ph:'S/E'})}</div><div>${fieldHTML('info', 'hoja', 'Hoja', I.hoja)}</div></div>`)
      + `<p class="sect">Cómo se usa</p><p class="hint">Abre «Símbolos» arriba y toca uno para ponerlo en la hoja (o arrástralo a su sitio). Con «Convertir unifilar a 2D» la app lee el que tienes abierto (o uno en PDF) y crea el cuadro en 2D, cableado por colores, en un esquema nuevo. Con «2D» pones aparatos vistos de frente (magnetotérmicos, diferenciales, cuadros…) para dibujar el cuadro tal como es. Con «Cable», arrastra de un borne a otro. Toca un elemento para cambiar sus datos y arrástralo para moverlo: va de milímetro en milímetro y una línea te avisa cuando queda alineado con otro borne; también puedes moverlo 1 mm con las flechas. El círculo de su esquina cambia el tamaño. Para escribir, usa «Texto» o toca dos veces un texto. La herramienta elegida sigue activa hasta que eliges otra. ${pencilOnly() && navigator.maxTouchPoints > 0 ? 'Se dibuja con el Apple Pencil; con dos dedos se amplía y se mueve el plano.' : 'Un dedo mueve la hoja; dos dedos hacen zoom.'}</p>`;
  } else if (sel.size === 1) {
    const el = byId([...sel][0]);
    if (el.type === 'sym') {
      const d = SYM[el.k];
      title.textContent = d.n;
      const sc = symScale(el), scs = ['0.5', '0.75', '1', '1.5', '2'];
      if (d.d2) {
        const ess = ['1', '0.5', '0.4', '0.25', '0.2', '0.1'], esl = ['1:1', '1:2', '1:2,5', '1:4', '1:5', '1:10'];
        h = d.props.map(f => fieldHTML('p', f.k, f.l, el.p[f.k] == null ? '' : el.p[f.k], {u:f.u, chips:f.chips, cl:f.cl, ph:f.ph})).join('')
          + segHTML('Escala del dibujo' + (ess.includes(String(sc)) ? '' : ' · ' + escTxt(sc)), 'el', 'sc', String(sc), ess, esl)
          + fieldHTML('el', 'esc', 'Otra escala: 1 a', String(Math.round(10 / sc) / 10), {num:true, ph:'Ej.: 3'})
          + '<p class="hint" style="margin-top:-4px">Más pequeño: elige 1:4, 1:5, 1:10 o escribe otra (hasta 1:20), o arrastra el círculo de su esquina. Medidas reales: un módulo DIN mide 18 mm. Se alinea solo con el carril del cuadro y con los aparatos de al lado.</p>'
          + (el.k === 'd2cuadro' ? '<div class="row"><button class="btn grow1" type="button" data-act="selin">Seleccionar el cuadro con todo lo de dentro</button></div><p class="hint" style="margin-top:-4px">Para moverlo o hacerlo más pequeño entero, con sus aparatos y sus cables.</p>' : '')
          + ACTS(true);
      } else if (d.u) {
        const mine = !!IMP.lib.MIS[el.k];
        h = (d.props.length ? '<p class="hint" style="margin-top:0">Sus textos: cambia cualquiera (Q1, 16 A, 30 mA…) o déjalo vacío para quitarlo.</p>' : '')
          + d.props.map(f => fieldHTML('p', f.k, f.l, el.p[f.k] == null ? '' : el.p[f.k], {ph:'(vacío)'})).join('')
          + segHTML('Tamaño' + (scs.includes(String(sc)) ? '' : ' · ' + Math.round(sc * 100) + ' %'), 'el', 'sc', String(sc), scs, ['50 %', '75 %', '100 %', '150 %', '200 %'])
          + `<p class="sect">Paleta</p><div class="row"><button class="btn grow1" type="button" data-act="u-mis">${mine ? 'Cambiar su nombre en Mis símbolos' : 'Añadir a Mis símbolos con un nombre'}</button></div>`
          + (mine ? '<div class="row"><button class="btn grow1" type="button" data-act="u-unmis">Quitar de Mis símbolos</button></div>' : '')
          + '<div class="row"><button class="btn grow1" type="button" data-act="u-sep">Separar en piezas sueltas</button></div><p class="hint" style="margin-top:-4px">Separar: sus líneas pasan a ser líneas sueltas y sus textos, textos sueltos, para cambiar el dibujo. Luego selecciona las piezas y usa «Crear símbolo» para volver a juntarlas.</p>'
          + ACTS(true);
      } else
      h = d.props.map(f => fieldHTML('p', f.k, f.l, el.p[f.k] == null ? '' : el.p[f.k], {u:f.u, chips:f.chips, cl:f.cl, ph:f.ph})).join('')
        + segHTML('Texto del símbolo', 'el', 'ls', String(el.ls == null ? (d.lside || 1) : el.ls), ['-1', '1', '0'], ['Izquierda', 'Derecha', 'Oculto'])
        + segHTML('Tamaño' + (scs.includes(String(sc)) ? '' : ' · ' + Math.round(sc * 100) + ' %'), 'el', 'sc', String(sc), scs, ['50 %', '75 %', '100 %', '150 %', '200 %'])
        + '<p class="hint" style="margin-top:-4px">También puedes arrastrar el círculo de su esquina. Los cables no se estiran: se quedan como están.</p>'
        + ACTS(true);
    } else if (el.type === 'wire') {
      title.textContent = el.k === 'barra' ? 'Barra' : 'Cable';
      h = paletteHTML('el', el.col)
        + segHTML('Tipo de línea', 'el', 'k', el.k || 'linea', ['linea', 'barra', 'disc', 'cable'], ['Línea', 'Barra', 'Discontinua', 'Cable 2D'])
        + segHTML('Marcas de conductores', 'el', 'n', String(el.n || ''), ['', '2', '3', '4', '5'], ['No', '2', '3', '4', '5'])
        + fieldHTML('el', 'txt', 'Texto junto al cable', el.txt || '', {chips:CABLES, ph:'2×2,5+T mm²'})
        + fieldHTML('el', 'len', el.pts.length > 2 ? 'Largo total' : 'Largo', String(wlen(el.pts)), {u:'mm', num:true})
        + '<p class="hint">Arrastra uno de sus extremos (los círculos) para alargarlo o acortarlo de milímetro en milímetro; se engancha solo a los bornes. O escribe el largo exacto. Arrastra un tramo para moverlo.</p>'
        + NUDGE + '<div class="row"><button class="btn del grow1" type="button" data-act="del">Borrar cable</button></div>';
    } else if (el.type === 'text') {
      title.textContent = 'Texto';
      const tcol = txtCol(el).toLowerCase() === '#000' ? '#000000' : txtCol(el).toLowerCase(), tcolIn = PAL_ALL.some(c => c[0] === tcol);
      h = fieldHTML('el', 's', 'Texto', el.s, {area:true})
        + `<div class="row" style="margin-top:-4px"><button class="btn grow1" type="button" data-act="tdict">${MIC_SVG.replace('<svg ', '<svg class="ico-mic" ')}Dictar</button></div>`
        + '<p class="hint" style="margin-top:-4px">O escribe en el plano: toca otra vez el texto, o selecciónalo y escribe. La letra y el color, en la flechita ▾ junto a «Texto»; Dictar y OK, en la barra de arriba.</p>'
        + fieldHTML('el', 'size', 'Tamaño de letra', String(el.size), {u:'mm', num:true}) + chipsHTML('el', 'size', String(el.size), ['2', '2.5', '3.5', '5', '7', '10'], ['2', '2,5', '3,5', '5', '7', '10'])
        + `<div class="f"><select class="szsel" data-scope="el" data-k="size" aria-label="Todos los tamaños de letra">${(TSIZES.some(v => Math.abs(v - el.size) < 0.01) ? [] : [+el.size]).concat(TSIZES).map(v => `<option value="${v}"${Math.abs(v - el.size) < 0.01 ? ' selected' : ''}>${fmtMm(v)} mm · ${ptOf(v)} pt</option>`).join('')}</select></div>`
        + `<div class="f"><span class="fl">Estilo</span><div class="chips">`
          + `<button class="chip" type="button" data-scope="el" data-k="b" data-v="${!el.b}" aria-pressed="${!!el.b}" style="font-weight:800">Negrita</button>`
          + `<button class="chip" type="button" data-scope="el" data-k="it" data-v="${!el.it}" aria-pressed="${!!el.it}" style="font-style:italic">Cursiva</button>`
          + `<button class="chip" type="button" data-scope="el" data-k="u" data-v="${!el.u}" aria-pressed="${!!el.u}" style="text-decoration:underline;text-underline-offset:3px">Subrayado</button></div></div>`
        + segHTML('Tipo de letra', 'el', 'ff', el.ff === 'serif' || el.ff === 'mono' ? el.ff : '', ['', 'serif', 'mono'], ['Normal', 'Clásica', 'Máquina'])
        + `<div class="f"><span class="fl">Color</span>${palGridHTML(tcol, c => `data-scope="el" data-k="col" data-v="${c}"`, true)}<div class="pal-any"><label class="sw sw-any${tcolIn ? '' : ' on'}" title="Otro color"${tcolIn ? '' : ` style="background:${tcol}"`}><input type="color" data-scope="el" data-k="col" value="${tcol}" aria-label="Otro color"></label><span>Otro color</span></div><p class="hint" style="margin:0">${hesc(palName(tcol))} · <button type="button" class="linkbtn" data-act="tdef">Usar esta letra en los textos nuevos</button></p></div>`
        + segHTML('Dirección', 'el', 'rot', String(el.rot || 0), ['0', '-90'], ['Horizontal', 'Vertical'])
        + ACTS(false);
    } else if (el.type === 'frame') {
      title.textContent = 'Recuadro';
      h = fieldHTML('el', 's', 'Texto', el.s || '', {chips:['CGMP', 'Cuadro secundario', 'CGP', 'Cuadro de contadores']})
        + segHTML('Línea', 'el', 'dash', String(el.dash !== false), ['true', 'false'], ['Discontinua', 'Continua'])
        + `<div class="two"><div>${fieldHTML('el', 'w', 'Ancho', el.w, {u:'mm', num:true})}</div><div>${fieldHTML('el', 'h', 'Alto', el.h, {u:'mm', num:true})}</div></div>`
        + (() => { const fc = el.col || '#000000', fin = PAL_ALL.some(c => c[0] === fc); return `<div class="f"><span class="fl">Color</span>${palGridHTML(fc, c => `data-scope="el" data-k="col" data-v="${c}"`, true)}<div class="pal-any"><label class="sw sw-any${fin ? '' : ' on'}" title="Otro color"${fin ? '' : ` style="background:${fc}"`}><input type="color" data-scope="el" data-k="col" value="${fc}" aria-label="Otro color"></label><span>Otro color</span></div><p class="hint" style="margin:0">${hesc(palName(fc))}</p></div>`; })()
        + '<p class="hint">Arrastra el círculo de la esquina para cambiar el tamaño. Se toca por el borde.</p>'
        + ACTS(false);
    }
  } else {
    title.textContent = sel.size + ' elementos';
    const nw = doc.els.filter(e => sel.has(e.id) && e.type === 'wire');
    const ns = doc.els.filter(e => sel.has(e.id) && e.type === 'sym');
    const scs = ns.length ? String(symScale(ns[0])) : '';
    h = '<p class="hint">Arrastra cualquiera de ellos para moverlos juntos.</p>' + (nw.length ? paletteHTML('wires', nw.every(w => (w.col || 'negro') === (nw[0].col || 'negro')) ? nw[0].col : '').replace('Color del cable', 'Color de los ' + nw.length + ' cables') : '')
      + '<div class="f"><span class="fl">Tamaño del conjunto</span><div class="row"><button class="btn grow1" type="button" data-act="gsc-dn">− Más pequeño</button><button class="btn grow1" type="button" data-act="gsc-up">+ Más grande</button></div><p class="hint" style="margin:0">Encoge o agranda todo junto, sin que se separen los aparatos ni se suelten los cables: un 20 % cada toque.</p></div>'
      + '<div class="row"><button class="btn grow1" type="button" data-act="grp">Crear símbolo con lo seleccionado…</button></div><p class="hint" style="margin-top:-4px">Junta todo lo seleccionado en un solo símbolo, con el nombre que le pongas, y lo guarda en «Mis símbolos» para usarlo en cualquier esquema.</p>'
      + (ns.length && !ns.some(e => SYM[e.k] && SYM[e.k].d2) ? segHTML('Tamaño de los ' + ns.length + ' símbolos', 'syms', 'sc', ns.every(e => String(symScale(e)) === scs) ? scs : '', ['0.5', '0.75', '1', '1.5', '2'], ['50 %', '75 %', '100 %', '150 %', '200 %']) : '')
      + ACTS(true);
  }
  body.innerHTML = h;
  updatePanels();
}
/* Al elegir a mano un tipo de línea o un giro, lo importado deja de llevar su estilo exacto y toma el de la app. */
function dropExact(e){ ['lw', 'dash', 'dp', 'cap', 'join', 'ang', 'fw', 'fws', 'col', 'ff'].forEach(k => { if (k === 'col' && e.type === 'wire') return; if ((k === 'col' || k === 'ff') && e.type === 'text') return; delete e[k]; }); }
function setVal(scope, k, v, el){
  if (scope === 'p') el.p[k] = v;
  else if (scope === 'el') {
    if (k === 'sc') { if (el.type === 'sym') applyScale(el, parseFloat(v) || 1); }
    else if (k === 'esc') { const n = parseFloat(String(v).replace(',', '.')); if (el.type === 'sym' && isFinite(n) && n >= 0.5 && n <= 1 / SCMIN) applyScale(el, 1 / n); }
    else if (k === 'len') { const n = parseFloat(String(v).replace(',', '.')); if (el.type === 'wire' && n > 0 && n <= 5000) setWireLen(el, n); }
    else if (k === 'rot' && el.type === 'text' && el.ang != null) {
      /* Un texto importado que se gira con los botones pasa a ser un texto normal, en el mismo sitio. */
      const b = textBox(el); dropExact(el); el.rot = +v === -90 ? -90 : 0; el.x = el.rot ? b[0] : b[0]; el.y = el.rot ? b[3] : b[1];
    }
    else if (k === 'ls' || k === 'rot') el[k] = +v;
    else if (k === 'size' || k === 'w' || k === 'h') { const n = parseFloat(String(v).replace(',', '.')); if (!isNaN(n) && n > 0) { el[k] = k === 'size' ? clamp(n, 1, TMAX) : Math.min(2000, Math.max(5, n)); if (k === 'size') { delete el.fw; delete el.fws; } } }
    else if (k === 'k' && el.type === 'wire') { el.k = v; dropExact(el); }
    else if (el.type === 'text' && (k === 'b' || k === 'it' || k === 'u')) { const on = v === true || v === 'true'; if (k === 'b') el.b = on; else if (on) el[k] = true; else delete el[k]; if (k !== 'u') { delete el.fw; delete el.fws; } }
    else if (el.type === 'text' && k === 'ff') { if (v === 'serif' || v === 'mono') el.ff = v; else delete el.ff; delete el.fw; delete el.fws; }
    else if (el.type === 'frame' && k === 'col') { const c = String(v || '').toLowerCase(); if (/^#[0-9a-f]{6}$/.test(c) && c !== '#000000') el.col = c; else if (c === '#000000' || !c) delete el.col; }
    else if (el.type === 'text' && k === 'col') { const c = String(v || '').toLowerCase(); if (/^#[0-9a-f]{6}$/.test(c) && c !== '#000000') el.col = c; else if (c === '#000000' || !c) delete el.col; }
    else if (k === 'b' || k === 'dash') el[k] = v === 'true';
    else el[k] = v;
  }
  else if (scope === 'info') doc.info[k] = v;
  else if (scope === 'doc') { doc.name = String(v).slice(0, 120) || 'Esquema'; updateHeader(); }
  else if (scope === 'page' && (k === 'numCab' || k === 'xref')) mandoSet(k, v === 'true');
  else if (scope === 'page') { if (k === 'marco') { if (v === 'false') doc.page.marco = false; else delete doc.page.marco; } else doc.page[k] = k === 'cajetin' ? v === 'true' : v; }
  else if (scope === 'pref' && k === 'logoDef') { if (v === 'true' && hasLogo(doc)) prefs.logo = {src:doc.info.logo, w:doc.info.logoW, h:doc.info.logoH}; else delete prefs.logo; savePrefs(); }
  else if (scope === 'pref') { prefs[k] = k === 'input' ? (v === 'touch' ? 'touch' : 'pencil') : k === 'wstep' ? (+v === 5 ? 5 : 1) : v === 'true'; savePrefs(); if (k === 'wstep') updateBanner(); if (k === 'input') updateHand(); }
  else if (scope === 'wires') doc.els.forEach(w => { if (w.type === 'wire' && sel.has(w.id)) { w[k] = v; if (k === 'k') dropExact(w); } });
  else if (scope === 'syms' && k === 'sc') doc.els.filter(x => x.type === 'sym' && sel.has(x.id)).forEach(x => applyScale(x, parseFloat(v) || 1));
}
$('#props-body').addEventListener('input', e => {
  const t = e.target; if (!t.dataset || !t.dataset.scope) return;
  const el = sel.size === 1 ? byId([...sel][0]) : null;
  setVal(t.dataset.scope, t.dataset.k, t.value, el);
  if (el) { if (t.dataset.k === 'esc') renderEls(); else rerenderEl(el); renderOverlay(); if (t.dataset.k === 'txt' || t.dataset.k === 'len' || el.type === 'sym') renderDots(); }
  else if (t.dataset.scope === 'wires') { renderEls(); renderOverlay(); }
  else renderSheet();
  if (t.type === 'color') { const lab = t.closest('.sw'); if (lab) { lab.style.background = t.value; lab.parentNode.querySelectorAll('.sw').forEach(x => x.classList.toggle('on', x === lab)); } }
  const chips = t.closest('.f') && t.closest('.f').nextElementSibling;
  if (chips && chips.classList.contains('chips')) chips.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', String(c.dataset.v === t.value)));
  commitSoon();
});
$('#props-body').addEventListener('change', e => { if (e.target && e.target.type === 'color') palAddRecent(e.target.value); commit(); });
$('#props-body').addEventListener('click', e => {
  const c = e.target.closest('.chip') || e.target.closest('button.sw');
  if (c) {
    const el = sel.size === 1 ? byId([...sel][0]) : null;
    const cj = c.dataset.scope === 'page' && c.dataset.k === 'cajetin';
    if (cj && String(doc.page.cajetin !== false) === c.dataset.v) return;
    if (cj && c.dataset.v === 'false' && ed && ed.kind === 'info') edClose(true);
    setVal(c.dataset.scope, c.dataset.k, c.dataset.v, el);
    commit();
    if (c.dataset.scope === 'page' && c.dataset.k !== 'numCab' && c.dataset.k !== 'xref') fit();
    renderAll(); renderProps();
    if (cj) {
      const sc = document.querySelector('#sect-caj'); if (sc) sc.scrollIntoView({block:'nearest'});
      toast(doc.page.cajetin === false ? 'Cajetín quitado del esquema.' : 'Cajetín puesto otra vez, con sus datos.', 6000, {label:'Deshacer', fn:undo});
    }
    return;
  }
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act;
  /* Los botones de mover van por pulsación (para poder mantenerlos); aquí solo llega el teclado (Intro/espacio). */
  if (a.startsWith('nu-')) { if (!e.detail) nudgeDir(a); return; }
  if (a === 'onlycaj') { onlyCajetin(); return; }
  if (a === 'regleta') { regOpen(); return; }
  if (a === 'find') { findOpen(); return; }
  if (a === 'plano') { plOpen(); return; }
  if (a === 'logo-put') { $('#logo-in').click(); return; }
  if (a === 'logo-del') { delete doc.info.logo; delete doc.info.logoW; delete doc.info.logoH; commit(); renderSheet(); renderProps(); toast('Logotipo quitado.', 4000, {label:'Deshacer', fn:undo}); return; }
  if (a === 'gsc-dn' || a === 'gsc-up') {
    if (scaleGroup(a === 'gsc-dn' ? 0.8 : 1.25)) { commit(); renderEls(); renderOverlay(); renderProps(); }
    else toast(a === 'gsc-dn' ? 'No se puede hacer más pequeño: algo quedaría por debajo de 1:20.' : 'No se puede hacer más grande.');
    return;
  }
  if (a === 'selin') { const c = byId([...sel][0]); if (c && c.type === 'sym') { selectInside(c); renderOverlay(); renderProps(); toast(sel.size + ' elementos seleccionados'); } return; }
  if (a === 'wcdef') { const w = byId([...sel][0]); if (w) { prefs.wireCol = w.col || 'negro'; savePrefs(); toast('Los cables nuevos serán ' + wireColName(prefs.wireCol).toLowerCase()); } return; }
  if (a === 'grp') { groupSel(); return; }
  if (a === 'tdict') { const t = byId([...sel][0]); if (t && t.type === 'text' && edOpen('text', t.id)) dictToggle(); return; }
  if (a === 'tdef') { const t = byId([...sel][0]); if (t && t.type === 'text') { txtSaveDef(txtStyleOf(t)); if (tool === 'text') updateBanner(); toast('Los textos nuevos saldrán con esta letra.'); } return; }
  if (a === 'u-sep') { explodeSel(); return; }
  if (a === 'u-mis' || a === 'u-unmis') {
    const el = byId([...sel][0]); if (!el || !SYM[el.k] || !SYM[el.k].u) return;
    if (a === 'u-unmis') { IMP.lib.delMis(el.k); delete ICONS[el.k]; renderProps(); refreshLib(); toast('Quitado de Mis símbolos. En este esquema sigue igual.'); return; }
    const n = prompt('Nombre del símbolo en Mis símbolos', SYM[el.k].n);
    if (n == null || !n.trim()) return;
    if (!IMP.lib.addMis(el.k, n.trim())) { toast('No se pudo guardar: falta espacio en ' + DEVN + '.', 5000); return; }
    IMP.lib.rename(el.k, n.trim());
    commit(); renderProps(); refreshLib();
    toast('«' + n.trim() + '» está en Mis símbolos (menú Símbolos).', 4000);
    return;
  }
  if (a === 'del') deleteSel();
  else if (a === 'dup') duplicateSel();
  else if (a === 'rotl') rotateSel(-1);
  else if (a === 'rotr') rotateSel(1);
});

const nudgeDir = a => nudgeSel(a === 'nu-l' ? -1 : a === 'nu-r' ? 1 : 0, a === 'nu-u' ? -1 : a === 'nu-d' ? 1 : 0);
let nuRep = null;
const nuStop = () => { if (nuRep) { clearTimeout(nuRep.t); nuRep = null; } };
$('#props-body').addEventListener('pointerdown', e => {
  const b = e.target.closest('[data-act^="nu-"]'); if (!b || (e.pointerType === 'mouse' && e.button !== 0)) return;
  e.preventDefault(); nuStop();
  const a = b.dataset.act, step = n => { nudgeDir(a); nuRep = n < 400 && sel.size ? {t:setTimeout(() => step(n + 1), n ? (n > 8 ? 45 : 90) : 420), id:e.pointerId} : null; };
  step(0);
});
['pointerup', 'pointercancel', 'pointerleave'].forEach(t => $('#props-body').addEventListener(t, e => { if (nuRep && (t !== 'pointerleave' || e.target.closest && e.target.closest('[data-act^="nu-"]'))) nuStop(); }, true));
window.addEventListener('blur', nuStop);
document.addEventListener('visibilitychange', nuStop);

