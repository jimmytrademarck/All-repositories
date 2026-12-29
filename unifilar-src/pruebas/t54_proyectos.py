import asyncio, json, base64, subprocess
from playwright.async_api import async_playwright
IPAD = "Object.defineProperty(Navigator.prototype, 'platform', {get: () => 'MacIntel'}); Object.defineProperty(Navigator.prototype, 'maxTouchPoints', {get: () => 5});"
OUT = '/home/claude/w3/out/'
OK, BAD = [], []
def check(n, c, info=''):
    (OK if c else BAD).append(n)
    if not c: print('FALLO', n, str(info)[:400])
async def run(b, tag, vp, touch):
    ctx = await b.new_context(viewport=vp, has_touch=touch, service_workers='block', accept_downloads=True)
    if touch: await ctx.add_init_script(IPAD)
    page = await ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    page.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await page.goto('http://localhost:8765/unifilar/?pj' + tag); await page.wait_for_timeout(800)
    ev = page.evaluate
    click = (lambda s: page.tap(s)) if touch else (lambda s: page.click(s))
    # esquema de motor en una hoja
    await ev("(() => { const E = window.__unifilar.esq, U = window.__unifilar; E.motReset('dirT'); const d = U.normDoc(E.clone(E.motGenerate(E.MG))); d.name = 'Potencia'; d.page.fmt = 'a4'; U.Store.save(d); E.openDoc(d); })()")
    await page.wait_for_timeout(400)
    vis = await ev("(() => { const h = document.querySelector('#hojas'), z = document.querySelector('.zoom'); const a = h.getBoundingClientRect(), c = z.getBoundingClientRect(); return {vis: !h.hidden && a.width > 0, solapa: !(a.left >= c.right || a.right <= c.left || a.top >= c.bottom || a.bottom <= c.top), txt: h.textContent.trim()}; })()")
    check(f'{tag} barra de hojas visible y sin tapar el zoom', vis['vis'] and not vis['solapa'], vis)
    await click('#hj-add'); await page.wait_for_timeout(500)
    st = await ev("(() => { const U = window.__unifilar, E = U.esq, d = U.doc, l = E.projSheets(d.proj.id); return {n: l.length, cur: d.hoja, caj: d.info.hoja, otra: l[0].info.hoja, bar: document.querySelector('#hj-cur').textContent, name: d.name, pname: d.proj.name}; })()")
    check(f'{tag} «+ Hoja» crea la hoja 2 del proyecto', st['n'] == 2 and st['cur'] == 2 and st['caj'] == '2/2' and st['otra'] == '1/2' and 'Hoja 2/2' in st['bar'] and st['pname'] == 'Potencia', st)
    # en la hoja 2, el mando: otro esquema de motor (para probar la lista de materiales del proyecto)
    await ev("(() => { const U = window.__unifilar, E = U.esq; E.motReset('dirT'); const m = U.normDoc(E.clone(E.motGenerate(E.MG))); U.doc.els = m.els.filter(e => e.type !== 'sym' || ['pulNA','pulNC','seta','bobina','cNA','cNC','piloto','csL','csN','fusible'].includes(e.k)); U.doc.page.fmt = 'a3'; U.redraw(); })()")
    await click('#hj-prev'); await page.wait_for_timeout(400)
    check(f'{tag} ‹ vuelve a la hoja 1', await ev("window.__unifilar.doc.name === 'Potencia' && window.__unifilar.doc.hoja === 1"))
    await click('#hj-next'); await page.wait_for_timeout(400)
    st = await ev("({h: window.__unifilar.doc.hoja, n: window.__unifilar.doc.els.length, fmt: window.__unifilar.doc.page.fmt})")
    check(f'{tag} › va a la hoja 2 y sus cambios se han guardado', st['h'] == 2 and st['n'] > 5 and st['fmt'] == 'a3', st)
    # ventana de hojas: nombre del proyecto y de la hoja
    await click('#hj-cur'); await page.wait_for_timeout(300)
    await page.screenshot(path=OUT + f'pj_{tag}_modal.png')
    await page.fill('#pj-name', 'Depuradora'); await page.press('#pj-name', 'Tab')
    await page.fill('#hj-body li.on input[data-hh="name"]', 'Mando'); await page.press('#hj-body li.on input[data-hh="name"]', 'Tab')
    await page.wait_for_timeout(300)
    st = await ev("(() => { const U = window.__unifilar, E = U.esq, l = E.projSheets(U.doc.proj.id); return {p: l.map(d => d.proj.name), n: l.map(d => d.name), head: document.querySelector('#docname').textContent}; })()")
    check(f'{tag} se renombran el proyecto y la hoja', st['p'] == ['Depuradora', 'Depuradora'] and st['n'] == ['Potencia', 'Mando'] and st['head'] == 'Mando', st)
    # duplicar la hoja 1, bajarla y borrarla
    await click('#hj-body li:nth-child(1) [data-hh="dup"]'); await page.wait_for_timeout(400)
    st = await ev("(() => { const U = window.__unifilar, l = U.esq.projSheets(U.doc.proj.id); return l.map(d => d.hoja + ':' + d.name + ':' + d.info.hoja); })()")
    check(f'{tag} duplicar deja la copia detrás y renumera', st == ['1:Potencia:1/3', '2:Potencia (copia):2/3', '3:Mando:3/3'], st)
    await click('#hj-body li:nth-child(2) [data-hh="down"]'); await page.wait_for_timeout(400)
    st = await ev("(() => { const U = window.__unifilar, l = U.esq.projSheets(U.doc.proj.id); return l.map(d => d.hoja + ':' + d.name); })()")
    check(f'{tag} bajar una hoja', st == ['1:Potencia', '2:Mando', '3:Potencia (copia)'], st)
    await click('#hj-body li:nth-child(3) [data-hh="del"]'); await page.wait_for_timeout(400)
    st = await ev("(() => { const U = window.__unifilar, l = U.esq.projSheets(U.doc.proj.id); return {l: l.map(d => d.hoja + ':' + d.name + ':' + d.info.hoja), cur: U.doc.name}; })()")
    check(f'{tag} borrar una hoja', st['l'] == ['1:Potencia:1/2', '2:Mando:2/2'] and st['cur'] == 'Mando', st)
    await ev("document.querySelectorAll('.modal').forEach(m => m.hidden = true)")
    # lista de materiales del proyecto: KM1 en potencia y su bobina en mando cuentan una vez
    await click('#b-export'); await page.wait_for_timeout(300)
    vis = await ev("[!document.querySelector('#x-pdfp').hidden, !document.querySelector('#x-jsonp').hidden, document.querySelector('#x-pdfp-n').textContent]")
    check(f'{tag} Exportar ofrece PDF y archivo del proyecto', vis[0] and vis[1] and '2 hojas' in vis[2], vis)
    await click('#x-bom'); await page.wait_for_timeout(400)
    bom = await ev("document.querySelector('#bom-body').innerText")
    check(f'{tag} lista de materiales del proyecto (2 hojas, un KM1)', 'proyecto «Depuradora» (2 hojas)' in bom and bom.count('KM1') == 1 and 'Contactor' in bom, bom[:300])
    await ev("document.querySelectorAll('.modal').forEach(m => m.hidden = true)")
    # PDF del proyecto: dos páginas, A4 y A3
    await click('#b-export'); await page.wait_for_timeout(300)
    async with page.expect_download() as dl: await click('#x-pdfp')
    d = await dl.value; await d.save_as(OUT + f'pj_{tag}.pdf')
    info = subprocess.run(['pdfinfo', '-f', '1', '-l', '2', OUT + f'pj_{tag}.pdf'], capture_output=True, text=True).stdout
    sizes = [l.split(':', 1)[1].strip() for l in info.splitlines() if 'size' in l and 'Page' in l]
    check(f'{tag} PDF del proyecto con 2 páginas A4 y A3', __import__('re').search(r'Pages:\s+2\b', info) and len(sizes) == 2 and sizes[0].startswith('841.89 x 595.28') and sizes[1].startswith('1190.55 x 841.89'), (d.suggested_filename, sizes))
    # archivo del proyecto, y abrirlo en otro aparato (contexto nuevo)
    await click('#b-export'); await page.wait_for_timeout(300)
    async with page.expect_download() as dl: await click('#x-jsonp')
    d = await dl.value; await d.save_as(OUT + f'pj_{tag}.json')
    # Mis esquemas: una tarjeta del proyecto
    await click('#b-home'); await page.wait_for_timeout(400)
    st = await ev("[...document.querySelectorAll('#docs .dcard')].map(c => c.dataset.proj ? 'P:' + c.querySelector('b').textContent + '|' + c.querySelector('.pjs').textContent : 'E:' + c.querySelector('b').textContent)")
    check(f'{tag} en Mis esquemas, el proyecto es una tarjeta con sus hojas', st == ['P:ProyectoDepuradora|1. Potencia · 2. Mando'], st)
    await page.screenshot(path=OUT + f'pj_{tag}_home.png')
    await click('#docs .dcard[data-proj] [data-hp="open"]'); await page.wait_for_timeout(500)
    check(f'{tag} Abrir el proyecto abre la hoja 1', await ev("window.__unifilar.doc.name === 'Potencia' && !document.querySelector('#hojas').hidden"))
    await page.screenshot(path=OUT + f'pj_{tag}_editor.png')
    check(f'{tag} sin errores', not errs, errs[:3])
    ctx2 = await b.new_context(viewport=vp, has_touch=touch, service_workers='block')
    p2 = await ctx2.new_page(); e2 = []; p2.on('pageerror', lambda e: e2.append(str(e)))
    await p2.goto('http://localhost:8765/unifilar/?pj2' + tag); await p2.wait_for_timeout(700)
    for f in [OUT + f'pj_{tag}.json', OUT + f'pj_{tag}.pdf']:
        await p2.evaluate("localStorage.clear()")
        await p2.set_input_files('#file-in', f); await p2.wait_for_timeout(1500)
        st = await p2.evaluate("(() => { const U = window.__unifilar, all = U.Store.all(); return all.map(d => (d.proj ? d.proj.name : '-') + ':' + d.hoja + ':' + d.name).sort(); })()")
        check(f'{tag} abrir el {f[-4:]} del proyecto en otro aparato recupera las 2 hojas', st == ['Depuradora:1:Potencia', 'Depuradora:2:Mando'], st)
    check(f'{tag} sin errores al abrir', not e2, e2[:3])
    await ctx2.close(); await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        await run(b, 'mac', {'width':1440,'height':900}, False)
        await run(b, 'ipadh', {'width':1180,'height':820}, True)
        await run(b, 'ipadv', {'width':820,'height':1180}, True)
        await b.close()
    print(len(OK), 'bien,', len(BAD), 'mal')
asyncio.run(main())
