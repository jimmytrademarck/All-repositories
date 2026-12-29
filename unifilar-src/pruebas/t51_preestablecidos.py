"""Secciones nuevas de esquemas preestablecidos: recarga de vehículo eléctrico (ITC-BT-52) y motores y bombas (ITC-BT-47).
Cada configuración se crea y se comprueba: todo conectado, nada montado, dentro de la hoja y fuera del cajetín, y en
los motores el circuito de mando funciona en la simulación."""
import asyncio, json, time
from playwright.async_api import async_playwright
U = 'window.__unifilar'
OV = open('/home/claude/tests/overlap.js').read()
IPAD = "Object.defineProperty(Navigator.prototype, 'platform', {get: () => 'MacIntel'}); Object.defineProperty(Navigator.prototype, 'maxTouchPoints', {get: () => 5});"
OK = []; BAD = []
def check(name, cond, info=''):
    (OK if cond else BAD).append(name)
    if not cond: print('FALLO', name, str(info)[:700])
CHECK = r"""(d) => { const {VE_PRE, MOT_PRE, veReset, motReset, veGenerate, motGenerate, clone, openDoc, onWire, cajetinBox, simAct, simPress} = window.__unifilar.esq; const {normDoc, symTerms, elBox, pageSize, Store, simulate} = window.__unifilar;
  const syms = d.els.filter(e => e.type === 'sym'), wires = d.els.filter(e => e.type === 'wire');
  const T = []; syms.forEach(s => symTerms(s).forEach(t => T.push({s:s.id, k:s.k, x:t.x, y:t.y})));
  const eq = (p, t) => Math.abs(p[0] - t.x) < 0.01 && Math.abs(p[1] - t.y) < 0.01;
  const sueltos = T.filter(t => !wires.some(w => onWire([t.x, t.y], w.pts)) && !T.some(u => u.s !== t.s && Math.abs(u.x - t.x) < 0.01 && Math.abs(u.y - t.y) < 0.01)).map(t => t.k + '@' + t.x.toFixed(1) + ',' + t.y.toFixed(1));
  const colgando = [];
  wires.forEach(w => [w.pts[0], w.pts[w.pts.length - 1]].forEach(p => { if (!T.some(t => eq(p, t)) && !wires.some(w2 => w2 !== w && onWire(p, w2.pts)) && !syms.some(q => q.k === 'piloto' && Math.abs(q.x - p[0]) < 0.01 && Math.abs(q.y + 4 - p[1]) < 0.01)) colgando.push(p.map(v => v.toFixed(1)).join(',')); }));
  /* símbolos montados unos sobre otros (su dibujo, sin los textos) */
  const bx = syms.map(s => { const b = SYM[s.k].bb; return {k:s.k, ref:s.p.ref || '', b:[s.x + b[0], s.y + b[1], s.x + b[2], s.y + b[3]]}; });
  const mont = [];
  for (let i = 0; i < bx.length; i++) for (let j = i + 1; j < bx.length; j++) {
    const a = bx[i].b, b = bx[j].b, w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
    if (w > 0.6 && h > 0.6) mont.push(bx[i].k + bx[i].ref + '/' + bx[j].k + bx[j].ref);
  }
  /* cables que pasan por encima de un símbolo que no es suyo */
  const [W, H] = pageSize(d.page), cj = cajetinBox(d);
  const fuera = [], enCaj = [];
  d.els.forEach(e => { const b = elBox(e); if (b[0] < 10 || b[1] < 10 || b[2] > W - 10 || b[3] > H - 10) fuera.push(e.type + ':' + (e.k || '') + ':' + b.map(v => Math.round(v)).join(',')); if (cj && e.type !== 'frame' && b[0] < cj[2] && b[2] > cj[0] && b[1] < cj[3] && b[3] > cj[1]) enCaj.push(e.type + ':' + (e.k || '')); });
  /* símbolo encima de un texto de nota */
  return {n:syms.length, w:wires.length, sueltos, colgando, mont, fuera, enCaj, fmt:d.page.fmt, ks:[...new Set(syms.map(s => s.k))]};
}"""
async def run(b, tag, vp, touch):
    ctx = await b.new_context(viewport=vp, has_touch=touch, service_workers='block')
    if touch: await ctx.add_init_script(IPAD)
    page = await ctx.new_page(); errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    await page.goto('http://localhost:8765/unifilar/?t51' + tag); await page.wait_for_timeout(700)
    ev = page.evaluate
    async def click(sel):
        if touch: await page.tap(sel)
        else: await page.click(sel)
    if await ev("document.querySelector('#home').hidden"): await click('#b-home'); await page.wait_for_timeout(300)
    # ---------- Pantalla de inicio y pestañas ----------
    vis = await ev("['#h-gen', '#h-ve', '#h-mot'].map(s => { const b = document.querySelector(s); return b && b.offsetWidth > 0 ? b.textContent : null; })")
    check(f'{tag} en el inicio están las tres secciones', vis == ['Generar cuadro de vivienda', 'Recarga de vehículo eléctrico', 'Motores y bombas'], vis)
    await click('#h-gen'); await page.wait_for_timeout(250)
    await click('#m-gen [data-gtab="ve"]'); await page.wait_for_timeout(250)
    st = await ev("[!document.querySelector('#m-gen').hidden, !document.querySelector('#m-ve').hidden]")
    check(f'{tag} pestaña de vivienda → recarga', st == [False, True], st)
    await click('#m-ve [data-gtab="mot"]'); await page.wait_for_timeout(250)
    check(f'{tag} pestaña de recarga → motores', await ev("!document.querySelector('#m-mot').hidden && document.querySelector('#m-ve').hidden"))
    await click('#m-mot [data-gtab="gen"]'); await page.wait_for_timeout(250)
    check(f'{tag} pestaña de motores → vivienda', await ev("!document.querySelector('#m-gen').hidden && document.querySelector('#m-mot').hidden"))
    await click('#m-gen [data-close]'); await page.wait_for_timeout(150)
    # ---------- Recarga: cada configuración ----------
    await click('#h-ve'); await page.wait_for_timeout(300)
    keys = await ev("Object.keys(window.__unifilar.esq.VE_PRE)")
    check(f'{tag} recarga: están los esquemas 1a, 1b, 1c, 2, 3a, 3b, 4a y 4b', sorted(set(await ev("Object.values(window.__unifilar.esq.VE_PRE).map(p => p.esq).filter(Boolean)"))) == ['1a', '1b', '1c', '2', '3a', '3b', '4a', '4b'])
    for k in keys:
        await click(f'#m-ve [data-vp="{k}"]'); await page.wait_for_timeout(120)
        res = await ev("document.querySelector('#ve-res').textContent")
        variants = [{}]
        if k in ('c1a', 'c1b', 'c1c', 'c4b', 'emp'): variants = [{'n': 1}, {'n': 10, 'pot': '22'}, {'n': 6, 'pot': '3.7', 'spl': False}]
        elif k == 'u4a': variants = [{}, {'viv': False}, {'pot': '22', 'iga': '63'}]
        else: variants = [{}, {'pot': '22', 'L': 60}]
        for vv in variants:
            await ev(f"(() => {{ const E = window.__unifilar.esq; E.veReset('{k}'); Object.assign(E.VG, {json.dumps(vv)}); }})()")
            try:
                r = await ev(f"(() => {{ const E = window.__unifilar.esq; const d = window.__unifilar.normDoc(E.clone(E.veGenerate(E.VG))); return Object.assign(({CHECK})(d), {{ov:({OV})(d), nan:d.els.some(e => /NaN|undefined|Infinity/.test(JSON.stringify(e.p || {{}}) + (e.s || '') + (e.txt || '')))}}); }})()")
            except Exception as ex:
                check(f'{tag} recarga {k} {vv}: se crea', False, ex); continue
            name = f'{tag} recarga {k} {vv}'
            check(f'{name}: ningún texto montado ni cruzado por una línea', not r['ov'], r['ov'][:5])
            check(f'{name}: sin NaN ni undefined', not r['nan'])
            check(f'{name}: todo conectado', not r['sueltos'] and not r['colgando'], (r['sueltos'][:5], r['colgando'][:5]))
            check(f'{name}: nada montado', not r['mont'], r['mont'][:6])
            check(f'{name}: dentro de la hoja y fuera del cajetín', not r['fuera'] and not r['enCaj'], (r['fuera'][:4], r['enCaj'][:4]))
            need = {'ve', 'dif', 'pia'}
            check(f'{name}: lleva punto de recarga, diferencial y magnetotérmico', need <= set(r['ks']) and ('sobret' in r['ks']), r['ks'])
        check(f'{tag} recarga {k}: resultados en la ventana', 'Cada punto' in res and 'Previsión' in res and 'NaN' not in res and 'undefined' not in res, res[:300])
    # crear desde el botón
    await click('#m-ve [data-vp="c1a"]'); await page.wait_for_timeout(120)
    await click('#m-ve [data-vn="1"]'); await click('#m-ve [data-vn="1"]'); await page.wait_for_timeout(100)
    n = await ev("window.__unifilar.esq.VG.n")
    await click('#ve-go'); await page.wait_for_timeout(600)
    dd = await ev(f"{U}.doc && {{name:{U}.doc.name, ve:{U}.doc.els.filter(e => e.type === 'sym' && e.k === 've').length, cont:{U}.doc.els.filter(e => e.type === 'sym' && e.k === 'contador').length}}")
    check(f'{tag} «Crear esquema» abre el esquema con todas las plazas', dd and dd['ve'] == n and dd['cont'] == n + 1, (n, dd))
    saved = await ev(f"{U}.Store.all().some(d => d.id === {U}.doc.id)")
    check(f'{tag} el esquema se guarda en Mis esquemas', saved)
    # ---------- Motores: cada configuración ----------
    if await ev("document.querySelector('#home').hidden"): await click('#b-home'); await page.wait_for_timeout(300)
    await click('#h-mot'); await page.wait_for_timeout(300)
    mkeys = await ev("Object.keys(window.__unifilar.esq.MOT_PRE)")
    for k in mkeys:
        await click(f'#m-mot [data-mp="{k}"]'); await page.wait_for_timeout(120)
        triF = await ev(f"window.__unifilar.esq.MOT_PRE['{k}'].tri")
        variants = [{}]
        if triF is None: variants = [{'tri': True, 'kw': 4}, {'tri': False, 'kw': 1.5}, {'tri': True, 'kw': 37, 'L': 80}]
        elif triF: variants = [{}, {'kw': 30, 'L': 60}, {'kw': 0.55}]
        else: variants = [{}, {'kw': 3, 'L': 40}]
        for vv in variants:
            await ev(f"(() => {{ const E = window.__unifilar.esq; E.motReset('{k}'); Object.assign(E.MG, {json.dumps(vv)}); }})()")
            try:
                r = await ev(f"(() => {{ const E = window.__unifilar.esq; const d = window.__unifilar.normDoc(E.clone(E.motGenerate(E.MG))); return Object.assign(({CHECK})(d), {{ov:({OV})(d), nan:d.els.some(e => /NaN|undefined|Infinity/.test(JSON.stringify(e.p || {{}}) + (e.s || '') + (e.txt || '')))}}); }})()")
            except Exception as ex:
                check(f'{tag} motor {k} {vv}: se crea', False, ex); continue
            name = f'{tag} motor {k} {vv}'
            check(f'{name}: ningún texto montado ni cruzado por una línea', not r['ov'], r['ov'][:5])
            check(f'{name}: sin NaN ni undefined', not r['nan'])
            check(f'{name}: todo conectado', not r['sueltos'] and not r['colgando'], (r['sueltos'][:6], r['colgando'][:6]))
            check(f'{name}: nada montado', not r['mont'], r['mont'][:6])
            check(f'{name}: dentro de la hoja y fuera del cajetín', not r['fuera'] and not r['enCaj'], (r['fuera'][:4], r['enCaj'][:4]))
    # ---------- Simulación del mando ----------
    async def simdoc(k, vv=None):
        await ev(f"(() => {{ const E = window.__unifilar.esq, U = window.__unifilar; E.motReset('{k}'); Object.assign(E.MG, {json.dumps(vv or {})}); const d = U.normDoc(E.clone(E.motGenerate(E.MG))); U.Store.save(d); E.openDoc(d); E.simReset(); }})()")
        await page.wait_for_timeout(150)
    def ids(q): return ev(f"{U}.doc.els.filter(e => e.type === 'sym' && {q}).map(e => e.id)")
    async def press(ref, on=True):
        i = await ids(f"e.p.ref === '{ref}' && (e.k === 'pulNA' || e.k === 'pulNC')")
        await ev(f"(() => {{ const E = window.__unifilar.esq; {json.dumps(i)}.forEach(x => {'E.simPress.add(x)' if on else 'E.simPress.delete(x)'}); window.__unifilar.simulate(); }})()")
    async def toggle(ref, kind=None):
        q = f"e.p.ref === '{ref}'" + (f" && e.k === '{kind}'" if kind else " && ['selector','flotador','presostato','cNC','cNA','seta','horario'].includes(e.k)")
        i = await ids(q)
        await ev(f"(() => {{ const E = window.__unifilar.esq; {json.dumps(i)}.forEach(x => E.simAct.has(x) ? E.simAct.delete(x) : E.simAct.add(x)); window.__unifilar.simulate(); }})()")
    out = lambda: ev("window.__unifilar.esq.simOut")
    async def sim(): await ev("void window.__unifilar.simulate()"); return await out()
    # arranque directo
    await simdoc('dirT')
    o = await sim(); check(f'{tag} directo: parado al empezar', not o.get('KM1'), o)
    await press('S2'); o = await out(); check(f'{tag} directo: «Marcha» arranca KM1', o.get('KM1'), o)
    await press('S2', False); o = await sim(); check(f'{tag} directo: sigue en marcha al soltar (realimentación)', o.get('KM1'), o)
    await toggle('F2', 'cNC'); o = await sim(); check(f'{tag} directo: el térmico lo para', not o.get('KM1'), o)
    await toggle('F2', 'cNC'); await press('S2'); await press('S2', False); await press('S1'); o = await out(); check(f'{tag} directo: «Paro» lo para', not o.get('KM1'), o)
    await press('S1', False)
    # inversión: enclavamiento
    await simdoc('inv')
    await press('S2'); await press('S2', False); o = await sim(); check(f'{tag} inversión: derecha', o.get('KM1') and not o.get('KM2'), o)
    await press('S3'); o = await sim(); check(f'{tag} inversión: con derecha en marcha no entra izquierda', o.get('KM1') and not o.get('KM2'), o)
    await press('S3', False); await press('S1'); await press('S1', False); await press('S3'); await press('S3', False); o = await sim()
    check(f'{tag} inversión: tras parar, izquierda', o.get('KM2') and not o.get('KM1'), o)
    # estrella-triángulo con el temporizador
    await simdoc('yd')
    await press('S2'); await press('S2', False); o = await sim()
    check(f'{tag} estrella-triángulo: arranca en estrella', o.get('KM1') and o.get('KM3') and not o.get('KM2'), o)
    await page.wait_for_timeout(5600); o = await sim()
    check(f'{tag} estrella-triángulo: a los 5 s pasa a triángulo', o.get('KM1') and o.get('KM2') and not o.get('KM3'), o)
    # bomba de achique con boya
    await simdoc('ach')
    o = await sim(); check(f'{tag} achique: parada sin agua', not o.get('KM1'), o)
    await toggle('S1'); await toggle('B1'); o = await out(); check(f'{tag} achique: en automático arranca con la boya', o.get('KM1'), o)
    await toggle('B1'); o = await out(); check(f'{tag} achique: para al bajar el agua', not o.get('KM1'), o)
    # grupo de presión: sin agua en el aljibe no arranca
    await simdoc('gp')
    await toggle('S1'); await toggle('B2'); o = await out(); check(f'{tag} grupo de presión: sin nivel en el aljibe no arranca (marcha en seco)', not o.get('KM1'), o)
    await toggle('B1'); o = await out(); check(f'{tag} grupo de presión: con nivel y baja presión arranca', o.get('KM1'), o)
    # piscina en manual
    await simdoc('pisc')
    await toggle('S1'); o = await out(); check(f'{tag} piscina: en manual filtra', o.get('KM1'), o)
    check(f'{tag} sin errores', not errs, errs[:3])
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        await run(b, '[Mac]', {'width': 1440, 'height': 900}, False)
        await run(b, '[iPad horizontal]', {'width': 1180, 'height': 820}, True)
        await run(b, '[iPad vertical]', {'width': 820, 'height': 1180}, True)
        await b.close()
    print(len(OK), 'bien,', len(BAD), 'mal')
asyncio.run(main())
