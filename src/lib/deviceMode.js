// What this device is used for in a session: the director console (computer)
// or a camera phone. Remembered per device, so the next sign-in lands right.
const KEY = "multicam.device-mode";

export const DEVICE_MODES = [
  { id: "director", label: "Ordinateur", subtitle: "Régie · réalisateur", path: "/" },
  { id: "camera", label: "Téléphone", subtitle: "Caméra", path: "/camera" },
];

export function readDeviceMode() {
  if (typeof window === "undefined") return null;
  const value = window.localStorage.getItem(KEY);
  return DEVICE_MODES.some((mode) => mode.id === value) ? value : null;
}

export function saveDeviceMode(id) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, id);
}

export function modePath(id) {
  return (DEVICE_MODES.find((mode) => mode.id === id) || DEVICE_MODES[0]).path;
}

// No saved choice yet: a touch-only screen is a camera, anything else a console.
export function guessDeviceMode() {
  if (typeof window === "undefined") return "director";
  return window.matchMedia("(pointer: coarse)").matches ? "camera" : "director";
}