"""Edificios, locales y garajes: previsión de cargas (ITC-BT-10), LGA (ITC-BT-14), derivaciones, cuadros de local,
oficina y garaje (ITC-BT-28), esquemas conectados y sin solapes, revisión REBT sin fallos, en Mac e iPad."""
import asyncio, os, sys, math
from playwright.async_api import async_playwright
OUT = '/home/claude/w3/out/bl/'
os.makedirs(OUT, exist_ok=True)
ok = bad = 0
def chk(c, msg):
    global ok, bad
    if c: ok += 1
    else: bad += 1; print('  MAL:', msg)
IPAD = "Object.defineProperty(navigator, 'platform', {get: () => 'MacIntel'}); Object.defineProperty(navigator, 'maxTouchPoints', {get: () => 5});"
OVP = '/home/claude/tests/overlap.js'
OVER = open(OVP).read() if os.path.exists(OVP) else ''
R3 = math.sqrt(3)
async def run(b, mode):
    vp = {'mac':{'width':1440, 'height':860}, 'ipadh':{'width':1180, 'height':820}, 'ipadv':{'width':820, 'height':1180}}[mode]
    ctx = await b.new_context(viewport=vp, device_scale_factor=2, service_workers='block', has_touch=mode != 'mac')
    if mode != 'mac': await ctx.add_init_script(IPAD)
    page = await ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    await page.goto('http://localhost:8765/unifilar/?t67' + mode); await page.wait_for_timeout(900)
    print('==', mode)
    v = await page.evaluate("""(() => { const E = window.__unifilar.esq, out = {};
      E.blReset('edif'); const G = E.BG;
      let R = E.blEdif(G); out.base = {P1:R.P1, P2:R.P2, P3:R.P3, P4:R.P4, P5:R.P5, P:R.P, I:R.I, fus:R.fus, cgp:R.cgp, lga:R.lga && [R.lga.s, R.lga.du, R.lga.iz], neu:R.neu, tubo:R.tubo, igm:R.igm,
        cols:R.cols.map(c => [c.lab, c.cnt, c.P, c.iga, c.cab && c.cab.s, c.tri]), nCont:R.nCont, warn:R.warn};
      const one = o => { const g = Object.assign({}, G, o); const r = E.blEdif(g); return {coef:r.coef, P1:r.P1, P4:r.P4, P5:r.P5, Pve:r.Pve, fs:r.fs, P:r.P, igm:r.igm, fus:r.fus, lga:r.lga && [r.lga.s, r.lga.du], cols:r.cols.length, nCont:r.nCont, warn:r.warn, info:r.info, duL:r.duL}; };
      out.n25 = one({nb:'25', ne:'0'}); out.noct = one({nb:'25', noct:true});
      out.mix = one({nb:'6', ne:'4'});
      out.gar = one({gS:'500', gVent:'for'}); out.garN = one({gS:'500', gVent:'nat'}); out.garS = one({gS:'200', gVent:'nat'});
      out.ve = one({plazas:'30', veEsq:'1', spl:true}); out.ve1 = one({plazas:'30', veEsq:'1', spl:false}); out.ve2 = one({plazas:'30', veEsq:'2', spl:true});
      out.big = one({nb:'60', ne:'0', locs:['200', '150', '300'], gS:'1500', plazas:'50'});
      out.par = one({cent:'parcial'});
      out.huge = one({nb:'200', locs:['800', '800', '800']});
      out.many = one({nb:'20'});
      out.none = one({nb:'0', ne:'0', asc:'0', alum:'0', locs:[]});
      const cu = (k, o) => { E.blReset(k); const g = Object.assign({}, E.BG, o || {}); const r = E.blCuadro(g);
        return {Pp:r.Pp, tri:r.tri, pc:r.pc, ocup:r.ocup, iga:r.igaIn, nAlu:r.nAlu, di:r.di.cab && r.di.cab.s, grupos:r.grupos.map(x => [x.In, x.clase, x.circ.map(c => c.c + ':' + c.In + ':' + (c.polos || '') + ':' + (c.curva || ''))]), vent:r.vent && [r.vent.In, r.vent.cable, r.vent.Ib], clima:r.clima && [r.clima.In, r.clima.cable], warn:r.warn, info:r.info}; };
      out.loc = cu('loc', {lS:'80'}); out.locS = cu('loc', {lS:'30'}); out.locB = cu('loc', {lS:'200', clima:'12'});
      out.ofi = cu('ofi', {lS:'80', pub:false}); out.ofiP = cu('ofi', {lS:'80', pub:true});
      out.garC = cu('gar', {gS:'500', plazas:'20', gVent:'for', ext:'2.2'}); out.garR = cu('gar', {gS:'3000', plazas:'120', sub:true, cerr:true});
      out.garO = cu('gar', {gS:'300', plazas:'10', cerr:false, gVent:'nat'});
      out.forced = cu('loc', {lS:'30', pc:'si'});
      E.blReset('edif');
      return out; })()""")
    b0 = v['base']
    P1 = 5750 * 8.5; P2 = 4500 + 1000; P3 = 8000; P = P1 + P2 + P3; I = P / (R3 * 400 * 0.9)
    chk(abs(b0['P1'] - P1) < 1e-6 and abs(b0['P2'] - P2) < 1e-6 and abs(b0['P3'] - P3) < 1e-6 and b0['P4'] == 0 and b0['P5'] == 0, '10 viviendas básicas × 8,5, servicios 5,5 kW, local de 80 m² = 8 kW: ' + str(b0))
    chk(abs(b0['P'] - P) < 1e-6 and abs(b0['I'] - I) < 1e-6, f'total {P} W → {I:.1f} A: ' + str([b0['P'], b0['I']]))
    chk(b0['fus'] == 125 and b0['cgp'] == 160, 'fusibles 125 A (≥ 100 A) en CGP de 160 A: ' + str([b0['fus'], b0['cgp']]))
    chk(b0['lga'] and b0['lga'][0] == 50 and b0['lga'][1] <= 0.5 and b0['lga'][2] >= 125 * 1.6 / 1.45, 'LGA 50 mm² (35 mm² da 124 A < 1,1·125 A), caída ≤ 0,5 %: ' + str(b0['lga']))
    chk(b0['neu'] == 25 and b0['tubo'] == 125 and b0['igm'] == 160, 'tabla 1: neutro 25 mm², tubo Ø125; IGM 160 A (≤ 90 kW): ' + str([b0['neu'], b0['tubo'], b0['igm']]))
    cols = b0['cols']
    chk(len(cols) == 3 and cols[0][1] == 10 and cols[0][3] == 25 and cols[0][4] == 10 and cols[1][0] == 'Servicios generales' and cols[1][5] and cols[2][3] == 40, 'columnas: viviendas ×10 (IGA 25 A, derivación 10 mm² por la caída ≤ 1 % en 15 m), servicios trifásicos, local IGA 40 A: ' + str(cols))
    chk(b0['nCont'] == 12 and not b0['warn'], '12 contadores, sin avisos: ' + str([b0['nCont'], b0['warn']]))
    chk(abs(v['n25']['coef'] - 17.3) < 1e-9 and abs(v['noct']['coef'] - 25) < 1e-9, '25 viviendas: 15,3 + 4·0,5 = 17,3; con tarifa nocturna, 25: ' + str([v['n25']['coef'], v['noct']['coef']]))
    chk(abs(v['mix']['P1'] - (6 * 5750 + 4 * 9200) / 10 * 8.5) < 1e-6, 'viviendas mezcladas: media × coeficiente: ' + str(v['mix']['P1']))
    chk(v['gar']['P4'] == 10000 and v['garN']['P4'] == 5000 and v['garS']['P4'] == 3450, 'garaje 500 m² forzada 10 kW, natural 5 kW; 200 m² natural, mínimo 3450 W: ' + str([v['gar']['P4'], v['garN']['P4'], v['garS']['P4']]))
    chk(abs(v['ve']['Pve'] - 11040) < 1e-6 and abs(v['ve']['P5'] - 3312) < 1e-6 and v['ve1']['P5'] == v['ve1']['Pve'] and v['ve2']['fs'] == 1, 'recarga: 3680 × 10 % de 30 = 11,04 kW; con SPL × 0,3; sin SPL o esquema individual × 1: ' + str([v['ve']['P5'], v['ve1']['P5'], v['ve2']['fs']]))
    chk(v['ve']['cols'] == 4 and v['ve2']['cols'] == 3, 'la recarga colectiva tiene su columna en la centralización; la individual no: ' + str([v['ve']['cols'], v['ve2']['cols']]))
    bg = v['big']
    chk(bg['igm'] == 250 and bg['P'] > 90000 and any('100 kW' in s for s in bg['info']) and any('16' in s for s in bg['info']), 'edificio grande: IGM 250 A, aviso de más de 100 kW (centro de transformación) y local de contadores: ' + str([bg['P'], bg['igm'], bg['info']])[:300])
    chk(v['par']['duL'] == 1 and v['par']['lga'] and v['par']['lga'][1] <= 1, 'concentración parcial: caída de la LGA ≤ 1 %: ' + str(v['par']['lga']))
    chk(v['huge']['warn'] and not v['huge']['fus'], 'más de 400 A: avisa de varias líneas generales: ' + str(v['huge']['warn'])[:200])
    chk(v['many']['nCont'] == 22 and any('local' in s for s in v['many']['info']), 'más de 16 contadores: en local: ' + str(v['many']['info'])[:200])
    chk(v['none']['warn'] and v['none']['P'] == 0, 'sin nada: avisa: ' + str(v['none']['warn']))
    # ---- Cuadros
    lo = v['loc']
    chk(lo['pc'] and lo['ocup'] == 100 and lo['Pp'] == 8000 and not lo['tri'] and lo['iga'] == 40 and lo['nAlu'] == 3, 'local de 80 m²: 100 personas → pública concurrencia; 8 kW monofásico, IGA 40 A; alumbrado en 3 circuitos: ' + str(lo)[:300])
    chk(lo['grupos'][0][2][-1].startswith('AE:10') and all(len(g[2]) <= 5 for g in lo['grupos']), 'emergencia con el alumbrado y 5 circuitos por diferencial como máximo: ' + str(lo['grupos']))
    chk(not v['locS']['pc'] and v['locS']['nAlu'] == 1 and v['locS']['iga'] == 16 and v['locS']['Pp'] == 3450, 'local de 30 m²: 37 personas, sin ITC-BT-28, 1 circuito de alumbrado, 3450 W → IGA 16 A: ' + str(v['locS'])[:300])
    lb = v['locB']
    chk(lb['tri'] and lb['Pp'] == 20000 and lb['clima'] and lb['clima'][1].startswith('4×') and any(c.startswith('CL:') and ':4P:' in c for g in lb['grupos'] for c in g[2]), 'local de 200 m² con 12 kW de clima: trifásico, clima en 4 polos: ' + str([lb['Pp'], lb['clima'], lb['grupos'][-1]]))
    chk(not v['ofi']['pc'] and v['ofiP']['pc'] and any(g[1] == 'A-SI' for g in v['ofi']['grupos']), 'oficina: pública concurrencia solo con atención al público; tomas de informática en diferencial A-SI: ' + str([v['ofi']['pc'], v['ofiP']['pc']]))
    gc = v['garC']
    chk(gc['tri'] and gc['pc'] and gc['nAlu'] == 3 and gc['vent'] and gc['vent'][0] == '16', 'garaje de 20 plazas, forzada: trifásico, pública concurrencia, 3 circuitos de alumbrado, extractores 16 A: ' + str([gc['tri'], gc['pc'], gc['nAlu'], gc['vent']]))
    ib = 2200 / (R3 * 400 * 0.75) * 1.25
    chk(abs(gc['vent'][2] - ib) < 1e-6 and any(c.startswith('V1:16:4P:D') for g in gc['grupos'] for c in g[2]) and any(c.startswith('CO:') for g in gc['grupos'] for c in g[2]), 'extractores al 125 % (ITC-BT-47), 4 polos curva D, y detección de CO: ' + str(gc['grupos'])[:300])
    chk(any('reserva' in s for s in v['garR']['warn']), 'garaje subterráneo de 120 plazas: suministro de reserva: ' + str(v['garR']['warn']))
    chk(not v['garO']['pc'] and not v['garO']['tri'], 'garaje abierto con ventilación natural: sin ITC-BT-28, monofásico: ' + str([v['garO']['pc'], v['garO']['tri']]))
    chk(v['forced']['pc'] and v['forced']['nAlu'] == 3, 'pública concurrencia forzada a «Sí»: 3 circuitos: ' + str(v['forced']['nAlu']))
    # ---- Ventana y esquemas
    await page.evaluate("(() => { if (window.__unifilar) { document.querySelectorAll('.modal').forEach(m => m.hidden = true); } })()")
    for k, extra in [('edif', None), ('edif', 'big'), ('loc', None), ('ofi', None), ('gar', None), ('loc', 'tri')]:
        await page.evaluate("document.querySelectorAll('.modal').forEach(m => m.hidden = true)")
        await page.evaluate("(() => { const m = document.querySelector('#m-bl'); m.hidden = false; })()")
        await page.evaluate("(() => { const E = window.__unifilar.esq; if (!E.BG) E.blReset('edif'); })()")
        await page.evaluate("document.querySelector('#h-bl').click()")
        await page.wait_for_timeout(150)
        chk(await page.evaluate("!document.querySelector('#m-bl').hidden && !!document.querySelector('#bl-body .gtabs')"), f'{k}: se abre la ventana con sus pestañas')
        await page.click(f'[data-bp="{k}"]'); await page.wait_for_timeout(150)
        if extra == 'big':
            await page.fill('#bl-nb', '24'); await page.fill('#bl-ne', '6')
            await page.click('[data-bnl="5"]'); await page.wait_for_timeout(100)
            await page.fill('#bl-gS', '900'); await page.fill('#bl-plazas', '40'); await page.wait_for_timeout(100)
        if extra == 'tri':
            await page.fill('#bl-lS', '220'); await page.fill('#bl-clima', '10'); await page.wait_for_timeout(100)
        over = await page.evaluate("(() => { const b = document.querySelector('#m-bl .mbox'); return [b.scrollWidth, b.clientWidth]; })()")
        chk(over[0] <= over[1] + 1, f'{k}: la ventana no se sale de lado ({mode}): ' + str(over))
        nres = await page.evaluate("document.querySelectorAll('#bl-res li').length")
        chk(nres >= 4, f'{k}: resultados en la ventana: {nres}')
        await page.screenshot(path=OUT + mode + '_win_' + k + (extra or '') + '.png')
        await page.click('#bl-go'); await page.wait_for_timeout(700)
        st = await page.evaluate("""(() => { const U = window.__unifilar, E = U.esq, d = U.doc; const T = E.mandoNets([d], false);
          const syms = d.els.filter(e => e.type === 'sym');
          const loose = T.T.filter(t => { const k = T.find(t.k); return !T.WR.some(w => T.find(w.k) === k) && !T.T.some(o => o !== t && T.find(o.k) === k); }).map(t => t.s.k + ':' + t.i);
          const rb = E.rebtCheck(); const sz = U.pageSize(d.page), cj = E.cajetinBox(d);
          const inCaj = b => cj && Math.min(b[2], cj[2]) > Math.max(b[0], cj[0]) && Math.min(b[3], cj[3]) > Math.max(b[1], cj[1]);
          const outP = d.els.filter(e => { const b = e.type === 'sym' ? E.symBox(e) : e.type === 'text' ? E.textBox(e) : null; return b && (b[0] < 10 || b[1] < 10 || b[2] > sz[0] - 10 || b[3] > sz[1] - 10 || inCaj(b)); }).map(e => e.k || e.type);
          const fases = syms.filter(s => s.k === 'salida').map(s => s.p.fase || '');
          return {name:d.name, fmt:d.page.fmt, n:syms.length, loose, ko:rb.filter(x => x.lvl === 'ko').map(x => x.msg), uso:d.calc && d.calc.uso, outP, fases, kinds:[...new Set(syms.map(s => s.k))]}; })()""")
        bad_loose = [l for l in st['loose'] if not l.startswith(('cs:', 'salida:', 'red:', 'sobret:', 'carga:'))]
        chk(st['n'] >= 6 and not bad_loose, f'{k}{extra or ""}: «{st["name"]}», {st["n"]} aparatos, todos conectados: ' + str(st['loose'])[:200])
        chk(st['fmt'] == 'a3' and not st['outP'], f'{k}: en A3 y nada fuera de la hoja: ' + str(st['outP'])[:200])
        chk(not st['ko'], f'{k}: la revisión REBT no da fallos: ' + str(st['ko'])[:300])
        if k != 'edif':
            chk(st['uso'] == 'otros', f'{k}: los cálculos lo tratan como local, no como vivienda: ' + str(st['uso']))
        if extra == 'tri':
            fs = [f for f in st['fases'] if f]
            chk(len(fs) >= 6 and {'L1', 'L2', 'L3'} <= set(fs), 'local trifásico: circuitos repartidos entre L1, L2 y L3: ' + str(st['fases']))
        if OVER:
            ov = await page.evaluate("(() => { const f = " + OVER + "; return f(window.__unifilar.doc); })()")
            chk(not ov, f'{k}{extra or ""}: sin textos encima de líneas ni de otros textos: ' + str(ov)[:400])
        await page.screenshot(path=OUT + mode + '_' + k + (extra or '') + '.png')
    # Las pestañas llevan de una sección a otra
    await page.evaluate("document.querySelectorAll('.modal').forEach(m => m.hidden = true)")
    await page.evaluate("document.querySelector('#h-bl').click()"); await page.wait_for_timeout(150)
    await page.click('#m-bl [data-gtab="fv"]'); await page.wait_for_timeout(200)
    chk(await page.evaluate("!document.querySelector('#m-fv').hidden && document.querySelector('#m-bl').hidden"), 'de «Edificios» a «Fotovoltaica» por la pestaña')
    await page.click('#m-fv [data-gtab="bl"]'); await page.wait_for_timeout(200)
    chk(await page.evaluate("!document.querySelector('#m-bl').hidden"), 'y de vuelta')
    await page.click('#m-bl [data-norma="bl"]'); await page.wait_for_timeout(200)
    chk(await page.evaluate("!document.querySelector('#m-norma').hidden && document.querySelectorAll('#mn-body dt').length >= 9"), 'la ficha de normativa de la sección')
    chk(not errs, 'sin errores: ' + str(errs[:3]))
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for m in (sys.argv[1:] or ['mac', 'ipadh', 'ipadv']): await run(b, m)
        await b.close()
asyncio.run(main())
print(ok, 'bien,', bad, 'mal')
