"""Caída de tensión y cortocircuito: valores, ventana, guardado, PDF y CSV, en Mac, iPad horizontal e iPad vertical."""
import asyncio, json, os, subprocess, sys, math
from playwright.async_api import async_playwright
OUT = '/home/claude/w3/out/calc/'
os.makedirs(OUT, exist_ok=True)
GEN = open('/tmp/vivgen.txt').read().split('"', 1)[1].rsplit('"', 1)[0]
ok = bad = 0
def chk(c, msg):
    global ok, bad
    if c: ok += 1
    else: bad += 1; print('  MAL:', msg)
def near(a, b, e=0.01): return a is not None and abs(a - b) <= e
IPAD = "Object.defineProperty(navigator, 'platform', {get: () => 'MacIntel'}); Object.defineProperty(navigator, 'maxTouchPoints', {get: () => 5});"
async def run(b, mode):
    vp = {'mac':{'width':1440, 'height':860}, 'ipadh':{'width':1180, 'height':820}, 'ipadv':{'width':820, 'height':1180}}[mode]
    ctx = await b.new_context(viewport=vp, device_scale_factor=2, service_workers='block', accept_downloads=True, has_touch=mode != 'mac')
    if mode != 'mac': await ctx.add_init_script(IPAD)
    page = await ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    await page.goto('http://localhost:8765/unifilar/?t58' + mode); await page.wait_for_timeout(900)
    print('==', mode)
    did = await page.evaluate("(() => { const E = window.__unifilar.esq, U = window.__unifilar; const d = U.normDoc(E.clone(%s)); U.Store.save(d); E.openDoc(d); return d.id; })()" % GEN)
    # ---- Valores con los datos de la Guía (DI 10 mm², 15 m) y longitudes conocidas
    v = await page.evaluate("""(() => { const U = window.__unifilar, E = U.esq, d = U.doc;
      d.calc = {diLen:'15'}; const L = {C1:'10', C2:'15', C3:'25', C4:'30', C5:'20'}; d.els.filter(e => e.k === 'salida').forEach(e => { e.p.len = L[e.p.circ]; }); U.redraw();
      const C = E.calcOf(d); return {di:[C.di.sec, C.di.len, C.di.du, C.di.ok], icc:C.iccQ, rows:Object.fromEntries(C.rows.map(r => [r.code, [r.du, r.iccEnd, r.prot.Im, r.lvl, r.Ib, r.lim]]))}; })()""")
    chk(v['di'][0] == 10 and v['di'][1] == 15 and near(v['di'][2], 2 * 15 * 40 / (44 * 10 * 230) * 100) and v['di'][3] is True, 'derivación individual 10 mm², 15 m, 1,19 % ≤ 1,5 %: ' + str(v['di']))
    chk(near(v['icc'], 0.8 * 230 / (0.018 * 2 * 15 / 10), 1), 'Icc en el cuadro = 0,8·230/0,054 = 3407 A (ejemplo de la Guía): ' + str(v['icc']))
    R = v['rows']
    exp = {'C1':(10, 1.5, 10), 'C2':(15, 2.5, 16), 'C3':(25, 6, 25), 'C4':(30, 4, 20), 'C5':(20, 2.5, 16)}
    for c, (L, S, In) in exp.items():
        du = 2 * L * In / (48 * S * 230) * 100
        icc = 0.8 * 230 / (2 * 15 / (44 * 10) + 2 * L / (48 * S))
        chk(c in R and near(R[c][0], du) and near(R[c][1], icc, 1) and R[c][2] == 10 * In and R[c][5] == 3, f'{c}: caída {du:.2f} % e Icc mín. {icc:.0f} A: ' + str(R.get(c)))
    chk(all(R[c][3] == 'ok' for c in R), 'con esas longitudes cumplen todos: ' + str({c: R[c][3] for c in R}))
    # Caso que no cumple: C4 a 60 m (5,4 %) y C1 a 300 m (no dispara)
    v2 = await page.evaluate("""(() => { const U = window.__unifilar, E = U.esq, d = U.doc;
      d.els.find(e => e.p && e.p.circ === 'C4').p.len = '60'; d.els.find(e => e.p && e.p.circ === 'C1').p.len = '300'; U.redraw();
      const C = E.calcOf(d), g = c => C.rows.find(r => r.code === c); return {c4:[g('C4').du, g('C4').lvl, g('C4').msgs.map(m => m.lvl)], c1:[g('C1').iccEnd, g('C1').lvl, g('C1').msgs.map(m => m.t).join(' | ')]}; })()""")
    chk(near(v2['c4'][0], 2 * 60 * 20 / (48 * 4 * 230) * 100) and v2['c4'][1] == 'ko', 'C4 a 60 m: 5,43 % → no cumple: ' + str(v2['c4']))
    chk(v2['c1'][1] == 'ko' and 'no dispara al instante' in v2['c1'][2], 'C1 a 300 m: Icc mín. < 100 A → no dispara: ' + str(v2['c1'])[:200])
    # Compensación con la DI (vivienda 3 % + DI 1,5 %): C2 a 29 m = 3,08 % y DI 1,19 % → 4,27 ≤ 4,5
    v3 = await page.evaluate("""(() => { const U = window.__unifilar, E = U.esq, d = U.doc;
      d.els.find(e => e.p && e.p.circ === 'C4').p.len = '30'; d.els.find(e => e.p && e.p.circ === 'C1').p.len = '10'; d.els.find(e => e.p && e.p.circ === 'C2').p.len = '27'; U.redraw();
      const r = E.calcOf(d).rows.find(r => r.code === 'C2'); return [r.du, r.lvl, r.msgs.map(m => m.t).join(' | ')]; })()""")
    chk(v3[0] > 3 and v3[1] == 'warn' and 'compensar' in v3[2], 'C2 a 27 m: pasa del 3 % pero se compensa con la DI: ' + str(v3)[:160])
    # Poder de corte: IGA 4,5 kA y PIA de 3 kA con 3,41 kA en el cuadro
    v4 = await page.evaluate("""(() => { const U = window.__unifilar, E = U.esq, d = U.doc;
      d.els.find(e => e.k === 'iga').p.pdc = '4,5'; const pia = d.els.find(e => e.k === 'pia' && e.p.In === '10'); pia.p.pdc = '3'; U.redraw();
      const C = E.calcOf(d), r = C.rows.find(r => r.code === 'C1'); const o = [C.iga.okPdc, r.lvl, r.msgs.filter(m => m.lvl === 'ko').map(m => m.t)]; pia.p.pdc = '6'; U.redraw(); o.push(E.calcOf(d).rows.find(r => r.code === 'C1').lvl); return o; })()""")
    chk(v4[0] is True and v4[1] == 'ko' and v4[3] == 'ok', 'poder de corte: IGA 4,5 kA cumple; PIA de 3 kA no, de 6 kA sí: ' + str(v4)[:200])
    # ---- Ventana: desde REBT y desde Exportar
    await page.evaluate("window.__unifilar.select([])")
    await page.click('#b-rebt'); await page.wait_for_timeout(300)
    await page.click('[data-calc]'); await page.wait_for_timeout(500)
    chk(await page.evaluate("!document.querySelector('#m-calc').hidden"), 'REBT → «Caída de tensión y cortocircuito» abre la ventana')
    # Escribir una longitud en la tabla: va a la salida y se ve en el esquema
    sid = await page.evaluate("window.__unifilar.doc.els.find(e => e.p && e.p.circ === 'C3').id")
    await page.fill(f'[data-clen="{sid}"]', '33'); await page.press(f'[data-clen="{sid}"]', 'Tab'); await page.wait_for_timeout(400)
    st = await page.evaluate(f"""(() => {{ const U = window.__unifilar, e = U.doc.els.find(x => x.id === '{sid}'); return {{len:e.p.len, lab:U.esq.labelOf(e).items.map(i => i.s), inp:document.querySelector('[data-clen="{sid}"]').value, open:!document.querySelector('#m-calc').hidden}}; }})()""")
    chk(st['len'] == '33' and '2×6+T mm² · 33 m' in st['lab'] and st['inp'] == '33' and st['open'], 'la longitud escrita va a la salida C3 y se ve en el esquema: ' + str(st))
    await page.fill('[data-cset="diLen"]', '20'); await page.press('[data-cset="diLen"]', 'Tab'); await page.wait_for_timeout(300)
    await page.click('[data-cdi="1"]'); await page.wait_for_timeout(300)
    await page.click('[data-cuso="otros"]'); await page.wait_for_timeout(300)
    c = await page.evaluate("(() => { const U = window.__unifilar; const C = U.esq.calcOf(U.doc); return {calc:U.doc.calc, lim:C.di.lim, uso:C.S.uso, c1:C.rows.find(r => r.code === 'C1').lim, c2:C.rows.find(r => r.code === 'C2').lim, txt:document.querySelector('#calc-body').innerText}; })()")
    chk(c['calc'].get('diLen') == '20' and c['lim'] == 1 and c['uso'] == 'otros' and c['c1'] == 3 and c['c2'] == 5, 'DI 20 m, contadores concentrados (1 %) y local (alumbrado 3 %, resto 5 %): ' + str({k: c[k] for k in ('calc', 'lim', 'uso', 'c1', 'c2')}))
    # Deshacer los cambios de la ventana
    await page.evaluate("document.querySelectorAll('.modal').forEach(m => m.hidden = true)")
    await page.keyboard.press('Meta+z' if mode == 'mac' else 'Control+z'); await page.wait_for_timeout(300)
    un = await page.evaluate("window.__unifilar.doc.calc && window.__unifilar.doc.calc.uso")
    chk(un != 'otros', 'deshacer quita el último cambio de los cálculos: ' + str(un))
    await page.keyboard.press('Meta+Shift+z' if mode == 'mac' else 'Control+y'); await page.wait_for_timeout(300)
    # Guardado y vuelto a abrir
    sv = await page.evaluate("""(async () => { const U = window.__unifilar; U.redraw(); await new Promise(r => setTimeout(r, 1500)); const d = U.Store.load(U.doc.id); return {calc:d.calc, len:d.els.find(e => e.p && e.p.circ === 'C3').p.len}; })()""")
    chk(sv['calc'] and sv['calc'].get('diLen') == '20' and sv['len'] == '33', 'se guarda con el esquema: ' + str(sv))
    # Exportar → cálculos, PDF y CSV
    await page.click('#b-export'); await page.wait_for_timeout(300)
    await page.click('#x-calc'); await page.wait_for_timeout(500)
    chk(await page.evaluate("!document.querySelector('#m-calc').hidden"), 'Exportar → «Caída de tensión y cortocircuito» abre la ventana')
    fit = await page.evaluate("(() => { const m = document.querySelector('#m-calc .mbox').getBoundingClientRect(), w = document.querySelector('#m-calc .bom-wrap'); return {l:m.left, r:m.right, w:innerWidth, sw:w.scrollWidth, cw:w.clientWidth}; })()")
    chk(fit['l'] >= 0 and fit['r'] <= fit['w'], 'la ventana cabe a lo ancho (la tabla se desplaza si hace falta): ' + str(fit))
    await page.screenshot(path=OUT + mode + '_calc.png')
    async with page.expect_download() as dl: await page.click('#calc-pdf')
    d1 = await dl.value; p1 = OUT + mode + '_calc.pdf'; await d1.save_as(p1)
    q = subprocess.run(['qpdf', '--check', p1], capture_output=True, text=True).stdout
    t = subprocess.run(['pdftotext', '-layout', p1, '-'], capture_output=True, text=True).stdout
    chk('No syntax or stream encoding errors' in q and 'Caída de tensión y cortocircuito' in t and 'C3' in t and '0,8·U/R' in t, 'PDF de los cálculos válido y con su método')
    async with page.expect_download() as dl: await page.click('#calc-csv')
    d2 = await dl.value; p2 = OUT + mode + '_calc.csv'; await d2.save_as(p2)
    csv = open(p2, encoding='utf-8-sig').read()
    chk('Circuito;Descripción;Cable;Longitud (m)' in csv and 'C3;' in csv, 'CSV de los cálculos')
    # ---- Motor estrella-triángulo y recarga
    m = await page.evaluate("""(() => { const E = window.__unifilar.esq, U = window.__unifilar; E.motReset('yd'); const d = U.normDoc(E.clone(E.motGenerate(E.MG))); U.Store.save(d); E.openDoc(d);
      const r = E.calcOf(U.doc).rows[0]; return [r.Ib, r.Icab, r.du, r.tri, r.lim]; })()""")
    Ib = 11000 / (math.sqrt(3) * 400 * 0.85 * 0.9); du = math.sqrt(3) * 20 * (Ib / math.sqrt(3)) * 0.85 / (48 * 2.5 * 400) * 100
    chk(near(m[0], Ib) and near(m[1], Ib / math.sqrt(3)) and near(m[2], du) and m[3] and m[4] == 5, f'motor 11 kW estrella-triángulo: {Ib:.1f} A, {du:.2f} % por manguera: ' + str(m))
    chk(not errs, 'sin errores: ' + str(errs[:3]))
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for m in (sys.argv[1:] or ['mac', 'ipadh', 'ipadv']): await run(b, m)
        await b.close()
asyncio.run(main())
print(ok, 'bien,', bad, 'mal')
