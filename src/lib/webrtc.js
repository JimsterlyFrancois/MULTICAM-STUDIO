// Les téléphones et le PC partagent un réseau local. La signalisation cloud reste utilisée
// dans cette étape ; le canal de données WebRTC transporte les commandes de régie vers les téléphones.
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
