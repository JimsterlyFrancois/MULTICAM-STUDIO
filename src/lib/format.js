export function formatDuration(totalSeconds = 0) {
  const seconds = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  const pad = (value) => String(value).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(rest)}` : `${pad(minutes)}:${pad(rest)}`;
}

export function formatBytes(bytes = 0) {
  const value = Number(bytes) || 0;
  if (value <= 0) return "0 o";
  const units = ["o", "Ko", "Mo", "Go", "To"];
  const index = Math.min(units.length - 1, Math.floor(Math.log(value) / Math.log(1024)));
  const amount = value / 1024 ** index;
  return `${amount.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

export function formatDate(value, withTime = true) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export function relativeFrom(isoDate) {
  if (!isoDate) return "jamais";
  const diff = Date.now() - new Date(isoDate).getTime();
  if (Number.isNaN(diff)) return "jamais";
  const seconds = Math.max(0, Math.round(diff / 1000));
  if (seconds < 10) return "à l'instant";
  if (seconds < 60) return `il y a ${seconds} s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.round(minutes / 60);
  return `il y a ${hours} h`;
}

const JOIN_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function makeJoinCode(length = 6) {
  let code = "";
  for (let index = 0; index < length; index += 1) {
    code += JOIN_ALPHABET[Math.floor(Math.random() * JOIN_ALPHABET.length)];
  }
  return code;
}

export const CONNECTION_META = {
  connected: { label: "Connectée", dot: "bg-live", text: "text-live" },
  transmitting: { label: "En transmission", dot: "bg-live", text: "text-live" },
  standby: { label: "En attente", dot: "bg-standby", text: "text-standby" },
  disconnected: { label: "Déconnectée", dot: "bg-muted-foreground/50", text: "text-muted-foreground" },
  error: { label: "Erreur", dot: "bg-onair", text: "text-onair" },
};

export function connectionMeta(state) {
  return CONNECTION_META[state] || CONNECTION_META.standby;
}

export const SESSION_STATUS_META = {
  live: { label: "En direct", dot: "bg-live" },
  standby: { label: "En préparation", dot: "bg-standby" },
  ended: { label: "Terminée", dot: "bg-muted-foreground/50" },
};

export function sessionStatusMeta(status) {
  return SESSION_STATUS_META[status] || SESSION_STATUS_META.standby;
}

export const QUALITY_LABELS = {
  auto: "Automatique",
  high: "Élevée",
  medium: "Moyenne",
  low: "Économique",
};

export const RESOLUTION_LABELS = {
  "480p": "480p · SD",
  "720p": "720p · HD",
  "1080p": "1080p · Full HD",
};