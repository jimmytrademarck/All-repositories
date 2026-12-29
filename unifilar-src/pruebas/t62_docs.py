"""Memoria técnica y pliego de condiciones: ventana, datos guardados y PDF, en Mac, iPad horizontal e iPad vertical."""
import asyncio, os, subprocess, sys
from playwright.async_api import async_playwright
OUT = '/home/claude/w3/out/docs/'
os.makedirs(OUT, exist_ok=True)
GEN = open('/tmp/vivgen.txt').read().split('"', 1)[1].rsplit('"', 1)[0]
ok = bad = 0
def chk(c, msg):
    global ok, bad
    if c: ok += 1
    else: bad += 1; print('  MAL:', msg)
IPAD = "Object.defineProperty(navigator, 'platform', {get: () => 'MacIntel'}); Object.defineProperty(navigator, 'maxTouchPoints', {get: () => 5});"
def pdf(path):
    q = subprocess.run(['qpdf', '--check', path], capture_output=True, text=True).stdout
    t = subprocess.run(['pdftotext', '-layout', path, '-'], capture_output=True, text=True).stdout
    n = int([l for l in subprocess.run(['pdfinfo', path], capture_output=True, text=True).stdout.split('\n') if l.startswith('Pages')][0].split()[-1])
    return 'No syntax or stream encoding errors' in q, t, n
async def run(b, mode):
    vp = {'mac':{'width':1440, 'height':860}, 'ipadh':{'width':1180, 'height':820}, 'ipadv':{'width':820, 'height':1180}}[mode]
    ctx = await b.new_context(viewport=vp, device_scale_factor=2, service_workers='block', accept_downloads=True, has_touch=mode != 'mac')
    if mode != 'mac': await ctx.add_init_script(IPAD)
    page = await ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    await page.goto('http://localhost:8765/unifilar/?t62' + mode); await page.wait_for_timeout(900)
    print('==', mode)
    await page.evaluate("""(() => { const E = window.__unifilar.esq, U = window.__unifilar; const d = U.normDoc(E.clone(%s)); d.name = 'Vivienda C/ Olivo'; d.info.titular = 'Ana López García'; d.info.emplazamiento = 'C/ Olivo 12, Sevilla';
      d.calc = {diLen:'15'}; const L = {C1:'18', C2:'22', C3:'12', C4:'15', C5:'14'}; d.els.filter(e => e.k === 'salida').forEach(e => { e.p.len = L[e.p.circ]; }); U.Store.save(d); E.openDoc(d); })()""" % GEN)
    await page.wait_for_timeout(500)
    await page.click('#b-export'); await page.wait_for_timeout(300)
    vis = await page.evaluate("(() => { const m = document.querySelector('#m-export .mbox'); return {n:[...m.querySelectorAll('.opt')].filter(o => o.offsetParent).length, scroll:m.scrollHeight - m.clientHeight}; })()")
    chk(vis['n'] == 10 and vis['scroll'] <= 1, 'Exportar: 10 opciones sin desplazar: ' + str(vis))
    await page.click('#x-doc'); await page.wait_for_timeout(400)
    chk(await page.evaluate("!document.querySelector('#m-doc').hidden"), 'se abre «Memoria técnica y pliego»')
    hint = await page.evaluate("document.querySelector('#doc-body').innerText")
    chk('Falta' not in hint, 'con titular y emplazamiento en el cajetín no avisa de que falten')
    await page.fill('[data-memo="empresa"]', 'Electricidad Pérez S.L.'); await page.press('[data-memo="empresa"]', 'Tab')
    await page.fill('[data-memo="registro"]', 'EI-41/1234'); await page.press('[data-memo="registro"]', 'Tab')
    await page.fill('[data-memo="obs"]', 'Reforma integral de la instalación de la vivienda.'); await page.click('#md-t')
    await page.wait_for_timeout(200)
    memo = await page.evaluate("window.__unifilar.doc.memo")
    chk(memo.get('empresa') == 'Electricidad Pérez S.L.' and memo.get('registro') == 'EI-41/1234' and 'Reforma' in memo.get('obs', ''), 'los datos se guardan con el esquema: ' + str(memo))
    res = {}
    for k in ['memoria', 'pliego', 'ambos']:
        await page.click(f'[data-dk="{k}"]'); await page.wait_for_timeout(200)
        async with page.expect_download() as dl: await page.click('#doc-pdf')
        d = await dl.value; path = OUT + mode + '_' + k + '.pdf'; await d.save_as(path)
        res[k] = pdf(path)
        chk(res[k][0], k + ': PDF válido')
    t = res['memoria'][1]
    for w in ['Memoria técnica de diseño', 'Ana López García', 'C/ Olivo 12, Sevilla', 'Electricidad Pérez S.L.', 'EI-41/1234', 'Reforma integral', 'Monofásico 230 V', '9.200 W', 'Elevada', '10 mm²', '1,19 %', '3,41 kA', 'Interruptor general automático de 40 A', 'Interruptor diferencial 1: 40 A, 30 mA', 'Iluminación', 'C25', 'Icc = 0,8', 'Normativa aplicada', 'Real Decreto 842/2002']:
        chk(w in t, 'la memoria dice «' + w + '»')
    chk(res['memoria'][2] >= 4, 'memoria con portada, texto y el esquema al final: ' + str(res['memoria'][2]) + ' páginas')
    tp = res['pliego'][1]
    for w in ['Pliego de condiciones', 'Ana López García', 'ES07Z1-K', 'ITC-BT-19', 'ITC-BT-27', 'ITC-BT-05', 'Resistencia de aislamiento', 'botón de prueba']:
        chk(w in tp, 'el pliego dice «' + w + '»')
    chk(res['ambos'][2] > res['pliego'][2] and 'Pliego de condiciones' in res['ambos'][1] and 'Memoria técnica' in res['ambos'][1], 'los dos en un PDF: ' + str(res['ambos'][2]) + ' páginas')
    # Sin el esquema al final: una página menos
    await page.click('[data-dk="memoria"]'); await page.wait_for_timeout(150); await page.click('[data-dpl="0"]'); await page.wait_for_timeout(150)
    async with page.expect_download() as dl: await page.click('#doc-pdf')
    d = await dl.value; path = OUT + mode + '_sin.pdf'; await d.save_as(path)
    chk(pdf(path)[2] == res['memoria'][2] - 1, 'sin el esquema, una página menos')
    await page.click('[data-dpl="1"]')
    await page.screenshot(path=OUT + mode + '_doc.png')
    # Sin titular: avisa
    await page.evaluate("(() => { const U = window.__unifilar; U.doc.info.titular = ''; U.redraw(); })()")
    await page.evaluate("document.querySelectorAll('.modal').forEach(m => m.hidden = true)")
    await page.click('#b-export'); await page.wait_for_timeout(300); await page.click('#x-doc'); await page.wait_for_timeout(300)
    chk('Falta el titular' in await page.evaluate("document.querySelector('#doc-body').innerText"), 'sin titular, avisa de que falta')
    # Guardado y vuelto a abrir
    sv = await page.evaluate("(async () => { const U = window.__unifilar; U.redraw(); await new Promise(r => setTimeout(r, 1500)); return U.Store.load(U.doc.id).memo; })()")
    chk(sv and sv.get('registro') == 'EI-41/1234', 'se guarda: ' + str(sv))
    # Proyecto de dos hojas: el esquema entero al final
    n2 = await page.evaluate("(async () => { const U = window.__unifilar, E = U.esq; E.addSheet(); await new Promise(r => setTimeout(r, 300)); E.goSheet(E.projSheets(E.projOf(U.doc).id)[0].id); await new Promise(r => setTimeout(r, 300)); const b = E.docPDFOf('memoria'); return b.size; })()")
    chk(n2 > 5000, 'en un proyecto saca la memoria con sus hojas')
    # Recarga del vehículo eléctrico y motor: salen sus instalaciones especiales
    for gen, itc in [("E.veReset('c1a'); return E.veGenerate(E.VG);", 'ITC-BT-52'), ("E.motReset('yd'); return E.motGenerate(E.MG);", 'ITC-BT-47')]:
        b64 = await page.evaluate("(async () => { const U = window.__unifilar, E = U.esq; const d = U.normDoc(E.clone((() => { %s })())); U.Store.save(d); E.openDoc(d); await new Promise(r => setTimeout(r, 400)); const bl = E.docPDFOf('ambos'); const a = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return btoa(s); })()" % gen)
        path = OUT + mode + '_' + itc + '.pdf'; open(path, 'wb').write(__import__('base64').b64decode(b64))
        v, t, n = pdf(path)
        chk(v and 'Instalaciones especiales' in t and itc in t and 'Pliego de condiciones' in t, itc + ': memoria y pliego con su instalación especial')
        chk('Falta' not in t and 'undefined' not in t and 'NaN' not in t, itc + ': sin «undefined» ni «NaN»')
    chk(not errs, 'sin errores: ' + str(errs[:3]))
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for m in (sys.argv[1:] or ['mac', 'ipadh', 'ipadv']): await run(b, m)
        await b.close()
asyncio.run(main())
print(ok, 'bien,', bad, 'mal')
