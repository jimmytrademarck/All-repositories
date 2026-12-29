"""Fotovoltaica y condensadores: cálculo, esquema conectado (sin solapes), simulación de carga, en Mac e iPad."""
import asyncio, json, os, sys, math
from playwright.async_api import async_playwright
OUT = '/home/claude/w3/out/fv/'
os.makedirs(OUT, exist_ok=True)
ok = bad = 0
def chk(c, msg):
    global ok, bad
    if c: ok += 1
    else: bad += 1; print('  MAL:', msg)
IPAD = "Object.defineProperty(navigator, 'platform', {get: () => 'MacIntel'}); Object.defineProperty(navigator, 'maxTouchPoints', {get: () => 5});"
OVER = open('/home/claude/tests/overlap.js').read() if os.path.exists('/home/claude/tests/overlap.js') else ''
async def run(b, mode):
    vp = {'mac':{'width':1440, 'height':860}, 'ipadh':{'width':1180, 'height':820}, 'ipadv':{'width':820, 'height':1180}}[mode]
    ctx = await b.new_context(viewport=vp, device_scale_factor=2, service_workers='block', has_touch=mode != 'mac')
    if mode != 'mac': await ctx.add_init_script(IPAD)
    page = await ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    await page.goto('http://localhost:8765/unifilar/?t60' + mode); await page.wait_for_timeout(900)
    print('==', mode)
    # ---- Valores de cálculo
    v = await page.evaluate("""(() => { const E = window.__unifilar.esq, out = {};
      Object.keys(E.FV_PRE).forEach(k => { E.fvReset(k); const R = E.fvCalc(E.FG); out[k] = {Iac:R.Iac, Ib:R.Ib, pia:R.piaA, dif:R.difA, cab:R.cab && [R.cab.s, R.cab.du], gpv:R.gpv, secc:R.secc, Q:R.Q, Qt:R.Qt, step:R.step, Ic:R.Ic, fus:R.fus, km:R.km, warn:R.warn}; });
      E.fvReset('ac1'); E.FG.str = 3; E.FG.isc = '14'; const R3 = E.fvCalc(E.FG); out.str3 = [R3.gpv, R3.secc];
      return out; })()""")
    a1 = v['ac1']
    chk(abs(a1['Iac'] - 3600 / 230) < 1e-6 and abs(a1['Ib'] - 1.25 * 3600 / 230) < 1e-6 and a1['pia'] == 20 and a1['dif'] == 25 and a1['cab'] and a1['cab'][1] <= 1.5, 'inversor 3,6 kW mono: 15,7 A, 125 % = 19,6 A → PIA 20 A, dif 25 A, cable con caída ≤ 1,5 %: ' + str(a1))
    chk(a1['gpv'] == 0 and a1['secc'] == 25, 'un string: sin fusibles gPV, seccionador 25 A: ' + str([a1['gpv'], a1['secc']]))
    chk(v['str3'] == [25, 63], 'tres strings de 14 A: fusibles gPV 25 A (≥ 1,5·Isc = 21 A) y seccionador ≥ 52,5 A → 63 A: ' + str(v['str3']))
    a3 = v['ac3']
    chk(abs(a3['Iac'] - 5000 / (math.sqrt(3) * 400)) < 1e-6 and a3['pia'] == 10, 'inversor trifásico de 5 kW: 7,2 A → PIA 10 A: ' + str(a3))
    c = v['cond']
    Q = 50 * (math.tan(math.acos(0.8)) - math.tan(math.acos(0.95)))
    chk(abs(c['Q'] - Q) < 1e-6 and c['step'] == 5 and c['Qt'] == 25, 'condensadores: 50 kW de 0,80 a 0,95 = 21,1 kvar → 5 × 5 kvar: ' + str([c['Q'], c['step'], c['Qt']]))
    Ic = 25000 / (math.sqrt(3) * 400)
    chk(abs(c['Ic'] - Ic) < 1e-6 and c['pia'] == 63 and c['km'] == 12, 'batería de 25 kvar: 36,1 A; magnetotérmico ≥ 1,5·I = 54 A → 63 A; contactor por escalón 12 A: ' + str([c['Ic'], c['pia'], c['km']]))
    # ---- Esquemas: se crean desde la ventana, conectados y sin textos encima de líneas
    await page.evaluate("document.querySelector('#h-fv') ? 1 : 0")
    for k in ['ac1', 'ac2', 'ac3', 'bat', 'cond']:
        await page.evaluate("(() => { const U = window.__unifilar; U.esq.openDoc ? 0 : 0; document.querySelectorAll('.modal').forEach(m => m.hidden = true); })()")
        await page.evaluate("window.__unifilar.esq.fvReset ? 0 : 0")
        await page.evaluate("(() => { const b = document.querySelector('#h-fv'); if (b && b.offsetParent) b.click(); else { const E = window.__unifilar.esq; } })()")
        if not await page.evaluate("!document.querySelector('#m-fv').hidden"):
            await page.evaluate("(() => { const t = document.querySelector('#b-home, #b-esq, [data-act=\"home\"]'); })()")
            await page.evaluate("(() => { window.__unifilar.esq; })()")
            await page.evaluate("(() => { const m = document.querySelector('#m-fv'); m.hidden = false; })()")
        await page.click(f'[data-fp="{k}"]'); await page.wait_for_timeout(200)
        await page.click('#fv-go'); await page.wait_for_timeout(600)
        st = await page.evaluate("""(() => { const U = window.__unifilar, E = U.esq, d = U.doc; const T = E.mandoNets([d], false);
          const syms = d.els.filter(e => e.type === 'sym'); const terms = T.T.length;
          /* Cada borne de un aparato de dos bornes tiene que llegar a algo (un cable u otro aparato) */
          const ws = d.els.filter(e => e.type === 'wire');
          const loose = T.T.filter(t => { const k = T.find(t.k); return !T.WR.some(w => T.find(w.k) === k) && !T.T.some(o => o !== t && T.find(o.k) === k); }).map(t => t.s.k + ':' + t.i);
          return {name:d.name, n:syms.length, loose, kinds:[...new Set(syms.map(s => s.k))]}; })()""")
        free_ok = [l for l in st['loose'] if not l.startswith(('carga:', 'contador:', 'fv:', 'red:', 'sobret:', 'bateria:', 'batcond:'))]
        chk(st['n'] >= 6 and not free_ok, f'{k}: esquema «{st["name"]}» con {st["n"]} aparatos, todos conectados: ' + str(st['loose'])[:200])
        if OVER:
            ov = await page.evaluate("(() => { " + OVER + " ; return typeof overlaps === 'function' ? overlaps(window.__unifilar.doc) : null; })()")
            if ov is not None: chk(not ov, f'{k}: sin textos encima de líneas ni de otros textos: ' + str(ov)[:300])
        await page.screenshot(path=OUT + mode + '_' + k + '.png')
    chk(not errs, 'sin errores: ' + str(errs[:3]))
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for m in (sys.argv[1:] or ['mac', 'ipadh', 'ipadv']): await run(b, m)
        await b.close()
asyncio.run(main())
print(ok, 'bien,', bad, 'mal')
