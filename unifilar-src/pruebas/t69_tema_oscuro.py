"""Los tamaños de letra, la paleta y los botones de las barras se leen con el tema claro y con el oscuro del Mac o
del iPad: en cada botón, el número contrasta con su fondo (medido en la imagen). Mac, iPad horizontal y vertical."""
import asyncio, io, os, sys
from playwright.async_api import async_playwright
from PIL import Image
OUT = '/home/claude/w3/out/tema/'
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
def contrast(png, crop=True):
    """Contraste entre el fondo del botón (el color que más sale) y el píxel del texto que más se aparta de él."""
    im = Image.open(io.BytesIO(png)).convert('RGB')
    w, h = im.size
    if crop: im = im.crop((int(w * 0.12), int(h * 0.12), int(w * 0.88), int(h * 0.88)))
    cols = im.getcolors(1 << 20)
    bg = max(cols)[1]; lb = lum(bg)
    best = 1
    for n, c in cols:
        if n < 3: continue
        l = lum(c); r = (max(l, lb) + 0.05) / (min(l, lb) + 0.05)
        best = max(best, r)
    return best
async def run(b, mode, scheme):
    vp = {'mac':{'width':1440, 'height':860}, 'ipadh':{'width':1180, 'height':820}, 'ipadv':{'width':820, 'height':1180}}[mode]
    touch = mode != 'mac'
    ctx = await b.new_context(viewport=vp, device_scale_factor=2, service_workers='block', has_touch=touch, color_scheme=scheme)
    if touch: await ctx.add_init_script(IPAD)
    page = await ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    tap = (lambda sel: page.tap(sel)) if touch else (lambda sel: page.click(sel))
    await page.goto('http://localhost:8765/unifilar/?t69' + mode + scheme); await page.wait_for_timeout(900)
    print('==', mode, scheme)
    await page.evaluate("(() => { const E = window.__unifilar.esq, U = window.__unifilar; const d = U.normDoc({id:'t69' + Date.now(), name:'Tema', els:[]}); U.Store.save(d); E.openDoc(d); })()")
    await page.wait_for_timeout(400)
    dark = await page.evaluate("matchMedia('(prefers-color-scheme: dark)').matches")
    chk(dark == (scheme == 'dark'), 'el tema es el ' + scheme)
    async def check(where, sel_btn, label):
        els = await page.query_selector_all(sel_btn)
        chk(len(els) >= 30, f'{label}: {len(els)} botones')
        worst = 99; which = ''
        for i in [0, 3, 10, 17, 24, 34]:
            if i >= len(els): continue
            png = await els[i].screenshot()
            c = contrast(png)
            if c < worst: worst = c; which = await els[i].inner_text()
        chk(worst >= 4.5, f'{label}: el número se lee (contraste {worst:.1f}, el peor en «{which.strip()}»)')
        await page.screenshot(path=OUT + f'{mode}_{scheme}_{where}.png')
    # Desplegable de la letra (sin escribir y escribiendo) y barra de arriba al escribir
    await tap('[data-tool="text"]'); await page.wait_for_timeout(200)
    await tap('#b-txtcfg'); await page.wait_for_timeout(250)
    await check('desplegable', '#txtcfg .szb', 'tamaños en el desplegable de la letra')
    for sel in ['#txtcfg [data-tx="sz-"]', '#txtcfg [data-tx="b"]', '#txtcfg [data-tx="ffv"][data-v=""]']:
        el = await page.query_selector(sel)
        chk(el and contrast(await el.screenshot()) >= 4.5, f'{sel} se lee')
    lab = await page.query_selector('#txtcfg .tc-l')
    chk(lab and contrast(await lab.screenshot(), False) >= 4.5, 'los rótulos del desplegable se leen')
    await tap('#txtcfg [data-tx="cfgx"]'); await page.wait_for_timeout(150)
    await page.mouse.click(int(vp['width'] * 0.35), int(vp['height'] * 0.5)); await page.wait_for_timeout(300)
    await page.keyboard.type('Prueba'); await page.wait_for_timeout(100)
    for sel in ['#banner [data-tx="mic"]', '#banner [data-tx="ok"]']:
        el = await page.query_selector(sel)
        chk(el and contrast(await el.screenshot()) >= 4.5, f'{sel} se lee')
    await tap('#b-txtcfg'); await page.wait_for_timeout(250)
    await check('escribiendo', '#txtcfg .szb', 'tamaños al escribir')
    on = await page.query_selector('#txtcfg .szb.on')
    chk(on and contrast(await on.screenshot()) >= 4.5, 'el tamaño elegido se lee')
    await page.screenshot(path=OUT + f'{mode}_{scheme}_paleta.png')
    await tap('#txtcfg [data-tx="cfgx"]'); await page.wait_for_timeout(150)
    await tap('#banner [data-tx="ok"]'); await page.wait_for_timeout(200)
    chk(not errs, 'sin errores: ' + str(errs[:3]))
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for m in (sys.argv[1:] or ['mac', 'ipadh', 'ipadv']):
            for s in ['light', 'dark']: await run(b, m, s)
        await b.close()
asyncio.run(main())
print(ok, 'bien,', bad, 'mal')
