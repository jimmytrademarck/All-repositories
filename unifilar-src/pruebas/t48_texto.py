"""Modo texto: tamaño, estilos (negrita, cursiva, subrayado, tipo de letra) y color; dictado por voz. iPad y Mac."""
import asyncio, json, subprocess, base64, os
from playwright.async_api import async_playwright
U = 'window.__unifilar'
IPAD = "Object.defineProperty(Navigator.prototype, 'platform', {get: () => 'MacIntel'}); Object.defineProperty(Navigator.prototype, 'maxTouchPoints', {get: () => 5});"
# Reconocimiento de voz de prueba (en el servidor no hay micrófono): dice «hola» y luego «hola mundo».
FAKE_SR = """
window.__srMode = 'ok'; window.__srStarted = 0;
class FakeSR { constructor(){ FakeSR.last = this; }
  start(){ window.__srStarted++; const m = window.__srMode;
    if (m === 'err') { setTimeout(() => { this.onerror && this.onerror({error:'not-allowed'}); this.onend && this.onend(); }, 50); return; }
    setTimeout(() => this.onresult && this.onresult({results:[{0:{transcript:'hola'}, isFinal:false, length:1}]}), 80);
    setTimeout(() => this.onresult && this.onresult({results:[{0:{transcript:'hola mundo'}, isFinal:true, length:1}]}), 220); }
  stop(){ setTimeout(() => this.onend && this.onend(), 30); } abort(){ this.stop(); } }
window.webkitSpeechRecognition = FakeSR; window.SpeechRecognition = FakeSR;
"""
OK = []; BAD = []
def check(name, cond, info=''):
    (OK if cond else BAD).append(name)
    if not cond: print('FALLO', name, str(info)[:500])
TXT = f"(() => {{ const t = {U}.doc.els.filter(e => e.type === 'text'); return t.length ? JSON.parse(JSON.stringify(t[t.length - 1])) : null; }})()"
BAR = """(() => { const b = document.querySelector('#banner'), c = document.querySelector('#txtcfg'); if (!b || b.hidden) return null; const r = b.getBoundingClientRect(), s = document.querySelector('#stage').getBoundingClientRect(), i = document.querySelector('#ied').getBoundingClientRect();
  const q = k => { const x = (b.querySelector('[data-tx="' + k + '"]') || (!c.hidden && c.querySelector('[data-tx="' + k + '"]'))); return x ? (x.getAttribute('aria-pressed') || 'x') : null; };
  return {txt: b.textContent, b:q('b'), it:q('it'), u:q('u'), mic:q('mic'), ok:!!b.querySelector('[data-tx="ok"]'), sz:!!(!c.hidden && c.querySelector('[data-tx="sz+"]')), pal:c.hidden ? 0 : c.querySelectorAll('[data-tx="c"]').length, tbar:!document.querySelector('#tbar').hidden,
    dentro: r.left >= s.left - 1 && r.right <= s.right + 1 && r.top >= s.top - 1 && r.bottom <= s.bottom + 1, choca: !(r.bottom <= i.top + 1 || r.top >= i.bottom - 1 || r.right <= i.left + 1 || r.left >= i.right - 1)}; })()"""
async def run(b, tag, vp, touch):
    ctx = await b.new_context(viewport=vp, has_touch=touch)
    if touch: await ctx.add_init_script(IPAD)
    await ctx.add_init_script(FAKE_SR)
    page = await ctx.new_page(); errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    await page.goto('http://localhost:8765/unifilar/?t48' + tag); await page.wait_for_timeout(700)
    ev = page.evaluate
    if not await ev("document.querySelector('#home').hidden"): pass
    else: await page.click('#b-home'); await page.wait_for_timeout(300)
    await page.click('#h-new'); await page.wait_for_timeout(400)
    cdp = await ctx.new_cdp_session(page) if touch else None
    if touch and await ev("document.querySelector('#b-hand').getAttribute('aria-pressed')") == 'false':
        await page.click('#b-hand'); await page.wait_for_timeout(100)
    async def tap(target, wait=200):
        if isinstance(target, str):
            await page.locator(target).first.scroll_into_view_if_needed()
            bb = await page.locator(target).first.bounding_box(); pt = (bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2)
        else: pt = target
        if touch:
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': pt[0], 'y': pt[1], 'id': 4}]})
            await page.wait_for_timeout(50)
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        else: await page.mouse.click(*pt)
        await page.wait_for_timeout(wait)
    focused = lambda: ev("document.activeElement && document.activeElement.id")
    # ---------- 1. Modo texto: la letra de los textos nuevos ----------
    await tap('[data-tool="text"]')
    ban = await ev("(() => { const b = document.querySelector('#banner'); return b.hidden ? '' : b.textContent; })()")
    check(f'{tag} modo texto: el aviso dice dónde está la letra', 'Toca el plano para escribir' in ban and '▾' in ban, ban)
    await tap('#b-txtcfg')
    check(f'{tag} la flechita ▾ abre la letra con tamaño, estilos y color', await page.locator('#txtcfg [data-tx="b"]').count() == 1 and await page.locator('#txtcfg .szb').count() == 35)
    await tap('#txtcfg [data-tx="sz+"]'); await tap('#txtcfg [data-tx="sz+"]'); await tap('#txtcfg [data-tx="sz+"]'); await tap('#txtcfg [data-tx="b"]')
    check(f'{tag} modo texto: la paleta completa', await page.locator('#txtcfg [data-tx="c"]').count() >= 91)
    await page.locator('#txtcfg [data-tx="c"][data-v="#c62828"]').first.scroll_into_view_if_needed()
    await tap('#txtcfg [data-tx="c"][data-v="#c62828"]')
    pref = await ev("JSON.parse(localStorage.getItem('unifilar:prefs') || '{}').txt")
    check(f'{tag} modo texto: se guarda la letra elegida (5 mm, negrita, rojo)', pref and pref['size'] == 5 and pref['b'] and pref['col'] == '#c62828', pref)
    check(f'{tag} modo texto: el desplegable dice 5 mm', '5 mm' in await ev("document.querySelector('#txtcfg').textContent"))
    await tap('#txtcfg [data-tx="cfgx"]')
    # ---------- 2. Escribir en el plano: la barra de la letra ----------
    pt = await ev(f"{U}.toScreen(120, 90)")
    await tap(tuple(pt), 400)
    e = await ev(f"{U}.editing")
    t = await ev(TXT)
    check(f'{tag} al tocar el plano se escribe con esa letra', e and e['kind'] == 'text' and t and t['size'] == 5 and t['b'] and t.get('col') == '#c62828', (e, t))
    bar = await ev(BAR)
    check(f'{tag} Dictar y OK en la barra fija de arriba, y nada junto al texto', bar and bar['mic'] == 'false' and bar['ok'] and not bar['tbar'], bar)
    check(f'{tag} la barra cabe en el plano y no tapa lo que se escribe', bar and bar['dentro'] and not bar['choca'], bar)
    check(f'{tag} mientras se escribe la barra ya no dice «Toca el plano»', 'Toca el plano' not in bar['txt'], bar)
    await page.keyboard.type('Cuadro general'); await page.wait_for_timeout(100)
    await tap('#b-txtcfg')
    bar = await ev(BAR)
    check(f'{tag} la flechita abre la letra del texto que se escribe', bar['sz'] and bar['b'] == 'true' and bar['it'] == 'false' and await focused() == 'ied', bar)
    await tap('#txtcfg [data-tx="it"]')
    t = await ev(TXT)
    check(f'{tag} cursiva desde la barra, sin dejar de escribir', t['it'] and t['s'] == 'Cuadro general' and await focused() == 'ied' and (await ev(f"{U}.editing")) is not None, (t, await focused()))
    await tap('#txtcfg [data-tx="u"]'); await tap('#txtcfg [data-tx="ffv"][data-v="serif"]'); await tap('#txtcfg [data-tx="sz-"]')
    t = await ev(TXT)
    check(f'{tag} subrayado, letra clásica y A− (5 → 4,5 mm)', t.get('u') and t.get('ff') == 'serif' and t['size'] == 4.5, t)
    check(f'{tag} el desplegable trae la paleta completa', (await ev(BAR))['pal'] >= 91)
    await page.locator('#txtcfg [data-tx="c"][data-v="#2f80ed"]').first.scroll_into_view_if_needed()
    await tap('#txtcfg [data-tx="c"][data-v="#2f80ed"]')
    t = await ev(TXT); bar = await ev(BAR)
    check(f'{tag} color azul y se sigue escribiendo', t.get('col') == '#2f80ed' and await focused() == 'ied', (t, bar))
    await tap('#txtcfg [data-tx="cfgx"]')
    st = await ev("(() => { const s = getComputedStyle(document.querySelector('#ied')); return [s.fontStyle, s.fontWeight, s.color, s.textDecorationLine, s.fontFamily]; })()")
    check(f'{tag} lo que se escribe se ve con su letra', st[0] == 'italic' and st[1] == '700' and st[2] == 'rgb(47, 128, 237)' and st[3] == 'underline' and 'Times' in st[4], st)
    await page.keyboard.type(' 2'); await page.wait_for_timeout(100)
    check(f'{tag} se sigue escribiendo después de cambiar la letra', (await ev(TXT))['s'] == 'Cuadro general 2')
    if not touch:
        await page.keyboard.press('Meta+b'); await page.wait_for_timeout(80)
        b1 = (await ev(TXT))['b']
        await page.keyboard.press('Meta+i'); await page.wait_for_timeout(80)
        i1 = (await ev(TXT)).get('it')
        await page.keyboard.press('Meta+b'); await page.keyboard.press('Meta+i'); await page.wait_for_timeout(80)
        t = await ev(TXT)
        check(f'{tag} ⌘B y ⌘I cambian negrita y cursiva', b1 is False and not i1 and t['b'] and t.get('it'), (b1, i1, t))
    # ---------- 3. Dictar mientras se escribe ----------
    await tap('#banner [data-tx="mic"]', 80)
    bar = await ev(BAR)
    check(f'{tag} «Dictar»: se pone a escuchar', bar['mic'] == 'true' and 'Escuchando' in bar['txt'], bar)
    await page.wait_for_timeout(400)
    t = await ev(TXT)
    check(f'{tag} lo dictado se escribe donde está el cursor', t['s'] == 'Cuadro general 2 hola mundo', t['s'])
    await tap('#banner [data-tx="mic"]', 200)
    check(f'{tag} tocar otra vez para de escuchar', (await ev(BAR))['mic'] == 'false')
    await tap('#banner [data-tx="ok"]', 300)
    check(f'{tag} OK termina el texto', await ev(f"{U}.editing") is None and (await ev(TXT))['s'] == 'Cuadro general 2 hola mundo' and await ev("document.querySelector('#tbar').hidden"))
    # ---------- 4. Pantalla y PDF ----------
    svg = await ev(f"(() => {{ const t = [...document.querySelectorAll('#cv text')].find(x => x.textContent === 'Cuadro general 2 hola mundo'); return t ? [t.getAttribute('font-style'), t.getAttribute('font-weight'), t.getAttribute('fill'), t.getAttribute('font-family')] : null; }})()")
    check(f'{tag} en el plano: cursiva, negrita, azul y letra clásica', svg and svg[0] == 'italic' and svg[1] == '700' and svg[2] == '#2f80ed' and 'Times' in svg[3], svg)
    prims = await ev(f"(() => {{ const el = {U}.doc.els.filter(e => e.type === 'text').pop(); return {U}.docPrims({U}.doc).filter(p => p.t === 'p' && p.c === '#2f80ed').length; }})()")
    check(f'{tag} el subrayado se dibuja (también en el PDF)', prims >= 1, prims)
    b64 = await ev(f"""(async () => {{ const d = {U}.doc, [W, H] = {U}.pageSize(d.page); const blob = {U}.pdfOf([{U}.docPrims(d)], W, H, {{title:'t'}}); const u8 = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); }})()""")
    fn = f'/tmp/t48-{tag.strip("[]").replace(" ", "_")}.pdf'
    open(fn, 'wb').write(base64.b64decode(b64))
    chk = subprocess.run(['qpdf', '--check', fn], capture_output=True, text=True)
    fonts = subprocess.run(['pdffonts', fn], capture_output=True, text=True).stdout
    txt = subprocess.run(['pdftotext', fn, '-'], capture_output=True, text=True).stdout
    check(f'{tag} el PDF está bien hecho y lleva la letra clásica en negrita cursiva', chk.returncode == 0 and 'Times-BoldItalic' in fonts and 'Cuadro general 2 hola mundo' in txt, (chk.stdout[-300:], fonts, txt[:200]))
    # ---------- 5. Panel del texto elegido ----------
    tid = (await ev(TXT))['id']
    await ev(f"{U}.select(['{tid}'])"); await page.wait_for_timeout(200)
    if await ev("document.querySelector('#props').classList.contains('min')"): await tap('#props .props-head');
    pan = await ev("""(() => { const q = s => [...document.querySelectorAll('#props-body ' + s)]; return {chips: q('.chip[data-k="b"],.chip[data-k="it"],.chip[data-k="u"]').map(c => c.textContent + ':' + c.getAttribute('aria-pressed')),
      ff: q('[data-k="ff"]').filter(c => c.getAttribute('aria-pressed') === 'true').map(c => c.textContent), col: q('.sw.on[data-k="col"]').map(c => c.dataset.v), dict: !!document.querySelector('#props-body [data-act="tdict"]')}; })()""")
    check(f'{tag} el panel del texto muestra su letra', pan['chips'] == ['Negrita:true', 'Cursiva:true', 'Subrayado:true'] and pan['ff'] == ['Clásica'] and pan['col'] == ['#2f80ed'] and pan['dict'], pan)
    await tap('#props-body .chip[data-k="it"]'); await tap('#props-body [data-k="ff"][data-v=""]'); await tap('#props-body .sw[data-k="col"][data-v="#000000"]')
    t = await ev(TXT)
    check(f'{tag} en el panel: quitar cursiva, letra normal y negro', not t.get('it') and not t.get('ff') and not t.get('col') and t['b'] and t.get('u'), t)
    await ev("(() => { const i = document.querySelector('#props-body input[type=color][data-k=col]'); i.value = '#123456'; i.dispatchEvent(new Event('input', {bubbles:true})); i.dispatchEvent(new Event('change', {bubbles:true})); })()")
    await page.wait_for_timeout(150)
    check(f'{tag} en el panel: otro color cualquiera', (await ev(TXT)).get('col') == '#123456', await ev(TXT))
    await tap('#props-body [data-act="tdef"]')
    pref = await ev("JSON.parse(localStorage.getItem('unifilar:prefs') || '{}').txt")
    check(f'{tag} «Usar esta letra en los textos nuevos»', pref and pref['col'] == '#123456' and pref['b'] and pref['u'] and not pref['it'] and pref['size'] == 4.5, pref)
    # Dictar desde el panel
    await tap('#props-body [data-act="tdict"]', 500)
    e = await ev(f"{U}.editing")
    check(f'{tag} «Dictar» del panel abre la escritura y escucha', e and e['kind'] == 'text' and (await ev(BAR))['mic'] in ('true', 'false') and await ev('window.__srStarted') >= 2, (e, await ev('window.__srStarted')))
    await page.wait_for_timeout(400)
    check(f'{tag} lo dictado desde el panel se añade al texto', (await ev(TXT))['s'] == 'Cuadro general 2 hola mundo hola mundo', (await ev(TXT))['s'])
    await tap('#banner [data-tx="ok"]', 300)
    # ---------- 6. Avisos del dictado ----------
    await ev(f"{U}.edOpen('text', '{tid}')"); await page.wait_for_timeout(150)
    await ev("window.__srMode = 'err'")
    await tap('#banner [data-tx="mic"]', 300)
    toast = await ev("document.querySelector('#toast').textContent")
    check(f'{tag} sin permiso de micrófono: lo explica y propone el micrófono del teclado', 'permiso' in toast and 'teclado' in toast and (await ev(BAR))['mic'] == 'false', toast)
    await ev("window.webkitSpeechRecognition = undefined; window.SpeechRecognition = undefined")
    await tap('#banner [data-tx="mic"]', 200)
    toast = await ev("document.querySelector('#toast').textContent")
    check(f'{tag} sin dictado en el navegador: explica cómo dictar con el teclado', 'micrófono del teclado' in toast and await focused() == 'ied', toast)
    await ev(f"{U}.edClose(true)"); await page.wait_for_timeout(100)
    # Cajetín: solo dictar y OK
    await ev(f"{U}.edOpen('info', 'titulo')"); await page.wait_for_timeout(200)
    bar = await ev(BAR)
    check(f'{tag} al escribir en el cajetín, la barra de arriba trae Dictar y OK', bar and bar['mic'] is not None and bar['ok'] and not bar['sz'] and bar['b'] is None and 'Cajetín' in bar['txt'], bar)
    await ev(f"{U}.edClose(true)"); await page.wait_for_timeout(100)
    # ---------- 7. Se guarda ----------
    await page.reload(); await page.wait_for_timeout(900)
    if not await ev("document.querySelector('#home').hidden"):
        await page.locator('.dcard').first.click(); await page.wait_for_timeout(500)
    t = await ev(TXT)
    check(f'{tag} al cerrar y abrir, el texto conserva su letra', t and t['b'] and t.get('u') and t.get('col') == '#123456' and t['size'] == 4.5 and t['s'].startswith('Cuadro general 2'), t)
    # un texto nuevo sale con la letra guardada
    await tap('[data-tool="text"]')
    await tap(tuple(await ev(f"{U}.toScreen(60, 150)")), 400)
    await page.keyboard.type('Nuevo'); await tap('#banner [data-tx="ok"]', 300)
    t = await ev(TXT)
    check(f'{tag} los textos nuevos salen con la letra guardada', t['s'] == 'Nuevo' and t['b'] and t.get('u') and t.get('col') == '#123456' and t['size'] == 4.5, t)
    check(f'{tag} sin errores', not errs, errs[:3])
    await page.screenshot(path=f'/tmp/t48-{tag.strip("[]").replace(" ", "_")}.png')
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        await run(b, '[iPad]', {'width': 1180, 'height': 820}, True)
        await run(b, '[iPad vertical]', {'width': 820, 'height': 1180}, True)
        await run(b, '[Mac]', {'width': 1440, 'height': 900}, False)
        await b.close()
    print(len(OK), 'bien,', len(BAD), 'mal')
asyncio.run(main())
