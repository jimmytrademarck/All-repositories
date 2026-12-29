import asyncio, json
from playwright.async_api import async_playwright
IPAD = "Object.defineProperty(Navigator.prototype, 'platform', {get: () => 'MacIntel'}); Object.defineProperty(Navigator.prototype, 'maxTouchPoints', {get: () => 5});"
OUT = '/home/claude/w3/out/'
OK, BAD = [], []
def check(n, c, info=''):
    (OK if c else BAD).append(n)
    if not c: print('FALLO', n, str(info)[:600])
GEN = {
 'vivienda': "U.generate({name:'Vivienda C/ Olivo', tri:false, iga:'40', sob:true, di:'DI 2×10+T mm²', grupos:[{In:'40', sens:'30', clase:'A', circ:[{c:'C1', d:'Iluminación', In:'10', cable:'2×1,5+T mm²'}, {c:'C2', d:'Tomas de uso general', In:'16', cable:'2×2,5+T mm²'}, {c:'C5', d:'Baño y cocina', In:'16', cable:'2×2,5+T mm²'}]}, {In:'40', sens:'30', clase:'A', circ:[{c:'C3', d:'Cocina y horno', In:'25', cable:'2×6+T mm²'}, {c:'C4', d:'Lavadora', In:'20', cable:'2×4+T mm²'}]}]})",
 'recarga': "(E.veReset('u4a'), E.veGenerate(E.VG))",
 'motor': "(E.motReset('dirT'), E.MG.L = 35, E.motGenerate(E.MG))",
}
async def run(b, tag, vp, touch):
    ctx = await b.new_context(viewport=vp, has_touch=touch, service_workers='block', accept_downloads=True)
    if touch: await ctx.add_init_script(IPAD)
    page = await ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    await page.goto('http://localhost:8765/unifilar/?bol' + tag); await page.wait_for_timeout(800)
    click = (lambda pg, s: pg.tap(s)) if touch else (lambda pg, s: pg.click(s))
    res = {}
    for name, g in GEN.items():
        r = await page.evaluate(f"(() => {{ const U = window.__unifilar, E = U.esq; const d = U.normDoc(E.clone({g})); U.Store.save(d); E.openDoc(d); return E.bolOf([d]); }})()")
        res[name] = r
        await page.wait_for_timeout(300)
        await click(page, '#b-export'); await page.wait_for_timeout(300)
        async with page.expect_download() as dl: await click(page, '#x-bol')
        d = await dl.value; await d.save_as(OUT + f'bol_{tag}_{name}.json')
        await page.evaluate("document.querySelectorAll('.modal').forEach(m => m.hidden = true)")
    v = res['vivienda']['b']
    circ = {c['code']: (c['pia'], c['sec'], c['fases'], bool(c['dif'])) for c in v['circs']}
    check(f'{tag} vivienda: IGA, tensión, DI y sobretensiones', v['iga']['in'] == '40' and v['iga']['polos'] == '2P' and v['tension'] == '230' and v['di']['sec'] == '10' and v['sobret']['transit'] and v['potencia'] == '9200', (v['iga'], v['tension'], v['di'], v['sobret'], v.get('potencia')))
    check(f'{tag} vivienda: 2 diferenciales y los 5 circuitos con su PIA y sección', len(v['difs']) == 2 and circ == {'C1': ('10', '1,5', 'mono', True), 'C2': ('16', '2,5', 'mono', True), 'C5': ('16', '2,5', 'mono', True), 'C3': ('25', '6', 'mono', True), 'C4': ('20', '4', 'mono', True)}, (v['difs'], circ))
    dmap = {}
    for c in v['circs']: dmap.setdefault(c['dif'], []).append(c['code'])
    check(f'{tag} vivienda: cada circuito en su diferencial', sorted(sorted(x) for x in dmap.values()) == [['C1', 'C2', 'C5'], ['C3', 'C4']], dmap)
    rv = res['recarga']['b']
    c13 = [c for c in rv['circs'] if c['code'] == 'C13']
    check(f'{tag} recarga en vivienda: sale el C13 con su diferencial propio', len(c13) == 1 and c13[0]['sec'] == '6' and c13[0]['dif'] and sum(1 for c in rv['circs'] if c['dif'] == c13[0]['dif']) == 1, rv['circs'])
    mv = res['motor']['b']
    check(f'{tag} motor: circuito trifásico con su protección y la longitud', any(c['fases'] == 'tri' and c['pia'] and c['len'] == '35' for c in mv['circs']) and mv['tension'] == '400', mv['circs'])
    # El Boletín abre el archivo y deja el boletín nuevo abierto
    bp = await ctx.new_page(); be = []; bp.on('pageerror', lambda e: be.append(str(e)))
    await bp.goto('http://localhost:8765/boletin/?t' + tag); await bp.wait_for_timeout(1200)
    await click(bp, '[data-tab="lista"]'); await bp.wait_for_timeout(500)
    txt = await bp.evaluate("document.body.innerText")
    check(f'{tag} el Boletín dice «Importar copia o esquema»', 'Importar copia o esquema' in txt and 'Datos para el Boletín' in txt)
    await bp.set_input_files('#impIn', OUT + f'bol_{tag}_vivienda.json'); await bp.wait_for_timeout(1500)
    await click(bp, '[data-tab="circ"]'); await bp.wait_for_timeout(600)
    ct = await bp.evaluate("document.querySelector('#view') ? document.querySelector('#view').innerText : document.body.innerText")
    await bp.screenshot(path=OUT + f'bol_{tag}_circ.png', full_page=False)
    check(f'{tag} en el Boletín salen los circuitos del esquema', all(x in ct for x in ['C1', 'C2', 'C3', 'C4', 'C5']) and ('Iluminación' in ct), ct[:500])
    vals = await bp.evaluate("[...document.querySelectorAll('#view input, #view select')].map(e => (e.dataset.c || e.dataset.k || e.name || e.id) + '=' + e.value).filter(s => /iga|dif|pia|sec/i.test(s)).slice(0, 40)")
    check(f'{tag} en el Boletín, PIA y secciones puestos', any('pia=25' in x or x.endswith('|pia=25') for x in vals) and any(x.endswith('sec=6') for x in vals), vals)
    await click(bp, '[data-tab="rev"]'); await bp.wait_for_timeout(600)
    rt = await bp.evaluate("document.querySelector('#view').innerText")
    check(f'{tag} la revisión del Boletín funciona con esos datos', len(rt) > 50, rt[:200])
    await click(bp, '[data-tab="lista"]'); await bp.wait_for_timeout(500)
    lt = await bp.evaluate("document.body.innerText")
    check(f'{tag} el aviso dice de qué esquema viene', 'Vivienda C/ Olivo' in lt and 'traído' in lt, lt[:400])
    check(f'{tag} sin errores', not errs and not be, (errs[:2], be[:2]))
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        await run(b, 'mac', {'width':1440,'height':900}, False)
        await run(b, 'ipadv', {'width':820,'height':1180}, True)
        await b.close()
    print(len(OK), 'bien,', len(BAD), 'mal')
asyncio.run(main())
