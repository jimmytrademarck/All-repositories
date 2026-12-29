"""Lo que el cambio de letra podría romper: PDF que se vuelve a abrir, textos importados, crear y separar símbolos."""
import asyncio, json
from playwright.async_api import async_playwright
U = 'window.__unifilar'
OK = []; BAD = []
def check(name, cond, info=''):
    (OK if cond else BAD).append(name)
    if not cond: print('FALLO', name, str(info)[:500])
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1440, 'height': 900}); page = await ctx.new_page(); errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        page.on('dialog', lambda d: asyncio.ensure_future(d.accept('Rótulo')))
        await page.goto('http://localhost:8765/unifilar/?t49'); await page.wait_for_timeout(700)
        ev = page.evaluate
        if await ev("document.querySelector('#home').hidden"): await page.click('#b-home'); await page.wait_for_timeout(300)
        await page.click('#h-new'); await page.wait_for_timeout(400)
        await ev(f"""(() => {{ const d = {U}.doc; d.els.push(
            {{type:'text', id:'T1', x:40, y:40, s:'Normal', size:3.5, b:false, rot:0}},
            {{type:'text', id:'T2', x:40, y:60, s:'Rojo cursiva', size:5, b:true, rot:0, it:true, u:true, col:'#c62828', ff:'mono'}},
            {{type:'text', id:'T3', x:80, y:90, s:'Vertical', size:4, b:false, rot:-90, u:true, col:'#2e9e44'}},
            {{type:'text', id:'T4', x:120, y:120, s:'Importado', size:3, b:false, rot:0, ang:30, col:'#1f3a93', ff:'serif', fw:20, fws:'Importado'}}); {U}.redraw(); }})()""")
        prims = await ev(f"{U}.docPrims({U}.doc).filter(p => p.t === 'x' && ['Normal', 'Rojo cursiva', 'Vertical', 'Importado'].includes(p.s)).map(p => [p.s, p.c, !!p.it, p.ff || '', !!p.bold, p.rot, p.fw || 0])")
        P = {x[0]: x for x in prims}
        check('texto de siempre: igual que antes (negro, sin cursiva)', P['Normal'][1:] == ['#000', False, '', False, 0, 0], P['Normal'])
        check('texto con letra: color, cursiva, máquina y negrita', P['Rojo cursiva'][1:5] == ['#c62828', True, 'mono', True], P['Rojo cursiva'])
        check('texto importado: igual que antes (color, serif, ancho y giro)', P['Importado'][1:] == ['#1f3a93', False, 'serif', False, 30, 20], P['Importado'])
        lines = await ev(f"{U}.docPrims({U}.doc).filter(p => p.t === 'p' && (p.c === '#c62828' || p.c === '#2e9e44')).map(p => [p.c, p.pts])")
        check('subrayado horizontal y vertical, con su color', len(lines) == 2 and any(abs(l[1][0][1] - l[1][1][1]) < 1e-6 for l in lines) and any(abs(l[1][0][0] - l[1][1][0]) < 1e-6 for l in lines), lines)
        # PDF con el esquema dentro: se vuelve a abrir igual
        n = await ev(f"""(async () => {{ const d = {U}.doc, [W, H] = {U}.pageSize(d.page); const blob = {U}.pdfOf([{U}.docPrims(d)], W, H, {{title:'x', data:JSON.stringify({{app:'unifilar', v:1, doc:d}})}}); const u8 = new Uint8Array(await blob.arrayBuffer()); await window.__unifilarImport(u8, 'reabrir.pdf'); return true; }})()""")
        await page.wait_for_timeout(800)
        t2 = await ev(f"(() => {{ const t = {U}.doc.els.find(e => e.s === 'Rojo cursiva'); return t ? JSON.parse(JSON.stringify(t)) : null; }})()")
        check('el PDF exportado se vuelve a abrir con la letra de cada texto', t2 and t2.get('it') and t2.get('u') and t2.get('col') == '#c62828' and t2.get('ff') == 'mono' and t2['b'], t2)
        # Crear símbolo con dos textos y separarlo: la cursiva y el color siguen
        ids = await ev(f"{U}.doc.els.filter(e => e.type === 'text' && (e.s === 'Rojo cursiva' || e.s === 'Normal')).map(e => e.id)")
        await ev(f"{U}.select({json.dumps(ids)})"); await page.wait_for_timeout(200)
        await page.click('#props-body [data-act="grp"]'); await page.wait_for_timeout(500)
        sym = await ev(f"(() => {{ const s = {U}.doc.els.find(e => e.type === 'sym' && e.k.startsWith('u:')); return s ? s.id : null; }})()")
        sp = await ev(f"{U}.docPrims({U}.doc).filter(p => p.t === 'x' && p.s === 'Rojo cursiva').map(p => [p.c, !!p.it, p.ff || ''])")
        check('el símbolo hecho con los textos conserva color, cursiva y letra', sym and sp and sp[0] == ['#c62828', True, 'mono'], (sym, sp))
        await ev(f"{U}.select(['{sym}'])"); await page.wait_for_timeout(200)
        if await page.locator('#props-body [data-act="u-sep"]').count():
            await page.click('#props-body [data-act="u-sep"]'); await page.wait_for_timeout(400)
            t2 = await ev(f"(() => {{ const t = {U}.doc.els.find(e => e.type === 'text' && e.s === 'Rojo cursiva'); return t ? JSON.parse(JSON.stringify(t)) : null; }})()")
            check('al separarlo, el texto vuelve con su color, cursiva y letra', t2 and t2.get('it') and t2.get('col') == '#c62828' and t2.get('ff') == 'mono', t2)
        else: check('botón Separar disponible', False)
        check('sin errores', not errs, errs[:3])
        await b.close()
    print(len(OK), 'bien,', len(BAD), 'mal')
asyncio.run(main())
