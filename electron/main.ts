import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import * as fs from 'fs';
import * as path from 'path';

let mainWindow: BrowserWindow | null = null;

function getSavesDir(): string {
  const dir = path.join(app.getPath('userData'), 'saves');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1120,
    minHeight: 720,
    title: 'InazuManager',
    backgroundColor: '#020617',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';
  const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production';

  if (isDev) {
    mainWindow.loadURL(devUrl).catch(() => {
      mainWindow?.loadFile(path.join(__dirname, '../dist/index.html'));
    });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Native IPC handlers for saves and JSON database export/import
ipcMain.handle('iefm:save-state', async (_event, slotName: string, data: string) => {
  const safeName = slotName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filePath = path.join(getSavesDir(), `${safeName}.json`);
  fs.writeFileSync(filePath, data, 'utf-8');
  return { ok: true, path: filePath };
});

ipcMain.handle('iefm:load-state', async (_event, slotName: string) => {
  const safeName = slotName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filePath = path.join(getSavesDir(), `${safeName}.json`);
  if (!fs.existsSync(filePath)) {
    return { ok: false, data: null };
  }
  const data = fs.readFileSync(filePath, 'utf-8');
  return { ok: true, data };
});

ipcMain.handle('iefm:list-saves', async () => {
  const dir = getSavesDir();
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'master_database.json');
  const slots: Array<{ slotId: string; raw: string; mtimeMs: number }> = [];
  for (const file of files) {
    try {
      const full = path.join(dir, file);
      const stat = fs.statSync(full);
      const raw = fs.readFileSync(full, 'utf-8');
      slots.push({ slotId: file.replace(/\.json$/, ''), raw, mtimeMs: stat.mtimeMs });
    } catch {
      // skip corrupted file
    }
  }
  return { ok: true, slots };
});

ipcMain.handle('iefm:delete-save', async (_event, slotName: string) => {
  const safeName = slotName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filePath = path.join(getSavesDir(), `${safeName}.json`);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
  return { ok: true };
});

ipcMain.handle('iefm:export-json', async (_event, defaultFilename: string, content: string) => {
  if (!mainWindow) return { canceled: true };
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Exportar Base de Datos / Partida',
    defaultPath: defaultFilename,
    filters: [{ name: 'JSON Database', extensions: ['json'] }],
  });
  if (result.canceled || !result.filePath) {
    return { canceled: true };
  }
  fs.writeFileSync(result.filePath, content, 'utf-8');
  return { canceled: false, filePath: result.filePath };
});

ipcMain.handle('iefm:import-json', async () => {
  if (!mainWindow) return { canceled: true };
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Importar Base de Datos / Partida',
    filters: [{ name: 'JSON Database', extensions: ['json'] }],
    properties: ['openFile'],
  });
  if (result.canceled || result.filePaths.length === 0) {
    return { canceled: true };
  }
  const content = fs.readFileSync(result.filePaths[0], 'utf-8');
  return { canceled: false, content, filePath: result.filePaths[0] };
});
