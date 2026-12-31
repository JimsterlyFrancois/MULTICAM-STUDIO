const { app, BrowserWindow, dialog } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");

const HOST = "127.0.0.1";
// A stable origin keeps localStorage, remembered sessions and device identity across launches.
const PORT = 43117;
let localServer;
let mainWindow;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".mp4": "video/mp4",
  ".webm": "video/webm"
};

function startLocalServer() {
  const webRoot = path.join(app.getAppPath(), "dist", "client");
  const indexFile = path.join(webRoot, "index.html");

  if (!fs.existsSync(indexFile)) {
    throw new Error("Les fichiers de l’application sont absents. Réinstallez MULTICAM STUDIO avec la dernière version.");
  }

  localServer = http.createServer((req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { Allow: "GET, HEAD" }).end("Method not allowed");
      return;
    }

    let requestPath;
    try {
      requestPath = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    } catch {
      res.writeHead(400).end("Bad request");
      return;
    }

    const relativePath = requestPath.replace(/^\/+/, "");
    let filePath = path.resolve(webRoot, relativePath || "index.html");

    if (filePath !== webRoot && !filePath.startsWith(webRoot + path.sep)) {
      res.writeHead(403).end("Forbidden");
      return;
    }

    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }

    // Client-side routes fall back to the app entry point; missing assets remain 404.
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      if (path.extname(requestPath)) {
        res.writeHead(404).end("Not found");
        return;
      }
      filePath = indexFile;
    }

    res.writeHead(200, {
      "Content-Type": MIME_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
      "Permissions-Policy": "camera=(self), microphone=(self)",
      "Cross-Origin-Resource-Policy": "same-origin"
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    fs.createReadStream(filePath).pipe(res);
  });

  return new Promise((resolve, reject) => {
    localServer.once("error", reject);
    localServer.listen(PORT, HOST, () => {
      localServer.removeListener("error", reject);
      resolve(`http://${HOST}:${PORT}`);
    });
  });
}

async function startLocalApp() {
  const appUrl = await startLocalServer();
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 980,
    minHeight: 640,
    backgroundColor: "#101820",
    icon: path.join(app.getAppPath(), "icon.ico"),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  const trustedOrigin = new URL(appUrl).origin;
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  mainWindow.webContents.on("will-navigate", (event, targetUrl) => {
    try {
      if (new URL(targetUrl).origin !== trustedOrigin) event.preventDefault();
    } catch {
      event.preventDefault();
    }
  });
  mainWindow.webContents.on("will-redirect", (event, targetUrl) => {
    try {
      if (new URL(targetUrl).origin !== trustedOrigin) event.preventDefault();
    } catch {
      event.preventDefault();
    }
  });
  await mainWindow.loadURL(appUrl);
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();

if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(async () => {
    try {
      await startLocalApp();
    } catch (error) {
      const message =
        error.code === "EADDRINUSE"
          ? `Le port local ${PORT} est déjà utilisé. Fermez l’autre instance de MULTICAM STUDIO puis réessayez.`
          : error.message;
      dialog.showErrorBox("MULTICAM STUDIO — démarrage impossible", message);
      app.quit();
    }
  });
}

app.on("window-all-closed", () => app.quit());
app.on("before-quit", () => {
  if (localServer) localServer.close();
});
