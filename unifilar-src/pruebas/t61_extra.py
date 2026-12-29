"""Etiquetas, buscar y reemplazar, logotipo del cajetín y símbolos nuevos: en Mac, iPad horizontal e iPad vertical."""
import asyncio, json, os, subprocess, sys, base64, struct, zlib
from playwright.async_api import async_playwright
OUT = '/home/claude/w3/out/extra/'
os.makedirs(OUT, exist_ok=True)
GEN = open('/tmp/vivgen.txt').read().split('"', 1)[1].rsplit('"', 1)[0]
ok = bad = 0
def chk(c, msg):
    global ok, bad
    if c: ok += 1
    else: bad += 1; print('  MAL:', msg)
IPAD = "Object.defineProperty(navigator, 'platform', {get: () => 'MacIntel'}); Object.defineProperty(navigator, 'maxTouchPoints', {get: () => 5});"
# Un PNG de 200×100 (rojo con una franja) para el logotipo
def png(w, h):
    raw = b''.join(b'\x00' + b''.join(bytes([200, 30, 30] if (x // 20) % 2 else [30, 60, 200]) for x in range(w)) for y in range(h))
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw)) + ch(b'IEND', b'')
open('/tmp/logo_t61.png', 'wb').write(png(200, 100))
async def run(b, mode):
    vp = {'mac':{'width':1440, 'height':860}, 'ipadh':{'width':1180, 'height':820}, 'ipadv':{'width':820, 'height':1180}}[mode]
    ctx = await b.new_context(viewport=vp, device_scale_factor=2, service_workers='block', accept_downloads=True, has_touch=mode != 'mac')
    if mode != 'mac': await ctx.add_init_script(IPAD)
    page = await ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    await page.goto('http://localhost:8765/unifilar/?t61' + mode); await page.wait_for_timeout(900)
    print('==', mode)
    await page.evaluate("(() => { const E = window.__unifilar.esq, U = window.__unifilar; const d = U.normDoc(E.clone(%s)); d.name = 'Vivienda C/ Olivo'; U.Store.save(d); E.openDoc(d); U.select([]); })()" % GEN)
    await page.wait_for_timeout(400)
    if mode == 'ipadv':
        await page.evaluate("document.querySelector('#b-props') && document.querySelector('#b-props').getAttribute('aria-pressed') !== 'true' && document.querySelector('#b-props').click()"); await page.wait_for_timeout(300)
    # ---- Etiquetas del cuadro
    L = await page.evaluate("window.__unifilar.esq.etiCuadro(window.__unifilar.doc, false)")
    names = [x['a'] for x in L]
    chk(names[:2] == ['IGA', 'SOB'] or names[0] == 'IGA', 'el cuadro empieza por el IGA: ' + str(names[:4]))
    chk(names == ['IGA', 'SOB', 'ID', 'C1', 'C2', 'C5', 'ID', 'C3', 'C4'] or names == ['IGA', 'ID', 'C1', 'C2', 'C5', 'SOB', 'ID', 'C3', 'C4'] or ('C1' in names and names.index('C1') < names.index('C3') and names.count('ID') == 2), 'orden del cuadro (IGA, diferenciales con sus magnetotérmicos): ' + str(names))
    c1 = next((x for x in L if x['a'] == 'C1'), None)
    chk(c1 and c1['b'] == 'Iluminación' and c1['c'] == 'C10' and c1['m'] == 1, 'etiqueta del C1: Iluminación · C10 · 1 módulo: ' + str(c1))
    iga = L[0]; chk(iga['m'] == 2 and 'C40' in iga['c'], 'IGA de 2 módulos, C40: ' + str(iga))
    ids = [x for x in L if x['a'] == 'ID']; chk(len(ids) == 2 and ids[0]['b'] == 'C1 C2 C5' and '30 mA' in ids[0]['c'], 'cada diferencial dice sus circuitos: ' + str(ids[:1]))
    L2 = await page.evaluate("window.__unifilar.esq.etiCuadro(window.__unifilar.doc, true)")
    chk(next(x for x in L2 if x['a'] == 'C1')['m'] == 2, 'con 1P+N de 2 módulos, el C1 mide 2')
    # Ventana y PDF (por la interfaz)
    await page.click('#b-export'); await page.wait_for_timeout(300)
    fit = await page.evaluate("(() => { const m = document.querySelector('#m-export .mbox'); return {n:[...m.querySelectorAll('.opt')].filter(o => !o.hidden && o.offsetParent).length, scroll:m.scrollHeight - m.clientHeight}; })()")
    chk(fit['n'] == 10 and fit['scroll'] <= 1, 'Exportar con 10 opciones (11 en un proyecto) cabe sin desplazar: ' + str(fit))
    await page.click('#x-eti'); await page.wait_for_timeout(400)
    v = await page.evaluate("(() => ({open:!document.querySelector('#m-eti').hidden, n:document.querySelectorAll('#eti-body .eti-c').length, txt:document.querySelector('#eti-body').innerText}))()")
    chk(v['open'] and v['n'] == len(L), 'la ventana enseña la tira del cuadro: ' + str(v['n']))
    async with page.expect_download() as dl: await page.click('#eti-pdf')
    d1 = await dl.value; p1 = OUT + mode + '_cuadro.pdf'; await d1.save_as(p1)
    q = subprocess.run(['qpdf', '--check', p1], capture_output=True, text=True).stdout
    t = subprocess.run(['pdftotext', '-layout', p1, '-'], capture_output=True, text=True).stdout
    chk('No syntax or stream encoding errors' in q and 'Iluminación' in t and 'IGA' in t, 'PDF de las etiquetas del cuadro')
    await page.screenshot(path=OUT + mode + '_eti.png')
    for k, want in [('aparatos', 'Q'), ('cables', None), ('bornes', None)]:
        await page.click(f'[data-ek="{k}"]'); await page.wait_for_timeout(300)
        n = await page.evaluate("document.querySelectorAll('#eti-body .eti-g').length")
        if k == 'aparatos': chk(n == 0 and 'referencia' in await page.evaluate("document.querySelector('#eti-body').innerText"), 'la vivienda no tiene referencias (Q1…): avisa en vez de sacar etiquetas vacías: ' + str(n))
        else: chk(n == 0, f'{k}: sin cables de mando ni bornes no hay etiquetas: ' + str(n))
    # Cables y bornes con un esquema de mando
    await page.evaluate(open('/home/claude/mdesk/demo_mando.js').read()); await page.wait_for_timeout(300)
    cb = await page.evaluate("(() => { const E = window.__unifilar.esq, d = window.__unifilar.doc; return [E.etiCables([d], 2).map(x => x.a), E.etiBornes([d]).map(x => x.a), E.etiAparatos(d).map(x => x.a)]; })()")
    chk(cb[0] == ['1', '1', '2', '2', '3', '3', '4', '4', '5', '5'], 'números de cable, dos de cada: ' + str(cb[0]))
    chk(cb[1] == ['X1:1', 'X1:2', 'X1:3', 'X1:4'], 'etiquetas de los bornes: ' + str(cb[1]))
    chk(cb[2] == ['H1', 'KM1', 'S1', 'S2'], 'una etiqueta por aparato (KM1 una vez aunque tenga contactos): ' + str(cb[2]))
    pdfs = await page.evaluate("""(() => { const E = window.__unifilar.esq, d = window.__unifilar.doc; return ['cables', 'bornes', 'aparatos'].map(k => E.etiPDF(d, k, k === 'cables' ? E.etiCables([d], 2) : k === 'bornes' ? E.etiBornes([d]) : E.etiAparatos(d)).size); })()""")
    chk(all(x > 1500 for x in pdfs), 'PDF de cables, bornes y aparatos: ' + str(pdfs))
    await page.evaluate("document.querySelectorAll('.modal').forEach(m => m.hidden = true)")
    # ---- Buscar y reemplazar (con ⌘F / Ctrl+F)
    await page.evaluate("(() => { const E = window.__unifilar.esq, U = window.__unifilar; const d = U.normDoc(E.clone(%s)); d.name = 'Vivienda B'; U.Store.save(d); E.openDoc(d); U.select([]); })()" % GEN)
    await page.wait_for_timeout(300)
    await page.mouse.click(vp['width'] * 0.3, vp['height'] * 0.5)
    await page.keyboard.press('Meta+f' if mode == 'mac' else 'Control+f'); await page.wait_for_timeout(300)
    if await page.evaluate("document.querySelector('#m-find').hidden"):
        await page.evaluate("window.__unifilar.esq.findOpen()"); await page.wait_for_timeout(200)
        chk(mode != 'mac', 'en el Mac, ⌘F abre Buscar y reemplazar')
    await page.fill('#find-q', 'tomas'); await page.wait_for_timeout(200)
    r1 = await page.evaluate("(() => ({n:document.querySelectorAll('#find-res [data-fi]').length, txt:document.querySelector('#find-res').innerText, btn:document.querySelector('#find-all').textContent}))()")
    chk(r1['n'] >= 1 and 'Tomas de uso general' in r1['txt'], 'encuentra «tomas» (sin distinguir mayúsculas): ' + str(r1)[:160])
    await page.fill('#find-r', 'Enchufes'); await page.click('#find-all'); await page.wait_for_timeout(300)
    rr = await page.evaluate("(() => { const d = window.__unifilar.doc; return d.els.filter(e => e.k === 'salida').map(e => e.p.desc); })()")
    chk('Enchufes de uso general' in rr and not any('Tomas' in x for x in rr), 'reemplaza en las salidas: ' + str(rr))
    await page.evaluate("window.__unifilar.esq.findOpen ? null : null")
    await page.fill('#find-q', 'C1'); await page.wait_for_timeout(200)
    await page.click('#find-cs'); await page.wait_for_timeout(150)
    n_cs = await page.evaluate("document.querySelectorAll('#find-res [data-fi]').length")
    await page.fill('#find-q', 'c1'); await page.wait_for_timeout(150)
    n_cs2 = await page.evaluate("document.querySelectorAll('#find-res [data-fi]').length")
    chk(n_cs >= 1 and n_cs2 == 0, 'distinguir mayúsculas: «C1» sí, «c1» no: ' + str([n_cs, n_cs2]))
    await page.click('#find-cs'); await page.fill('#find-q', 'Iluminación'); await page.wait_for_timeout(150)
    await page.click('#find-res [data-fi]'); await page.wait_for_timeout(400)
    focus = await page.evaluate("(() => { const U = window.__unifilar; return {closed:document.querySelector('#m-find').hidden, sel:U.sel.map(id => U.doc.els.find(e => e.id === id).p.circ)}; })()")
    chk(focus['closed'] and focus['sel'] == ['C1'], 'tocar un resultado lo selecciona en la hoja: ' + str(focus))
    # Deshacer el reemplazo
    await page.evaluate("window.__unifilar.select([])")
    await page.keyboard.press('Meta+z' if mode == 'mac' else 'Control+z'); await page.wait_for_timeout(300)
    rr2 = await page.evaluate("window.__unifilar.doc.els.filter(e => e.k === 'salida').map(e => e.p.desc)")
    chk('Tomas de uso general' in rr2, 'deshacer devuelve el texto: ' + str(rr2))
    # ---- Logotipo
    await page.evaluate("window.__unifilar.select([])"); await page.wait_for_timeout(200)
    await page.set_input_files('#logo-in', '/tmp/logo_t61.png'); await page.wait_for_timeout(900)
    lg = await page.evaluate("""(() => { const U = window.__unifilar, E = U.esq, d = U.doc; const pr = U.docPrims(d); const im = pr.find(p => p.t === 'i');
      const [W, H] = U.pageSize(d.page), cb = E.cajetinBox(d);
      return {has:E.hasLogo(d), w:d.info.logoW, h:d.info.logoH, len:(d.info.logo || '').length, m:im ? im.m : null, cb, svg:!!document.querySelector('#sheet image, svg image'), btn:!!document.querySelector('[data-act="logo-del"]')}; })()""")
    chk(lg['has'] and lg['w'] == 200 and lg['h'] == 100 and lg['len'] < 60000, 'logotipo guardado pequeño (200×100): ' + str([lg['w'], lg['h'], lg['len']]))
    m = lg['m']; cb = lg['cb']
    chk(m and abs(m[0] - 30) < 0.01 and abs(m[3] - 15) < 0.01 and m[4] >= cb[0] - 34 - 1e-6 and m[4] + m[0] <= cb[0] + 1e-6 and m[5] >= cb[1] and m[5] + m[3] <= cb[3], 'el logotipo va en su casilla a la izquierda del cajetín, sin deformarse: ' + str(m))
    chk(lg['svg'] and lg['btn'], 'se ve en la hoja y en el panel sale «Quitar logotipo»')
    pdf = await page.evaluate("""(() => { const U = window.__unifilar, d = U.doc, [W, H] = U.pageSize(d.page); return new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result.split(',')[1]); fr.readAsDataURL(U.pdfOf([U.docPrims(d)], W, H, {title:'x'})); }); })()""")
    open(OUT + mode + '_logo.pdf', 'wb').write(base64.b64decode(pdf))
    im = subprocess.run(['pdfimages', '-list', OUT + mode + '_logo.pdf'], capture_output=True, text=True).stdout
    chk(' 200 ' in im and ' 100 ' in im, 'el PDF lleva el logotipo: ' + im.strip().split('\n')[-1][:80])
    # En los esquemas nuevos
    await page.click('#props-body [data-k="logoDef"][data-v="true"]'); await page.wait_for_timeout(300)
    nd = await page.evaluate("(() => { const E = window.__unifilar.esq; E.motReset('dol'); const d = E.motGenerate(E.MG); return !!(d.info.logo && d.info.logoW === 200); })()")
    chk(nd, 'con «Logotipo en los esquemas nuevos», los esquemas nuevos lo llevan')
    # Guardado y vuelto a abrir
    sv = await page.evaluate("(async () => { const U = window.__unifilar; U.redraw(); await new Promise(r => setTimeout(r, 1500)); const d = U.Store.load(U.doc.id); return [!!d.info.logo, d.info.logoW]; })()")
    chk(sv == [True, 200], 'se guarda con el esquema: ' + str(sv))
    await page.screenshot(path=OUT + mode + '_logo.png')
    await page.click('[data-act="logo-del"]'); await page.wait_for_timeout(300)
    chk(not await page.evaluate("window.__unifilar.esq.hasLogo(window.__unifilar.doc)"), 'quitar logotipo')
    await page.click('#props-body [data-k="logoDef"][data-v="false"]') if await page.query_selector('#props-body [data-k="logoDef"]') else None
    await page.evaluate("(() => { try { const p = JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /pref/i.test(k)) || '{}')); } catch (e) {} })()")
    # ---- Símbolos nuevos: se ponen, se dibujan, salen en materiales y cálculos
    sy = await page.evaluate("""(() => { const U = window.__unifilar, E = U.esq; const ks = ['horno', 'placa', 'lavadora', 'lavavajillas', 'secadora', 'aerotermia', 'ascensor', 'persiana', 'minutero', 'astro', 'crepuscular', 'dimmer', 'relefases', 'deslastre', 'mDet', 'mPortero'];
      const out = {}; ks.forEach(k => { U.insertSym(k); const e = U.doc.els[U.doc.els.length - 1]; out[k] = e && e.k === k ? E.labelOf(e) ? 'ok' : 'sin texto' : 'no'; });
      U.redraw(); const B = E.bomOf(U.doc); return {out, bom:B.items.map(i => i.name)}; })()""")
    chk(all(v in ('ok', 'sin texto') for v in sy['out'].values()), 'se ponen los 16 símbolos nuevos: ' + str(sy['out']))
    chk('Horno' in sy['bom'] and 'Minutero de escalera' in sy['bom'], 'salen en la lista de materiales')
    await page.screenshot(path=OUT + mode + '_sim.png')
    chk(not errs, 'sin errores: ' + str(errs[:3]))
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for m in (sys.argv[1:] or ['mac', 'ipadh', 'ipadv']): await run(b, m)
        await b.close()
asyncio.run(main())
print(ok, 'bien,', bad, 'mal')
