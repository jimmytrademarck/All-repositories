import asyncio, json, base64
from playwright.async_api import async_playwright
OUT = '/home/claude/w3/out/'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(service_workers='block', viewport={'width':1440,'height':900}); page = await ctx.new_page()
        errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto('http://localhost:8765/unifilar/?bom'); await page.wait_for_timeout(800)
        r = await page.evaluate("""(async () => { const E = window.__unifilar.esq, U = window.__unifilar, out = {};
          const mk = d => U.normDoc(E.clone(d));
          const docs = {
            vivienda: mk(U.generate({name:'Vivienda', tri:false, iga:'40', sob:true, di:'DI 2×10+T mm²', grupos:[{In:'40', sens:'30', clase:'A', circ:[{c:'C1', d:'Iluminación', In:'10', cable:'2×1,5+T mm²'}, {c:'C2', d:'Tomas', In:'16', cable:'2×2,5+T mm²'}, {c:'C5', d:'Baño y cocina', In:'16', cable:'2×2,5+T mm²'}]}, {In:'40', sens:'30', clase:'A', circ:[{c:'C3', d:'Cocina', In:'25', cable:'2×6+T mm²'}, {c:'C4', d:'Lavadora', In:'20', cable:'2×4+T mm²'}]}]})),
            recarga: (E.veReset('c1a'), E.VG.n = 4, mk(E.veGenerate(E.VG))),
            motor: (E.motReset('yd'), mk(E.motGenerate(E.MG))),
            grupo: (E.motReset('gp2'), mk(E.motGenerate(E.MG))),
          };
          for (const [k, d] of Object.entries(docs)) {
            const B = E.bomOf(d);
            const csv = await E.bomCSV(d, B).text();
            const pdf = E.bomPDF(d, B); const buf = new Uint8Array(await pdf.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode.apply(null, buf.subarray(i, i + 8192));
            out[k] = {items: B.items.map(r => r.n + ' × ' + r.name + ' | ' + r.chars + ' | ' + r.refs.join(',')), cables: B.cables.map(c => c.n + ' × ' + c.spec + ' | ' + c.m + ' m | sin ' + c.sin + ' | ' + c.circ.join(',')), total: B.total, csv: csv.slice(0, 300), pdf: btoa(s)};
          }
          return out; })()""")
        for k, v in r.items():
            print('=====', k, 'total', v['total'])
            for l in v['items']: print('  ', l)
            for l in v['cables']: print('  cable', l)
            open(OUT + 'bom_' + k + '.pdf', 'wb').write(base64.b64decode(v['pdf']))
        print(r['motor']['csv'])
        print('errores', errs[:3])
        await b.close()
asyncio.run(main())
