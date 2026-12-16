const { app, BrowserWindow, shell, ipcMain } = require('electron');
const path = require('path');
const { createSyncServer } = require('./sync-server');

let win = null;

/* ---------- sincronizzazione: il server gira qui, i dati stanno nell'interfaccia ---------- */
const pending = new Map();
let rid = 0;

function askRenderer(op, args) {
  return new Promise((resolve, reject) => {
    if (!win || win.isDestroyed()) return reject(new Error('Finestra chiusa'));
    const id = ++rid;
    const t = setTimeout(() => { pending.delete(id); reject(new Error('Timeout')); }, 120000);
    pending.set(id, { resolve, reject, t });
    win.webContents.send('sync:req', { rid: id, op, args });
  });
}

ipcMain.on('sync:res', (_e, { rid: id, ok, data, error }) => {
  const p = pending.get(id);
  if (!p) return;
  pending.delete(id);
  clearTimeout(p.t);
  ok ? p.resolve(data) : p.reject(new Error(error));
});

const sync = createSyncServer(askRenderer, ev => {
  if (win && !win.isDestroyed()) win.webContents.send('sync:event', ev);
});
ipcMain.handle('sync:start', () => sync.start());
ipcMain.handle('sync:stop', () => sync.stop());
ipcMain.handle('sync:info', () => sync.info());

/* ---------- finestra ---------- */
function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 720,
    minHeight: 560,
    backgroundColor: '#121110',
    title: 'Gaku 額',
    icon: path.join(__dirname, '..', 'www', 'img', 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  win.removeMenu();
  win.loadFile(path.join(__dirname, '..', 'www', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
  win.on('closed', () => { win = null; sync.stop(); });
}

// Una sola istanza (evita due finestre sullo stesso archivio)
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });
  app.whenReady().then(createWindow);
  app.on('window-all-closed', () => { sync.stop(); app.quit(); });
}
