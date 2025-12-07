// electron/preload.js

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  openOverlay: () => ipcRenderer.invoke('open-overlay'),
  closeOverlay: () => ipcRenderer.invoke('close-overlay'),
  windowMinimize: () => ipcRenderer.invoke('window-minimize'),
  windowMaximize: () => ipcRenderer.invoke('window-maximize'),
  windowClose: () => ipcRenderer.invoke('window-close'),
  isOverlay: ipcRenderer.invoke('is-overlay-window'),

  // Optional: listen for update events if you want to show progress in the UI later
  onUpdateAvailable: (cb) =>
    ipcRenderer.on('update-available', (_e, info) => cb(info)),
  onUpdateDownloaded: (cb) =>
    ipcRenderer.on('update-downloaded', (_e, info) => cb(info)),
  onUpdateError: (cb) =>
    ipcRenderer.on('update-error', (_e, err) => cb(err)),
});
