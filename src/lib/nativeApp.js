function capacitor() {
  if (typeof window === "undefined") return null;
  return window.Capacitor || null;
}

export function isNativeApp() {
  if (typeof window === "undefined") return false;
  return Boolean(window.base44App || capacitor()?.isNativePlatform?.());
}

export function nativePlatform() {
  if (typeof window === "undefined") return null;
  return window.base44App?.platform ?? capacitor()?.getPlatform?.() ?? null;
}

export function isAndroidApp() {
  return isNativeApp() && nativePlatform() === "android";
}
