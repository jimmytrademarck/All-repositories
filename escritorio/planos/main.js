'use strict';
/* Planos CAD · app de escritorio para Mac y Windows.
   Lleva dentro la misma app que se usa en el iPad (carpeta «web») y funciona sin internet. Cuando hay conexión,
   mira si en GitHub hay una versión más nueva de la app y la deja lista para la próxima vez que se abra.
   Hecha igual que la de «Esquemas unifilares» (escritorio/unifilar). */
const { app, BrowserWindow, Menu, protocol, net, shell, dialog, ipcMain, session } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const NAME = 'Planos CAD';
const ORIGIN = 'app://planos';
const REMOTE = process.env.PLANOS_REMOTE || 'https://jimmytrademarck.github.io/All-repositories/planos/';
const UPDATE_FILES = ['manual.pdf', 'manual-mac.pdf', 'manual-windows.pdf', 'manifest.webmanifest'];

app.setName(NAME);
if (process.env.PLANOS_USERDATA) app.setPath('userData', process.env.PLANOS_USERDATA);

/* Una sola app abierta: si se vuelve a abrir, se trae al frente la ventana que ya hay. */
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) { app.quit(); }
else {
  app.on('second-instance', () => {
    const w = BrowserWindow.getAllWindows()[0];
    if (w) { if (w.isMinimized()) w.restore(); w.focus(); }
  });
}

/* La app se sirve desde app://planos: así sus planos se guardan siempre en el mismo sitio del ordenador. */
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);

const BUNDLED = path.join(__dirname, 'web');
const updDir = () => path.join(app.getPath('userData'), 'web');
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const readStamp = dir => { try { const v = JSON.parse(fs.readFileSync(path.join(dir, 'version.json'), 'utf8')); return v && typeof v.t === 'number' ? v : null; } catch (e) { return null; } };
const goodIndex = buf => !!buf && buf.length > 200000 && buf.includes('window.__planos') && buf.includes('planosNative') && buf.includes('</html>');

/* Qué copia de la app se usa: la que viene con la instalación o la descargada después, la más nueva. */
let webDir = BUNDLED;
function pickWebDir() {
  const b = readStamp(BUNDLED) || { t: 0 }, u = readStamp(updDir());
  try {
    if (u && u.t > b.t && goodIndex(fs.readFileSync(path.join(updDir(), 'index.html')))) return updDir();
  } catch (e) {}
  return BUNDLED;
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.pdf': 'application/pdf', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.css': 'text/css; charset=utf-8', '.ico': 'image/x-icon' };
async function serve(req) {
  let rel;
  try { rel = decodeURIComponent(new URL(req.url).pathname); } catch (e) { return new Response('Ruta no válida', { status: 400 }); }
  if (!rel || rel === '/') rel = '/index.html';
  for (const dir of webDir === BUNDLED ? [BUNDLED] : [webDir, BUNDLED]) {
    const file = path.normalize(path.join(dir, rel));
    if (file !== dir && !file.startsWith(dir + path.sep)) return new Response('No permitido', { status: 403 });
    try {
      const data = await fs.promises.readFile(file);
      return new Response(data, { headers: { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-cache' } });
    } catch (e) { /* se prueba en la otra copia */ }
  }
  return new Response('No encontrado', { status: 404 });
}

/* ---------- Guardar archivos con la ventana del sistema ---------- */
let lastDir = null;
const FILTERS = { pdf: 'Documento PDF', png: 'Imagen PNG', svg: 'Imagen SVG', dxf: 'Plano DXF', planocad: 'Plano o copia de Planos CAD', json: 'Archivo JSON', csv: 'Tabla CSV' };
ipcMain.handle('planos:save', async (ev, name, data) => {
  const win = BrowserWindow.fromWebContents(ev.sender);
  const safe = String(name || 'plano').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').trim().slice(0, 150) || 'plano';
  if (!(data instanceof Uint8Array) || data.length > 1024 * 1024 * 1024) return { error: 'datos' };
  const ext = path.extname(safe).slice(1).toLowerCase();
  const opts = { defaultPath: path.join(lastDir || app.getPath('documents'), safe), filters: ext ? [{ name: FILTERS[ext] || ext.toUpperCase(), extensions: [ext] }, { name: 'Todos los archivos', extensions: ['*'] }] : [] };
  const r = win ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts);
  if (r.canceled || !r.filePath) return { cancelled: true };
  await fs.promises.writeFile(r.filePath, Buffer.from(data.buffer, data.byteOffset, data.byteLength));
  lastDir = path.dirname(r.filePath);
  return { ok: true, name: path.basename(r.filePath) };
});

/* ---------- Ventanas ---------- */
const MANUAL = () => (process.platform === 'darwin' ? 'manual-mac.pdf' : 'manual-windows.pdf');
function openManual() {
  const w = new BrowserWindow({ width: 980, height: 860, title: 'Manual · ' + NAME, autoHideMenuBar: true, webPreferences: { sandbox: true, contextIsolation: true, plugins: true } });
  w.loadURL(ORIGIN + '/' + MANUAL());
}
function guard(contents) {
  contents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(ORIGIN + '/') || url.startsWith('blob:' + ORIGIN)) {
      return { action: 'allow', overrideBrowserWindowOptions: { width: 980, height: 860, autoHideMenuBar: true, webPreferences: { sandbox: true, contextIsolation: true, plugins: true } } };
    }
    if (/^(https?|mailto):/i.test(url)) shell.openExternal(url).catch(() => {});
    return { action: 'deny' };
  });
  /* La ventana de la app no se va nunca a otra página (por ejemplo, al soltar un archivo fuera de su sitio). */
  contents.on('will-navigate', (e, url) => {
    if (url.startsWith(ORIGIN + '/')) return;
    e.preventDefault();
    if (/^https?:/i.test(url)) shell.openExternal(url).catch(() => {});
  });
}
let mainWin = null;
function createWindow() {
  const win = new BrowserWindow({
    width: 1440, height: 920, minWidth: 960, minHeight: 640, title: NAME, show: false, backgroundColor: '#E8EBE5',
    icon: process.platform === 'win32' ? path.join(__dirname, 'build', 'icon-win.png') : undefined,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, spellcheck: false, plugins: true }
  });
  mainWin = win;
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.on('page-title-updated', e => e.preventDefault());
  win.on('closed', () => { if (mainWin === win) mainWin = null; });
  win.loadURL(ORIGIN + '/index.html');
  if (SMOKE) smokeTest(win);
  else win.webContents.once('did-finish-load', () => { setTimeout(() => checkUpdate(win), 4000); });
  return win;
}

/* ---------- Prueba de la app ya instalada (la usa la compilación en un Mac y un PC de verdad) ----------
   Con PLANOS_SMOKE=<archivo>, la app se abre, comprueba que funciona lo principal, escribe el resultado en ese
   archivo y se cierra: 0 si todo está bien. No mira versiones nuevas ni toca internet. */
const SMOKE = process.env.PLANOS_SMOKE || '';
function smokeTest(win) {
  const done = (code, res) => { try { fs.writeFileSync(SMOKE, JSON.stringify(Object.assign({ codigo: code, sistema: process.platform, arquitectura: process.arch, version: app.getVersion() }, res || {}))); } catch (e) {} app.exit(code); };
  const timer = setTimeout(() => done(3, { error: 'no ha terminado en 90 s' }), 90000);
  win.webContents.once('did-fail-load', (e, c, d) => { clearTimeout(timer); done(4, { error: 'no carga: ' + d }); });
  win.webContents.once('did-finish-load', async () => {
    try {
      /* espera a que la app haya abierto su plano (la primera vez, el de ejemplo) */
      const r = JSON.parse(await win.webContents.executeJavaScript(`(async () => {
        const wait = ms => new Promise(ok => setTimeout(ok, ms));
        for (let i = 0; i < 100 && !(window.__planos && window.__planos.doc); i++) await wait(100);
        await wait(800);
        const P = window.__planos, d = P.doc, r = {};
        r.nativo = !!(window.planosNative && typeof window.planosNative.saveFile === 'function' && P.NATIVE);
        r.inicio = ['#h-new', '#h-demo', '#h-import', '#h-backup', '#h-trash', '#h-manual'].filter(s => !!document.querySelector(s)).length;
        r.manual = !document.querySelector('#h-manual').hidden;
        r.dedo = document.querySelector('#st-touch').hidden;
        const nota = (document.querySelector('#home .note') || {}).textContent || '';
        r.aviso = nota.includes('copia de seguridad') && !nota.includes('borras el icono');
        r.objetos = d.ents.length;
        r.circuitos = d.ents.filter(e => e.circ).length;
        r.guardado = !!(await P.DB.put('docs', d)) && !!(await P.DB.get('docs', d.id));
        const R = P.paperPrims(true); r.pdf = P.pdfOf([R.prims], R.W, R.H, {title: d.name}).size; P.setPal(false);
        r.dxf = P.dxfBytes().length;
        r.medicion = P.takeoff().length;
        const old = d.prices['sym:enchufe']; d.prices['sym:enchufe'] = {m: 3.5, o: 12};
        const q = await P.quoteBlob(); r.presupuesto = q ? q.blob.size : 0;
        if (old === undefined) delete d.prices['sym:enchufe']; else d.prices['sym:enchufe'] = old;
        r.copia = (await P.backupBlob()).size;
        await P.Mirror.doc(d, true); r.espejo = P.Mirror.ok;
        r.ok = r.nativo && r.inicio === 6 && r.manual && r.dedo && r.aviso && r.objetos > 50 && r.circuitos > 20 && r.guardado
          && r.pdf > 20000 && r.dxf > 20000 && r.medicion > 10 && r.presupuesto > 5000 && r.copia > 10000;
        return JSON.stringify(r);
      })()`));
      clearTimeout(timer); done(r.ok ? 0 : 1, r);
    } catch (e) { clearTimeout(timer); done(2, { error: String(e && e.message || e) }); }
  });
}

/* ---------- Versión nueva de la app ----------
   Con conexión, se compara con la app publicada en GitHub. Si hay una más nueva, se descarga entera, se comprueba
   y se deja lista para la próxima vez que se abra. Sin conexión, o si algo falla, se sigue con la de siempre. */
async function fetchBuf(url) {
  const r = await net.fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return { buf: Buffer.from(await r.arrayBuffer()), lm: Date.parse(r.headers.get('last-modified') || '') || 0 };
}
let checking = false;
async function checkUpdate(win) {
  if (checking || process.env.PLANOS_NO_UPDATE || SMOKE) return;
  checking = true;
  try {
    if (!net.isOnline()) return;
    const { buf, lm } = await fetchBuf(REMOTE + 'index.html');
    if (!goodIndex(buf)) return;
    let cur = null;
    try { cur = await fs.promises.readFile(path.join(webDir, 'index.html')); } catch (e) {}
    if (cur && sha(cur) === sha(buf)) return;
    const curT = (readStamp(webDir) || { t: 0 }).t;
    const t = lm || Date.now();
    if (t <= curT) return; /* lo instalado es más nuevo que lo publicado */
    const tmp = updDir() + '-nueva';
    await fs.promises.rm(tmp, { recursive: true, force: true });
    await fs.promises.mkdir(tmp, { recursive: true });
    await fs.promises.writeFile(path.join(tmp, 'index.html'), buf);
    for (const f of UPDATE_FILES) {
      try { const r = await fetchBuf(REMOTE + f); if (r.buf.length) await fs.promises.writeFile(path.join(tmp, f), r.buf); } catch (e) { /* se usa la de la instalación */ }
    }
    await fs.promises.writeFile(path.join(tmp, 'version.json'), JSON.stringify({ t, sha: sha(buf) }));
    const old = updDir() + '-vieja';
    await fs.promises.rm(old, { recursive: true, force: true });
    try { await fs.promises.rename(updDir(), old); } catch (e) {}
    await fs.promises.rename(tmp, updDir());
    await fs.promises.rm(old, { recursive: true, force: true }).catch(() => {});
    if (webDir === updDir() || webDir === old) webDir = updDir();
    if (win && !win.isDestroyed()) {
      win.webContents.executeJavaScript(`window.__planosNote && window.__planosNote(${JSON.stringify('Hay una versión nueva de la app: se usará la próxima vez que la abras.')})`).catch(() => {});
    }
  } catch (e) {
    /* sin conexión o GitHub no responde: no pasa nada */
  } finally { checking = false; }
}

/* ---------- Menú ---------- */
function buildMenu() {
  if (process.platform !== 'darwin') { Menu.setApplicationMenu(null); return; }
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: NAME, submenu: [{ role: 'about', label: 'Acerca de ' + NAME }, { type: 'separator' }, { role: 'hide', label: 'Ocultar ' + NAME }, { role: 'hideOthers', label: 'Ocultar otros' }, { role: 'unhide', label: 'Mostrar todo' }, { type: 'separator' }, { role: 'quit', label: 'Salir de ' + NAME }] },
    { label: 'Edición', submenu: [{ role: 'undo', label: 'Deshacer' }, { role: 'redo', label: 'Rehacer' }, { type: 'separator' }, { role: 'cut', label: 'Cortar' }, { role: 'copy', label: 'Copiar' }, { role: 'paste', label: 'Pegar' }, { role: 'selectAll', label: 'Seleccionar todo' }] },
    { label: 'Visualización', submenu: [{ role: 'togglefullscreen', label: 'Pantalla completa' }] },
    { label: 'Ventana', role: 'window', submenu: [{ role: 'minimize', label: 'Minimizar' }, { role: 'zoom', label: 'Zoom' }, { type: 'separator' }, { role: 'front', label: 'Traer todo al frente' }] },
    { label: 'Ayuda', role: 'help', submenu: [{ label: 'Manual de uso', click: () => openManual() }] }
  ]));
}

app.whenReady().then(() => {
  if (!gotLock) return;
  webDir = pickWebDir();
  protocol.handle('app', serve);
  /* Permisos: solo copiar y pegar, pantalla completa y guardar los planos sin que se borren.
     Nada de micrófono, cámara ni ubicación. */
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(['clipboard-sanitized-write', 'clipboard-read', 'fullscreen', 'persistent-storage'].includes(perm)));
  app.on('web-contents-created', (e, contents) => guard(contents));
  if (process.platform === 'darwin') app.setAboutPanelOptions({ applicationName: NAME, applicationVersion: app.getVersion() });
  buildMenu();
  createWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
