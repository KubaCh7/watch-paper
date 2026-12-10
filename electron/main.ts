import { app, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, shell, ShareMenu, type MenuItemConstructorOptions } from 'electron';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import JSZip from 'jszip';
import { normalizeLibrary, type LibraryFile } from '../shared/library';
import { THEME_PREFS, type ExportRequest, type ExportResult, type ImportedImage, type MenuCommand, type ThemePref, type ZipRequest } from '../shared/ipc';

const isMac = process.platform === 'darwin';
const devUrl = process.env.VITE_DEV_SERVER_URL;
const smokeTest = process.argv.includes('--smoke-test');
const shotArg = process.argv.find((a) => a.startsWith('--screenshot='));

// Software WebGL fallback for machines without a usable GPU (VMs, remote desktop, CI).
// Chromium calls it "unsafe" because SwiftShader's JIT is a risk with untrusted web content;
// this app only ever loads its own bundled page, so the fallback is acceptable here.
// On real hardware the GPU is used and this switch changes nothing.
app.commandLine.appendSwitch('enable-unsafe-swiftshader');

let win: BrowserWindow | null = null;
let lastExportDir: string | null = null;

const libraryPath = () => path.join(app.getPath('userData'), 'library.json');
const prefsPath = () => path.join(app.getPath('userData'), 'prefs.json');

// Appearance. The renderer owns the choice (localStorage); main mirrors it so the window
// opens in the right colours and the title bar, menus and dialogs match.
const GROUND = { light: '#f9fbfc', dark: '#0f1113' };
async function loadThemePref(): Promise<ThemePref> {
  try {
    const t = JSON.parse(await fs.readFile(prefsPath(), 'utf8')).theme;
    return THEME_PREFS.includes(t) ? t : 'system';
  } catch {
    return 'system';
  }
}
function applyTheme(pref: ThemePref) {
  nativeTheme.themeSource = pref;
  win?.setBackgroundColor(nativeTheme.shouldUseDarkColors ? GROUND.dark : GROUND.light);
}
ipcMain.on('theme:set', (_e, pref: unknown) => {
  if (typeof pref !== 'string' || !THEME_PREFS.includes(pref as ThemePref) || nativeTheme.themeSource === pref) return;
  applyTheme(pref as ThemePref);
  buildMenu();
  writeAtomic(prefsPath(), JSON.stringify({ theme: pref })).catch(() => {});
});
const imagesDir = () => path.join(app.getPath('userData'), 'images');

async function writeAtomic(file: string, data: string | Uint8Array) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, data);
  await fs.rename(tmp, file);
}

function send(cmd: MenuCommand) {
  win?.webContents.send('menu', cmd);
}

function buildMenu() {
  const template: MenuItemConstructorOptions[] = [
    ...(isMac ? [{ role: 'appMenu' as const }] : []),
    {
      label: 'File',
      submenu: [
        { label: 'New wallpaper', accelerator: 'CmdOrCtrl+N', click: () => send('new') },
        { label: 'Import image…', accelerator: 'CmdOrCtrl+I', click: () => send('import') },
        { type: 'separator' },
        { label: 'Export…', accelerator: 'CmdOrCtrl+E', click: () => send('export') },
        { label: 'Export all sizes as ZIP…', accelerator: 'CmdOrCtrl+Shift+E', click: () => send('export-zip') },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { label: 'Undo', accelerator: 'CmdOrCtrl+Z', click: () => send('undo') },
        { label: 'Redo', accelerator: 'CmdOrCtrl+Shift+Z', click: () => send('redo') },
        ...(!isMac ? [{ label: 'Redo', accelerator: 'Ctrl+Y', visible: false, click: () => send('redo') }] : []),
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
        { type: 'separator' },
        // Space is handled in the renderer so it never steals a space from a text field.
        { label: 'Shuffle (Space)', click: () => send('shuffle') },
      ],
    },
    {
      label: 'View',
      submenu: [
        ...(devUrl ? [{ role: 'reload' as const }, { role: 'toggleDevTools' as const }, { type: 'separator' as const }] : []),
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { type: 'separator' },
        {
          label: 'Appearance',
          submenu: (['system', 'light', 'dark'] as const).map((t) => ({
            label: t === 'system' ? 'Match system' : t === 'light' ? 'Light' : 'Dark',
            type: 'radio' as const,
            checked: nativeTheme.themeSource === t,
            click: () => send(`theme-${t}`),
          })),
        },
      ],
    },
    { role: 'windowMenu' },
    {
      role: 'help',
      submenu: [{ label: 'How to set it on your watch', click: () => send('howto') }],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 720,
    minHeight: 560,
    show: !smokeTest && !shotArg,
    backgroundColor: nativeTheme.shouldUseDarkColors ? GROUND.dark : GROUND.light,
    title: 'Watch Wallpaper Studio',
    ...(isMac ? { titleBarStyle: 'hiddenInset' as const, trafficLightPosition: { x: 16, y: 15 } } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  // No navigation away from the app, no new windows.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => {
    if (!devUrl || !url.startsWith(devUrl)) e.preventDefault();
  });

  if (devUrl) win.loadURL(devUrl);
  else win.loadFile(path.join(__dirname, '../dist/index.html'));

  if (smokeTest) runSmokeTest(win);
  if (shotArg) runScreenshot(win, shotArg.slice('--screenshot='.length));
  win.on('closed', () => (win = null));
}

/** CI check: the renderer must create a WebGL2 context and draw a non-black wallpaper. */
function runSmokeTest(w: BrowserWindow) {
  const fail = (msg: string) => {
    console.error(`SMOKE FAIL: ${msg}`);
    app.exit(1);
  };
  const timer = setTimeout(() => fail('timeout'), 60_000);
  w.webContents.once('did-finish-load', async () => {
    try {
      const result = await w.webContents.executeJavaScript(
        `new Promise((res) => { const t = Date.now(); const poll = () => {
          if (window.__studioSmoke) res(window.__studioSmoke());
          else if (Date.now() - t > 30000) res({ ok: false, error: 'app did not start' });
          else setTimeout(poll, 200); }; poll(); })`,
      );
      clearTimeout(timer);
      console.log(`SMOKE ${JSON.stringify(result)}`);
      if (result?.ok) app.exit(0);
      else fail(result?.error ?? 'unknown');
    } catch (e) {
      fail(String(e));
    }
  });
}

/** Dev aid: --screenshot=/path.png captures the window once the app has rendered. */
function runScreenshot(w: BrowserWindow, out: string) {
  w.webContents.once('did-finish-load', () => {
    setTimeout(async () => {
      const img = await w.webContents.capturePage();
      await fs.writeFile(out, img.toPNG());
      app.exit(0);
    }, 4000);
  });
}

// ---------- IPC ----------

ipcMain.handle('library:load', async (): Promise<LibraryFile> => {
  try {
    return normalizeLibrary(JSON.parse(await fs.readFile(libraryPath(), 'utf8')));
  } catch {
    return { v: 1, entries: [] };
  }
});

ipcMain.handle('library:save', async (_e, lib: unknown) => {
  await writeAtomic(libraryPath(), JSON.stringify(normalizeLibrary(lib), null, 2));
});

const IMAGE_EXT = ['png', 'jpg', 'jpeg', 'webp'];
const MAX_IMAGE = 40 * 1024 * 1024;
const mime = (ext: string) => (ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg');

ipcMain.handle('image:import', async (): Promise<ImportedImage | null> => {
  if (!win) return null;
  const res = await dialog.showOpenDialog(win, {
    title: 'Import image',
    properties: ['openFile'],
    filters: [{ name: 'Images', extensions: IMAGE_EXT }],
  });
  if (res.canceled || !res.filePaths[0]) return null;
  const src = res.filePaths[0];
  const ext = path.extname(src).slice(1).toLowerCase();
  if (!IMAGE_EXT.includes(ext)) throw new Error('Unsupported image type');
  const stat = await fs.stat(src);
  if (stat.size > MAX_IMAGE) throw new Error('Image is larger than 40 MB');
  const bytes = await fs.readFile(src);
  const id = `${randomUUID()}.${ext === 'jpeg' ? 'jpg' : ext}`;
  await fs.mkdir(imagesDir(), { recursive: true });
  await fs.writeFile(path.join(imagesDir(), id), bytes);
  return { id, name: path.basename(src, path.extname(src)), dataUrl: `data:${mime(ext)};base64,${bytes.toString('base64')}` };
});

ipcMain.handle('image:load', async (_e, id: unknown): Promise<string | null> => {
  if (typeof id !== 'string' || !/^[a-z0-9-]+\.(png|jpg|webp)$/i.test(id)) return null;
  try {
    const bytes = await fs.readFile(path.join(imagesDir(), id));
    return `data:${mime(path.extname(id).slice(1))};base64,${bytes.toString('base64')}`;
  } catch {
    return null;
  }
});

function defaultDir() {
  return lastExportDir ?? app.getPath('pictures');
}

function toHeic(pngPath: string, outPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    execFile('/usr/bin/sips', ['-s', 'format', 'heic', pngPath, '--out', outPath], (err) => (err ? reject(err) : resolve()));
  });
}

ipcMain.handle('export:file', async (_e, req: ExportRequest): Promise<ExportResult> => {
  if (!win) return { ok: false, canceled: true };
  const heic = req.format === 'heic' && isMac;
  const ext = heic ? 'heic' : 'png';
  const res = await dialog.showSaveDialog(win, {
    title: 'Export wallpaper',
    defaultPath: path.join(defaultDir(), req.defaultName),
    filters: [{ name: heic ? 'HEIC image' : 'PNG image', extensions: [ext] }],
  });
  if (res.canceled || !res.filePath) return { ok: false, canceled: true };
  try {
    const bytes = Buffer.from(req.bytes);
    if (heic) {
      const tmp = path.join(os.tmpdir(), `wws-${randomUUID()}.png`);
      await fs.writeFile(tmp, bytes);
      await toHeic(tmp, res.filePath);
      await fs.rm(tmp, { force: true });
    } else {
      await fs.writeFile(res.filePath, bytes);
    }
    lastExportDir = path.dirname(res.filePath);
    return { ok: true, path: res.filePath };
  } catch (e) {
    return { ok: false, canceled: false, error: String((e as Error).message ?? e) };
  }
});

ipcMain.handle('export:zip', async (_e, req: ZipRequest): Promise<ExportResult> => {
  if (!win) return { ok: false, canceled: true };
  const res = await dialog.showSaveDialog(win, {
    title: 'Export all sizes',
    defaultPath: path.join(defaultDir(), req.defaultName),
    filters: [{ name: 'ZIP archive', extensions: ['zip'] }],
  });
  if (res.canceled || !res.filePath) return { ok: false, canceled: true };
  try {
    const zip = new JSZip();
    for (const f of req.files) zip.file(path.basename(f.name), Buffer.from(f.bytes));
    const out = await zip.generateAsync({ type: 'nodebuffer', compression: 'STORE' });
    await fs.writeFile(res.filePath, out);
    lastExportDir = path.dirname(res.filePath);
    return { ok: true, path: res.filePath };
  } catch (e) {
    return { ok: false, canceled: false, error: String((e as Error).message ?? e) };
  }
});

ipcMain.handle('export:share', async (_e, filePath: unknown) => {
  if (!isMac || !win || typeof filePath !== 'string') return;
  await fs.access(filePath);
  const menu = new ShareMenu({ filePaths: [filePath] });
  menu.popup({ window: win });
});

ipcMain.handle('export:reveal', async (_e, filePath: unknown) => {
  if (typeof filePath === 'string') shell.showItemInFolder(filePath);
});

app.whenReady().then(async () => {
  nativeTheme.themeSource = await loadThemePref();
  buildMenu();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (!isMac || smokeTest) app.quit();
});
