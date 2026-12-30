import { postSignal as postSignalFn } from "@/lib/server-fns";

export const RTC_CONFIG = {
  iceServers: [
    { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
  ],
};

export async function sendSignal({ sessionId, cameraId, role, type, payload }) {
  try {
    await postSignalFn({
      data: { sessionId, cameraId, role, type, payload: JSON.stringify(payload) },
    });
  } catch {
    // a dropped signaling message is retried by the next negotiation round
  }
}

export function safeParse(payload) {
  try {
    return JSON.parse(payload);
  } catch {
    return null;
  }
}