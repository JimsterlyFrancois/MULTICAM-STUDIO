import { useCallback, useEffect, useRef, useState } from "react";
import { RTC_CONFIG, safeParse, sendSignal } from "@/lib/webrtc";

export function useRemoteCameras({ sessionId, cameras = [], signals = [] }) {
  const [streams, setStreams] = useState({});
  const [states, setStates] = useState({});
  const [controlStates, setControlStates] = useState({});
  const peersRef = useRef(new Map());
  const processedRef = useRef(new Set());

  const sendCommand = useCallback((cameraId, command, value) => {
    const entry = peersRef.current.get(cameraId);
    const channel = entry?.channel;
    if (!channel || channel.readyState !== "open") return false;
    const id = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    try {
      channel.send(JSON.stringify({ kind: "command", id, command, value }));
      setControlStates((previous) => ({
        ...previous,
        [cameraId]: { ...previous[cameraId], pending: command, error: null },
      }));
      return true;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    const peers = peersRef.current;

    const closePeer = (cameraId) => {
      const entry = peers.get(cameraId);
      if (entry) {
        try {
          entry.pc.close();
        } catch {
          // already closed
        }
        peers.delete(cameraId);
      }
      setStreams((previous) => {
        if (!(cameraId in previous)) return previous;
        const next = { ...previous };
        delete next[cameraId];
        return next;
      });
      setControlStates((previous) => {
        if (!(cameraId in previous)) return previous;
        const next = { ...previous };
        delete next[cameraId];
        return next;
      });
    };

    const connect = async (cameraId) => {
      const pc = new RTCPeerConnection(RTC_CONFIG);
      const entry = { pc, channel: null, pending: [], ready: false, createdAt: Date.now() };
      peers.set(cameraId, entry);

      const channel = pc.createDataChannel("camera-control");
      entry.channel = channel;
      channel.onopen = () => {
        setControlStates((previous) => ({
          ...previous,
          [cameraId]: { ...previous[cameraId], channelOpen: true, pending: null },
        }));
      };
      channel.onclose = () => {
        setControlStates((previous) => ({
          ...previous,
          [cameraId]: { ...previous[cameraId], channelOpen: false, pending: null },
        }));
      };
      channel.onmessage = (event) => {
        const message = safeParse(event.data);
        if (message?.kind !== "state") return;
        setControlStates((previous) => ({
          ...previous,
          [cameraId]: {
            ...previous[cameraId],
            ...(message.state || {}),
            channelOpen: true,
            pending: null,
            error: message.ok === false ? message.error || "Commande refusée." : null,
          },
        }));
      };

      pc.addTransceiver("video", { direction: "recvonly" });
      pc.addTransceiver("audio", { direction: "recvonly" });
      pc.ontrack = (event) => {
        const stream = event.streams?.[0];
        if (stream) setStreams((previous) => ({ ...previous, [cameraId]: stream }));
      };

      const queued = [];
      let flushTimer = null;
      const flush = () => {
        flushTimer = null;
        if (!queued.length) return;
        const batch = queued.splice(0, 12);
        sendSignal({ sessionId, cameraId, role: "director", type: "candidate", payload: batch });
        if (queued.length && !flushTimer) flushTimer = setTimeout(flush, 350);
      };
      pc.onicecandidate = (event) => {
        if (!event.candidate) return;
        queued.push(event.candidate.toJSON());
        if (!flushTimer) flushTimer = setTimeout(flush, 350);
      };
      pc.onconnectionstatechange = () => {
        setStates((previous) => ({ ...previous, [cameraId]: pc.connectionState }));
        if (pc.connectionState === "failed") closePeer(cameraId);
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await sendSignal({
        sessionId,
        cameraId,
        role: "director",
        type: "offer",
        payload: pc.localDescription.toJSON(),
      });
    };

    let cancelled = false;

    (async () => {
      if (!sessionId) return;
      const active = cameras.filter((camera) => camera.transmission_state === "transmitting");

      for (const [cameraId] of [...peers.entries()]) {
        if (!active.some((camera) => camera.id === cameraId)) closePeer(cameraId);
      }

      for (const camera of active) {
        if (cancelled) return;
        const entry = peers.get(camera.id);
        if (!entry) {
          await connect(camera.id).catch(() => closePeer(camera.id));
        } else if (
          !entry.ready &&
          Date.now() - entry.createdAt > 14000 &&
          entry.pc.connectionState !== "connected"
        ) {
          closePeer(camera.id);
          await connect(camera.id).catch(() => closePeer(camera.id));
        }
      }

      for (const signal of signals) {
        if (cancelled) return;
        if (processedRef.current.has(signal.id)) continue;
        processedRef.current.add(signal.id);
        const entry = peers.get(signal.camera_id);
        if (!entry) continue;
        const payload = safeParse(signal.payload);
        if (!payload) continue;
        try {
          if (signal.type === "answer" && entry.pc.signalingState === "have-local-offer") {
            await entry.pc.setRemoteDescription(payload);
            entry.ready = true;
            for (const candidate of entry.pending) {
              await entry.pc.addIceCandidate(candidate).catch(() => {});
            }
            entry.pending = [];
          } else if (signal.type === "candidate") {
            const candidates = Array.isArray(payload) ? payload : [payload];
            if (entry.ready) {
              for (const candidate of candidates) {
                await entry.pc.addIceCandidate(candidate).catch(() => {});
              }
            } else {
              entry.pending.push(...candidates);
            }
          }
        } catch {
          // stale negotiation data is ignored; the retry round renegotiates
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [sessionId, cameras, signals]);

  useEffect(() => {
    const peers = peersRef.current;
    return () => {
      for (const [, entry] of [...peers.entries()]) {
        try {
          entry.pc.close();
        } catch {
          // already closed
        }
      }
      peers.clear();
    };
  }, []);

  return { streams, states, controlStates, sendCommand };
}
