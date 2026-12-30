const { app, BrowserWindow, dialog } = require("electron");
const { spawn } = require("node:child_process");
const path = require("node:path");
const http = require("node:http");

const HOST = "127.0.0.1";
const PORT = 4173;
let serverProcess;
let mainWindow;

function waitForServer(url, timeoutMs = 90000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const probe = () => {
      const req = http.get(url, (res) => {
        res.resume();
        if (res.statusCode && res.statusCode < 500) return resolve();
        retry();
      });
      req.setTimeout(1500, () => req.destroy());
      req.on("error", retry);
    };
    const retry = () => {
      if (serverProcess && serverProcess.exitCode !== null) {
        return reject(new Error("Le serveur local s'est arrêté avant le démarrage."));
      }
      if (Date.now() - started > timeoutMs) {
        return reject(new Error("Le serveur local n'a pas démarré dans le délai prévu."));
      }
      setTimeout(probe, 500);
    };
    probe();
  });
}

async function startLocalApp() {
  const appRoot = app.getAppPath();
  const viteCli = path.join(appRoot, "node_modules", "vite", "bin", "vite.js");
  serverProcess = spawn(process.execPath, [
    viteCli, "preview", "--host", HOST, "--port", String(PORT), "--strictPort"
  ], {
    cwd: appRoot,
    windowsHide: true,
    stdio: "ignore",
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1", NODE_ENV: "production" }
  });

  await waitForServer(`http://${HOST}:${PORT}`);
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 980,
    minHeight: 640,
    backgroundColor: "#101820",
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  await mainWindow.loadURL(`http://${HOST}:${PORT}`);
}

app.whenReady().then(async () => {
  try {
    await startLocalApp();
  } catch (error) {
    dialog.showErrorBox("MULTICAM STUDIO — démarrage impossible", error.message);
    app.quit();
  }
});

app.on("window-all-closed", () => app.quit());
app.on("before-quit", () => {
  if (serverProcess && !serverProcess.killed) serverProcess.kill();
});
