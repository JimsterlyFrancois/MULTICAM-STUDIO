let fromUrl = null;

function capacitor() {
  if (typeof window === "undefined") return null;
  return window.Capacitor || null;
}

export function isNativeApp() {
  if (typeof window === "undefined") return false;
  if (window.base44App) return true;
  if (capacitor()?.isNativePlatform?.()) return true;
  if (fromUrl === null) {
    try {
      fromUrl = new URLSearchParams(window.location.search).get("base44_native") === "1";
    } catch {
      fromUrl = false;
    }
  }
  return fromUrl;
}

export function nativePlatform() {
  if (typeof window === "undefined") return null;
  return window.base44App?.platform ?? capacitor()?.getPlatform?.() ?? null;
}

export function isAndroidApp() {
  return isNativeApp() && nativePlatform() === "android";
}
