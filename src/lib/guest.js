// No account: a device remembers the sessions it created and its preferences.
const DEVICE_KEY = "multicam.device-id";
const SESSIONS_KEY = "multicam.sessions";
const MAX_SESSIONS = 20;

export function deviceId() {
  if (typeof window === "undefined") return "";
  let id = window.localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id =
      window.crypto?.randomUUID?.() ||
      `dev-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    window.localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

export function rememberedSessions() {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(SESSIONS_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function rememberSession(id) {
  if (typeof window === "undefined" || !id) return;
  const ids = rememberedSessions().filter((entry) => entry !== id);
  ids.unshift(id);
  window.localStorage.setItem(SESSIONS_KEY, JSON.stringify(ids.slice(0, MAX_SESSIONS)));
}