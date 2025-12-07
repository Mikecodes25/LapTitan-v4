// electron/main.js

const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { autoUpdater } = require('electron-updater');

let mainWindow = null;
let overlayWindow = null;

const isDev = !app.isPackaged;

// --------- Create windows ---------

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 800,
    minWidth: 1100,
    minHeight: 650,
    backgroundColor: '#050509',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173/');
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createOverlayWindow() {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.focus();
    return;
  }

  overlayWindow = new BrowserWindow({
    width: 420,
    height: 110,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: false,
    skipTaskbar: true,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev) {
    // Same URL as main, React switches to overlay mode via electronAPI.isOverlay
    overlayWindow.loadURL('http://localhost:5173/');
  } else {
    overlayWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  overlayWindow.on('closed', () => {
    overlayWindow = null;
  });
}

// --------- Auto-update wiring ---------

function setupAutoUpdater() {
  if (isDev) {
    console.log('[Updater] Skipping auto-update in dev mode.');
    return;
  }

  autoUpdater.autoDownload = true;

  autoUpdater.on('checking-for-update', () => {
    console.log('[Updater] Checking for update…');
  });

  autoUpdater.on('update-available', (info) => {
    console.log('[Updater] Update available:', info.version);
    mainWindow?.webContents.send('update-available', info);
  });

  autoUpdater.on('update-not-available', (info) => {
    console.log('[Updater] No update available.');
    mainWindow?.webContents.send('update-not-available', info);
  });

  autoUpdater.on('download-progress', (progress) => {
    mainWindow?.webContents.send('update-download-progress', progress);
  });

  autoUpdater.on('update-downloaded', (info) => {
    console.log('[Updater] Update downloaded. Will install on quit.');
    mainWindow?.webContents.send('update-downloaded', info);
    // Optional: install immediately instead of on quit:
    // autoUpdater.quitAndInstall();
  });

  autoUpdater.on('error', (err) => {
    console.error('[Updater] Error:', err);
    mainWindow?.webContents.send('update-error', err?.toString?.() || String(err));
  });

  // Initial check
  autoUpdater.checkForUpdatesAndNotify();
}

// --------- IPC handlers ----------

ipcMain.handle('open-overlay', () => {
  createOverlayWindow();
});

ipcMain.handle('close-overlay', () => {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.close();
  }
});

ipcMain.handle('window-minimize', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.minimize();
  }
});

ipcMain.handle('window-maximize', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  }
});

ipcMain.handle('window-close', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.close();
  }
});

// let renderer know if this window is overlay mode
ipcMain.handle('is-overlay-window', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  return win === overlayWindow;
});

// --------- App lifecycle ----------

app.whenReady().then(() => {
  createMainWindow();
  setupAutoUpdater();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
