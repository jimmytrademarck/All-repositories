"""Del plano al unifilar: estancias en recuadros, reparto por circuitos de la ITC-BT-25 (Tabla 1 y 2), unifilar en la
hoja siguiente del proyecto que pasa la revisión REBT. Mac, iPad horizontal e iPad vertical."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
OUT = '/home/claude/w3/out/plano/'
os.makedirs(OUT, exist_ok=True)
ok = bad = 0
def chk(c, msg):
    global ok, bad
    if c: ok += 1
    else: bad += 1; print('  MAL:', msg)
IPAD = "Object.defineProperty(navigator, 'platform', {get: () => 'MacIntel'}); Object.defineProperty(navigator, 'maxTouchPoints', {get: () => 5});"
PLANO = r"""(() => {
  const els = [], F = (x, y, w, h, s) => els.push({type:'frame', id:'f' + els.length, x, y, w, h, s, dash:false});
  const S = (k, x, y, p) => els.push({type:'sym', id:'s' + els.length, k, x, y, r:0, p:p || {}});
  F(20, 20, 100, 70, 'Salón'); S('lampara', 50, 40); S('lampara', 90, 40); [30, 50, 70, 90].forEach(x => S('toma', x, 80)); S('clima', 60, 60, {nombre:'Split salón'}); S('mInt', 25, 30);
  F(130, 20, 70, 70, 'Cocina'); S('lampara', 150, 40); S('downlight', 180, 40); S('toma', 140, 60, {tipo:'25 A 2P+T'}); S('toma', 150, 60, {ref:'Frigorífico'}); S('toma', 160, 60, {ref:'Extractor'});
    [140, 150, 160].forEach(x => S('toma', x, 80)); S('toma', 175, 80, {ref:'Lavavajillas'}); S('toma', 185, 80, {ref:'Lavadora'}); S('termo', 190, 60);
  F(210, 20, 50, 40, 'Baño'); S('lampara', 230, 35); S('toma', 240, 50);
  F(20, 100, 70, 70, 'Dormitorio 1'); S('lampara', 50, 130); [30, 50, 70].forEach(x => S('toma', x, 160));
  F(100, 100, 70, 70, 'Dormitorio 2'); S('lampara', 130, 130); [110, 130].forEach(x => S('toma', x, 160));
  F(180, 70, 80, 100, 'Pasillo'); S('lampara', 200, 100); S('lampara', 240, 100); S('toma', 220, 150);
  F(270, 20, 120, 150, 'Garaje'); S('lineal', 300, 50); S('lineal', 350, 50); S('toma', 300, 150); S('ve', 360, 140, {pot:'7400'}); S('motor', 330, 100, {ref:'M1'});
  return {id:'plano' + Date.now(), name:'Plano vivienda', page:{fmt:'a3', orient:'l'}, info:{titular:'Ana López García', emplazamiento:'C/ Olivo 12, Sevilla'}, els};
})()"""
async def run(b, mode):
    vp = {'mac':{'width':1440, 'height':860}, 'ipadh':{'width':1180, 'height':820}, 'ipadv':{'width':820, 'height':1180}}[mode]
    touch = mode != 'mac'
    ctx = await b.new_context(viewport=vp, device_scale_factor=2, service_workers='block', has_touch=touch)
    if touch: await ctx.add_init_script(IPAD)
    page = await ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    tap = (lambda sel: page.tap(sel)) if touch else (lambda sel: page.click(sel))
    await page.goto('http://localhost:8765/unifilar/?t64' + mode); await page.wait_for_timeout(900)
    print('==', mode)
    await page.evaluate("(() => { const U = window.__unifilar, E = U.esq; const d = U.normDoc(%s); U.Store.save(d); E.openDoc(d); })()" % PLANO)
    await page.wait_for_timeout(500)
    P = await page.evaluate("(() => { const P = window.__unifilar.esq.plOf(window.__unifilar.doc); return {c:P.circ.map(x => [x.c, x.n, x.In, x.cable]), el:P.elevada, iga:P.iga, notes:P.notes, rooms:P.rooms.map(r => [r.name, r.luz, r.tomas]), sk:P.skipped.map(s => s.n), n:P.nPts}; })()")
    C = {c[0]: c[1:] for c in P['c']}
    chk(C.get('C1', [0])[0] == 11 and C['C1'][1] == '10' and C['C1'][2] == '2×1,5+T mm²', 'C1: 11 puntos de luz, 10 A, 1,5 mm²: ' + str(C.get('C1')))
    chk(C.get('C2', [0])[0] == 13 and C['C2'][1] == '16', 'C2: 13 tomas (con frigorífico y extractor): ' + str(C.get('C2')))
    chk(C.get('C3', [0])[0] == 1 and C['C3'][1] == '25' and C['C3'][2] == '2×6+T mm²', 'C3: la toma de 25 A: ' + str(C.get('C3')))
    chk(C.get('C4', [0])[0] == 3 and C['C4'][1] == '20', 'C4: lavavajillas, lavadora y termo: ' + str(C.get('C4')))
    chk(C.get('C5', [0])[0] == 4, 'C5: 3 de la cocina y 1 del baño: ' + str(C.get('C5')))
    chk(C.get('C9', [0])[0] == 1 and C['C9'][1] == '25', 'C9: aire acondicionado: ' + str(C.get('C9')))
    chk(C.get('C13') and C['C13'][1] == '32' and C['C13'][2] == '2×6+T mm²', 'C13: recarga de 7,4 kW a 32 A y 6 mm²: ' + str(C.get('C13')))
    chk(P['el'] and P['iga'] == '40', 'electrificación elevada, IGA 40 A')
    chk(any('Dormitorio 2' in n and '2 tomas' in n for n in P['notes']), 'avisa: Dormitorio 2 con 2 tomas')
    chk(any('M1' in n or 'Motor' in n for n in P['notes']) and P['sk'], 'avisa del motor que no se pasa: ' + str(P['sk']))
    chk(not any('Cocina: falta' in n for n in P['notes']), 'la cocina tiene su C3')
    chk(dict((r[0], r[1:]) for r in P['rooms']).get('Salón') == [2, 4], 'Salón: 2 luces y 4 tomas')
    # Ventana
    await tap('#b-rebt'); await page.wait_for_timeout(400)
    chk(await page.evaluate("!!document.querySelector('#rebt-body [data-plano]')"), 'en REBT sale «Pasar este plano a unifilar»')
    await tap('#rebt-body [data-plano]'); await page.wait_for_timeout(400)
    chk(await page.evaluate("!document.querySelector('#m-plano').hidden && document.querySelector('#m-rebt').hidden"), 'se abre la ventana del plano')
    txt = await page.evaluate("document.querySelector('#pl-body').innerText")
    chk('Electrificación elevada' in txt and '4 diferenciales' in txt, 'resumen: elevada y 4 diferenciales')
    lay = await page.evaluate("(() => { const m = document.querySelector('#m-plano .mbox').getBoundingClientRect(), b = document.querySelector('#pl-go').getBoundingClientRect(); const ws = [...document.querySelectorAll('#pl-body .bom-wrap')].map(w => w.scrollWidth - w.clientWidth); return {bottom:Math.round(b.bottom), mb:Math.round(m.bottom), h:innerHeight, ws}; })()")
    chk(max(lay['ws']) <= 1, 'las tablas caben de ancho: ' + str(lay))
    await page.screenshot(path=OUT + mode + '_ventana.png')
    await tap('#pl-go'); await page.wait_for_timeout(900)
    R = await page.evaluate("""(() => { const U = window.__unifilar, E = U.esq, d = U.doc, p = E.projOf(d), sh = p ? E.projSheets(p.id) : [];
      const S = d.els.filter(e => e.type === 'sym'); const pia = S.filter(e => e.k === 'pia'), dif = S.filter(e => e.k === 'dif'), iga = S.find(e => e.k === 'iga');
      return {name:d.name, hoja:d.hoja, n:sh.length, first:sh[0] && sh[0].name, pia:pia.map(e => e.p.ref || e.p.circ || ''), npia:pia.length, ndif:dif.length, iga:iga && iga.p.In, tit:d.info.titular, sal:S.filter(e => e.k === 'salida').map(e => e.p.circ)}; })()""")
    chk(R['name'] == 'Unifilar' and R['hoja'] == 2 and R['n'] == 2 and R['first'] == 'Plano vivienda', 'unifilar en la hoja 2 del proyecto, con el plano en la 1: ' + str([R['name'], R['hoja'], R['n'], R['first']]))
    chk(R['npia'] == 7 and R['ndif'] == 4 and R['iga'] == '40', '7 magnetotérmicos, 4 diferenciales, IGA 40 A: ' + str([R['npia'], R['ndif'], R['iga']]))
    chk(sorted(R['sal']) == sorted(['C1', 'C2', 'C3', 'C4', 'C5', 'C9', 'C13']), 'salidas C1–C5, C9 y C13: ' + str(R['sal']))
    chk(R['tit'] == 'Ana López García', 'el cajetín pasa al unifilar')
    await tap('#b-rebt'); await page.wait_for_timeout(500)
    rs = await page.evaluate("(() => ({ko:[...document.querySelectorAll('#rebt-body .ri.ko p')].map(p => p.innerText), sum:(document.querySelector('#rebt-body .rsum') || {}).className}))()")
    chk(not rs['ko'], 'el unifilar creado pasa la revisión REBT: ' + str(rs['ko']))
    await page.evaluate("document.querySelectorAll('.modal').forEach(m => m.hidden = true)")
    await page.screenshot(path=OUT + mode + '_unifilar.png')
    # Desdoblados: 35 luces, 25 tomas y 8 del baño
    D = await page.evaluate("""(() => { const els = [{type:'frame', id:'f', x:0, y:0, w:400, h:300, s:'Salón'}, {type:'frame', id:'g', x:400, y:0, w:100, h:100, s:'Baño'}];
      for (let i = 0; i < 35; i++) els.push({type:'sym', id:'l' + i, k:'lampara', x:10 + i * 10, y:50, r:0, p:{}});
      for (let i = 0; i < 25; i++) els.push({type:'sym', id:'t' + i, k:'toma', x:10 + i * 10, y:150, r:0, p:{}});
      for (let i = 0; i < 8; i++) els.push({type:'sym', id:'b' + i, k:'toma', x:410 + i * 10, y:50, r:0, p:{}});
      const U = window.__unifilar, P = U.esq.plOf(U.normDoc({id:'zz', name:'Grande', els})); const G = U.esq.plCfg({name:'Grande'}, P).grupos; return {c:P.circ.map(x => x.c + ':' + x.n), g:G.map(g => g.circ.length)}; })()""")
    chk(D['c'][:2] == ['C1:30', 'C2:20'] and 'C6:5' in D['c'] and 'C7:5' in D['c'] and 'C5:6' in D['c'] and 'C12:2' in D['c'], 'desdobla C6, C7 y C12 por la Tabla 1: ' + str(D['c']))
    chk(max(D['g']) <= 5, 'como mucho 5 circuitos por diferencial: ' + str(D['g']))
    # Sin estancias y vacío
    N = await page.evaluate("""(() => { const U = window.__unifilar; const P = U.esq.plOf(U.normDoc({id:'n', name:'n', els:[{type:'sym', id:'a', k:'lampara', x:10, y:10, r:0, p:{}}]})); const V = U.esq.plOf(U.normDoc({id:'v', name:'v', els:[]})); return {n:P.notes[0], v:V.nPts, c:V.circ.length}; })()""")
    chk('Recuadro' in N['n'] and N['v'] == 0, 'sin estancias avisa; vacío no tiene puntos: ' + str(N))
    await page.evaluate("(() => { const U = window.__unifilar, E = U.esq; const d = U.normDoc({id:'vacio' + Date.now(), name:'Vacío', els:[]}); U.Store.save(d); E.openDoc(d); })()")
    await page.wait_for_timeout(300)
    await tap('#b-rebt'); await page.wait_for_timeout(300)
    chk(not await page.evaluate("!!document.querySelector('#rebt-body [data-plano]')"), 'sin plano no sale el botón')
    await page.evaluate("window.__unifilar.esq.plOpen()"); await page.wait_for_timeout(200)
    chk(await page.evaluate("document.querySelector('#pl-go').disabled"), 'sin plano no se puede crear')
    chk(not errs, 'sin errores: ' + str(errs[:3]))
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for m in (sys.argv[1:] or ['mac', 'ipadh', 'ipadv']): await run(b, m)
        await b.close()
asyncio.run(main())
print(ok, 'bien,', bad, 'mal')
