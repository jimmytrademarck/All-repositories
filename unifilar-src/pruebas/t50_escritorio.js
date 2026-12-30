/* App de escritorio (Electron): sin palma ni Pencil, guardar con la ventana del sistema, enlaces, se guarda al
   cerrar, y versión nueva desde GitHub (aquí, desde un servidor local). Se prueba la app ya empaquetada. */
const { _electron } = require('playwright-core');
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const APP = '/home/claude/all-repositories/escritorio/unifilar/dist/linux-unpacked/esquemas-unifilares';
const WEB = '/home/claude/all-repositories/escritorio/unifilar/web';
const U = 'window.__unifilar';
const OK = [], BAD = [];
const check = (name, cond, info) => { (cond ? OK : BAD).push(name); if (!cond) console.log('FALLO', name, JSON.stringify(info === undefined ? '' : info).slice(0, 500)); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function launch(ud, extra, init) {
  const app = await _electron.launch({ executablePath: APP, args: ['--no-sandbox'], env: Object.assign({}, process.env, { UNIFILAR_USERDATA: ud }, extra || {}) });
  const win = await app.firstWindow();
  const errs = [];
  win.on('pageerror', e => errs.push(String(e)));
  if (init) { await win.addInitScript(init); await win.reload(); }
  await win.waitForFunction('!!window.__unifilar', null, { timeout: 20000 });
  await win.waitForTimeout(500);
  return { app, win, errs };
}
(async () => {
  for (const d of ['/tmp/ud1', '/tmp/ud2']) fs.rmSync(d, { recursive: true, force: true });
  // ---------- 1. Lo básico ----------
  let { app, win, errs } = await launch('/tmp/ud1', { UNIFILAR_NO_UPDATE: '1' }, "Object.defineProperty(Navigator.prototype, 'maxTouchPoints', {get: () => 5});");
  let ev = (s) => win.evaluate(s);
  const info = await ev("({url: location.href, nat: window.unifilarNative && window.unifilarNative.platform, save: typeof (window.unifilarNative || {}).saveFile})");
  check('abre la app desde dentro (app://unifilar), sin internet', info.url === 'app://unifilar/index.html' && info.nat === 'linux' && info.save === 'function', info);
  const title = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getTitle());
  check('la ventana se llama «Esquemas unifilares»', title === 'Esquemas unifilares', title);
  if (await ev("document.querySelector('#home').hidden")) { await win.click('#b-home'); await win.waitForTimeout(300); }
  const note = await ev("document.querySelector('#home .note').textContent");
  check('el inicio dice que se guarda en este ordenador', note.includes('este ordenador') && note.includes('Copia de seguridad') && !note.includes('se borran sus esquemas'), note);
  await win.click('#h-new'); await win.waitForTimeout(500);
  check('sin botón «Mano» aunque la pantalla sea táctil', await ev("document.querySelector('#b-hand').hidden"));
  await ev(`${U}.select([])`); await win.waitForTimeout(200);
  const hoja = await ev("document.querySelector('#props-body').textContent");
  check('el panel Hoja no tiene «Dibujar en el plano con» (Pencil)', !hoja.includes('Dibujar en el plano con') && !hoja.includes('Apple Pencil'), hoja.slice(0, 300));
  check('dice «Guardado en este ordenador»', (await ev("document.querySelector('#docsave').textContent")).includes('este ordenador'));
  await ev(`(() => { const d = ${U}.doc; d.els.push({type:'sym', id:'Q1', k:'pia', x:120, y:90, r:0, p:{ref:'Q1', In:'16'}}, {type:'sym', id:'Q2', k:'pia', x:160, y:90, r:0, p:{ref:'Q2', In:'10'}}); ${U}.redraw(); })()`);
  await win.click('#z-fit'); await win.waitForTimeout(200);
  const cdp = await win.context().newCDPSession(win);
  const ctr = id => ev(`(() => { const e = ${U}.doc.els.find(x => x.id === '${id}'), b = ${U}.elBox(e); return ${U}.toScreen((b[0] + b[2]) / 2, (b[1] + b[3]) / 2); })()`);
  let pt = await ctr('Q1');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pt[0], y: pt[1], id: 1, radiusX: 60, radiusY: 60 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await win.waitForTimeout(250);
  check('un dedo (aunque sea un toque grande, como una palma) elige el símbolo', JSON.stringify(await ev(`${U}.sel`)) === '["Q1"]', await ev(`${U}.sel`));
  const p2 = await ctr('Q2');
  await win.keyboard.down('Control'); await win.mouse.click(p2[0], p2[1]); await win.keyboard.up('Control'); await win.waitForTimeout(200);
  check('Ctrl + clic añade a la selección', JSON.stringify((await ev(`${U}.sel`)).sort()) === '["Q1","Q2"]', await ev(`${U}.sel`));
  // ---------- 2. Guardar con la ventana del sistema ----------
  const out = '/tmp/escritorio-prueba.pdf';
  fs.rmSync(out, { force: true });
  await app.evaluate(({ dialog }, out) => { global.__dlg = []; dialog.showSaveDialog = async (w, o) => { global.__dlg.push((o || w).defaultPath); return { canceled: false, filePath: out }; }; }, out);
  await win.click('#b-export'); await win.waitForTimeout(200); await win.click('#x-pdf'); await win.waitForTimeout(1500);
  const dlg = await app.evaluate(() => global.__dlg);
  const okPdf = fs.existsSync(out) && fs.readFileSync(out).slice(0, 5).toString() === '%PDF-';
  check('Exportar PDF abre «Guardar» del sistema y guarda el archivo', okPdf && dlg.length && dlg[0].endsWith('.pdf'), { dlg, exists: fs.existsSync(out) });
  let t = await ev("document.querySelector('#toast').textContent");
  check('aviso con el nombre del archivo guardado', t.includes('guardado') && t.includes('escritorio-prueba.pdf'), t);
  await app.evaluate(({ dialog }) => { dialog.showSaveDialog = async () => ({ canceled: true }); });
  await ev("document.querySelector('#toast').hidden = true");
  await win.click('#b-export'); await win.waitForTimeout(200); await win.click('#x-json'); await win.waitForTimeout(800);
  t = await ev("(() => { const t = document.querySelector('#toast'); return t.hidden ? '' : t.textContent; })()");
  check('si se cancela, no dice que se ha guardado', !t.includes('guardado'), t);
  // ---------- 4. Dictado: el del sistema ----------
  await ev(`(() => { const d = ${U}.doc; d.els.push({type:'text', id:'T1', x:40, y:40, s:'Hola', size:3.5, b:false, rot:0}); ${U}.redraw(); ${U}.edOpen('text', 'T1'); })()`); await win.waitForTimeout(300);
  await win.click('#banner [data-tx="mic"]'); await win.waitForTimeout(300);
  t = await ev("document.querySelector('#toast').textContent");
  check('«Dictar» explica el dictado del sistema y sigue escribiendo', t.includes('Para dictar') && await ev("document.activeElement.id") === 'ied', t);
  await win.click('#b-txtcfg'); await win.waitForTimeout(250);
  check('la letra dice Ctrl en vez de ⌘', (await ev("document.querySelector('#txtcfg [data-tx=\"b\"]').title")).includes('Ctrl+B') && await ev("document.activeElement.id") === 'ied');
  await win.click('#txtcfg [data-tx="cfgx"]'); await win.waitForTimeout(150);
  await ev(`${U}.edClose(true)`); await win.waitForTimeout(600);
  // ---------- 3. Enlaces y navegación ----------
  await app.evaluate(({ shell }) => { global.__ext = []; shell.openExternal = async u => { global.__ext.push(u); }; });
  const n0 = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length);
  await ev("window.open('https://www.boe.es/', '_blank')"); await win.waitForTimeout(400);
  await ev("(() => { const a = document.createElement('a'); a.href = 'https://www.boe.es/eli'; document.body.appendChild(a); a.click(); a.remove(); })()"); await win.waitForTimeout(800);
  const ext = await app.evaluate(() => global.__ext), n1 = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length);
  check('los enlaces de internet se abren en el navegador, no dentro de la app', JSON.stringify(ext) === '["https://www.boe.es/","https://www.boe.es/eli"]' && n1 === n0 && win.url() === 'app://unifilar/index.html', { ext, n0, n1, url: win.url() });
  const r403 = await ev("fetch('app://unifilar/%2e%2e/%2e%2e/%2e%2e/etc/passwd').then(r => r.status).catch(e => 'err')");
  check('no deja leer archivos de fuera de la app', [403, 404, 'err'].includes(r403), r403);
  check('lee sus propios archivos (reglamento)', await ev("fetch('./reglamento.json').then(r => r.ok)"));
  // Ayuda → Manual (solo en el Mac hay menú; aquí se abre la ventana igual que desde el menú)
  check('sin errores', !errs.length, errs.slice(0, 3));
  // ---------- 5. Se guarda al cerrar ----------
  await app.close();
  ({ app, win, errs } = await launch('/tmp/ud1', { UNIFILAR_NO_UPDATE: '1' }));
  let els = await win.evaluate(`${U}.doc.els.map(e => e.id).sort()`);
  check('al volver a abrir, el esquema sigue ahí', els.includes('T1') && els.includes('Q1'), els);
  await app.close();
  // ---------- 6. Versión nueva desde «GitHub» ----------
  const rem = '/tmp/remota/unifilar'; fs.rmSync('/tmp/remota', { recursive: true, force: true }); fs.mkdirSync(rem, { recursive: true });
  fs.writeFileSync(rem + '/index.html', fs.readFileSync(WEB + '/index.html', 'utf8').replace('</html>', '<!-- VERSION-REMOTA-PRUEBA --></html>'));
  fs.copyFileSync(WEB + '/reglamento.json', rem + '/reglamento.json');
  const srv = spawn('python3', ['-m', 'http.server', '8767'], { cwd: '/tmp/remota', stdio: 'ignore' });
  await sleep(1000);
  try {
    ({ app, win, errs } = await launch('/tmp/ud1', { UNIFILAR_REMOTE: 'http://localhost:8767/unifilar/' }));
    await win.waitForTimeout(7000);
    const got = fs.existsSync('/tmp/ud1/web/index.html') && fs.readFileSync('/tmp/ud1/web/index.html', 'utf8').includes('VERSION-REMOTA-PRUEBA');
    t = await win.evaluate("document.querySelector('#toast').textContent");
    check('con conexión: descarga la versión nueva y avisa', got && t.includes('versión nueva'), { got, t });
    check('mientras está abierta, no cambia nada de golpe', await win.evaluate('!!window.__unifilar') && win.url() === 'app://unifilar/index.html');
    await app.close();
    ({ app, win, errs } = await launch('/tmp/ud1', { UNIFILAR_REMOTE: 'http://localhost:8767/unifilar/' }));
    const src = await win.evaluate("fetch('app://unifilar/index.html').then(r => r.text()).then(t => t.includes('VERSION-REMOTA-PRUEBA'))");
    els = await win.evaluate(`${U}.doc.els.map(e => e.id).sort()`);
    check('al volver a abrirla usa la versión nueva y conserva los esquemas', src && els.includes('T1'), { src, els });
    await win.waitForTimeout(5500);
    t = await win.evaluate("(() => { const t = document.querySelector('#toast'); return t.hidden ? '' : t.textContent; })()");
    check('si ya la tiene, no vuelve a avisar', !t.includes('versión nueva'), t);
    await app.close();
    fs.writeFileSync(rem + '/index.html', '<html>roto</html>');
    ({ app, win, errs } = await launch('/tmp/ud2', { UNIFILAR_REMOTE: 'http://localhost:8767/unifilar/' }));
    await win.waitForTimeout(6000);
    check('una versión rota de GitHub no se instala', !fs.existsSync('/tmp/ud2/web/index.html') && await win.evaluate('!!window.__unifilar'));
    await app.close();
  } finally { srv.kill(); }
  ({ app, win, errs } = await launch('/tmp/ud2', { UNIFILAR_REMOTE: 'http://localhost:9/unifilar/' }));
  await win.waitForTimeout(5500);
  check('sin conexión arranca normal y sin errores', await win.evaluate('!!window.__unifilar') && !errs.length, errs.slice(0, 2));
  await app.close();
  console.log(OK.length, 'bien,', BAD.length, 'mal');
})().catch(e => { console.error('ERROR', e); process.exit(1); });
