"""Marcas y referencias del fabricante en la lista de materiales: se escriben, se recuerdan para otros esquemas,
salen en el CSV y el PDF, van en el esquema y en la copia de seguridad. Mac, iPad horizontal e iPad vertical."""
import asyncio, json, os, subprocess, sys
from playwright.async_api import async_playwright
OUT = '/home/claude/w3/out/marcas/'
os.makedirs(OUT, exist_ok=True)
GEN = open('/tmp/vivgen.txt').read().split('"', 1)[1].rsplit('"', 1)[0]
ok = bad = 0
def chk(c, msg):
    global ok, bad
    if c: ok += 1
    else: bad += 1; print('  MAL:', msg)
IPAD = "Object.defineProperty(navigator, 'platform', {get: () => 'MacIntel'}); Object.defineProperty(navigator, 'maxTouchPoints', {get: () => 5});"
async def run(b, mode):
    vp = {'mac':{'width':1440, 'height':860}, 'ipadh':{'width':1180, 'height':820}, 'ipadv':{'width':820, 'height':1180}}[mode]
    touch = mode != 'mac'
    ctx = await b.new_context(viewport=vp, device_scale_factor=2, service_workers='block', accept_downloads=True, has_touch=touch)
    if touch: await ctx.add_init_script(IPAD)
    page = await ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    tap = (lambda sel: page.tap(sel)) if touch else (lambda sel: page.click(sel))
    await page.goto('http://localhost:8765/unifilar/?t63' + mode); await page.wait_for_timeout(900)
    print('==', mode)
    await page.evaluate("""(() => { const E = window.__unifilar.esq, U = window.__unifilar; const d = U.normDoc(E.clone(%s)); d.name = 'Vivienda A'; U.Store.save(d); E.openDoc(d); })()""" % GEN)
    await page.wait_for_timeout(400)
    keys = await page.evaluate("(() => { const B = window.__unifilar.esq.bomOf(window.__unifilar.doc); return {it:B.items.map(r => r.key), cab:B.cables.map(c => c.key)}; })()")
    kP = next(k for k in keys['it'] if 'C16' in k and k.startswith('Magnetotérmico'))
    kC = keys['cab'][0]
    await tap('#b-export'); await page.wait_for_timeout(300); await tap('#x-bom'); await page.wait_for_timeout(400)
    n_add = await page.evaluate("document.querySelectorAll('#bom-body .bom-mk').length")
    chk(n_add == len(keys['it']) + len(keys['cab']), 'una casilla de marca por fila: %d' % n_add)
    sel = lambda k: '#bom-body [data-mk="%s"]' % k.replace('"', '\\"')
    # Marca del magnetotérmico
    await tap(sel(kP)); await page.wait_for_timeout(200)
    chk(await page.evaluate("document.activeElement && document.activeElement.dataset.f === 'm'"), 'al tocar, se escribe la marca')
    await page.keyboard.type('Schneider Electric'); await page.keyboard.press('Enter')
    chk(await page.evaluate("document.activeElement && document.activeElement.dataset.f === 'r'"), 'Intro pasa a la referencia')
    await page.keyboard.type('A9F74216'); await page.keyboard.press('Enter'); await page.wait_for_timeout(200)
    txt = await page.evaluate("(k => { const b = [...document.querySelectorAll('#bom-body [data-mk]')].find(x => x.dataset.mk === k); return b ? b.innerText : ''; })(%s)" % json.dumps(kP))
    chk('Schneider Electric' in txt and 'A9F74216' in txt, 'la fila enseña la marca y la referencia: ' + repr(txt))
    st = await page.evaluate("(k => ({cat:window.__unifilar.esq.MARCAS()[k], doc:(window.__unifilar.doc.marcas || {})[k]}))(%s)" % json.dumps(kP))
    chk(st['cat'] and st['cat']['m'] == 'Schneider Electric' and st['doc'] and st['doc']['r'] == 'A9F74216', 'guardada en el catálogo y en el esquema: ' + str(st))
    # Cable con «Listo»
    await tap(sel(kC)); await page.wait_for_timeout(200)
    await page.keyboard.type('Prysmian'); await page.fill('.bom-ed [data-f="r"]', 'Afumex 1000 V'); await tap('.bom-ed [data-mkok]'); await page.wait_for_timeout(200)
    chk(await page.evaluate("(k => (window.__unifilar.esq.MARCAS()[k] || {}).r)(%s)" % json.dumps(kC)) == 'Afumex 1000 V', 'cable con «Listo»')
    # Escape no guarda
    k3 = keys['it'][0]
    await tap(sel(k3)); await page.wait_for_timeout(150); await page.keyboard.type('Nada'); await page.keyboard.press('Escape'); await page.wait_for_timeout(150)
    chk(await page.evaluate("(k => !window.__unifilar.esq.MARCAS()[k])(%s)" % json.dumps(k3)), 'Escape no guarda')
    chk(await page.evaluate("!document.querySelector('#m-bom').hidden"), 'Escape no cierra la lista')
    # Tocar fuera guarda
    await tap(sel(k3)); await page.wait_for_timeout(150); await page.keyboard.type('Hager'); await tap('#bom-body .hint'); await page.wait_for_timeout(250)
    chk(await page.evaluate("(k => (window.__unifilar.esq.MARCAS()[k] || {}).m)(%s)" % json.dumps(k3)) == 'Hager', 'al tocar fuera se guarda')
    await page.screenshot(path=OUT + mode + '_bom.png')
    fit = await page.evaluate("(() => { const w = document.querySelector('#bom-body .bom-wrap'); return {sw:w.scrollWidth, cw:w.clientWidth}; })()")
    print('  ancho de la tabla', fit)
    chk(fit['sw'] <= fit['cw'] + 1 or mode == 'ipadv', 'la tabla cabe sin desplazar de lado: ' + str(fit))
    # CSV y PDF
    async with page.expect_download() as dl: await tap('#bom-csv')
    d = await dl.value; p = OUT + mode + '.csv'; await d.save_as(p); csv = open(p, encoding='utf-8-sig').read()
    chk('Marca;Referencia del fabricante' in csv and 'Schneider Electric;A9F74216' in csv and 'Prysmian;Afumex 1000 V' in csv, 'CSV con marca y referencia')
    async with page.expect_download() as dl: await tap('#bom-pdf')
    d = await dl.value; p = OUT + mode + '.pdf'; await d.save_as(p)
    t = subprocess.run(['pdftotext', '-layout', p, '-'], capture_output=True, text=True).stdout
    q = subprocess.run(['qpdf', '--check', p], capture_output=True, text=True).stdout
    chk('No syntax' in q and 'MARCA Y REFERENCIA' in t.upper() and 'A9F74216' in t and 'Prysmian' in t, 'PDF con la columna de marca')
    # Otro esquema con el mismo aparato: sale sola
    await page.evaluate("document.querySelectorAll('.modal').forEach(m => m.hidden = true)")
    await page.evaluate("""(() => { const E = window.__unifilar.esq, U = window.__unifilar; const d = U.normDoc(E.clone(%s)); d.name = 'Vivienda B'; delete d.marcas; U.Store.save(d); E.openDoc(d); })()""" % GEN)
    await page.wait_for_timeout(400)
    await tap('#b-export'); await page.wait_for_timeout(300); await tap('#x-bom'); await page.wait_for_timeout(400)
    txt = await page.evaluate("(k => { const b = [...document.querySelectorAll('#bom-body [data-mk]')].find(x => x.dataset.mk === k); return b ? b.innerText : ''; })(%s)" % json.dumps(kP))
    chk('Schneider Electric' in txt, 'en otro esquema la marca sale sola')
    # Sugerencias de marcas usadas
    await tap(sel(keys['it'][-1])); await page.wait_for_timeout(150)
    opts = await page.evaluate("[...document.querySelectorAll('#mk-list option')].map(o => o.value)")
    chk('Schneider Electric' in opts and 'Hager' in opts, 'propone las marcas ya usadas: ' + str(opts))
    await page.keyboard.press('Escape')
    # Quitarla: vacía
    await tap(sel(kP)); await page.wait_for_timeout(150); await page.fill('.bom-ed [data-f="m"]', ''); await page.fill('.bom-ed [data-f="r"]', ''); await tap('.bom-ed [data-mkok]'); await page.wait_for_timeout(200)
    chk(await page.evaluate("(k => !window.__unifilar.esq.MARCAS()[k])(%s)" % json.dumps(kP)), 'vaciarla la quita del catálogo')
    chk('Añadir' in await page.evaluate("(k => [...document.querySelectorAll('#bom-body [data-mk]')].find(x => x.dataset.mk === k).innerText)(%s)" % json.dumps(kP)), 'y vuelve a «+ Añadir»')
    # Esquema recibido con marcas: se aprende lo que no tengas
    await page.evaluate("document.querySelectorAll('.modal').forEach(m => m.hidden = true)")
    rec = await page.evaluate("(() => { const E = window.__unifilar.esq, U = window.__unifilar; const d = U.normDoc(E.clone(%s)); d.name = 'Recibido'; d.id = 'rx' + Date.now(); d.marcas = {%s: {m:'ABB', r:'S201-C16'}, 'x|<script>': {m:'<b>Mala</b>', r:''}}; return JSON.stringify({app:'unifilar', v:1, doc:d}); })()" % (GEN, json.dumps(kP)))
    open(OUT + 'recibido.json', 'w').write(rec)
    await page.evaluate("window.__unifilar.esq.showHome ? window.__unifilar.esq.showHome() : null")
    await page.wait_for_timeout(300)
    await page.set_input_files('#file-in', OUT + 'recibido.json'); await page.wait_for_timeout(1200)
    cat = await page.evaluate("window.__unifilar.esq.MARCAS()")
    chk(cat.get(kP, {}).get('m') == 'ABB', 'aprende la marca del esquema recibido: ' + str(cat.get(kP)))
    chk(cat.get('x|<script>', {}).get('m') == '<b>Mala</b>', 'el texto raro se guarda tal cual (como texto)')
    await page.evaluate("(() => { const U = window.__unifilar, E = U.esq; if (!U.doc || U.doc.name !== 'Recibido') { const d = U.Store.all().find(x => x.name === 'Recibido'); if (d) E.openDoc(d); } })()")
    await page.wait_for_timeout(300)
    await page.evaluate("document.querySelectorAll('.modal').forEach(m => m.hidden = true)")
    await tap('#b-export'); await page.wait_for_timeout(300); await tap('#x-bom'); await page.wait_for_timeout(300)
    chk(await page.evaluate("!document.querySelector('#bom-body b') || ![...document.querySelectorAll('#bom-body .bom-mk b')].some(b => b.querySelector('b'))"), 'no se cuela HTML en la lista')
    # Copia de seguridad: lleva el catálogo
    await page.evaluate("document.querySelectorAll('.modal').forEach(m => m.hidden = true)")
    await tap('#b-home'); await page.wait_for_timeout(500)
    if await page.evaluate("!!document.querySelector('#h-backup') && !!document.querySelector('#h-backup').offsetParent"):
        async with page.expect_download() as dl: await tap('#h-backup')
        d = await dl.value; p = OUT + mode + '_copia.json'; await d.save_as(p)
        cj = json.load(open(p))
        chk(isinstance(cj.get('marcas'), dict) and kC in cj['marcas'], 'la copia de seguridad lleva tus marcas')
    else:
        chk(False, 'no se ve el botón de copia de seguridad')
    # Guardado en el esquema y normDoc
    nd = await page.evaluate("(() => { const U = window.__unifilar; const d = U.normDoc({id:'z', name:'z', els:[], marcas:{a:{m:'  X  ', r:'Y', t:5}, b:{m:''}, c:'mal', d:{m:{o:1}, r:'R'}}}); return d.marcas; })()")
    chk(nd == {'a': {'m': 'X', 'r': 'Y'}, 'd': {'m': '', 'r': 'R'}}, 'el esquema guarda sus marcas limpias: ' + str(nd))
    chk(not errs, 'sin errores: ' + str(errs[:3]))
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for m in (sys.argv[1:] or ['mac', 'ipadh', 'ipadv']): await run(b, m)
        await b.close()
asyncio.run(main())
print(ok, 'bien,', bad, 'mal')
