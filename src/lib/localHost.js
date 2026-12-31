const HOST_KEY = "multicam.pc-host";
const PORT = "43117";

function isPrivateIPv4(host) {
  const parts = String(host).split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return false;
  }
  return (
    parts[0] === 10 ||
    (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
    (parts[0] === 192 && parts[1] === 168)
  );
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
    ) {
      throw new Error("Utilisez une adresse IPv4 privée du PC, avec le port 43117.");
    }
    return `http://${url.hostname}:${PORT}`;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Utilisez")) throw error;
    if (error instanceof Error && error.message.startsWith("Saisissez")) throw error;
    throw new Error("Adresse locale invalide. Exemple : http://192.168.1.20:43117");
  }
}

export function setLocalHostUrl(value) {
  const normalized = normalizeLocalHostUrl(value);
  if (typeof window === "undefined") throw new Error("Stockage local indisponible.");
  window.localStorage.setItem(HOST_KEY, normalized);
  return normalized;
}

export function savedLocalHostUrl() {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(HOST_KEY) || "";
}

export function localApiBaseUrl() {
  if (typeof window === "undefined") return "";
  if (
    window.location.port === PORT &&
    ["127.0.0.1", "localhost"].includes(window.location.hostname)
  ) {
    return window.location.origin;
  }
  const saved = savedLocalHostUrl();
  if (!saved) return "";
  try {
    return normalizeLocalHostUrl(saved);
  } catch {
    window.localStorage.removeItem(HOST_KEY);
    return "";
  }
}
