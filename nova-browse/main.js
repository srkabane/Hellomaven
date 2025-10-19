import { app, BrowserWindow, ipcMain, session, dialog, nativeTheme, Menu, shell, webContents } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

// ESM __dirname support
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isDev = !app.isPackaged;

let mainWindow;

function getUserDataPath(sub = '') {
  return path.join(app.getPath('userData'), sub);
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function loadJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf-8')); } catch { return fallback; }
}

function saveJSON(file, data) {
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 980,
    minHeight: 600,
    title: 'NovaBrowse',
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#121212' : '#ffffff',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 12, y: 12 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webviewTag: true,
      spellcheck: false,
      partition: 'persist:nova',
      devTools: isDev
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  if (isDev) mainWindow.webContents.openDevTools({ mode: 'detach' });

  mainWindow.on('closed', () => { mainWindow = null; });
}

// Privacy defaults
function setupPrivacy(sessionObj) {
  // Block 3rd-party cookies
  sessionObj.setPermissionCheckHandler((webContents, permission, requestingOrigin, details) => {
    if (permission === 'cookies' && new URL(details?.embeddingOrigin || requestingOrigin).origin !== new URL(requestingOrigin).origin) {
      return false;
    }
    return true;
  });

  sessionObj.setPermissionRequestHandler((wc, permission, callback) => {
    const allowed = ['fullscreen', 'notifications'];
    callback(allowed.includes(permission));
  });

  sessionObj.webRequest.onHeadersReceived((details, callback) => {
    const csp = "default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob: https:; img-src * data: blob:; media-src * data: blob:; frame-src *; connect-src * data: blob:";
    const headers = { ...details.responseHeaders };
    headers['Content-Security-Policy'] = [csp];
    headers['Cross-Origin-Opener-Policy'] = ['same-origin'];
    headers['Cross-Origin-Embedder-Policy'] = ['require-corp'];
    callback({ responseHeaders: headers });
  });

  // Simple tracker blocklist example (domain substring)
  const blocklist = ['doubleclick.net','googlesyndication.com','adservice.google.com','facebook.net','pixel.wp.com'];
  sessionObj.webRequest.onBeforeRequest((details, callback) => {
    const url = details.url;
    if (blocklist.some(b => url.includes(b))) {
      // notify renderer for stats
      mainWindow?.webContents.send('privacy:blocked', { url });
      return callback({ cancel: true });
    }
    callback({ cancel: false });
  });
}

function registerDownloads(sessionObj) {
  sessionObj.on('will-download', (event, item) => {
    const filename = item.getFilename();
    const mime = item.getMimeType ? item.getMimeType() : '';
    const tempDir = getUserDataPath(path.join('Temp', 'downloads'));
    ensureDir(tempDir);
    const tempPath = path.join(tempDir, filename);
    item.setSavePath(tempPath);

    const id = `${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
    const previewable = /^(application\/pdf|image\/|text\/|application\/json|text\/csv)/.test(mime);
    mainWindow.webContents.send('download:started', { id, filename, totalBytes: item.getTotalBytes(), savePath: tempPath, mime, previewable });

    item.on('updated', (evt, state) => {
      mainWindow?.webContents.send('download:progress', {
        id,
        state,
        receivedBytes: item.getReceivedBytes(),
        totalBytes: item.getTotalBytes(),
        speed: item.getReceivedBytes() / Math.max(1, (item.getStartTime ? (Date.now()/1000 - item.getStartTime()) : 1))
      });
    });

    item.once('done', (evt, state) => {
      mainWindow?.webContents.send('download:done', { id, state, savePath: tempPath, mime });
      if (state === 'completed') {
        if (previewable) {
          mainWindow?.webContents.send('download:preview', { id, path: tempPath, mime, filename });
        } else {
          shell.showItemInFolder(tempPath);
        }
      }
    });
  });
}

function setupIPC() {
  const shortcutsFile = getUserDataPath('shortcuts.json');
  if (!fs.existsSync(shortcutsFile)) saveJSON(shortcutsFile, { 'Ctrl+N': 'newTab', 'Ctrl+W': 'closeTab', 'Ctrl+Shift+P': 'commandBar', 'Ctrl+D': 'toggleDarkMode' });

  ipcMain.handle('app:getInfo', () => ({ version: app.getVersion(), isDev }));

  ipcMain.handle('theme:toggle', () => {
    nativeTheme.themeSource = nativeTheme.shouldUseDarkColors ? 'light' : 'dark';
    return nativeTheme.shouldUseDarkColors;
  });

  ipcMain.handle('shortcuts:get', () => loadJSON(shortcutsFile, {}));
  ipcMain.handle('shortcuts:set', (e, data) => { saveJSON(shortcutsFile, data); return true; });

  ipcMain.handle('session:save', (e, payload) => {
    const file = getUserDataPath('sessions.json');
    const db = loadJSON(file, {});
    db[payload.name] = payload.tabs;
    saveJSON(file, db);
    return true;
  });
  ipcMain.handle('session:list', () => loadJSON(getUserDataPath('sessions.json'), {}));
  ipcMain.handle('session:restore', (e, name) => loadJSON(getUserDataPath('sessions.json'), {})[name] || []);

  ipcMain.handle('dialog:openFile', async () => {
    const res = await dialog.showOpenDialog(mainWindow, { properties: ['openFile'] });
    return res.canceled ? null : res.filePaths[0];
  });

  ipcMain.handle('downloads:openFolder', () => shell.openPath(app.getPath('downloads')));
  ipcMain.handle('downloads:openPath', (_e, p) => shell.openPath(p));
  ipcMain.handle('downloads:saveAs', async (_e, tempPath, suggestedName) => {
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: 'Save As',
      defaultPath: path.join(app.getPath('downloads'), suggestedName || path.basename(tempPath)),
    });
    if (canceled || !filePath) return null;
    fs.copyFileSync(tempPath, filePath);
    return filePath;
  });

  // Webview utilities
  ipcMain.handle('webview:capture', async (_e, wcId) => {
    const wc = webContents.fromId(Number(wcId));
    if (!wc) return null;
    const image = await wc.capturePage();
    return image.toDataURL();
  });

  ipcMain.handle('webview:printToPDF', async (_e, wcId, options = { printBackground: true }) => {
    const wc = webContents.fromId(Number(wcId));
    if (!wc) return null;
    const data = await wc.printToPDF(options);
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: 'Save PDF',
      defaultPath: path.join(app.getPath('downloads'), 'page.pdf'),
      filters: [{ name: 'PDF', extensions: ['pdf'] }]
    });
    if (canceled || !filePath) return null;
    fs.writeFileSync(filePath, data);
    return filePath;
  });

  // Pinned apps
  const pinnedFile = getUserDataPath('pinned.json');
  function readPinned(){ return loadJSON(pinnedFile, {}); }
  function writePinned(db){ saveJSON(pinnedFile, db); }

  ipcMain.handle('pinned:list', () => readPinned());
  ipcMain.handle('pinned:pin', (_e, { url, title }) => {
    const db = readPinned();
    const id = `${Date.now()}-${Math.random().toString(36).slice(2,6)}`;
    db[id] = { id, url, title, createdAt: Date.now() };
    writePinned(db);
    return id;
  });
  ipcMain.handle('pinned:unpin', (_e, id) => {
    const db = readPinned();
    delete db[id];
    writePinned(db);
    return true;
  });
  ipcMain.handle('pinned:open', (_e, id) => {
    const db = readPinned();
    const item = db[id];
    if (!item) return false;
    const win = new BrowserWindow({
      width: 1000,
      height: 700,
      title: item.title || 'Pinned App',
      autoHideMenuBar: true,
      webPreferences: {
        partition: 'persist:nova',
        contextIsolation: true,
        sandbox: true,
      }
    });
    win.loadURL(item.url);
    return true;
  });
}

app.whenReady().then(() => {
  setupPrivacy(session.fromPartition('persist:nova'));
  registerDownloads(session.fromPartition('persist:nova'));
  createWindow();
  setupIPC();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
