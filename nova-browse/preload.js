import { contextBridge, ipcRenderer, clipboard, nativeImage } from 'electron';
import QRCode from 'qrcode';

async function generateQrPng(text) {
  const dataUrl = await QRCode.toDataURL(text, { margin: 1, scale: 6 });
  return dataUrl;
}

const api = {
  app: () => ipcRenderer.invoke('app:getInfo'),
  themeToggle: () => ipcRenderer.invoke('theme:toggle'),

  shortcuts: {
    get: () => ipcRenderer.invoke('shortcuts:get'),
    set: (data) => ipcRenderer.invoke('shortcuts:set', data),
  },

  sessions: {
    save: (name, tabs) => ipcRenderer.invoke('session:save', { name, tabs }),
    list: () => ipcRenderer.invoke('session:list'),
    restore: (name) => ipcRenderer.invoke('session:restore', name),
  },

  dialogs: {
    openFile: () => ipcRenderer.invoke('dialog:openFile'),
  },

  downloads: {
    openFolder: () => ipcRenderer.invoke('downloads:openFolder'),
    saveAs: (tempPath, name) => ipcRenderer.invoke('downloads:saveAs', tempPath, name),
    onStarted: (cb) => ipcRenderer.on('download:started', (_e, d) => cb(d)),
    onProgress: (cb) => ipcRenderer.on('download:progress', (_e, d) => cb(d)),
    onDone: (cb) => ipcRenderer.on('download:done', (_e, d) => cb(d)),
    onPreview: (cb) => ipcRenderer.on('download:preview', (_e, d) => cb(d)),
  },

  clipboard: {
    readText: () => clipboard.readText(),
    writeText: (t) => clipboard.writeText(t),
    writeImageFromDataUrl: async (dataUrl) => {
      const img = nativeImage.createFromDataURL(dataUrl);
      clipboard.writeImage(img);
    }
  },

  tools: {
    qrForText: (text) => generateQrPng(text),
  },

  webview: {
    capture: (webContentsId) => ipcRenderer.invoke('webview:capture', webContentsId),
    printToPDF: (webContentsId, options) => ipcRenderer.invoke('webview:printToPDF', webContentsId, options),
  },

  privacy: {
    onBlocked: (cb) => ipcRenderer.on('privacy:blocked', (_e, d) => cb(d)),
  },

  pinned: {
    list: () => ipcRenderer.invoke('pinned:list'),
    pin: (url, title) => ipcRenderer.invoke('pinned:pin', { url, title }),
    unpin: (id) => ipcRenderer.invoke('pinned:unpin', id),
    open: (id) => ipcRenderer.invoke('pinned:open', id),
  }
};

contextBridge.exposeInMainWorld('nova', api);
