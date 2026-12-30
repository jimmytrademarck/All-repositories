"""La letra se elige en el desplegable de la flechita ▾ junto a «Texto», fijo bajo la barra de arriba: no persigue al
texto que se escribe. Dictar y OK van en la barra fija de arriba. Mac, iPad horizontal y vertical, y anchos de iPad Pro."""
import asyncio, io, os, sys
from playwright.async_api import async_playwright
from PIL import Image
OUT = '/home/claude/w3/out/letra/'
os.makedirs(OUT, exist_ok=True)
ok = bad = 0
def chk(c, msg):
    global ok, bad
    if c: ok += 1
    else: bad += 1; print('  MAL:', msg)
IPAD = "Object.defineProperty(navigator, 'platform', {get: () => 'MacIntel'}); Object.defineProperty(navigator, 'maxTouchPoints', {get: () => 5});"
def lum(p):
    c = [v / 255 for v in p[:3]]
    c = [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
def contrast(png):
    im = Image.open(io.BytesIO(png)).convert('RGB'); w, h = im.size
    im = im.crop((int(w * 0.12), int(h * 0.12), int(w * 0.88), int(h * 0.88)))
    cols = im.getcolors(1 << 20); bg = max(cols)[1]; lb = lum(bg)
    return max([1] + [(max(lum(c), lb) + 0.05) / (min(lum(c), lb) + 0.05) for n, c in cols if n >= 3])
TXT = "(() => { const e = window.__unifilar.doc.els.filter(e => e.type === 'text').pop(); return e ? {s:e.s, size:e.size, b:!!e.b, it:!!e.it, ff:e.ff || '', col:e.col || '', x:e.x, y:e.y, id:e.id} : null; })()"
RECT = "(s => { const e = document.querySelector(s); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; })"
async def run(b, mode, scheme='light'):
    vp = {'mac':{'width':1440, 'height':860}, 'ipadh':{'width':1180, 'height':820}, 'ipadv':{'width':820, 'height':1180}, 'pro13h':{'width':1376, 'height':1032}, 'pro13v':{'width':1032, 'height':1376}}[mode]
    touch = mode != 'mac'
    ctx = await b.new_context(viewport=vp, device_scale_factor=2, service_workers='block', has_touch=touch, color_scheme=scheme)
    if touch: await ctx.add_init_script(IPAD)
    page = await ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    tap = (lambda sel: page.tap(sel)) if touch else (lambda sel: page.click(sel))
    ev = page.evaluate
    await page.goto('http://localhost:8765/unifilar/?t70' + mode + scheme); await page.wait_for_timeout(900)
    print('==', mode, scheme)
    await ev("(() => { const E = window.__unifilar.esq, U = window.__unifilar; Object.keys(localStorage).filter(k => /pref/i.test(k)).forEach(k => localStorage.removeItem(k)); const d = U.normDoc({id:'t70' + Date.now(), name:'Letra', els:[]}); U.Store.save(d); E.openDoc(d); })()")
    await page.wait_for_timeout(400)
    # La flechita junto a «Texto» y la barra de arriba cabe
    lay = await ev("""(() => { const bar = document.querySelector('.bar'), c = document.querySelector('#b-txtcfg'), t = document.querySelector('[data-tool="text"]');
      const r = c.getBoundingClientRect(), q = t.getBoundingClientRect(); return {over:bar.scrollWidth - bar.clientWidth, c:[r.left, r.right, r.width, r.height], next:Math.abs(r.left - q.right) < 8, vis:r.right <= innerWidth && r.left >= 0 && r.width >= 18}; })()""")
    chk(lay['over'] <= 1 and lay['vis'] and lay['next'], 'la flechita ▾ va pegada a «Texto» y la barra de arriba cabe: ' + str(lay))
    # Abrir sin texto: pone la herramienta Texto y cambia la letra de los textos nuevos
    await tap('#b-txtcfg'); await page.wait_for_timeout(250)
    st = await ev("(() => ({open:!document.querySelector('#txtcfg').hidden, exp:document.querySelector('#b-txtcfg').getAttribute('aria-expanded'), tool:document.querySelector('[data-tool=\"text\"]').getAttribute('aria-pressed'), who:document.querySelector('.tc-who').textContent, n:document.querySelectorAll('#txtcfg .szb').length, c:document.querySelectorAll('#txtcfg .cpal .sw').length}))()")
    chk(st['open'] and st['exp'] == 'true' and st['tool'] == 'true' and st['who'] == 'Los textos nuevos' and st['n'] == 35 and st['c'] >= 91, 'se abre el desplegable con los 35 tamaños y la paleta, y queda puesta la herramienta Texto: ' + str(st))
    R = await ev(RECT + "('#txtcfg')"); BR = await ev(RECT + "('.bar')")
    chk(R and R[1] >= BR[3] and R[0] >= 0 and R[2] <= vp['width'] and R[3] <= vp['height'], 'el desplegable va debajo de la barra y dentro de la pantalla: ' + str([R, BR]))
    sw = await ev("(() => { const d = document.querySelector('#txtcfg'); return d.scrollWidth - d.clientWidth; })()")
    chk(sw <= 1, 'no se sale de lado: %d' % sw)
    await page.screenshot(path=OUT + mode + scheme + '_desplegable.png')
    szb = await page.query_selector('#txtcfg .szb[data-v="7"]')
    chk(contrast(await szb.screenshot()) >= 4.5, 'los tamaños se leen con el tema ' + scheme)
    await tap('#txtcfg .szb[data-v="7"]'); await page.wait_for_timeout(150)
    await page.locator('#txtcfg [data-tx="c"][data-v="#c62828"]').first.scroll_into_view_if_needed()
    await tap('#txtcfg [data-tx="c"][data-v="#c62828"]'); await page.wait_for_timeout(150)
    p = await ev("(() => { const k = Object.keys(localStorage).find(k => /pref/i.test(k)); return (JSON.parse(localStorage.getItem(k) || '{}').txt) || {}; })()")
    chk(p.get('size') == 7 and p.get('col') == '#c62828', 'los textos nuevos irán a 7 mm y en rojo: ' + str(p))
    chk(await ev("!document.querySelector('#txtcfg').hidden"), 'elegir no cierra el desplegable')
    # Tocar el plano: se cierra y se empieza a escribir con esa letra
    R = await ev(RECT + "('#txtcfg')"); S = await ev(RECT + "('#stage')")
    px, py = (int((S[0] + R[0]) / 2), int(vp['height'] * 0.62)) if R[0] - S[0] > 160 else (int(vp['width'] * 0.35), int(R[3] + (S[3] - R[3]) / 2))
    await page.mouse.click(px, py); await page.wait_for_timeout(350)
    chk(await ev("document.querySelector('#txtcfg').hidden && !document.querySelector('#ied').hidden"), 'tocar el plano lo cierra y abre el texto para escribir: ' + str([px, py, R, S]))
    chk(await ev("document.querySelector('#tbar').hidden"), 'no sale ninguna barra junto al texto')
    ban = await ev("(() => { const b = document.querySelector('#banner'); return {vis:!b.hidden, ok:!!b.querySelector('[data-tx=\"ok\"]'), mic:!!b.querySelector('[data-tx=\"mic\"]'), t:b.textContent}; })()")
    chk(ban['vis'] and ban['ok'] and ban['mic'] and 'otra línea' in ban['t'], 'Dictar y OK, en la barra fija de arriba: ' + str(ban))
    await page.keyboard.type('Cuadro'); await page.keyboard.press('Enter'); await page.keyboard.type('general'); await page.wait_for_timeout(150)
    t = await ev(TXT)
    chk(t and t['s'] == 'Cuadro\ngeneral' and t['size'] == 7 and t['col'] == '#c62828', 'escribe con 7 mm, rojo, e Intro baja de línea: ' + str(t))
    # Con el texto abierto: el desplegable cambia ese texto sin dejar de escribir y no se mueve con él
    await tap('#b-txtcfg'); await page.wait_for_timeout(250)
    w = await ev("(() => ({who:document.querySelector('.tc-who').textContent, f:document.activeElement && document.activeElement.id}))()")
    chk(w['who'].startswith('El texto que escribes') and w['f'] == 'ied', 'abrirlo no corta lo que se escribe: ' + str(w))
    R1 = await ev(RECT + "('#txtcfg')")
    await tap('#txtcfg .szb[data-v="12"]'); await page.wait_for_timeout(120)
    await tap('#txtcfg [data-tx="b"]'); await page.wait_for_timeout(120)
    await tap('#txtcfg [data-tx="ffv"][data-v="serif"]'); await page.wait_for_timeout(120)
    t = await ev(TXT); f = await ev("document.activeElement && document.activeElement.id")
    chk(t['size'] == 12 and t['b'] and t['ff'] == 'serif' and f == 'ied', 'tamaño 12, negrita y letra clásica en el texto abierto, y se sigue escribiendo: ' + str([t, f]))
    await page.keyboard.type(' 2'); await page.wait_for_timeout(100)
    chk((await ev(TXT))['s'] == 'Cuadro\ngeneral 2', 'se sigue escribiendo con el desplegable abierto')
    # Mover el texto con el asa: el desplegable no se mueve
    g = await ev(RECT + "('#ied-grip')")
    if g:
        x, y = (g[0] + g[2]) / 2, (g[1] + g[3]) / 2
        await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 80, y + 60, steps=6); await page.mouse.up(); await page.wait_for_timeout(200)
    t2 = await ev(TXT); R2 = await ev(RECT + "('#txtcfg')")
    chk(t2['x'] != t['x'] and R2 == R1, 'el texto se mueve y el desplegable se queda donde estaba: ' + str([R1, R2]))
    await page.screenshot(path=OUT + mode + scheme + '_escribiendo.png')
    # Esc termina de escribir; el desplegable pasa al texto elegido
    await page.keyboard.press('Escape'); await page.wait_for_timeout(250)
    chk(await ev("document.querySelector('#ied').hidden"), 'Esc termina el texto')
    await page.keyboard.press('Escape'); await page.wait_for_timeout(150)
    chk(await ev("document.querySelector('#txtcfg').hidden"), 'y otra vez Esc cierra el desplegable')
    # Texto elegido con Mover: se cambia y se puede deshacer
    await tap('[data-tool="sel"]'); await page.wait_for_timeout(150)
    tid = (await ev(TXT))['id']
    await ev("(id => { window.__unifilar.select([id]); window.__unifilar.redraw(); })('%s')" % tid); await page.wait_for_timeout(200)
    await tap('#b-txtcfg'); await page.wait_for_timeout(250)
    who = await ev("document.querySelector('.tc-who').textContent")
    tool = await ev("document.querySelector('[data-tool=\"sel\"]').getAttribute('aria-pressed')")
    chk(who.startswith('El texto elegido') and tool == 'true', 'con un texto elegido, cambia ese texto (y sigue en Mover): ' + who)
    await tap('#txtcfg .szb[data-v="20"]'); await page.wait_for_timeout(150)
    chk((await ev(TXT))['size'] == 20, 'el texto elegido pasa a 20 mm')
    await tap('#txtcfg [data-tx="cfgx"]'); await page.wait_for_timeout(150)
    chk(await ev("document.querySelector('#txtcfg').hidden"), 'la ✕ lo cierra')
    await tap('#b-undo'); await page.wait_for_timeout(250)
    chk((await ev(TXT))['size'] == 12, 'deshacer vuelve a 12 mm')
    # La barra de arriba mientras se escribe: OK termina
    await tap('[data-tool="text"]'); await page.wait_for_timeout(150)
    await page.mouse.click(int(vp['width'] * 0.45), int(vp['height'] * 0.4)); await page.wait_for_timeout(300)
    await page.keyboard.type('Otro'); await tap('#banner [data-tx="ok"]'); await page.wait_for_timeout(250)
    chk(await ev("document.querySelector('#ied').hidden") and (await ev(TXT))['s'] == 'Otro', 'OK de la barra de arriba termina el texto')
    chk(not errs, 'sin errores: ' + str(errs[:3]))
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        modes = sys.argv[1:] or ['mac', 'ipadh', 'ipadv', 'pro13h', 'pro13v']
        for m in modes: await run(b, m)
        for m in [x for x in modes if x in ('mac', 'ipadv')]: await run(b, m, 'dark')
        await b.close()
asyncio.run(main())
print(ok, 'bien,', bad, 'mal')
