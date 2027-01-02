// Preferences of this device, for visitors who never sign in.
const PREFERENCES_KEY = "multicam.preferences";
const CAPTURE_KEY = "multicam.capture-settings";

function read(key) {
  if (typeof window === "undefined") return null;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) || "null");
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function write(key, value) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

export function readLocalPreferences() {
  return read(PREFERENCES_KEY);
}

export function saveLocalPreferences(value) {
  write(PREFERENCES_KEY, value);
}

export function readLocalCapture() {
  return read(CAPTURE_KEY);
}

export function saveLocalCapture(value) {
  write(CAPTURE_KEY, value);
}