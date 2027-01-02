const { app, BrowserWindow, dialog, ipcMain, safeStorage } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const os = require("node:os");
const crypto = require("node:crypto");
const { spawn, spawnSync } = require("node:child_process");
const { Readable } = require("node:stream");
const { pipeline } = require("node:stream/promises");

const APP_HOST = "127.0.0.1";
const BIND_HOST = "0.0.0.0";
const PORT = 43117;
const MAX_JSON_BYTES = 1024 * 1024;
const MAX_LOCAL_RECORDS = 20000;
const MAX_LOCAL_STORE_BYTES = 32 * 1024 * 1024;
const MAX_LOCAL_RECORD_BYTES = 256 * 1024;
const MAX_SIGNAL_RECORDS = 10000;
const ALLOWED_ENTITIES = new Set([
  "Session",
  "CameraParticipant",
  "Signal",
  "Production",
  "ShotLog",
  "UserPreferences",
  "CaptureSettings",
  "AppRelease",
]);
const ALLOWED_ORIGINS = new Set([
  `http://127.0.0.1:${PORT}`,
  `http://localhost:${PORT}`,
  "capacitor://localhost",
  "ionic://localhost",
  "http://localhost",
  "https://localhost",
]);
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
  ".webm": "video/webm",
};

let localServer;
let mainWindow;
let store = { records: [] };
let storeFile = "";
let hostToken = "";
let signalRecords = [];

const RELEASE_API = "https://api.github.com/repos/JimsterlyFrancois/MULTICAM-STUDIO/releases/latest";
const RELEASE_PAGE = "https://github.com/JimsterlyFrancois/MULTICAM-STUDIO/releases/latest";

function normalizedVersion(value) {
  const match = String(value || "").trim().replace(/^v/i, "").match(/^(\\d+)\\.(\\d+)\\.(\\d+)(?:[-+][0-9A-Za-z.-]+)?$/);
  return match ? match.slice(1, 4).map(Number) : null;
}

function isNewerVersion(candidate, current) {
  const next = normalizedVersion(candidate);
  const installed = normalizedVersion(current);
  if (!next || !installed) return false;
  for (let index = 0; index < 3; index += 1) {
    if (next[index] !== installed[index]) return next[index] > installed[index];
  }
  return false;
}

async function latestRelease() {
  const response = await fetch(RELEASE_API, {
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "MULTICAM-STUDIO-Updater",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    throw new Error(response.status === 404
      ? "Aucune version publiée pour le moment."
      : "Le service de mise à jour est temporairement indisponible.");
  }
  const release = await response.json();
  const version = String(release.tag_name || "").replace(/^v/i, "");
  if (!normalizedVersion(version) || release.draft || release.prerelease) {
    throw new Error("Les informations de la dernière version sont invalides.");
  }
  const assets = Array.isArray(release.assets) ? release.assets : [];
  const installer = assets.find((asset) => /^MULTICAM-STUDIO-Setup-.*-x64\\.exe$/i.test(asset.name));
  const checksums = assets.find((asset) => asset.name === "SHA256SUMS.txt");
  if (!installer || !checksums || !installer.browser_download_url || !checksums.browser_download_url) {
    throw new Error("La version publiée ne contient pas tous les fichiers de mise à jour requis.");
  }
  const expectedHost = "github.com";
  for (const asset of [installer, checksums]) {
    const url = new URL(asset.browser_download_url);
    if (url.protocol !== "https:" || ![expectedHost, "release-assets.githubusercontent.com"].includes(url.hostname)) {
      throw new Error("URL de mise à jour refusée.");
    }
  }
  return { release, version, installer, checksums };
}

async function checkDesktopUpdate() {
  if (!app.isPackaged) return { available: false, development: true, currentVersion: app.getVersion() };
  const latest = await latestRelease();
  return {
    available: isNewerVersion(latest.version, app.getVersion()),
    currentVersion: app.getVersion(),
    latestVersion: latest.version,
    releaseUrl: latest.release.html_url || RELEASE_PAGE,
  };
}

async function installDesktopUpdate() {
  if (!app.isPackaged || process.platform !== "win32") {
    throw new Error("La mise à jour automatique est disponible dans la version Windows installée.");
  }
  const latest = await latestRelease();
  if (!isNewerVersion(latest.version, app.getVersion())) {
    return { available: false, currentVersion: app.getVersion() };
  }

  const sumsResponse = await fetch(latest.checksums.browser_download_url, {
    headers: { "User-Agent": "MULTICAM-STUDIO-Updater" },
    signal: AbortSignal.timeout(30000),
  });
  if (!sumsResponse.ok) throw new Error("Impossible de récupérer la somme de contrôle de la mise à jour.");
  const sums = await sumsResponse.text();
  const sumLine = sums.split(/\\r?\\n/).find((line) => line.trim().endsWith(latest.installer.name));
  const expectedHash = sumLine?.trim().split(/\\s+/)[0]?.toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(expectedHash || "")) {
    throw new Error("La somme de contrôle de l’installateur est absente ou invalide.");
  }

  const installerResponse = await fetch(latest.installer.browser_download_url, {
    headers: { "User-Agent": "MULTICAM-STUDIO-Updater" },
    signal: AbortSignal.timeout(120000),
  });
  if (!installerResponse.ok || !installerResponse.body) {
    throw new Error("Le téléchargement de la mise à jour a échoué.");
  }
  const declaredSize = Number(installerResponse.headers.get("content-length") || 0);
  if (declaredSize > 500 * 1024 * 1024) throw new Error("L’installateur dépasse la taille autorisée.");

  const installerPath = path.join(app.getPath("temp"), `MULTICAM-STUDIO-Setup-${latest.version}-x64.exe`);
  await pipeline(Readable.fromWeb(installerResponse.body), fs.createWriteStream(installerPath, { mode: 0o700 }));
  const actualHash = crypto.createHash("sha256").update(fs.readFileSync(installerPath)).digest("hex");
  if (actualHash !== expectedHash) {
    try { fs.unlinkSync(installerPath); } catch {}
    throw new Error("La vérification de sécurité de la mise à jour a échoué. Aucun installateur n’a été lancé.");
  }

  const safePath = installerPath.replace(/'/g, "''");
  const signature = spawnSync(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-Command", `(Get-AuthenticodeSignature -LiteralPath '${safePath}').Status.ToString()`],
    { encoding: "utf8", windowsHide: true, timeout: 15000 },
  );
  if (signature.error || signature.status !== 0 || signature.stdout.trim() !== "Valid") {
    try { fs.unlinkSync(installerPath); } catch {}
    throw new Error("Windows n'a pas confirmé une signature Authenticode valide. La mise à jour a été bloquée.");
  }

  const installer = spawn(installerPath, ["/S"], {
    detached: true,
    stdio: "ignore",
    windowsHide: true,
  });
  installer.unref();
  setTimeout(() => app.quit(), 700);
  return { started: true, version: latest.version };
}

ipcMain.handle("multicam:update:check", async () => checkDesktopUpdate());
ipcMain.handle("multicam:update:install", async () => installDesktopUpdate());

function ensureEncryption() {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error("Le chiffrement sécurisé du stockage local n’est pas disponible sur cet appareil. MULTICAM STUDIO a été arrêté pour protéger les données.");
  }
}

function encryptedEnvelope(value) {
  ensureEncryption();
  return JSON.stringify({
    format: "multicam-safe-v1",
    payload: safeStorage.encryptString(value).toString("base64"),
  });
}

function decryptEnvelope(contents) {
  const parsed = JSON.parse(contents);
  if (parsed?.format !== "multicam-safe-v1" || typeof parsed.payload !== "string") {
    return { value: parsed, legacy: true };
  }
  ensureEncryption();
  const clear = safeStorage.decryptString(Buffer.from(parsed.payload, "base64"));
  return { value: JSON.parse(clear), legacy: false };
}

function loadStore() {
  const directory = app.getPath("userData");
  fs.mkdirSync(directory, { recursive: true });
  ensureEncryption();

  storeFile = path.join(directory, "multicam-local-data.json");
  const tokenFile = path.join(directory, "multicam-lan-token.dat");
  const legacyTokenFile = path.join(directory, "multicam-lan-token.txt");

  if (fs.existsSync(tokenFile)) {
    const decrypted = decryptEnvelope(fs.readFileSync(tokenFile, "utf8")).value;
    hostToken = String(decrypted || "").trim();
    if (!/^[a-f0-9]{64}$/.test(hostToken)) {
      throw new Error("La clé de jumelage chiffrée est invalide. Aucune nouvelle clé n’a été créée automatiquement.");
    }
  } else if (fs.existsSync(legacyTokenFile)) {
    const legacyToken = fs.readFileSync(legacyTokenFile, "utf8").trim();
    if (/^[a-f0-9]{64}$/.test(legacyToken)) {
      hostToken = legacyToken;
    } else {
      throw new Error("L’ancienne clé de liaison locale est illisible ; aucune clé n’a été remplacée.");
    }
  }

  if (!/^[a-f0-9]{64}$/.test(hostToken)) {
    hostToken = crypto.randomBytes(32).toString("hex");
  }
  if (!fs.existsSync(tokenFile)) {
    fs.writeFileSync(tokenFile, encryptedEnvelope(hostToken), { encoding: "utf8", mode: 0o600 });
    if (fs.existsSync(legacyTokenFile)) fs.renameSync(legacyTokenFile, `${legacyTokenFile}.migrated`);
  }

  if (!fs.existsSync(storeFile)) return;
  try {
    const decrypted = decryptEnvelope(fs.readFileSync(storeFile, "utf8"));
    const parsed = decrypted.value;
    if (!parsed || !Array.isArray(parsed.records)) {
      throw new Error("Format du stockage local invalide.");
    }
    store = parsed;
    const legacySignals = store.records.filter((record) => record.entity === "Signal").length;
    if (legacySignals) store.records = store.records.filter((record) => record.entity !== "Signal");
    if (decrypted.legacy || legacySignals) persistStore();
  } catch (error) {
    if (error.message?.includes("chiffrement sécurisé")) throw error;
    const recovery = `${storeFile}.corrupt-${Date.now()}`;
    try { fs.renameSync(storeFile, recovery); } catch {}
    throw new Error("Le fichier de données locales est illisible. Il a été conservé sous un nom de récupération ; aucune donnée n’a été écrasée.");
  }
}

function persistStore() {
  ensureEncryption();
  const serialized = JSON.stringify(store);
  if (Buffer.byteLength(serialized, "utf8") > MAX_LOCAL_STORE_BYTES) {
    throw Object.assign(new Error("La limite de stockage des métadonnées locales est atteinte. Exportez ou supprimez des sessions anciennes."), { status: 507 });
  }
  const temporary = `${storeFile}.tmp`;
  fs.writeFileSync(temporary, encryptedEnvelope(serialized), { encoding: "utf8", mode: 0o600 });
  fs.renameSync(temporary, storeFile);
}

function ownerFor(request) {
  const id = String(request.headers["x-device-id"] || "").trim().slice(0, 120);
  if (!/^[A-Za-z0-9_-]{8,120}$/.test(id)) {
    throw Object.assign(new Error("Identifiant local de l’appareil invalide."), { status: 400 });
  }
  return `device:${id}`;
}

function publicRecord(record) {
  return {
    ...record.data,
    id: record.id,
    owner_id: record.owner_id,
    created_date: new Date(record.created_at).toISOString(),
  };
}

function matches(record, filters = {}) {
  return Object.entries(filters || {}).every(([key, expected]) => {
    if (expected && typeof expected === "object" && Array.isArray(expected.$in)) {
      return expected.$in.includes(record[key]);
    }
    return record[key] === expected;
  });
}

function findRecords(entity, predicate = () => true) {
  return store.records
    .filter((record) => record.entity === entity)
    .filter((record) => predicate(publicRecord(record)))
    .sort((a, b) => b.created_at - a.created_at);
}

function createRecord(entity, owner, data) {
  const now = Date.now();
  const id = crypto.randomUUID();
  const recordData = { ...(data && typeof data === "object" ? data : {}), id, created_date: new Date(now).toISOString() };
  const record = { id, entity, owner_id: owner, data: recordData, created_at: now, updated_at: now };
  if (Buffer.byteLength(JSON.stringify(record), "utf8") > MAX_LOCAL_RECORD_BYTES) {
    throw Object.assign(new Error("Cet enregistrement local est trop volumineux."), { status: 413 });
  }
  if (store.records.length >= MAX_LOCAL_RECORDS) {
    throw Object.assign(new Error("La limite d’enregistrements locaux est atteinte. Supprimez des sessions anciennes."), { status: 507 });
  }
  if (Buffer.byteLength(JSON.stringify({ records: [...store.records, record] }), "utf8") > MAX_LOCAL_STORE_BYTES) {
    throw Object.assign(new Error("La limite de stockage des métadonnées locales est atteinte. Exportez ou supprimez des sessions anciennes."), { status: 507 });
  }
  store.records.push(record);
  try {
    persistStore();
  } catch (error) {
    store.records.pop();
    throw error;
  }
  return publicRecord(record);
}

function updateRecord(record, changes) {
  const previousData = record.data;
  const previousUpdatedAt = record.updated_at;
  const nextData = { ...record.data, ...(changes && typeof changes === "object" ? changes : {}), updated_date: new Date().toISOString() };
  const candidate = { ...record, data: nextData, updated_at: Date.now() };
  if (Buffer.byteLength(JSON.stringify(candidate), "utf8") > MAX_LOCAL_RECORD_BYTES) {
    throw Object.assign(new Error("Cet enregistrement local est trop volumineux."), { status: 413 });
  }
  const nextRecords = store.records.map((item) => item === record ? candidate : item);
  if (Buffer.byteLength(JSON.stringify({ records: nextRecords }), "utf8") > MAX_LOCAL_STORE_BYTES) {
    throw Object.assign(new Error("La limite de stockage des métadonnées locales est atteinte."), { status: 507 });
  }
  record.data = nextData;
  record.updated_at = candidate.updated_at;
  try {
    persistStore();
  } catch (error) {
    record.data = previousData;
    record.updated_at = previousUpdatedAt;
    throw error;
  }
  return publicRecord(record);
}

function sendJson(response, status, data, extraHeaders = {}) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders,
  });
  response.end(JSON.stringify(data));
}

function hasValidHostToken(request) {
  const supplied = String(request.headers["x-host-token"] || "");
  if (!/^[a-f0-9]{64}$/.test(supplied) || !hostToken) return false;
  const expectedBytes = Buffer.from(hostToken, "hex");
  const suppliedBytes = Buffer.from(supplied, "hex");
  return expectedBytes.length === suppliedBytes.length && crypto.timingSafeEqual(expectedBytes, suppliedBytes);
}

function isLoopbackRequest(request) {
  const host = String(request.headers.host || "").toLowerCase();
  const address = String(request.socket?.remoteAddress || "").toLowerCase();
  const loopbackAddress =
    address === "127.0.0.1" ||
    address === "::1" ||
    address === "::ffff:127.0.0.1";
  return loopbackAddress &&
    (host === `127.0.0.1:${PORT}` || host === `localhost:${PORT}`);
}

function isPrivateLanClient(request) {
  const remote = String(request.socket?.remoteAddress || "").toLowerCase();
  if (remote === "::1" || remote === "127.0.0.1" || remote === "::ffff:127.0.0.1") return true;
  const address = remote.startsWith("::ffff:") ? remote.slice(7) : remote;
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return false;
  }
  return parts[0] === 10 ||
    (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
    (parts[0] === 192 && parts[1] === 168);
}

function applyCors(request, response) {
  const origin = request.headers.origin;
  if (!origin) return isLoopbackRequest(request);
  if (!ALLOWED_ORIGINS.has(origin)) return false;
  response.setHeader("Access-Control-Allow-Origin", origin);
  response.setHeader("Vary", "Origin");
  response.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Device-Id, X-Host-Token");
  response.setHeader("Access-Control-Max-Age", "600");
  return true;
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    let size = 0;
    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      size += Buffer.byteLength(chunk, "utf8");
      if (size > MAX_JSON_BYTES) {
        reject(Object.assign(new Error("Requête trop volumineuse."), { status: 413 }));
        request.destroy();
        return;
      }
      body += chunk;
    });
    request.on("end", () => {
      try { resolve(body ? JSON.parse(body) : {}); }
      catch { reject(Object.assign(new Error("JSON invalide."), { status: 400 })); }
    });
    request.on("error", reject);
  });
}

function sessionView(session) {
  if (!session) return null;
  return {
    id: session.id,
    title: session.title,
    join_code: session.join_code,
    director_name: session.director_name,
    status: session.status,
    recording_state: session.recording_state,
    active_camera_id: session.active_camera_id || null,
    record_quality: session.record_quality,
    broadcast_target: session.broadcast_target || "",
    broadcast_rtmp_url: session.broadcast_rtmp_url || "",
    broadcast_note: session.broadcast_note || "",
    started_at: session.started_at,
  };
}

function signalView(signal) {
  return {
    id: signal.id,
    camera_id: signal.camera_id,
    type: signal.type,
    payload: signal.payload,
    created_date: signal.created_date,
  };
}

function apiData(request, response, body) {
  const entity = String(body.entity || "");
  const operation = String(body.operation || "");
  if (!ALLOWED_ENTITIES.has(entity)) return sendJson(response, 400, { error: "Type de données non autorisé." });
  const owner = ownerFor(request);
  const isPublicRelease = entity === "AppRelease";

  if (["filter", "count", "aggregate"].includes(operation)) {
    const records = findRecords(entity, (item) => (isPublicRelease || item.owner_id === owner) && matches(item, body.filter));
    if (operation === "count") return sendJson(response, 200, { count: records.length });
    if (operation === "aggregate") {
      const field = String(body.field || "");
      const value = records.reduce((sum, item) => sum + (Number(item[field]) || 0), 0);
      return sendJson(response, 200, { value, sum: value });
    }
    const sort = String(body.sort || "-created_date");
    const key = sort.replace(/^-/, "");
    const direction = sort.startsWith("-") ? -1 : 1;
    records.sort((a, b) => {
      const left = publicRecord(a)[key];
      const right = publicRecord(b)[key];
      return (left > right ? 1 : left < right ? -1 : 0) * direction;
    });
    const limit = Math.max(1, Math.min(Number(body.limit) || 100, 500));
    return sendJson(response, 200, { items: records.slice(0, limit).map(publicRecord) });
  }

  if (operation === "create") {
    if (entity === "AppRelease") return sendJson(response, 403, { error: "Création réservée à l’administrateur." });
    if (!body.data || typeof body.data !== "object" || Array.isArray(body.data)) {
      return sendJson(response, 400, { error: "Données invalides." });
    }
    if (entity === "CameraParticipant") {
      const session = store.records.find((record) => record.entity === "Session" && record.id === body.data.session_id && ["standby", "live"].includes(record.data.status));
      if (!session) return sendJson(response, 404, { error: "Session locale introuvable ou terminée." });
      const count = findRecords("CameraParticipant", (item) => item.session_id === body.data.session_id && item.connection_state !== "disconnected").length;
      if (count >= 4) return sendJson(response, 409, { error: "La session a atteint sa limite de quatre caméras." });
    }
    return sendJson(response, 201, createRecord(entity, owner, body.data));
  }

  if (["get", "update", "delete"].includes(operation)) {
    if (entity === "AppRelease" && operation !== "get") return sendJson(response, 403, { error: "Modification réservée à l’administrateur." });
    const record = store.records.find((item) => item.entity === entity && item.id === String(body.id) && (isPublicRelease || item.owner_id === owner));
    if (!record) return sendJson(response, 404, { error: "Enregistrement introuvable." });
    if (operation === "get") return sendJson(response, 200, publicRecord(record));
    if (operation === "update") return sendJson(response, 200, updateRecord(record, body.data));
    const previousRecords = store.records;
    store.records = store.records.filter((item) => item !== record);
    try {
      persistStore();
    } catch (error) {
      store.records = previousRecords;
      throw error;
    }
    return sendJson(response, 200, { ok: true });
  }

  if (operation === "deleteMany") {
    const previousRecords = store.records;
    const nextRecords = previousRecords.filter((record) => {
      if (record.entity !== entity || record.owner_id !== owner) return true;
      return !matches(publicRecord(record), body.filter);
    });
    const deleted = previousRecords.length - nextRecords.length;
    if (deleted) {
      store.records = nextRecords;
      try {
        persistStore();
      } catch (error) {
        store.records = previousRecords;
        throw error;
      }
    }
    return sendJson(response, 200, { deleted });
  }

  return sendJson(response, 400, { error: "Opération locale inconnue." });
}

function apiStudio(request, response, body) {
  const data = body.data && typeof body.data === "object" ? body.data : body;
  const operation = String(body.operation || "");
  const owner = ownerFor(request);
  const records = (entity, predicate = () => true) => findRecords(entity, predicate).map(publicRecord);
  const get = (entity, id) => store.records.find((item) => item.entity === entity && item.id === id);
  const saveSignal = (payload) => {
    const now = Date.now();
    const id = crypto.randomUUID();
    const data = { ...(payload && typeof payload === "object" ? payload : {}), id, created_date: new Date(now).toISOString() };
    const record = { id, entity: "Signal", owner_id: owner, data, created_at: now, updated_at: now };
    signalRecords = signalRecords.filter((item) => item.created_at >= now - 180000);
    signalRecords.push(record);
    if (signalRecords.length > MAX_SIGNAL_RECORDS) {
      signalRecords = signalRecords.slice(-MAX_SIGNAL_RECORDS);
    }
    return publicRecord(record);
  };

  if (operation === "lookupSession") {
    const code = String(data.code || "").trim().toUpperCase();
    const session = records("Session", (item) => item.join_code === code && ["standby", "live"].includes(item.status))[0];
    if (!session) return sendJson(response, 200, { session: null, devices: 0, maxCameras: 4 });
    const participants = records("CameraParticipant", (item) => item.session_id === session.id && item.connection_state !== "disconnected");
    return sendJson(response, 200, {
      session: {
        id: session.id,
        title: session.title,
        join_code: session.join_code,
        director_name: session.director_name,
        status: session.status,
        record_quality: session.record_quality,
      },
      devices: participants.length,
      maxCameras: 4,
    });
  }

  if (operation === "mySessions") {
    const limit = Math.max(1, Math.min(Number(data.limit) || 20, 50));
    const sessions = records("Session", (item) => item.owner_id === owner).slice(0, limit).map((item) => ({
      ...sessionView(item),
      devices: records("CameraParticipant", (participant) => participant.session_id === item.id).length,
    }));
    return sendJson(response, 200, { sessions });
  }

  if (operation === "studioTick") {
    const sessionRecord = get("Session", String(data.sessionId || ""));
    if (!sessionRecord || sessionRecord.owner_id !== owner) {
      return sendJson(response, 200, { session: null, participants: [], signals: [] });
    }
    const cutoff = Date.now() - 180000;
    const participants = records("CameraParticipant", (item) => item.session_id === sessionRecord.id);
    signalRecords = signalRecords.filter((record) =>
      record.data.session_id !== sessionRecord.id || record.created_at >= cutoff
    );
    const signals = signalRecords
      .filter((record) => record.data.session_id === sessionRecord.id && record.data.from === "camera")
      .map(publicRecord);
    return sendJson(response, 200, { session: sessionView(publicRecord(sessionRecord)), participants, signals: signals.map(signalView) });
  }

  if (operation === "cameraTick") {
    const participant = get("CameraParticipant", String(data.participantId || ""));
    if (!participant || participant.owner_id !== owner || participant.data.session_id !== data.sessionId) {
      return sendJson(response, 403, { error: "Cette caméra n’appartient pas à la session." });
    }
    const now = Date.now();
    participant.data.last_seen = new Date(now).toISOString();
    if (now - Number(participant.updated_at || 0) > 10000) {
      participant.updated_at = now;
      persistStore();
    }
    const session = get("Session", String(data.sessionId || ""));
    const signals = signalRecords
      .filter((record) =>
        record.data.session_id === data.sessionId &&
        record.data.camera_id === participant.id &&
        record.data.from === "director" &&
        record.created_at >= Date.now() - 180000
      )
      .map(publicRecord);
    return sendJson(response, 200, {
      session: session ? {
        id: session.id,
        title: session.data.title,
        status: session.data.status,
        recording_state: session.data.recording_state,
        active_camera_id: session.data.active_camera_id || null,
        record_quality: session.data.record_quality,
      } : null,
      participant: publicRecord(participant),
      signals: signals.map(signalView),
    });
  }

  if (operation === "postSignal") {
    const sessionId = String(data.sessionId || "");
    const cameraId = String(data.cameraId || "");
    if (data.role === "director") {
      const session = get("Session", sessionId);
      if (!session || session.owner_id !== owner) return sendJson(response, 404, { error: "Session introuvable." });
    } else if (data.role === "camera") {
      const participant = get("CameraParticipant", cameraId);
      if (!participant || participant.owner_id !== owner || participant.data.session_id !== sessionId) {
        return sendJson(response, 403, { error: "Cette caméra n’appartient pas à la session." });
      }
    } else {
      return sendJson(response, 400, { error: "Rôle de signalisation invalide." });
    }
    if (!["offer", "answer", "candidate"].includes(data.type) || typeof data.payload !== "string" || data.payload.length < 2 || data.payload.length > 20000) {
      return sendJson(response, 400, { error: "Signal WebRTC invalide." });
    }
    saveSignal({ session_id: sessionId, camera_id: cameraId, from: data.role, type: data.type, payload: data.payload });
    return sendJson(response, 200, { ok: true });
  }

  return sendJson(response, 400, { error: "Opération de studio inconnue." });
}

function privateLanAddresses() {
  const addresses = [];
  for (const entries of Object.values(os.networkInterfaces())) {
    for (const entry of entries || []) {
      if (entry && entry.family === "IPv4" && !entry.internal) {
        const parts = entry.address.split(".").map(Number);
        const isPrivate = parts[0] === 10 ||
          (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
          (parts[0] === 192 && parts[1] === 168);
        if (isPrivate) addresses.push(entry.address);
      }
    }
  }
  return [...new Set(addresses)];
}

async function handleApi(request, response, pathname) {
  if (!isPrivateLanClient(request)) {
    return sendJson(response, 403, { error: "Le service local accepte uniquement les connexions du PC ou du réseau privé." });
  }
  if (pathname === "/api/host" && request.method === "GET" && isLoopbackRequest(request)) {
    return sendJson(response, 200, {
      port: PORT,
      addresses: privateLanAddresses(),
      token: hostToken,
    });
  }
  if (!applyCors(request, response)) return sendJson(response, 403, { error: "Origine refusée." });
  if (request.method === "OPTIONS") {
    response.writeHead(204);
    return response.end();
  }
  if (pathname === "/api/host") return sendJson(response, 403, { error: "Adresse de liaison accessible uniquement depuis le PC." });
  if (pathname === "/api/health" && request.method === "GET") {
    if (!hasValidHostToken(request)) {
      return sendJson(response, 401, { error: "Clé locale invalide ou absente." });
    }
    return sendJson(response, 200, {
      ok: true,
      version: app.getVersion(),
      capabilities: { localSessions: true, localSignaling: true },
    });
  }
  if (pathname === "/api/auth" && request.method === "GET") {
    return sendJson(response, 401, { error: "Aucun compte n’est requis pour le mode local." });
  }
  if (pathname === "/api/auth" && request.method === "POST") {
    const body = await readJson(request);
    const action = new URL(request.url, "http://localhost").searchParams.get("action");
    if (action === "logout") return sendJson(response, 200, { ok: true });
    return sendJson(response, 403, { error: "Les comptes en ligne ne sont pas activés dans le mode local." });
  }
  if (pathname === "/api/data" && request.method === "POST") {
    if (!hasValidHostToken(request)) return sendJson(response, 401, { error: "Clé locale invalide ou absente." });
    return apiData(request, response, await readJson(request));
  }
  if (pathname === "/api/studio" && request.method === "POST") {
    if (!hasValidHostToken(request)) return sendJson(response, 401, { error: "Clé locale invalide ou absente." });
    return apiStudio(request, response, await readJson(request));
  }
  if (pathname === "/api/files") {
    if (!hasValidHostToken(request)) return sendJson(response, 401, { error: "Clé locale invalide ou absente." });
    return sendJson(response, 503, { error: "Le stockage cloud est désactivé en mode hors ligne. Les vidéos restent dans la bibliothèque locale." });
  }
  return sendJson(response, 404, { error: "Route locale introuvable." });
}

function startLocalServer() {
  const webRoot = path.join(app.getAppPath(), "dist", "client");
  const indexFile = path.join(webRoot, "index.html");

  if (!fs.existsSync(indexFile)) {
    throw new Error("Les fichiers de l’application sont absents. Réinstallez MULTICAM STUDIO avec la dernière version.");
  }

  loadStore();

  localServer = http.createServer(async (request, response) => {
    let requestPath;
    try {
      requestPath = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    } catch {
      response.writeHead(400).end("Bad request");
      return;
    }

    if (requestPath.startsWith("/api/")) {
      try {
        await handleApi(request, response, requestPath);
      } catch (error) {
        if (!response.headersSent) {
          sendJson(response, error.status || 400, { error: error.message || "Erreur locale." });
        } else {
          response.destroy();
        }
      }
      return;
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { Allow: "GET, HEAD" }).end("Method not allowed");
      return;
    }

    // The desktop interface itself is loopback-only; LAN devices can reach only the API.
    const host = String(request.headers.host || "").toLowerCase();
    if (![ `127.0.0.1:${PORT}`, `localhost:${PORT}` ].includes(host)) {
      response.writeHead(403, { "X-Content-Type-Options": "nosniff" }).end("Interface locale uniquement");
      return;
    }

    const relativePath = requestPath.replace(/^\/+/, "");
    let filePath = path.resolve(webRoot, relativePath || "index.html");
    if (filePath !== webRoot && !filePath.startsWith(webRoot + path.sep)) {
      response.writeHead(403).end("Forbidden");
      return;
    }
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) filePath = path.join(filePath, "index.html");
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      if (path.extname(requestPath)) {
        response.writeHead(404).end("Not found");
        return;
      }
      filePath = indexFile;
    }

    response.writeHead(200, {
      "Content-Type": MIME_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
      "Permissions-Policy": "camera=(self), microphone=(self)",
      "Cross-Origin-Resource-Policy": "same-origin",
    });
    if (request.method === "HEAD") return response.end();
    fs.createReadStream(filePath).pipe(response);
  });

  return new Promise((resolve, reject) => {
    localServer.once("error", reject);
    localServer.listen(PORT, BIND_HOST, () => {
      localServer.removeListener("error", reject);
      resolve(`http://${APP_HOST}:${PORT}`);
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
      sandbox: true,
      preload: path.join(app.getAppPath(), "preload.cjs"),
    },
  });
  const trustedOrigin = new URL(appUrl).origin;
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  mainWindow.webContents.on("will-navigate", (event, targetUrl) => {
    try { if (new URL(targetUrl).origin !== trustedOrigin) event.preventDefault(); }
    catch { event.preventDefault(); }
  });
  mainWindow.webContents.on("will-redirect", (event, targetUrl) => {
    try { if (new URL(targetUrl).origin !== trustedOrigin) event.preventDefault(); }
    catch { event.preventDefault(); }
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
    try { await startLocalApp(); }
    catch (error) {
      const message = error.code === "EADDRINUSE"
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
