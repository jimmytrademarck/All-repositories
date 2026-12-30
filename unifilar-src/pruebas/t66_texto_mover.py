"""Texto abierto: Intro baja de línea, ⌘/Ctrl Intro, Esc u OK terminan, y el asa mueve el texto sin dejar de
escribir (ratón, Pencil y dedo). El cajetín sigue terminando con Intro. Mac, iPad horizontal e iPad vertical."""
import asyncio, sys
from playwright.async_api import async_playwright
ok = bad = 0
def chk(c, msg):
    global ok, bad
    if c: ok += 1
    else: bad += 1; print('  MAL:', msg)
IPAD = "Object.defineProperty(navigator, 'platform', {get: () => 'MacIntel'}); Object.defineProperty(navigator, 'maxTouchPoints', {get: () => 5});"
TXT = "(() => { const e = window.__unifilar.doc.els.find(e => e.type === 'text'); return e ? {s:e.s, x:e.x, y:e.y, size:e.size} : null; })()"
async def run(b, mode):
    vp = {'mac':{'width':1440, 'height':860}, 'ipadh':{'width':1180, 'height':820}, 'ipadv':{'width':820, 'height':1180}}[mode]
    touch = mode != 'mac'
    ctx = await b.new_context(viewport=vp, device_scale_factor=2, service_workers='block', has_touch=touch)
    if touch: await ctx.add_init_script(IPAD)
    page = await ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    tap = (lambda sel: page.tap(sel)) if touch else (lambda sel: page.click(sel))
    await page.goto('http://localhost:8765/unifilar/?t66' + mode); await page.wait_for_timeout(900)
    print('==', mode)
    await page.evaluate("(() => { const E = window.__unifilar.esq, U = window.__unifilar; const d = U.normDoc({id:'t66' + Date.now(), name:'Mover texto', els:[]}); U.Store.save(d); E.openDoc(d); })()")
    await page.wait_for_timeout(400)
    await tap('[data-tool="text"]'); await page.wait_for_timeout(200)
    await page.mouse.click(int(vp['width'] * 0.3), int(vp['height'] * 0.4)); await page.wait_for_timeout(300)
    chk(await page.evaluate("!document.querySelector('#ied-grip').hidden"), 'el texto abierto tiene su asa para moverlo')
    # Intro: otra línea
    await page.keyboard.type('Cuadro general'); await page.keyboard.press('Enter'); await page.keyboard.type('de mando y protección'); await page.wait_for_timeout(150)
    t = await page.evaluate(TXT)
    chk(t and t['s'] == 'Cuadro general\nde mando y protección', 'Intro baja de línea: ' + repr(t and t['s']))
    chk(await page.evaluate("!document.querySelector('#ied').hidden && document.activeElement.id === 'ied'"), 'y se sigue escribiendo')
    hb = await page.evaluate("(() => { const r = document.querySelector('#ied').getBoundingClientRect(); return r.height; })()")
    chk(hb > 40, 'el cuadro crece hacia abajo: %d px' % hb)
    # Mover con el asa (ratón)
    g = await page.evaluate("(() => { const r = document.querySelector('#ied-grip').getBoundingClientRect(), a = document.querySelector('#ied').getBoundingClientRect(); return {x:r.left + r.width / 2, y:r.top + r.height / 2, al:a.left, gr:r.right, at:a.top, ab:a.bottom, gc:r.top + r.height / 2}; })()")
    chk(g['gr'] <= g['al'] and g['at'] <= g['gc'] <= g['ab'], 'el asa va a la izquierda del cuadro, a su altura')
    s0 = await page.evaluate("window.__unifilar.view ? window.__unifilar.view.s : 0")
    await page.mouse.move(g['x'], g['y']); await page.mouse.down(); await page.mouse.move(g['x'] + 60, g['y'] + 40, steps=6); await page.mouse.move(g['x'] + 120, g['y'] + 80, steps=6); await page.mouse.up(); await page.wait_for_timeout(200)
    t2 = await page.evaluate(TXT)
    chk(t2['x'] > t['x'] + 5 and t2['y'] > t['y'] + 3, 'arrastrando el asa el texto se mueve: %s → %s' % ((t['x'], t['y']), (t2['x'], t2['y'])))
    chk(t2['s'] == t['s'] and await page.evaluate("!document.querySelector('#ied').hidden && document.activeElement.id === 'ied'"), 'sin dejar de escribir')
    pos = await page.evaluate("(() => { const a = document.querySelector('#ied').getBoundingClientRect(), g = document.querySelector('#ied-grip').getBoundingClientRect(); return {al:a.left, gr:g.right, at:a.top, ab:a.bottom, gc:(g.top + g.bottom) / 2, tbar:!document.querySelector('#tbar').hidden}; })()")
    chk(pos['gr'] <= pos['al'] + 1 and pos['at'] <= pos['gc'] <= pos['ab'] and not pos['tbar'], 'el cuadro y su asa se mueven juntos, sin barra que los persiga: ' + str(pos))
    await page.keyboard.type(' 2')
    chk((await page.evaluate(TXT))['s'].endswith('protección 2'), 'se escribe después de moverlo')
    # Con el Pencil (y con el dedo en el iPad)
    for ptype in (['pen', 'touch'] if touch else []):
        before = await page.evaluate(TXT)
        await page.evaluate("""(pt => { const g = document.querySelector('#ied-grip'), r = g.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
          const ev = (t, dx, dy) => g.dispatchEvent(new PointerEvent(t, {bubbles:true, cancelable:true, pointerId:7, pointerType:pt, clientX:x + dx, clientY:y + dy, isPrimary:true}));
          ev('pointerdown', 0, 0); for (let i = 1; i <= 8; i++) ev('pointermove', -8 * i, -5 * i); ev('pointerup', -64, -40); })(%r)""" % ptype)
        await page.wait_for_timeout(200)
        after = await page.evaluate(TXT)
        chk(after['x'] < before['x'] - 3 and after['y'] < before['y'] - 2 and await page.evaluate("!document.querySelector('#ied').hidden"), 'se mueve con %s y sigue abierto' % ('el Pencil' if ptype == 'pen' else 'el dedo'))
    # Terminar
    await page.keyboard.press('Control+Enter'); await page.wait_for_timeout(200)
    chk(await page.evaluate("document.querySelector('#ied').hidden && document.querySelector('#ied-grip').hidden"), 'Ctrl/⌘ Intro termina y quita el asa')
    tf = await page.evaluate(TXT)
    chk(tf['s'].count('\n') == 1, 'el texto se queda en dos líneas')
    lines = await page.evaluate("(() => { const e = window.__unifilar.doc.els.find(e => e.type === 'text'); return window.__unifilar.docPrims(window.__unifilar.doc).filter(p => p.t === 'x' && (p.s === 'Cuadro general' || String(p.s).startsWith('de mando'))).length; })()")
    chk(lines == 2, 'en el PDF salen las dos líneas: %d' % lines)
    # Volver a abrir: Esc termina sin perder nada
    await page.evaluate("(() => { const U = window.__unifilar, E = U.esq; const e = U.doc.els.find(e => e.type === 'text'); U.edOpen('text', e.id); })()")
    if await page.evaluate("document.querySelector('#ied').hidden"):
        await tap('[data-tool="sel"]'); await page.wait_for_timeout(150)
        await page.evaluate("(() => { const U = window.__unifilar; const e = U.doc.els.find(e => e.type === 'text'); U.select([e.id]); U.redraw(); })()"); await page.wait_for_timeout(150)
        await page.keyboard.type('X'); await page.wait_for_timeout(250)
    if not await page.evaluate("document.querySelector('#ied').hidden"):
        await page.keyboard.press('End'); await page.keyboard.press('Escape'); await page.wait_for_timeout(200)
        chk(await page.evaluate("document.querySelector('#ied').hidden") and '\n' in (await page.evaluate(TXT))['s'], 'Esc termina y guarda lo escrito')
    else:
        chk(False, 'no se pudo volver a abrir el texto')
    # El cajetín: Intro sigue terminando
    await page.evaluate("document.querySelectorAll('.modal').forEach(m => m.hidden = true)")
    ok_caj = await page.evaluate("(() => { const E = window.__unifilar.esq; return typeof E.edOpen === 'function'; })()")
    if ok_caj:
        await page.evaluate("window.__unifilar.edOpen('info', 'titular', {selectAll:true})"); await page.wait_for_timeout(250)
        chk(await page.evaluate("document.querySelector('#ied-grip').hidden"), 'en el cajetín no sale el asa')
        await page.keyboard.type('Ana López'); await page.keyboard.press('Enter'); await page.wait_for_timeout(200)
        chk(await page.evaluate("document.querySelector('#ied').hidden && window.__unifilar.doc.info.titular === 'Ana López'"), 'en el cajetín, Intro termina')
    chk(not errs, 'sin errores: ' + str(errs[:3]))
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for m in (sys.argv[1:] or ['mac', 'ipadh', 'ipadv']): await run(b, m)
        await b.close()
asyncio.run(main())
print(ok, 'bien,', bad, 'mal')
