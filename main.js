const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');

const DATA_DIR = () => path.join(app.getPath('userData'), 'profiles');
const WORLDS_FILE = () => path.join(__dirname, 'data', 'worlds.json');
const WORLDS_DIR = () => path.join(__dirname, 'data', 'worlds');

let profiles = new Map(); // slug -> {profile: {...}, data: {quests...}}
let worldsIndex = [];

function loadWorlds() {
  worldsIndex = JSON.parse(fs.readFileSync(WORLDS_FILE(), 'utf8'));
}

function loadWorldData(slug) {
  const file = path.join(WORLDS_DIR(), `${slug}.json`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

// The app used to be called Spiral Tracker; bring its profiles along on first launch.
function importOldProfiles() {
  const old = path.join(app.getPath('appData'), 'spiral-tracker', 'profiles');
  if (!fs.existsSync(DATA_DIR()) && fs.existsSync(old)) fs.cpSync(old, DATA_DIR(), { recursive: true });
}

function listProfiles() {
  const dir = DATA_DIR();
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''));
}

function loadProfile(slug) {
  const file = path.join(DATA_DIR(), `${slug}.json`);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function saveProfile(slug, profile) {
  fs.mkdirSync(DATA_DIR(), { recursive: true });
  const file = path.join(DATA_DIR(), `${slug}.json`);
  fs.writeFileSync(file, JSON.stringify(profile, null, 2));
}

function deleteProfile(slug) {
  const file = path.join(DATA_DIR(), `${slug}.json`);
  if (fs.existsSync(file)) fs.unlinkSync(file);
}

ipcMain.handle('worlds:index', () => {
  loadWorlds();
  return worldsIndex.map(({ slug, name, arc, kind, quests }) => ({ slug, name, arc, kind, quests }));
});

ipcMain.handle('worlds:data', (_e, slug) => {
  if (!/^[\w-]+$/.test(slug)) throw new Error('bad slug');
  return loadWorldData(slug);
});

ipcMain.handle('profiles:list', () => listProfiles());

ipcMain.handle('profiles:get', (_e, slug) => {
  if (!/^[\w-]+$/.test(slug)) throw new Error('bad slug');
  return loadProfile(slug);
});

ipcMain.handle('profiles:save', (_e, slug, profile) => {
  if (!/^[\w-]+$/.test(slug)) throw new Error('bad slug');
  saveProfile(slug, profile);
  return true;
});

ipcMain.handle('profiles:delete', (_e, slug) => {
  if (!/^[\w-]+$/.test(slug)) throw new Error('bad slug');
  deleteProfile(slug);
  return true;
});

ipcMain.handle('app:version', () => app.getVersion());

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 560,
    backgroundColor: '#0d1117',
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
}

app.whenReady().then(() => {
  importOldProfiles();
  loadWorlds();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
