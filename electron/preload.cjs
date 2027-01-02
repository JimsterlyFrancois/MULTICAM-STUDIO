const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("multicamDesktopUpdates", {
  check: () => ipcRenderer.invoke("multicam:update:check"),
  install: () => ipcRenderer.invoke("multicam:update:install"),
});
