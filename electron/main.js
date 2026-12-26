const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const os = require('os');
const { getMachineId } = require('./hardwareFingerprint');
const { TimeGuard } = require('./timeGuard');

let mainWindow = null;
const userDataPath = path.join(app.getPath('userData'), 'AccountsProData');
if (!fs.existsSync(userDataPath)) {
  fs.mkdirSync(userDataPath, { recursive: true });
}

const timeGuard = new TimeGuard(userDataPath);
const licensePath = path.join(userDataPath, 'license.token');

const dataDir = path.join(userDataPath, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}
const dataFilePath = path.join(dataDir, 'accounts_offline_data.json');

// Locate bundled offline production web build (www/) if packaged inside app
const bundledWwwDir = fs.existsSync(path.join(__dirname, 'www', 'index.html'))
  ? path.join(__dirname, 'www')
  : (fs.existsSync(path.join(process.resourcesPath || '', 'www', 'index.html'))
    ? path.join(process.resourcesPath, 'www')
    : null);

const LOCAL_BRIDGE_PORT = 45454;
let localServerReady = false;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

function readCompanyJson(cDir, f, def = []) {
  const fp = path.join(cDir, f);
  try {
    if (fs.existsSync(fp)) return JSON.parse(fs.readFileSync(fp, 'utf8'));
  } catch (e) {}
  return def;
}

function loadCompanyFolderSync(companyCode) {
  const code = String(companyCode || '10000').toUpperCase().trim();
  const cDir = path.join(dataDir, code);
  if (!fs.existsSync(cDir)) return null;
  return {
    companyCode: code,
    company: readCompanyJson(cDir, 'company.json', null),
    ledgers: readCompanyJson(cDir, 'ledgers.json', []),
    vouchers: readCompanyJson(cDir, 'vouchers.json', []),
    stockItems: readCompanyJson(cDir, 'stock_items.json', []),
    stockGroups: readCompanyJson(cDir, 'stock_groups.json', []),
    units: readCompanyJson(cDir, 'units.json', []),
    groups: readCompanyJson(cDir, 'groups.json', []),
    voucherTypes: readCompanyJson(cDir, 'voucher_types.json', []),
    purchaseOrders: readCompanyJson(cDir, 'purchase_orders.json', []),
    boms: readCompanyJson(cDir, 'boms.json', []),
    manufacturingJournals: readCompanyJson(cDir, 'manufacturing_journals.json', []),
    posPurchaseList: readCompanyJson(cDir, 'pos_purchase_list.json', []),
    users: readCompanyJson(cDir, 'users.json', undefined),
  };
}

function saveCompanyFolderSync(data) {
  const code = String(data.companyCode || data.company?.companyCode || '10000').toUpperCase().trim();
  const cDir = path.join(dataDir, code);
  if (!fs.existsSync(cDir)) fs.mkdirSync(cDir, { recursive: true });
  const write = (f, val) => fs.writeFileSync(path.join(cDir, f), JSON.stringify(val ?? [], null, 2), 'utf8');
  if (data.company !== undefined) {
    write('company.json', { ...data.company, companyCode: code, updatedAt: new Date().toISOString() });
  } else if (!fs.existsSync(path.join(cDir, 'company.json'))) {
    write('company.json', { name: `Company ${code}`, companyCode: code, updatedAt: new Date().toISOString() });
  }
  if (data.ledgers !== undefined) write('ledgers.json', data.ledgers);
  if (data.vouchers !== undefined) write('vouchers.json', data.vouchers);
  if (data.stockItems !== undefined) write('stock_items.json', data.stockItems);
  if (data.stockGroups !== undefined) write('stock_groups.json', data.stockGroups);
  if (data.units !== undefined) write('units.json', data.units);
  if (data.groups !== undefined) write('groups.json', data.groups);
  if (data.voucherTypes !== undefined) write('voucher_types.json', data.voucherTypes);
  if (data.purchaseOrders !== undefined) write('purchase_orders.json', data.purchaseOrders);
  if (data.boms !== undefined) write('boms.json', data.boms);
  if (data.manufacturingJournals !== undefined) write('manufacturing_journals.json', data.manufacturingJournals);
  if (data.posPurchaseList !== undefined) write('pos_purchase_list.json', data.posPurchaseList);
  if (data.users !== undefined) write('users.json', data.users);
  return true;
}

function scanCompanyFoldersSync() {
  try {
    const entries = fs.readdirSync(dataDir, { withFileTypes: true });
    const companies = [];
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (entry.name.toUpperCase() === 'TRAINING') continue;
        const cPath = path.join(dataDir, entry.name, 'company.json');
        if (fs.existsSync(cPath)) {
          try {
            const raw = fs.readFileSync(cPath, 'utf8');
            companies.push({ companyCode: entry.name.toUpperCase(), company: JSON.parse(raw) });
          } catch (err) {}
        }
      }
    }
    return companies;
  } catch (e) {
    return [];
  }
}

function getLocalLanIp() {
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const net of ifaces[name] || []) {
      if (net.family === 'IPv4' && !net.internal) return net.address;
    }
  }
  return '127.0.0.1';
}

function startLocalOfflineBridgeServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      const parsedUrl = new URL(req.url || '/', `http://127.0.0.1:${LOCAL_BRIDGE_PORT}`);
      const pathname = parsedUrl.pathname;

      const sendJson = (status, obj) => {
        res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(obj));
      };

      const readBody = () => new Promise((r) => {
        const chunks = [];
        req.on('data', (c) => chunks.push(c));
        req.on('end', () => {
          try { r(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); }
          catch { r({}); }
        });
      });

      if (pathname === '/api/ping') return sendJson(200, { ok: true, platform: process.platform });
      if (pathname === '/api/lan/info') return sendJson(200, { isHostRunning: true, hostIp: getLocalLanIp(), port: LOCAL_BRIDGE_PORT });
      if (pathname === '/api/open-folder') {
        const code = parsedUrl.searchParams.get('code');
        const target = code ? path.join(dataDir, String(code).toUpperCase()) : dataDir;
        if (!fs.existsSync(target)) fs.mkdirSync(target, { recursive: true });
        shell.openPath(target);
        return sendJson(200, { ok: true, path: target });
      }
      if (pathname === '/api/companies') {
        return sendJson(200, { companies: scanCompanyFoldersSync() });
      }
      if (pathname === '/api/next-code') {
        const existing = scanCompanyFoldersSync().map((x) => parseInt(x.companyCode, 10)).filter((n) => !isNaN(n) && n >= 10000);
        const nextCode = existing.length ? String(Math.max(...existing) + 1) : '10000';
        return sendJson(200, { nextCode });
      }
      if (pathname === '/api/company/last-modified') {
        const code = (parsedUrl.searchParams.get('code') || '10000').toUpperCase();
        const cDir = path.join(dataDir, code);
        let latest = 0;
        if (fs.existsSync(cDir)) {
          try {
            for (const f of fs.readdirSync(cDir)) {
              const st = fs.statSync(path.join(cDir, f));
              if (st.mtimeMs > latest) latest = Math.floor(st.mtimeMs);
            }
          } catch {}
        }
        return sendJson(200, { lastModified: latest });
      }
      if (pathname === '/api/company' && req.method === 'GET') {
        const code = parsedUrl.searchParams.get('code') || '10000';
        const folder = loadCompanyFolderSync(code);
        return folder ? sendJson(200, folder) : sendJson(404, { error: 'Not found' });
      }
      if (pathname === '/api/company' && req.method === 'POST') {
        readBody().then((body) => {
          saveCompanyFolderSync(body);
          sendJson(200, { ok: true });
        });
        return;
      }

      // Serve static offline Next.js build if bundled
      if (bundledWwwDir) {
        let rel = pathname === '/' ? '/index.html' : decodeURIComponent(pathname);
        if (rel.includes('..')) { res.writeHead(403); res.end(); return; }
        let filePath = path.join(bundledWwwDir, rel);
        if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
          if (fs.existsSync(filePath + '.html')) filePath = filePath + '.html';
          else filePath = path.join(bundledWwwDir, 'index.html');
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
        fs.createReadStream(filePath).pipe(res);
        return;
      }

      res.writeHead(404);
      res.end('Not found');
    });

    server.on('error', () => {
      // Port 45454 already bound by external host bridge (e.g. Windows LedgerX.exe)
      localServerReady = false;
      resolve(false);
    });
    server.listen(LOCAL_BRIDGE_PORT, '0.0.0.0', () => {
      localServerReady = true;
      resolve(true);
    });
  });
}

function createWindow() {
  const iconPngOrIco = [
    path.join(__dirname, 'app.icns'),
    path.join(__dirname, 'app.ico'),
    path.join(__dirname, '../public/favicon.ico'),
  ].find((p) => fs.existsSync(p));

  mainWindow = new BrowserWindow({
    width: 1366,
    height: 768,
    minWidth: 1024,
    minHeight: 600,
    title: 'LedgerX ERP - Offline Accounting & POS',
    ...(iconPngOrIco ? { icon: iconPngOrIco } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true,
    },
    autoHideMenuBar: true,
  });

  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
  const startUrl =
    process.env.ELECTRON_START_URL ||
    (isDev
      ? 'http://localhost:3000'
      : bundledWwwDir && localServerReady
        ? `http://127.0.0.1:${LOCAL_BRIDGE_PORT}/?desktop=1`
        : 'https://www.ledgerxerp.com/?desktop=1');

  mainWindow.maximize();
  mainWindow.loadURL(startUrl);

  mainWindow.webContents.on('did-finish-load', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.focus();
      mainWindow.webContents.focus();
      setTimeout(() => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.focus();
          mainWindow.webContents.focus();
        }
      }, 300);
    }
  });

  mainWindow.on('focus', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.focus();
    }
  });

  timeGuard.recordTime();
  setInterval(() => timeGuard.recordTime(), 5 * 60 * 1000);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// IPC Handlers
ipcMain.handle('get-machine-id', async () => getMachineId());
ipcMain.handle('check-clock-rollback', async () => timeGuard.isClockRolledBack());
ipcMain.handle('record-time-guard', async () => timeGuard.recordTime());

ipcMain.handle('get-offline-token', async () => {
  try {
    if (fs.existsSync(licensePath)) return fs.readFileSync(licensePath, 'utf8');
  } catch (e) {}
  return null;
});

ipcMain.handle('save-offline-token', async (event, token) => {
  try {
    fs.writeFileSync(licensePath, token, 'utf8');
    return true;
  } catch (e) {
    return false;
  }
});

ipcMain.handle('save-data-file', async (event, data) => {
  try {
    fs.writeFileSync(dataFilePath, typeof data === 'string' ? data : JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (e) {
    return false;
  }
});

ipcMain.handle('load-data-file', async () => {
  try {
    if (fs.existsSync(dataFilePath)) return JSON.parse(fs.readFileSync(dataFilePath, 'utf8'));
  } catch (e) {}
  return null;
});

ipcMain.handle('open-data-folder', async () => {
  shell.openPath(dataDir);
  return true;
});

ipcMain.handle('get-data-path', async () => dataDir);
ipcMain.handle('scan-company-folders', async () => scanCompanyFoldersSync());
ipcMain.handle('load-company-folder', async (event, companyCode) => loadCompanyFolderSync(companyCode));
ipcMain.handle('save-company-folder', async (event, data) => saveCompanyFolderSync(data));

ipcMain.handle('delete-company-folder', async (event, companyCode) => {
  try {
    const code = String(companyCode || '').toUpperCase().trim();
    if (!code) return false;
    const cDir = path.join(dataDir, code);
    if (fs.existsSync(cDir)) fs.rmSync(cDir, { recursive: true, force: true });
    return true;
  } catch (e) {
    return false;
  }
});

ipcMain.handle('print-document', async (event, options = {}) => {
  return new Promise((resolve) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return resolve({ success: false, error: 'No window found' });
    win.webContents.print({
      silent: false,
      printBackground: true,
      duplexMode: 'simplex',
      ...options,
    }, (success, failureReason) => {
      resolve({ success, failureReason });
    });
  });
});

app.whenReady().then(async () => {
  await startLocalOfflineBridgeServer();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
