const { contextBridge, ipcRenderer } = require('electron');

// API cho web app (chạy bên trong Electron) — dùng để in im lặng
contextBridge.exposeInMainWorld('desktopAPI', {
  printReceipt: () => ipcRenderer.invoke('print-receipt'),
});

// API cho trang cài đặt setup.html
contextBridge.exposeInMainWorld('setupAPI', {
  getConfig: () => ipcRenderer.invoke('get-config'),
  saveConfig: (config) => ipcRenderer.invoke('save-config', config),
  listPrinters: () => ipcRenderer.invoke('list-printers'),
});
