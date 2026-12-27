/* Fototeca for Windows: a window around the same page, local files, automatic updates from GitHub Releases. */
const { app, BrowserWindow, ipcMain, shell, protocol, net, nativeImage, dialog, Menu } = require('electron');
const path = require('path'), fs = require('fs'), fsp = fs.promises, os = require('os'), { pathToFileURL } = require('url');
const { autoUpdater } = require('electron-updater');
const cp = require('child_process');

protocol.registerSchemesAsPrivileged([{ scheme: 'fototeca', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();
let win = null;
const ROOT = path.join(__dirname, 'app');

function createWindow() {
  win = new BrowserWindow({
    width: 1400, height: 900, minWidth: 360, minHeight: 500, title: 'Fototeca', backgroundColor: '#111514', show: false, autoHideMenuBar: true,
    icon: path.join(__dirname, 'app', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => { win.maximize(); win.show() });
  /* only this page runs inside the window; links open in the browser */
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) shell.openExternal(url); return { action: 'deny' } });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('fototeca://')) { e.preventDefault(); if (/^https?:/i.test(url)) shell.openExternal(url) } });
  win.loadURL('fototeca://app/index.html');
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus() } });

app.whenReady().then(() => {
  protocol.handle('fototeca', req => {
    const u = new URL(req.url), rel = decodeURIComponent(u.pathname).replace(/^\/+/, ''), f = path.normalize(path.join(ROOT, rel));
    if (!f.startsWith(ROOT)) return new Response('no', { status: 403 });
    return net.fetch(pathToFileURL(f).toString());
  });
  createWindow();
  setupUpdates();
});
app.on('window-all-closed', () => app.quit());

/* ---------- file access for the page ---------- */
const ok = v => ({ v });
const fail = e => ({ err: (e && e.code ? e.code + ': ' : '') + (e && e.message ? e.message : String(e)), code: e && e.code });
const ops = {
  async readFile(p, enc) { return enc ? fsp.readFile(p, enc) : new Uint8Array(await fsp.readFile(p)) },
  async writeFile(p, d, enc) { await fsp.writeFile(p, typeof d === 'string' ? d : Buffer.from(d), enc || undefined) },
  async appendFile(p, d, enc) { await fsp.appendFile(p, typeof d === 'string' ? d : Buffer.from(d), enc || undefined) },
  async readdir(p) { return (await fsp.readdir(p, { withFileTypes: true })).map(e => ({ name: e.name, isFile: e.isFile(), isDirectory: e.isDirectory() })) },
  async stat(p) { const s = await fsp.stat(p); return { size: s.size, mtimeMs: s.mtimeMs, isFile: s.isFile(), isDirectory: s.isDirectory() } },
  async exists(p) { try { await fsp.access(p); return true } catch { return false } },
  async mkdir(p, o) { await fsp.mkdir(p, { recursive: true, ...(o || {}) }) },
  async rm(p, o) { await fsp.rm(p, { recursive: true, ...(o || {}) }) },
  async rename(a, b) { await fsp.rename(a, b) },
  async copyFile(a, b) { await fsp.copyFile(a, b) },
  async openPath(p) { const r = await shell.openPath(p); if (r) throw new Error(r) },
  async showItemInFolder(p) { shell.showItemInFolder(p) },
  async trashItem(p) { await shell.trashItem(p) },
  async openExternal(u) { if (/^https?:/i.test(u)) await shell.openExternal(u) },
  async platform() { return process.platform },
  async homedir() { return os.homedir() },
  async setIcon(u) { try { win.setIcon(nativeImage.createFromDataURL(u)) } catch {} },
  async version() { return app.getVersion() },
  async checkUpdates() { if (!app.isPackaged) return 'dev'; const r = await autoUpdater.checkForUpdates(); return r && r.updateInfo ? r.updateInfo.version : null }
};
/* ---------- PowerShell only: Windows reads a camera on the USB cable (MTP) for the page ---------- */
const PS = /^powershell(\.exe)?$/i, procs = new Map(); let procId = 0;
Object.assign(ops, {
  exec(cmd, o) {
    if (!/^powershell(\.exe)?\s/i.test(String(cmd))) throw new Error('EPERM: solo PowerShell');
    return new Promise(res => cp.exec(cmd, { windowsHide: true, timeout: (o && o.timeout) || 0, maxBuffer: 8 << 20, cwd: o && o.cwd }, (err, stdout, stderr) =>
      res({ stdout: String(stdout || ''), stderr: String(stderr || (err && !err.code ? err.message : '')), code: err ? (typeof err.code === 'number' ? err.code : 1) : 0, signal: err && err.signal || null, truncated: false })));
  },
  kill(id) { const c = procs.get(id); if (c) try { cp.exec('taskkill /pid ' + c.pid + ' /T /F', { windowsHide: true }) } catch {} }
});
function spawnFor(sender, prog, args) {
  if (!PS.test(String(prog))) throw new Error('EPERM: solo PowerShell');
  const id = ++procId, c = cp.spawn(prog, (args || []).map(String), { windowsHide: true });
  procs.set(id, c);
  const send = (...m) => { if (!sender.isDestroyed()) sender.send('ft-proc', id, ...m) };
  c.stdout.setEncoding('utf8'); c.stderr.setEncoding('utf8');
  c.stdout.on('data', d => send('stdout', d)); c.stderr.on('data', d => send('stderr', d));
  c.on('error', err => { procs.delete(id); send('error', err.message) });
  c.on('exit', (code, sig) => { procs.delete(id); send('exit', code, sig) });
  return id;
}
ipcMain.handle('ft', async (e, op, ...a) => {
  if (e.senderFrame.url && !e.senderFrame.url.startsWith('fototeca://')) return fail(new Error('non permesso'));
  if (op === 'spawn') { try { return ok(spawnFor(e.sender, ...a)) } catch (err) { return fail(err) } }
  const f = ops[op]; if (!f) return fail(new Error('operazione sconosciuta: ' + op));
  try { return ok(await f(...a)) } catch (err) { return fail(err) }
});

/* ---------- updates: GitHub Releases, downloaded in the background, installed on restart ---------- */
function setupUpdates() {
  if (!app.isPackaged) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-downloaded', async info => {
    const r = await dialog.showMessageBox(win, {
      type: 'info', title: 'Aggiornamento pronto', buttons: ['Riavvia adesso', 'Più tardi'], defaultId: 0, cancelId: 1,
      message: 'È pronta la nuova versione di Fototeca (' + info.version + ').',
      detail: 'Si installa riavviando Fototeca. Il tuo archivio, i nomi e le foto restano come sono. Se scegli "Più tardi" si installa alla prossima chiusura.'
    });
    if (r.response === 0) setImmediate(() => autoUpdater.quitAndInstall(false, true));
  });
  autoUpdater.on('error', () => {});
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  setTimeout(check, 30000);
  setInterval(check, 6 * 3600 * 1000);
}
