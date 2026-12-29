"""Letra y colores: todos los tamaños al escribir y en el panel, paleta completa en textos, cables y recuadros,
sin menús de Copiar/Seleccionar sobre la app y la barra de la letra debajo del texto en el iPad. Mac, iPad H y V."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
OUT = '/home/claude/w3/out/letra/'
os.makedirs(OUT, exist_ok=True)
ok = bad = 0
def chk(c, msg):
    global ok, bad
    if c: ok += 1
    else: bad += 1; print('  MAL:', msg)
PREFS = "(() => { const k = Object.keys(localStorage).find(k => /pref/i.test(k)); return JSON.parse(localStorage.getItem(k) || '{}'); })()"
IPAD = "Object.defineProperty(navigator, 'platform', {get: () => 'MacIntel'}); Object.defineProperty(navigator, 'maxTouchPoints', {get: () => 5});"
async def run(b, mode):
    vp = {'mac':{'width':1440, 'height':860}, 'ipadh':{'width':1180, 'height':820}, 'ipadv':{'width':820, 'height':1180}}[mode]
    touch = mode != 'mac'
    ctx = await b.new_context(viewport=vp, device_scale_factor=2, service_workers='block', has_touch=touch)
    if touch: await ctx.add_init_script(IPAD)
    page = await ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    tap = (lambda sel: page.tap(sel)) if touch else (lambda sel: page.click(sel))
    await page.goto('http://localhost:8765/unifilar/?t65' + mode); await page.wait_for_timeout(900)
    print('==', mode)
    await page.evaluate("(() => { const E = window.__unifilar.esq, U = window.__unifilar; const d = U.normDoc({id:'t65' + Date.now(), name:'Letra y colores', els:[{type:'wire', id:'w1', pts:[[60, 60], [160, 60]], k:'linea'}, {type:'frame', id:'f1', x:60, y:120, w:80, h:40, s:'CGMP', dash:true}]}); U.Store.save(d); E.openDoc(d); })()")
    await page.wait_for_timeout(400)
    # Estilos: nada se selecciona salvo lo que se escribe
    css = await page.evaluate("(() => { const g = el => getComputedStyle(el); return {body:g(document.body).webkitUserSelect || g(document.body).userSelect, callout:g(document.body).webkitTouchCallout, ied:g(document.querySelector('#ied')).webkitUserSelect || g(document.querySelector('#ied')).userSelect, btn:g(document.querySelector('#b-export')).webkitUserSelect || g(document.querySelector('#b-export')).userSelect}; })()")
    chk(css['body'] == 'none' and css['btn'] == 'none' and css['ied'] in ('text', 'auto'), 'la app no se selecciona, lo que se escribe sí: ' + str(css))
    cm = await page.evaluate("(() => { const a = new MouseEvent('contextmenu', {bubbles:true, cancelable:true}); document.querySelector('#b-export').dispatchEvent(a); const s = new Event('selectstart', {bubbles:true, cancelable:true}); document.querySelector('#b-export').dispatchEvent(s); return [a.defaultPrevented, s.defaultPrevented]; })()")
    chk(cm == [True, True], 'mantener pulsado no saca menú ni selecciona en los botones')
    # Escribir un texto
    await tap('[data-tool="text"]'); await page.wait_for_timeout(200)
    await page.mouse.click(int(vp['width'] * 0.35), int(vp['height'] * 0.45)); await page.wait_for_timeout(300)
    chk(await page.evaluate("!document.querySelector('#ied').hidden && !document.querySelector('#tbar').hidden"), 'se abre el texto con su barra')
    chk(await page.evaluate("document.querySelector('#ied-tip').hidden"), 'sin el aviso encima del texto')
    await page.keyboard.type('Cuadro general'); await page.wait_for_timeout(100)
    pos = await page.evaluate("(() => { const a = document.querySelector('#ied').getBoundingClientRect(), t = document.querySelector('#tbar').getBoundingClientRect(); return {below:t.top >= a.bottom, above:t.bottom <= a.top}; })()")
    chk(pos['below'] if touch else pos['above'], ('en el iPad la barra va debajo del texto' if touch else 'en el Mac la barra va encima del texto') + ': ' + str(pos))
    # Todos los tamaños
    await tap('#tbar [data-tx="szl"]'); await page.wait_for_timeout(200)
    n = await page.evaluate("document.querySelectorAll('#tbar .szb').length")
    chk(n == 35, 'la barra enseña los 35 tamaños: %d' % n)
    chk(await page.evaluate("document.activeElement && document.activeElement.id === 'ied'"), 'abrir los tamaños no corta lo que se escribe')
    await tap('#tbar .szb[data-v="25"]'); await page.wait_for_timeout(200)
    el = await page.evaluate("window.__unifilar.doc.els.find(e => e.type === 'text')")
    chk(el and el['size'] == 25 and el['s'] == 'Cuadro general', 'elige 25 mm de la lista: ' + str(el and el['size']))
    chk(await page.evaluate("document.querySelectorAll('#tbar .szb').length === 0 && document.activeElement.id === 'ied'"), 'la lista se cierra y se sigue escribiendo')
    for i in range(3): await tap('#tbar [data-tx="sz+"]'); await page.wait_for_timeout(120)
    chk(await page.evaluate("window.__unifilar.doc.els.find(e => e.type === 'text').size") == 35, 'A+ sigue la lista: 25 → 28 → 30 → 35')
    for i in range(40): await page.evaluate("document.querySelector('#tbar [data-tx=\"sz+\"]') && !document.querySelector('#tbar [data-tx=\"sz+\"]').disabled && document.querySelector('#tbar [data-tx=\"sz+\"]').dispatchEvent(new PointerEvent('pointerdown', {bubbles:true, cancelable:true}))")
    chk(await page.evaluate("window.__unifilar.doc.els.find(e => e.type === 'text').size") == 100, 'llega hasta 100 mm')
    await tap('#tbar [data-tx="szl"]'); await page.wait_for_timeout(150); await tap('#tbar .szb[data-v="3.5"]'); await page.wait_for_timeout(150)
    # Paleta completa al escribir
    await tap('#tbar [data-tx="col"]'); await page.wait_for_timeout(200)
    nc = await page.evaluate("document.querySelectorAll('#tbar .cpal .sw').length")
    chk(nc >= 82, 'paleta completa al escribir: %d colores' % nc)
    await page.screenshot(path=OUT + mode + '_paleta_escribiendo.png')
    c = await page.evaluate("document.querySelectorAll('#tbar .cpal .sw')[20].dataset.v")
    await tap('#tbar .cpal .sw[data-v="%s"]' % c); await page.wait_for_timeout(200)
    t = await page.evaluate("(() => { const e = window.__unifilar.doc.els.find(e => e.type === 'text'); return {col:e.col, size:e.size, focus:document.activeElement.id}; })()")
    chk(t['col'] == c and t['size'] == 3.5 and t['focus'] == 'ied', 'el color se aplica y se sigue escribiendo: ' + str(t))
    await tap('#tbar [data-tx="ok"]'); await page.wait_for_timeout(250)
    chk(await page.evaluate("document.querySelector('#ied').hidden"), 'OK termina')
    fill = await page.evaluate("(() => { const e = window.__unifilar.doc.els.find(e => e.type === 'text'); const n = document.querySelector('[data-id=\"' + e.id + '\"] text, #cv [data-id=\"' + e.id + '\"]'); return n ? (n.getAttribute('fill') || (n.querySelector('text') || n).getAttribute('fill')) : ''; })()")
    chk(str(fill).lower() == c, 'el texto se dibuja con su color: ' + str(fill))
    # Barra de la herramienta Texto (sin escribir): tamaños, paleta y otro color
    await page.evaluate("(() => { const b = document.querySelector('#banner [data-tx=\"col\"]'); return !!b; })()")
    await tap('#banner [data-tx="szl"]'); await page.wait_for_timeout(150)
    chk(await page.evaluate("document.querySelectorAll('#banner .szb').length") == 35, 'la barra de Texto también tiene los 35 tamaños')
    await tap('#banner .szb[data-v="7"]'); await page.wait_for_timeout(150)
    chk((await page.evaluate(PREFS))['txt']['size'] == 7, 'los textos nuevos irán a 7 mm')
    await tap('#banner [data-tx="col"]'); await page.wait_for_timeout(150)
    chk(await page.evaluate("!!document.querySelector('#banner #tx-any') && document.querySelectorAll('#banner .cpal .sw').length >= 82"), 'y la paleta con «Otro color»')
    await page.evaluate("(() => { const i = document.querySelector('#tx-any'); i.value = '#123456'; i.dispatchEvent(new Event('change', {bubbles:true})); })()"); await page.wait_for_timeout(200)
    rec = (await page.evaluate(PREFS)).get('recentCols')
    chk(rec and rec[0] == '#123456', '«Otro color» se guarda en los últimos: ' + str(rec))
    await tap('[data-tool="sel"]'); await page.wait_for_timeout(200)
    # Panel del texto: lista de todos los tamaños y paleta
    await page.evaluate("(() => { const U = window.__unifilar; const e = U.doc.els.find(x => x.type === 'text'); U.select([e.id]); U.redraw(); })()"); await page.wait_for_timeout(300)
    o = await page.evaluate("document.querySelectorAll('#props-body select.szsel option').length")
    chk(o >= 35, 'el panel del texto tiene la lista de todos los tamaños: %d' % o)
    await page.select_option('#props-body select.szsel', '14'); await page.wait_for_timeout(200)
    chk(await page.evaluate("window.__unifilar.doc.els.find(e => e.type === 'text').size") == 14, 'elegir 14 mm en la lista')
    chk(await page.evaluate("document.querySelectorAll('#props-body .cpal .sw').length") >= 82 + 1, 'el panel del texto tiene la paleta completa con los últimos')
    await page.evaluate("document.querySelector('#props-body .cpal .sw[data-v=\"#000000\"]').click()"); await page.wait_for_timeout(150)
    chk(await page.evaluate("!('col' in window.__unifilar.doc.els.find(e => e.type === 'text'))"), 'negro deja el texto sin color propio')
    await page.screenshot(path=OUT + mode + '_panel_texto.png')
    # Cable: paleta del panel y de la herramienta
    await page.evaluate("(() => { const U = window.__unifilar; U.select(['w1']); U.redraw(); })()"); await page.wait_for_timeout(300)
    n2 = await page.evaluate("document.querySelectorAll('#props-body .cpal .sw').length")
    chk(n2 >= 82, 'el panel del cable tiene la paleta completa: %d' % n2)
    hexc = await page.evaluate("document.querySelectorAll('#props-body .cpal-g .sw')[40].dataset.v")
    await page.evaluate("(v => [...document.querySelectorAll('#props-body .cpal-g .sw')].find(x => x.dataset.v === v).click())(%s)" % json.dumps(hexc)); await page.wait_for_timeout(200)
    chk(await page.evaluate("window.__unifilar.doc.els.find(e => e.id === 'w1').col") == hexc, 'el cable toma el color de la paleta')
    chk(await page.evaluate("document.querySelectorAll('#props-body .pal .sw').length") >= 9, 'siguen los colores de la norma (fases, neutro, tierra)')
    await page.screenshot(path=OUT + mode + '_panel_cable.png')
    await page.evaluate("(() => { const U = window.__unifilar; U.select([]); U.redraw(); })()")
    await tap('[data-tool="wire"]'); await page.wait_for_timeout(200); await tap('#banner [data-b="wcol"]'); await page.wait_for_timeout(200)
    chk(await page.evaluate("document.querySelectorAll('#banner .cpal .sw').length") >= 82, 'la herramienta Cable tiene la paleta completa')
    hx2 = await page.evaluate("document.querySelectorAll('#banner .cpal-g .sw')[5].dataset.b")
    await tap('#banner [data-b="%s"]' % hx2); await page.wait_for_timeout(200)
    chk((await page.evaluate(PREFS)).get('wireCol') == hx2[3:], 'los cables nuevos irán con ese color')
    await tap('[data-tool="sel"]'); await page.wait_for_timeout(200)
    # Recuadro con color
    await page.evaluate("(() => { const U = window.__unifilar; U.select(['f1']); U.redraw(); })()"); await page.wait_for_timeout(300)
    chk(await page.evaluate("document.querySelectorAll('#props-body .cpal .sw').length") >= 82, 'el recuadro tiene paleta')
    await page.evaluate("document.querySelector('#props-body .cpal-g .sw[data-v]').click()"); await page.wait_for_timeout(200)
    fcol = await page.evaluate("window.__unifilar.doc.els.find(e => e.id === 'f1').col")
    chk(fcol and fcol.startswith('#'), 'el recuadro toma color: ' + str(fcol))
    pr = await page.evaluate("JSON.stringify(window.__unifilar.docPrims(window.__unifilar.doc)).includes(%s)" % json.dumps(fcol))
    chk(pr, 'el recuadro sale de ese color en el PDF y el DXF')
    nd = await page.evaluate("(() => { const U = window.__unifilar; const d = U.normDoc({id:'n', name:'n', els:[{type:'frame', id:'a', x:0, y:0, w:20, h:20, s:'', col:'#ABCDEF'}, {type:'frame', id:'b', x:0, y:0, w:20, h:20, col:'red'}, {type:'text', id:'c', x:0, y:0, s:'x', size:80}]}); return [d.els[0].col, 'col' in d.els[1], d.els[2].size]; })()")
    chk(nd == ['#abcdef', False, 80], 'se guarda limpio: color de recuadro y textos de hasta 100 mm: ' + str(nd))
    chk(not errs, 'sin errores: ' + str(errs[:3]))
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for m in (sys.argv[1:] or ['mac', 'ipadh', 'ipadv']): await run(b, m)
        await b.close()
asyncio.run(main())
print(ok, 'bien,', bad, 'mal')
