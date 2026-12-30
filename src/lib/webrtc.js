// Les téléphones et le PC sont supposés partager le même réseau local.
// Les candidats ICE locaux suffisent ; aucune dépendance STUN/TURN Internet au démarrage.
// Un relais TURN pourra être ajouté uniquement pour les connexions distantes facultatives.
import { postSignal as postSignalFn } from "@/lib/server-fns";

export const RTC_CONFIG = { iceServers: [] };

export async function sendSignal({ sessionId, cameraId, role, type, payload }) {
  try {
    await postSignalFn({ data: { sessionId, cameraId, role, type, payload: JSON.stringify(payload) } });
  } catch {
    // La signalisation locale sera assurée par le serveur LAN dans la version offline-first.
  }
}

export function safeParse(payload) {
  try { return JSON.parse(payload); } catch { return null; }
}
