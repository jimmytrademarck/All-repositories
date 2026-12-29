"""Selectividad, reparto de fases y puesta a tierra: en Mac, iPad horizontal e iPad vertical."""
import asyncio, json, os, subprocess, sys
from playwright.async_api import async_playwright
OUT = '/home/claude/w3/out/calc2/'
os.makedirs(OUT, exist_ok=True)
GEN = open('/tmp/vivgen.txt').read().split('"', 1)[1].rsplit('"', 1)[0]
GEN3 = GEN.replace("tri:false", "tri:true").replace("Vivienda C/ Olivo", "Local trifásico")
ok = bad = 0
def chk(c, msg):
    global ok, bad
    if c: ok += 1
    else: bad += 1; print('  MAL:', msg)
IPAD = "Object.defineProperty(navigator, 'platform', {get: () => 'MacIntel'}); Object.defineProperty(navigator, 'maxTouchPoints', {get: () => 5});"
# IGA → diferencial de arriba → diferencial de abajo → magnetotérmico → salida
SERIE = """(() => { const U = window.__unifilar; const W = (id, a, b) => ({type:'wire', id, pts:[a, b]}); const S = (id, k, y, p) => ({type:'sym', id, k, x:100, y, r:0, p});
  const d = U.normDoc({name:'Serie', page:{fmt:'a4', orient:'l'}, els:[
    S('ig', 'iga', 40, {In:'40', curva:'C', polos:'2P'}), W('w1', [100, 50], [100, 60]),
    S('d1', 'dif', 70, {In:'40', sens:'300', polos:'2P', clase:'A'}), W('w2', [100, 80], [100, 90]),
    S('d2', 'dif', 100, {In:'40', sens:'30', polos:'2P', clase:'A'}), W('w3', [100, 110], [100, 120]),
    S('p1', 'pia', 130, {In:'16', curva:'C', polos:'1P+N'}), W('w4', [100, 140], [100, 150]),
    S('s1', 'salida', 160, {circ:'C1', desc:'Tomas', cable:'2×2,5+T mm²', len:'20'})]}); U.Store.save(d); U.esq.openDoc(d); })()"""
async def run(b, mode):
    vp = {'mac':{'width':1440, 'height':860}, 'ipadh':{'width':1180, 'height':820}, 'ipadv':{'width':820, 'height':1180}}[mode]
    ctx = await b.new_context(viewport=vp, device_scale_factor=2, service_workers='block', accept_downloads=True, has_touch=mode != 'mac')
    if mode != 'mac': await ctx.add_init_script(IPAD)
    page = await ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    await page.goto('http://localhost:8765/unifilar/?t59' + mode); await page.wait_for_timeout(900)
    print('==', mode)
    # ---- Selectividad
    await page.evaluate(SERIE)
    sel = await page.evaluate("""(() => { const U = window.__unifilar, E = U.esq, d = U.doc, get = () => { const C = E.calcOf(d), X = E.calcMore(d, C); return X.sel.pairs.map(p => [p.t, p.up.id, p.dn.id, p.lvl]); };
      const o = {}; o.a = get(); d.els.find(e => e.id === 'd1').p.sel = 'S'; U.redraw(); o.b = get(); d.els.find(e => e.id === 'd1').p.sens = '30'; U.redraw(); o.c = get();
      d.els.find(e => e.id === 'p1').p.In = '40'; U.redraw(); o.d = get(); const lab = E.labelOf(d.els.find(e => e.id === 'd1')).items.map(i => i.s); o.lab = lab; return o; })()""")
    chk(['mag', 'ig', 'p1', 'info'] in sel['a'] and ['dif', 'd1', 'd2', 'ko'] in sel['a'], 'IGA C40 sobre PIA C16: amperimétrica (parcial); dos diferenciales sin S: no selectivos: ' + str(sel['a']))
    chk(['dif', 'd1', 'd2', 'ok'] in sel['b'], 'con el de arriba S y 300 mA frente a 30 mA: selectivos: ' + str(sel['b']))
    chk(['dif', 'd1', 'd2', 'ko'] in sel['c'], 'S pero 30 mA frente a 30 mA: no (hace falta 3 veces): ' + str(sel['c']))
    chk(['mag', 'ig', 'p1', 'ko'] in sel['d'], 'PIA de 40 A bajo el IGA de 40 A: no hay selectividad: ' + str(sel['d']))
    chk(sel['lab'][-1] == '2P · tipo A S', 'el diferencial selectivo enseña «S» en su etiqueta: ' + str(sel['lab']))
    await page.evaluate("window.__unifilar.select([])")
    await page.click('#b-export'); await page.wait_for_timeout(300); await page.click('#x-calc'); await page.wait_for_timeout(400)
    await page.click('[data-ctab="sel"]'); await page.wait_for_timeout(400)
    t = await page.evaluate("document.querySelector('#calc-body').innerText")
    chk('Selectividad' in t and 'No cumple' in t and 'IGA C40' in t, 'pestaña Selectividad: ' + t[:120].replace('\n', ' | '))
    await page.screenshot(path=OUT + mode + '_sel.png')
    # ---- Reparto de fases en un local trifásico
    await page.evaluate("document.querySelectorAll('.modal').forEach(m => m.hidden = true)")
    await page.evaluate("(() => { const E = window.__unifilar.esq, U = window.__unifilar; const d = U.normDoc(E.clone(%s)); U.Store.save(d); E.openDoc(d); U.select([]); })()" % GEN3)
    await page.click('#b-export'); await page.wait_for_timeout(300); await page.click('#x-calc'); await page.wait_for_timeout(400)
    await page.click('[data-ctab="fases"]'); await page.wait_for_timeout(400)
    f0 = await page.evaluate("(() => { const X = window.__unifilar.esq.calcMore(window.__unifilar.doc, window.__unifilar.esq.calcOf(window.__unifilar.doc)); return {tri:X.fases.tri, sin:X.fases.sin, n:X.fases.items.length}; })()")
    chk(f0['tri'] and f0['sin'] == 5 and f0['n'] == 5, 'local trifásico con 5 circuitos monofásicos sin fase: ' + str(f0))
    await page.click('[data-crep]'); await page.wait_for_timeout(500)
    f1 = await page.evaluate("""(() => { const U = window.__unifilar, E = U.esq, d = U.doc, X = E.calcMore(d, E.calcOf(d)); return {tot:X.fases.tot, des:X.fases.des, sin:X.fases.sin,
      fases:d.els.filter(e => e.k === 'salida').map(e => e.p.circ + ' ' + e.p.fase), lab:E.labelOf(d.els.find(e => e.k === 'salida')).items[0].s}; })()""")
    # Con la intensidad de cada protección: C3 25 A, C4 20 A, C2 16 A, C5 16 A, C1 10 A → L1 25+10, L2 20, L3 16+16
    chk(f1['sin'] == 0 and all(x.split(' ')[1] in ('L1', 'L2', 'L3') for x in f1['fases']), 'todos con fase: ' + str(f1['fases']))
    tot = sorted(round(v / 230) for v in f1['tot'].values())
    chk(tot == [25, 30, 32], 'reparto lo más igualado posible (25, 30 y 32 A): ' + str(tot))
    chk(f1['lab'].startswith(f1['fases'][0].split(' ')[0] + ' · L'), 'la fase se ve en la salida del esquema: ' + f1['lab'])
    await page.screenshot(path=OUT + mode + '_fases.png')
    # Cambiar una a mano
    cid = await page.evaluate("window.__unifilar.doc.els.find(e => e.k === 'salida' && e.p.circ === 'C1').id")
    await page.click(f'[data-cfase="{cid}"][data-f="L2"]'); await page.wait_for_timeout(300)
    chk(await page.evaluate(f"window.__unifilar.doc.els.find(e => e.id === '{cid}').p.fase") == 'L2', 'cambiar la fase de C1 a mano')
    # ---- Puesta a tierra
    await page.click('[data-ctab="tierra"]'); await page.wait_for_timeout(300)
    g = lambda: page.evaluate("(() => { const X = window.__unifilar.esq.calcMore(window.__unifilar.doc, window.__unifilar.esq.calcOf(window.__unifilar.doc)); return [X.tierra.R, X.tierra.Rmax, X.tierra.lvl, X.tierra.need, X.tierra.Rrec]; })()")
    t0 = await g()
    chk(abs(t0[0] - 250) < 1e-6 and abs(t0[1] - 50 / 0.03) < 1e-6 and t0[2] == 'warn' and t0[3] == 7, 'una pica de 2 m en 500 Ω·m: 250 Ω (≤ 1667 Ω, pero recomendado 37 Ω: unas 7 picas): ' + str(t0))
    await page.click('[data-ctrho="50"]'); await page.wait_for_timeout(300)
    t1 = await g()
    chk(abs(t1[0] - 25) < 1e-6 and t1[2] == 'ok', 'en terreno de 50 Ω·m: 25 Ω, cumple: ' + str(t1))
    await page.click('[data-ctrho="500"]'); await page.wait_for_timeout(300)
    await page.fill('[data-ct="lc"]', '30'); await page.press('[data-ct="lc"]', 'Tab'); await page.wait_for_timeout(300)
    t2 = await g()
    chk(abs(t2[0] - 1 / (1 / 250 + 1 / (2 * 500 / 30))) < 1e-6, 'pica y 30 m de conductor enterrado, en paralelo (29,4 Ω): ' + str(t2))
    await page.click('[data-ctb="rayo"]'); await page.wait_for_timeout(300)
    t3 = await g()
    chk(t3[4] == 15 and t3[2] == 'warn', 'con pararrayos el recomendado baja a 15 Ω: ' + str(t3))
    await page.screenshot(path=OUT + mode + '_tierra.png')
    # PDF con todo
    async with page.expect_download() as dl: await page.click('#calc-pdf')
    d1 = await dl.value; p1 = OUT + mode + '_calc.pdf'; await d1.save_as(p1)
    txt = subprocess.run(['pdftotext', '-layout', p1, '-'], capture_output=True, text=True).stdout
    q = subprocess.run(['qpdf', '--check', p1], capture_output=True, text=True).stdout
    chk('No syntax or stream encoding errors' in q and 'Selectividad' in txt and 'Reparto de fases' in txt and 'Puesta a tierra' in txt and 'Resistencia de tierra' in txt, 'el PDF lleva selectividad, fases y tierra: ' + str(['No syntax or stream encoding errors' in q, 'Selectividad' in txt, 'Reparto de fases' in txt, 'Puesta a tierra' in txt, 'Ω' in txt]))
    # Se guarda
    sv = await page.evaluate("(async () => { const U = window.__unifilar; U.redraw(); await new Promise(r => setTimeout(r, 1500)); return U.Store.load(U.doc.id).calc; })()")
    chk(sv and sv.get('t', {}).get('lc') == '30' and sv['t'].get('rayo') == '1', 'los datos de la tierra se guardan con el esquema: ' + str(sv))
    chk(not errs, 'sin errores: ' + str(errs[:3]))
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for m in (sys.argv[1:] or ['mac', 'ipadh', 'ipadv']): await run(b, m)
        await b.close()
asyncio.run(main())
print(ok, 'bien,', bad, 'mal')
