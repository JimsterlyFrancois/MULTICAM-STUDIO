// Les téléphones et le PC partagent le réseau local. En mode installé, les signaux WebRTC
// passent par le service LAN embarqué ; le serveur cloud reste réservé au mode en ligne.
import { postSignal as postSignalFn } from "@/lib/server-fns";
import { deviceId } from "@/lib/guest";

export const RTC_CONFIG = { iceServers: [] };

export async function sendSignal({ sessionId, cameraId, role, type, payload }) {
  try {
    await postSignalFn({
      data: {
        sessionId,
        cameraId,
        role,
        type,
        payload: JSON.stringify(payload),
        deviceId: deviceId(),
      },
    });
  } catch (error) {
    console.error("Signalisation WebRTC impossible :", error);
  }
}

export function safeParse(payload) {
  try {
    return JSON.parse(payload);
  } catch {
    return null;
  }
}
