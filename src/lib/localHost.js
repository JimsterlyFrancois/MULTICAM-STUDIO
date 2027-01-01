const HOST_KEY = "multicam.pc-host";
const TOKEN_KEY = "multicam.pc-token";
const PORT = "43117";

function isPrivateIPv4(host) {
  const parts = String(host).split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  return parts[0] === 10 ||
    (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
    (parts[0] === 192 && parts[1] === 168);
}

export function normalizeLocalHostUrl(value) {
  try {
    const raw = String(value || "").trim();
    if (!raw) throw new Error("Saisissez l’adresse locale du PC.");
    const url = new URL(raw.includes("://") ? raw : `http://${raw}`);
    if (
      url.protocol !== "http:" ||
      url.username ||
      url.password ||
      (url.port && url.port !== PORT) ||
      (url.pathname !== "/" && url.pathname !== "") ||
      url.search ||
      url.hash ||
      !isPrivateIPv4(url.hostname)
    ) throw new Error("Adresse locale invalide.");
    return `http://${url.hostname}:${PORT}`;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Saisissez")) throw error;
    throw new Error("Adresse locale invalide. Exemple : http://192.168.1.20:43117");
  }
}

export function setLocalHostUrl(value, token) {
  const normalized = normalizeLocalHostUrl(value);
  const secret = String(token || "").trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(secret)) {
    throw new Error("Clé de liaison invalide. Copiez la clé affichée dans MULTICAM STUDIO sur Windows.");
  }
  if (typeof window === "undefined") throw new Error("Stockage local indisponible.");
  window.localStorage.setItem(HOST_KEY, normalized);
  window.localStorage.setItem(TOKEN_KEY, secret);
  return normalized;
}

export function savedLocalHostUrl() {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(HOST_KEY) || "";
}

export function savedLocalHostToken() {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(TOKEN_KEY) || "";
}

export function saveLocalHostToken(value) {
  if (typeof window === "undefined") return;
  const token = String(value || "").trim().toLowerCase();
  if (/^[a-f0-9]{64}$/.test(token)) window.localStorage.setItem(TOKEN_KEY, token);
}

export async function testLocalHostConnection(value, token) {
  const base = normalizeLocalHostUrl(value);
  const secret = String(token || "").trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(secret)) {
    throw new Error("Clé privée de liaison invalide.");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(`${base}/api/health`, {
      method: "GET",
      mode: "cors",
      credentials: "omit",
      cache: "no-store",
      headers: { "x-host-token": secret },
      signal: controller.signal,
    });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) {
      throw new Error("La clé privée ne correspond pas à ce PC.");
    }
    if (response.status === 403) {
      throw new Error("Le PC refuse cette connexion. Vérifiez le réseau Wi-Fi.");
    }
    if (!response.ok || data.ok !== true) {
      throw new Error(data.error || "Le service local du PC ne répond pas correctement.");
    }
    return { base, version: String(data.version || "") };
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error("Le PC ne répond pas. Vérifiez qu’il est allumé et connecté au même Wi-Fi.");
    }
    if (error instanceof TypeError) {
      throw new Error("Impossible de joindre le PC. Vérifiez l’adresse, le Wi-Fi et l’autorisation réseau.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export function localApiBaseUrl() {
  if (typeof window === "undefined") return "";
  if (
    window.location.port === PORT &&
    ["127.0.0.1", "localhost"].includes(window.location.hostname)
  ) return window.location.origin;

  const saved = savedLocalHostUrl();
  if (!saved) return "";
  try {
    return normalizeLocalHostUrl(saved);
  } catch {
    window.localStorage.removeItem(HOST_KEY);
    window.localStorage.removeItem(TOKEN_KEY);
    return "";
  }
}

export async function localApiHeaders() {
  const base = localApiBaseUrl();
  if (!base) return {};
  let token = savedLocalHostToken();
  const isDesktopHost =
    typeof window !== "undefined" &&
    base === window.location.origin &&
    window.location.port === PORT &&
    ["127.0.0.1", "localhost"].includes(window.location.hostname);

  if (!token && isDesktopHost) {
    try {
      const response = await fetch(`${base}/api/host`, { cache: "no-store" });
      const info = response.ok ? await response.json() : null;
      token = info?.token || "";
      saveLocalHostToken(token);
    } catch {
      token = "";
    }
  }
  return token ? { "x-host-token": token } : {};
}
