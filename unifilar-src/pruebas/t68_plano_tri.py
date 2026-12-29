"""Del plano al unifilar en trifásico: tomas de 3P+N+T y motores con su circuito de 4 polos, IGA y diferenciales de
4 polos, derivación de 4 conductores y circuitos de una fase repartidos entre L1, L2 y L3. Mac, iPad horizontal y vertical."""
import asyncio, os, sys
from playwright.async_api import async_playwright
OUT = '/home/claude/w3/out/plano/'
os.makedirs(OUT, exist_ok=True)
ok = bad = 0
def chk(c, msg):
    global ok, bad
    if c: ok += 1
    else: bad += 1; print('  MAL:', msg)
IPAD = "Object.defineProperty(navigator, 'platform', {get: () => 'MacIntel'}); Object.defineProperty(navigator, 'maxTouchPoints', {get: () => 5});"
OVP = '/home/claude/tests/overlap.js'
OVER = open(OVP).read() if os.path.exists(OVP) else ''
PLANO = r"""(() => {
  const els = [], F = (x, y, w, h, s) => els.push({type:'frame', id:'f' + els.length, x, y, w, h, s, dash:false});
  const S = (k, x, y, p) => els.push({type:'sym', id:'s' + els.length, k, x, y, r:0, p:p || {}});
  F(20, 20, 100, 70, 'Salón'); S('lampara', 50, 40); S('lampara', 90, 40); [30, 50, 70, 90].forEach(x => S('toma', x, 80)); S('clima', 60, 60, {nombre:'Split salón'});
  F(130, 20, 70, 70, 'Cocina'); S('lampara', 150, 40); S('toma', 140, 60, {tipo:'25 A 2P+T'}); S('toma', 150, 60, {ref:'Frigorífico'}); S('toma', 160, 60, {ref:'Extractor'});
    [140, 150, 160].forEach(x => S('toma', x, 80)); S('toma', 175, 80, {ref:'Lavadora'}); S('termo', 190, 60);
  F(210, 20, 50, 40, 'Baño'); S('lampara', 230, 35); S('toma', 240, 50);
  F(20, 100, 70, 70, 'Dormitorio 1'); S('lampara', 50, 130); [30, 50, 70].forEach(x => S('toma', x, 160));
  F(270, 20, 120, 150, 'Garaje'); S('lineal', 300, 50); S('toma', 300, 150); S('toma', 320, 150, {tipo:'16 A 3P+N+T', ref:'Compresor'}); S('toma', 340, 150, {tipo:'32 A 3P+N+T'}); S('motor', 330, 100, {ref:'M1', pot:'2,2', fases:'3~'});
  return {id:'planotri' + Date.now(), name:'Plano con trifásica', page:{fmt:'a3', orient:'l'}, info:{titular:'Ana López García'}, els};
})()"""
async def run(b, mode):
    vp = {'mac':{'width':1440, 'height':860}, 'ipadh':{'width':1180, 'height':820}, 'ipadv':{'width':820, 'height':1180}}[mode]
    touch = mode != 'mac'
    ctx = await b.new_context(viewport=vp, device_scale_factor=2, service_workers='block', has_touch=touch)
    if touch: await ctx.add_init_script(IPAD)
    page = await ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    tap = (lambda sel: page.tap(sel)) if touch else (lambda sel: page.click(sel))
    await page.goto('http://localhost:8765/unifilar/?t68' + mode); await page.wait_for_timeout(900)
    print('==', mode)
    await page.evaluate("(() => { const U = window.__unifilar, E = U.esq; const d = U.normDoc(%s); U.Store.save(d); E.openDoc(d); })()" % PLANO)
    await page.wait_for_timeout(500)
    P = await page.evaluate("""(() => { const E = window.__unifilar.esq, d = window.__unifilar.doc;
      const m = E.plOf(d), t = E.plOf(d, false, true), cfg = E.plCfg(d, t);
      return {mono:{c:m.circ.map(x => x.c), sk:m.skipped.map(s => s.n), notes:m.notes, n:m.nPts},
        tri:{c:t.circ.map(x => [x.c, x.In, x.cable, x.polos || '', x.curva || '']), sk:t.skipped.map(s => s.n), iga:t.iga, n:t.nPts},
        cfg:{tri:cfg.tri, iga:cfg.iga, di:cfg.di, g:cfg.grupos.map(g => [g.In, g.circ.map(c => c.c + ':' + (c.fase || '') + ':' + (c.polos || ''))])}}; })()""")
    mo, tr, cf = P['mono'], P['tri'], P['cfg']
    chk(not any(c.startswith(('TF', 'M')) for c in mo['c']) and len([s for s in mo['sk'] if 'trifásic' in s]) == 3, 'monofásico: las dos tomas trifásicas y el motor no se pasan: ' + str(mo['sk']))
    chk(any('Trifásico 400 V' in n for n in mo['notes']), 'y avisa de elegir trifásico')
    T = {c[0]: c[1:] for c in tr['c']}
    chk(T.get('TF1') and T['TF1'][0] == '16' and T['TF1'][1] == '4×2,5+T mm²' and T['TF1'][2] == '4P', 'toma trifásica de 16 A: 4×2,5+T mm², 4 polos: ' + str(T.get('TF1')))
    chk(T.get('TF2') and T['TF2'][0] == '32' and T['TF2'][1] == '4×10+T mm²', 'toma trifásica de 32 A: 10 mm² (PVC en tubo: 6 mm² da 31 A): ' + str(T.get('TF2')))
    chk(T.get('M1') and T['M1'][2] == '4P' and T['M1'][3] == 'D' and T['M1'][0] == '16', 'motor de 2,2 kW: 4 polos, curva D, 16 A: ' + str(T.get('M1')))
    chk(not tr['sk'] and tr['n'] == mo['n'] + 3, 'trifásico: no se queda nada fuera: ' + str([tr['sk'], tr['n'], mo['n']]))
    chk(cf['tri'] and cf['iga'] == '25' and cf['di'] == 'DI 4×6+T mm²', 'cuadro trifásico: IGA 25 A, derivación 4×6+T mm²: ' + str(cf))
    fases = [c.split(':')[1] for g in cf['g'] for c in g[1] if not c.split(':')[2]]
    chk(fases and all(f in ('L1', 'L2', 'L3') for f in fases) and set(fases) == {'L1', 'L2', 'L3'}, 'circuitos de una fase repartidos entre L1, L2 y L3: ' + str(fases))
    chk(all(len(g[1]) <= 5 for g in cf['g']) and any(all(c.startswith(('TF', 'M')) for c in g[1]) for g in cf['g']), 'los trifásicos en su diferencial, 5 como máximo: ' + str(cf['g']))
    # Ventana: elegir trifásico y crear
    await tap('#b-rebt'); await page.wait_for_timeout(400)
    await tap('#rebt-body [data-plano]'); await page.wait_for_timeout(400)
    chk(await page.evaluate("!!document.querySelector('#pl-body [data-pltri=\"1\"]')"), 'la ventana ofrece monofásico o trifásico')
    await tap('#pl-body [data-pltri="1"]'); await page.wait_for_timeout(300)
    txt = await page.evaluate("document.querySelector('#pl-body').innerText")
    chk('trifásico 400/230 V' in txt and 'L1, L2 y L3' in txt and 'TF1' in txt and 'M1' in txt, 'resumen en trifásico con las tomas y el motor: ' + txt[-300:])
    lay = await page.evaluate("(() => { const ws = [...document.querySelectorAll('#pl-body .bom-wrap')].map(w => w.scrollWidth - w.clientWidth); const b = document.querySelector('#m-plano .mbox'); return {ws, box:b.scrollWidth - b.clientWidth}; })()")
    chk(max(lay['ws']) <= 1 and lay['box'] <= 1, 'cabe de ancho: ' + str(lay))
    await page.screenshot(path=OUT + mode + '_tri_ventana.png')
    await tap('#pl-go'); await page.wait_for_timeout(900)
    R = await page.evaluate("""(() => { const U = window.__unifilar, E = U.esq, d = U.doc, S = d.els.filter(e => e.type === 'sym');
      const iga = S.find(e => e.k === 'iga'), red = S.find(e => e.k === 'red');
      return {name:d.name, iga:iga && [iga.p.In, iga.p.polos], red:red && red.p.sistema, dif:S.filter(e => e.k === 'dif').map(e => e.p.polos),
        tri:S.filter(e => e.k === 'pia' && e.p.polos === '4P').length, sal:S.filter(e => e.k === 'salida').map(e => e.p.circ + ':' + (e.p.fase || '')),
        ko:E.rebtCheck().filter(x => x.lvl === 'ko').map(x => x.msg)}; })()""")
    chk(R['name'] == 'Unifilar' and R['iga'] == ['25', '4P'] and R['red'] == '3L+N+PE' and R['dif'] and all(p == '4P' for p in R['dif']), 'unifilar trifásico: IGA 25 A 4P, red 3L+N+PE, diferenciales de 4 polos: ' + str(R))
    chk(R['tri'] == 3, 'tres magnetotérmicos de 4 polos (dos tomas y el motor): ' + str(R['tri']))
    chk(all(s.split(':')[1] in ('L1', 'L2', 'L3') for s in R['sal'] if not s.startswith(('TF', 'M'))), 'cada salida de una fase lleva su fase: ' + str(R['sal']))
    chk(not R['ko'], 'pasa la revisión REBT: ' + str(R['ko']))
    if OVER:
        ov = await page.evaluate("(() => { const f = " + OVER + "; return f(window.__unifilar.doc); })()")
        chk(not ov, 'sin textos encima de líneas ni de otros textos: ' + str(ov)[:300])
    await page.evaluate("document.querySelectorAll('.modal').forEach(m => m.hidden = true)")
    await page.screenshot(path=OUT + mode + '_tri_unifilar.png')
    chk(not errs, 'sin errores: ' + str(errs[:3]))
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for m in (sys.argv[1:] or ['mac', 'ipadh', 'ipadv']): await run(b, m)
        await b.close()
asyncio.run(main())
print(ok, 'bien,', bad, 'mal')
