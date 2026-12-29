"""Números de cable, referencias cruzadas y regleta de bornes: en Mac, iPad horizontal e iPad vertical."""
import asyncio, json, os, subprocess, sys
from playwright.async_api import async_playwright
OUT = '/home/claude/w3/out/mando/'
os.makedirs(OUT, exist_ok=True)
ok = bad = 0
def chk(c, msg):
    global ok, bad
    if c: ok += 1
    else: bad += 1; print('  MAL:', msg)
IPAD = "Object.defineProperty(navigator, 'platform', {get: () => 'MacIntel'}); Object.defineProperty(navigator, 'maxTouchPoints', {get: () => 5});"
# Esquema de prueba: L arriba, N abajo; columna A: borne, pulsador, borne, bobina KM1; columna B: contacto KM1 y piloto.
MINI = """(() => { const U = window.__unifilar; const d = U.normDoc({name:'Mini bornes', page:{fmt:'a4', orient:'l'}, els:[
  {type:'wire', id:'wL', pts:[[60,40],[200,40]]}, {type:'wire', id:'wN', pts:[[60,160],[200,160]]},
  {type:'sym', id:'b1', k:'borne', x:100, y:60, p:{ref:'', num:''}}, {type:'wire', id:'w1', pts:[[100,40],[100,55]]},
  {type:'sym', id:'s1', k:'pulNA', x:100, y:85, p:{ref:'S1', nombre:'Marcha'}}, {type:'wire', id:'w2', pts:[[100,65],[100,75]]},
  {type:'sym', id:'b2', k:'borne', x:100, y:105, p:{ref:'', num:''}}, {type:'wire', id:'w3', pts:[[100,95],[100,100]]},
  {type:'sym', id:'k1', k:'bobina', x:100, y:130, p:{ref:'KM1', tension:'230'}}, {type:'wire', id:'w4', pts:[[100,110],[100,120]]},
  {type:'wire', id:'w5', pts:[[100,140],[100,160]]},
  {type:'sym', id:'c1', k:'cNA', x:140, y:85, p:{ref:'KM1'}}, {type:'wire', id:'w6', pts:[[140,40],[140,75]]},
  {type:'wire', id:'w7', pts:[[140,95],[140,110]]}, {type:'sym', id:'h1', k:'piloto', x:140, y:120, p:{ref:'H1', color:'verde'}},
  {type:'sym', id:'pe', k:'tierra', x:180, y:100, p:{}}, {type:'wire', id:'wpe', pts:[[180,60],[180,90]], col:'pe'}, {type:'sym', id:'pv', k:'pulNC', x:180, y:50, p:{ref:'S0'}}
]}); U.Store.save(d); window.__unifilar.esq.openDoc(d); return d.id; })()"""
async def run(b, mode):
    vp = {'mac':{'width':1440, 'height':860}, 'ipadh':{'width':1180, 'height':820}, 'ipadv':{'width':820, 'height':1180}}[mode]
    ctx = await b.new_context(viewport=vp, device_scale_factor=2, service_workers='block', accept_downloads=True, has_touch=mode != 'mac')
    if mode != 'mac': await ctx.add_init_script(IPAD)
    page = await ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    await page.goto('http://localhost:8765/unifilar/?t57' + mode); await page.wait_for_timeout(900)
    print('==', mode)
    # ---- A. Motor estrella-triángulo: activar desde el panel de la hoja
    await page.evaluate("""(() => { const E = window.__unifilar.esq, U = window.__unifilar;
      E.motReset('yd'); const d = U.normDoc(E.clone(E.motGenerate(E.MG))); d.name = 'Prueba YD'; U.Store.save(d); E.openDoc(d); U.select([]); })()""")
    await page.wait_for_timeout(400)
    if mode == 'ipadv':
        vis = await page.evaluate("!!document.querySelector('#props-body [data-k=\"numCab\"]') && document.querySelector('#props-body [data-k=\"numCab\"]').offsetParent !== null")
        if not vis:
            await page.evaluate("document.querySelector('#b-props') && document.querySelector('#b-props').click()"); await page.wait_for_timeout(400)
    await page.locator('#props-body [data-k="numCab"][data-v="true"]').scroll_into_view_if_needed()
    await page.click('#props-body [data-k="numCab"][data-v="true"]'); await page.wait_for_timeout(300)
    await page.click('#props-body [data-k="xref"][data-v="true"]'); await page.wait_for_timeout(500)
    st = await page.evaluate("""(() => { const U = window.__unifilar, E = U.esq, A = E.ANNO, d = U.doc;
      const txt = [...document.querySelectorAll('#els text, svg text')].map(t => t.textContent);
      const nums = [...new Set([...A.wn.values()])];
      const pw = d.els.filter(e => e.type === 'wire' && A.wn.has(e.id)).map(e => e.pts[0][0]);
      const coil = d.els.find(e => e.k === 'bobina' && e.p.ref === 'KM1'), cont = d.els.find(e => e.k === 'cNA' && e.p.ref === 'KM1');
      return {page:d.page, nums, minX:Math.min(...pw), txt, coil:A.xl.get(coil.id), cont:A.xl.get(cont.id), cols:E.xcols(d), lab:E.labelOf(coil).items.map(i => i.s)}; })()""")
    chk(st['page'].get('numCab') is True and st['page'].get('xref') is True, 'opciones guardadas en la hoja')
    chk(st['nums'] == [str(i) for i in range(1, 13)], 'números de cable 1…12 del mando: ' + str(st['nums']))
    chk(st['minX'] > 120, 'el unifilar de potencia no lleva números (x mínima %s)' % st['minX'])
    chk(st['coil'] == ['NA /2 /8'], 'bobina KM1: ' + str(st['coil']))
    chk(st['cont'] == ['/7'], 'contacto KM1: ' + str(st['cont']))
    chk(st['cols'] == 14 and '14' in st['txt'] and 'NA /2 /8' in st['txt'], 'columnas (14 en A3) y referencias dibujadas')
    chk(st['lab'][-1] == 'NA /2 /8', 'la referencia va en la etiqueta de la bobina')
    await page.screenshot(path=OUT + mode + '_yd.png')
    # Mover la bobina KM1 dos columnas: el contacto se actualiza solo
    mv = await page.evaluate("""(() => { const U = window.__unifilar, E = U.esq, d = U.doc;
      const coil = d.els.find(e => e.k === 'bobina' && e.p.ref === 'KM1'), cont = d.els.find(e => e.k === 'cNA' && e.p.ref === 'KM1');
      const before = E.ANNO.xl.get(cont.id)[0]; coil.x += 56; U.redraw(); const after = E.ANNO.xl.get(cont.id)[0]; coil.x -= 56; U.redraw();
      return [before, after, E.ANNO.xl.get(cont.id)[0]]; })()""")
    chk(mv == ['/7', '/9', '/7'], 'al mover la bobina cambia la referencia del contacto: ' + str(mv))
    # Un cable nuevo: los números se rehacen solos
    nw = await page.evaluate("""(() => { const U = window.__unifilar, E = U.esq, d = U.doc;
      const n0 = new Set(E.ANNO.wn.values()).size; const w = d.els.find(e => e.type === 'wire' && E.ANNO.wn.get(e.id) === '12');
      const i = d.els.indexOf(w); d.els.splice(i, 1); U.redraw(); const n1 = new Set(E.ANNO.wn.values()).size; d.els.splice(i, 0, w); U.redraw();
      return [n0, n1, new Set(E.ANNO.wn.values()).size]; })()""")
    chk(nw[0] == 12 and nw[2] == 12 and nw[1] <= 12, 'quitar y volver a poner un cable rehace los números: ' + str(nw))
    # Exportar: PDF y DXF llevan los números y las referencias
    ex = await page.evaluate("""(() => { const U = window.__unifilar, E = U.esq, d = U.doc;
      const pr = U.docPrims(d).filter(p => p.t === 'x').map(p => p.s); const x = E.dxfOf(d); let s = ''; for (let k = 0; k < x.bytes.length; k += 8192) s += String.fromCharCode.apply(null, x.bytes.subarray(k, k + 8192));
      return {pdf: pr.includes('NA /2 /8') && pr.includes('12') && pr.includes('14'), dxf: s.includes('NA /2 /8') && s.indexOf('\\r\\n12\\r\\n') > 0}; })()""")
    chk(ex['pdf'] and ex['dxf'], 'el PDF y el DXF llevan números y referencias: ' + str(ex))
    # Quitarlo
    await page.click('#props-body [data-k="numCab"][data-v="false"]'); await page.wait_for_timeout(300)
    await page.click('#props-body [data-k="xref"][data-v="false"]'); await page.wait_for_timeout(300)
    off = await page.evaluate("""(() => { const U = window.__unifilar, E = U.esq; return {wn:E.ANNO.wn.size, xl:E.ANNO.xl.size, txt:[...document.querySelectorAll('svg text')].some(t => t.textContent === 'NA /2 /8'), page:U.doc.page}; })()""")
    chk(off['wn'] == 0 and off['xl'] == 0 and not off['txt'] and 'numCab' not in off['page'] and 'xref' not in off['page'], 'se quitan del todo: ' + str(off))
    # Deshacer vuelve a ponerlos
    await page.keyboard.press('Meta+z' if mode == 'mac' else 'Control+z'); await page.wait_for_timeout(300)
    un = await page.evaluate("(() => { const U = window.__unifilar; if (!U.doc.page.xref) { U.redraw(); } return U.doc.page; })()")
    if not un.get('xref'):
        await page.evaluate("document.querySelector('#b-undo') && document.querySelector('#b-undo').click()"); await page.wait_for_timeout(300)
        un = await page.evaluate("window.__unifilar.doc.page")
    chk(un.get('xref') is True, 'deshacer vuelve a poner las referencias: ' + str(un))
    # ---- B. Proyecto con dos hojas: numeración seguida y «/2.x»
    pj = await page.evaluate("""(() => { const U = window.__unifilar, E = U.esq;
      const d1 = U.doc; d1.page.numCab = true; d1.page.xref = true; U.redraw();
      E.addSheet(); const d2 = U.doc;
      d2.els = [{type:'sym', id:'r1', k:'cNA', x:100, y:80, p:{ref:'KM1'}, r:0}, {type:'wire', id:'r2', pts:[[100,40],[100,70]]}, {type:'wire', id:'r3', pts:[[100,90],[100,120]]},
        {type:'sym', id:'r4', k:'piloto', x:100, y:130, p:{ref:'H5', color:'rojo'}, r:0}];
      U.redraw();
      const a2 = E.ANNO; const back = d1.id; const n2 = [...new Set(a2.wn.values())];
      E.goSheet(back); const a1 = E.ANNO; const coil = U.doc.els.find(e => e.k === 'bobina' && e.p.ref === 'KM1');
      return {p2:d2.page, n2, c2:a2.xl.get('r1'), coil:a1.xl.get(coil.id)}; })()""")
    chk(pj['p2'].get('numCab') and pj['p2'].get('xref'), 'la hoja nueva hereda las opciones')
    chk(pj['n2'] == ['13', '14'], 'en la hoja 2 los números siguen (13, 14): ' + str(pj['n2']))
    chk(pj['c2'] == ['/1.7'], 'contacto en la hoja 2 apunta a la bobina de la hoja 1: ' + str(pj['c2']))
    chk(pj['coil'] == ['NA /2 /8 /2.4'], 'la bobina de la hoja 1 apunta al contacto de la hoja 2: ' + str(pj['coil']))
    # Quitar en una hoja lo quita en todo el proyecto
    await page.evaluate("window.__unifilar.select([])"); await page.wait_for_timeout(200)
    await page.click('#props-body [data-k="numCab"][data-v="false"]'); await page.wait_for_timeout(300)
    allp = await page.evaluate("(() => { const E = window.__unifilar.esq; return E.projSheets(E.projOf(window.__unifilar.doc).id).map(d => !!d.page.numCab); })()")
    chk(allp == [False, False], 'quitar los números en una hoja los quita en todo el proyecto: ' + str(allp))
    # PDF del proyecto con las dos hojas y sus referencias
    pdfp = await page.evaluate("""(() => { const U = window.__unifilar, E = U.esq; const L = E.projSheets(E.projOf(U.doc).id);
      return L.map(d => U.docPrims(d).filter(p => p.t === 'x').map(p => p.s).filter(s => /^\\/|^NA /.test(s))); })()""")
    chk('NA /2 /8 /2.4' in pdfp[0] and '/1.7' in pdfp[1], 'cada hoja del PDF del proyecto con sus referencias: ' + str(pdfp)[:200])
    # ---- C. Regleta de bornes
    await page.evaluate(MINI); await page.wait_for_timeout(300)
    await page.evaluate("window.__unifilar.select([])")
    await page.click('#props-body [data-k="numCab"][data-v="true"]'); await page.wait_for_timeout(300)
    await page.click('#props-body [data-act="regleta"]'); await page.wait_for_timeout(400)
    r0 = await page.evaluate("""(() => ({open:!document.querySelector('#m-reg').hidden, txt:document.querySelector('#reg-body').innerText}))()""")
    chk(r0['open'] and 'Numerar los bornes' in r0['txt'], 'la regleta avisa de bornes sin número')
    await page.click('#reg-num'); await page.wait_for_timeout(500)
    R = await page.evaluate("""(() => { const U = window.__unifilar, E = U.esq, d = U.doc; const R = E.regOf([d]);
      return {refs:d.els.filter(e => e.k === 'borne').map(e => e.p.ref + ':' + e.p.num), strips:R.strips.map(s => ({name:s.name, rows:s.rows.map(r => [r.num, r.cab, r.up.join(', '), r.dn.join(', ')])})),
        lab:E.labelOf(d.els.find(e => e.id === 'b2')).items.map(i => i.s), wn:[...E.ANNO.wn.entries()], open:!document.querySelector('#m-reg').hidden, html:document.querySelector('#reg-body').innerText}; })()""")
    chk(R['refs'] == ['X1:1', 'X1:2'], 'bornes numerados X1:1 y X1:2: ' + str(R['refs']))
    chk(R['lab'] == ['X1:2'], 'el borne enseña «X1:2»: ' + str(R['lab']))
    rows = R['strips'][0]['rows'] if R['strips'] else []
    chk(len(R['strips']) == 1 and R['strips'][0]['name'] == 'X1' and len(rows) == 2, 'una regleta X1 con 2 bornes: ' + str(R['strips']))
    chk(rows and rows[0] == ['1', '1', 'KM1, S0', 'S1'], 'borne 1: cable 1, arriba KM1 y S0 (en la L), abajo S1: ' + str(rows[:1]))
    chk(len(rows) > 1 and rows[1] == ['2', '3', 'S1', 'KM1'], 'borne 2: cable 3, arriba S1, abajo la bobina KM1: ' + str(rows[1:2]))
    wn = dict(R['wn'])
    chk(wn.get('wL') == '1' and wn.get('w1') == '1' and wn.get('w2') == '1' and wn.get('wN') == '2' and wn.get('w4') == '3' and wn.get('wpe') == 'PE', 'números del esquema de prueba (pasan por los bornes; tierra = PE): ' + str(wn))
    chk(R['open'] and 'X1' in R['html'] and 'CABLE' in R['html'].upper(), 'la ventana muestra la regleta con sus cables')
    # Descargas: CSV y PDF
    async with page.expect_download() as dl: await page.click('#reg-csv')
    d1 = await dl.value; p1 = OUT + mode + '_regleta.csv'; await d1.save_as(p1)
    csv = open(p1, encoding='utf-8-sig').read()
    chk('Regleta;Borne;Cable;Arriba;Abajo' in csv and 'X1;2;3;S1;KM1' in csv, 'CSV de la regleta: ' + csv[:160].replace('\r\n', ' | '))
    async with page.expect_download() as dl: await page.click('#reg-pdf')
    d2 = await dl.value; p2 = OUT + mode + '_regleta.pdf'; await d2.save_as(p2)
    q = subprocess.run(['qpdf', '--check', p2], capture_output=True, text=True).stdout
    t = subprocess.run(['pdftotext', '-layout', p2, '-'], capture_output=True, text=True).stdout
    chk('No syntax or stream encoding errors' in q and 'Regleta X1' in t and 'KM1' in t, 'PDF de la regleta válido')
    await page.screenshot(path=OUT + mode + '_regleta.png')
    # Deshacer la numeración de bornes
    await page.evaluate("document.querySelectorAll('.modal').forEach(m => m.hidden = true)")
    # Borne nuevo: sigue la regleta (X1:3), no una regleta nueva
    nb = await page.evaluate("""(() => { const U = window.__unifilar; U.insertSym('borne'); const e = U.doc.els[U.doc.els.length - 1]; return e.k + ' ' + e.p.ref + ':' + e.p.num; })()""")
    chk(nb == 'borne X1:3', 'un borne nuevo va a X1 con el número 3: ' + nb)
    # Lista de materiales: bornes con su número
    bm = await page.evaluate("""(() => { const E = window.__unifilar.esq; const B = E.bomOf(window.__unifilar.doc); const r = B.items.find(i => i.name === 'Borne'); return r ? [r.n, r.refs.join(', ')] : null; })()""")
    chk(bm == [3, 'X1:1, X1:2, X1:3'], 'materiales: 3 bornes X1:1…X1:3: ' + str(bm))
    # Exportar: la opción de la regleta cabe
    await page.click('#b-export'); await page.wait_for_timeout(400)
    fit = await page.evaluate("""(() => { const b = document.querySelector('#m-export .mbox').getBoundingClientRect(), o = document.querySelector('#x-reg').getBoundingClientRect(); const m = document.querySelector('#m-export .mbox'); return {bot:o.bottom, h:innerHeight, top:b.top, scroll:m.scrollHeight - m.clientHeight}; })()""")
    chk(fit['bot'] <= fit['h'] and fit['scroll'] <= 1, 'Exportar con la regleta cabe sin desplazar: ' + str(fit))
    await page.screenshot(path=OUT + mode + '_export.png')
    await page.click('#x-reg'); await page.wait_for_timeout(400)
    chk(await page.evaluate("!document.querySelector('#m-reg').hidden"), 'Exportar → Regleta de bornes abre la ventana')
    # Guardado y vuelto a abrir: las opciones siguen
    await page.evaluate("document.querySelectorAll('.modal').forEach(m => m.hidden = true)")
    sv = await page.evaluate("""(async () => { const U = window.__unifilar; U.redraw(); await new Promise(r => setTimeout(r, 1500)); const d = U.Store.load(U.doc.id); return d.page; })()""")
    chk(sv.get('numCab') is True, 'se guarda con el esquema: ' + str(sv))
    chk(not errs, 'sin errores: ' + str(errs[:3]))
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for m in (sys.argv[1:] or ['mac', 'ipadh', 'ipadv']): await run(b, m)
        await b.close()
asyncio.run(main())
print(ok, 'bien,', bad, 'mal')
