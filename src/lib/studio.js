import { cloudflare } from "@/api/cloudflareClient";
import { makeJoinCode } from "@/lib/format";
import { rememberSession } from "@/lib/guest";

export const MAX_DEVICES = 5;
export const MAX_CAMERAS = MAX_DEVICES - 1;

export async function createSession({ title, directorName, recordQuality = "720p" }) {
  const created = await cloudflare.entities.Session.create({
    title: String(title || "").trim() || "Nouvelle production",
    join_code: makeJoinCode(6),
    director_name: directorName || "",
    status: "standby",
    recording_state: "idle",
    record_quality: recordQuality,
    started_at: new Date().toISOString(),
  });

  if (!created?.id || !created?.join_code) {
    throw new Error("Le serveur n'a pas confirmé l'enregistrement de la session.");
  }

  // Confirm that D1 can read the newly-created record before opening the control room.
  const session = await cloudflare.entities.Session.get(created.id);
  if (!session?.id || session.id !== created.id || session.join_code !== created.join_code) {
    throw new Error("La session a été créée, mais sa confirmation a échoué. Réessayez.");
  }

  rememberSession(session.id);
  return session;
}

export async function joinAsCamera({ session, name, facing, quality, resolution }) {
  return cloudflare.entities.CameraParticipant.create({
    session_id: session.id,
    name: String(name || "").trim() || "CAMÉRA",
    device_label:
      typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 90) : "Appareil",
    connection_state: "connected",
    transmission_state: "idle",
    quality: quality || "auto",
    resolution: resolution || "720p",
    facing: facing || "back",
    torch: false,
    microphone_muted: false,
    last_seen: new Date().toISOString(),
  });
}

export function isStale(participant, seconds = 45) {
  if (!participant?.last_seen) return true;
  return Date.now() - new Date(participant.last_seen).getTime() > seconds * 1000;
}

export function effectiveConnectionState(participant) {
  if (!participant) return "disconnected";
  if (isStale(participant)) return "disconnected";
  if (participant.transmission_state === "transmitting") return "transmitting";
  return participant.connection_state || "standby";
}

export function cameraSlotLabel(index) {
  return `CAMÉRA ${index + 1}`;
}
