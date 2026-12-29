import asyncio, base64, subprocess, glob, os
from playwright.async_api import async_playwright
OUT = '/home/claude/w3/out/dxf_all/'
os.makedirs(OUT, exist_ok=True)
for f in glob.glob(OUT + '*.dxf'): os.remove(f)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(service_workers='block'); page = await ctx.new_page()
        errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto('http://localhost:8765/unifilar/?d56'); await page.wait_for_timeout(800)
        r = await page.evaluate("""(() => { const E = window.__unifilar.esq, U = window.__unifilar, out = [];
          const add = (n, d) => { d = U.normDoc(E.clone(d)); const x = E.dxfOf(d); let s = ''; for (let k = 0; k < x.bytes.length; k += 8192) s += String.fromCharCode.apply(null, x.bytes.subarray(k, k + 8192)); out.push([n, btoa(s), E.bomOf(d).total, E.bolOf([d]).n]); };
          Object.keys(E.VE_PRE).forEach(k => { E.veReset(k); add('ve_' + k, E.veGenerate(E.VG)); });
          Object.keys(E.MOT_PRE).forEach(k => { E.motReset(k); add('mot_' + k, E.motGenerate(E.MG)); });
          if (E.FV_PRE) Object.keys(E.FV_PRE).forEach(k => { E.fvReset(k); add('fv_' + k, E.fvGenerate(E.FG)); });
          return out; })()""")
        for n, b64, nb, nbol in r:
            open(OUT + n + '.dxf', 'wb').write(base64.b64decode(b64))
        print(len(r), 'esquemas; materiales mínimos', min(x[2] for x in r), '; sin circuitos para el boletín:', [x[0] for x in r if x[3] == 0])
        print('errores', errs[:3])
        await b.close()
asyncio.run(main())
out = subprocess.run(['python3', '/home/claude/w3/dxfcheck.py'] + sorted(glob.glob(OUT + '*.dxf')), capture_output=True, text=True).stdout
bad = [l for l in out.splitlines() if ' MAL ' in l]
print(len(out.splitlines()), 'DXF comprobados,', len(bad), 'mal'); print('\n'.join(bad[:5]))
