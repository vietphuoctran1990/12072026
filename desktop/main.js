const { app, BrowserWindow, Menu, ipcMain, dialog } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const configPath = () => path.join(app.getPath('userData'), 'config.json');

function loadConfig() {
  try {
    return JSON.parse(fs.readFileSync(configPath(), 'utf8'));
  } catch {
    return { serverUrl: '', printerName: '' };
  }
}

function saveConfig(config) {
  fs.writeFileSync(configPath(), JSON.stringify(config, null, 2));
}

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    title: 'Quản lý nhà hàng',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const config = loadConfig();
  if (config.serverUrl) {
    mainWindow.loadURL(config.serverUrl).catch(() => {
      dialog.showErrorBox(
        'Không kết nối được server',
        `Không tải được ${config.serverUrl}. Kiểm tra lại địa chỉ server trong Cài đặt.`
      );
      mainWindow.loadFile('setup.html');
    });
  } else {
    mainWindow.loadFile('setup.html');
  }

  const menu = Menu.buildFromTemplate([
    {
      label: 'Ứng dụng',
      submenu: [
        {
          label: 'Cài đặt (server & máy in)',
          click: () => mainWindow.loadFile('setup.html'),
        },
        { type: 'separator' },
        { role: 'reload', label: 'Tải lại' },
        { role: 'quit', label: 'Thoát' },
      ],
    },
    {
      label: 'Hiển thị',
      submenu: [
        { role: 'zoomIn', label: 'Phóng to' },
        { role: 'zoomOut', label: 'Thu nhỏ' },
        { role: 'resetZoom', label: 'Cỡ mặc định' },
        { role: 'togglefullscreen', label: 'Toàn màn hình' },
      ],
    },
  ]);
  Menu.setApplicationMenu(menu);
}

ipcMain.handle('get-config', () => loadConfig());

ipcMain.handle('save-config', (_event, config) => {
  const current = loadConfig();
  const next = { ...current, ...config };
  saveConfig(next);
  if (next.serverUrl && mainWindow) {
    mainWindow.loadURL(next.serverUrl).catch(() => {
      dialog.showErrorBox('Không kết nối được server', `Không tải được ${next.serverUrl}.`);
      mainWindow.loadFile('setup.html');
    });
  }
  return next;
});

ipcMain.handle('list-printers', async () => {
  if (!mainWindow) return [];
  const printers = await mainWindow.webContents.getPrintersAsync();
  return printers.map((p) => p.name);
});

// In hóa đơn: nếu đã cấu hình máy in thì in im lặng (không hiện hộp thoại),
// chưa cấu hình thì mở hộp thoại in của hệ điều hành.
ipcMain.handle('print-receipt', async () => {
  if (!mainWindow) return;
  const { printerName } = loadConfig();
  return new Promise((resolve, reject) => {
    mainWindow.webContents.print(
      {
        silent: Boolean(printerName),
        deviceName: printerName || undefined,
        margins: { marginType: 'none' },
        printBackground: true,
      },
      (success, failureReason) => {
        if (success) resolve(true);
        else reject(new Error(failureReason || 'In thất bại'));
      }
    );
  });
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
