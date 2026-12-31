import { useEffect, useRef, useState } from "react";
import { RTC_CONFIG, safeParse, sendSignal } from "@/lib/webrtc";

export function useCameraPublisher({
  sessionId,
  cameraId,
  stream,
  enabled,
  signals = [],
  onControl,
}) {
  const [state, setState] = useState("idle");
  const pcRef = useRef(null);
  const processedRef = useRef(new Set());

  useEffect(() => {
    const pc = pcRef.current;
    if (!pc || !stream) return;
    const videoTrack = stream.getVideoTracks()[0];
    const audioTrack = stream.getAudioTracks()[0];
    pc.getSenders().forEach((sender) => {
      const track = sender.track;
      if (!track) return;
      if (track.kind === "video" && videoTrack) sender.replaceTrack(videoTrack).catch(() => {});
      if (track.kind === "audio" && audioTrack) sender.replaceTrack(audioTrack).catch(() => {});
    });
  }, [stream]);

  useEffect(() => {
    if (enabled && stream) return;
    const pc = pcRef.current;
    if (pc) {
      try {
        pc.close();
      } catch {
        // already closed
      }
      pcRef.current = null;
    }
    setState("idle");
  }, [enabled, stream]);

  useEffect(() => {
    if (!sessionId || !cameraId || !enabled || !stream) return;
    let cancelled = false;

    const closePeer = () => {
      if (pcRef.current) {
        try {
          pcRef.current.close();
        } catch {
          // already closed
        }
        pcRef.current = null;
      }
    };

    const answerOffer = async (description) => {
      closePeer();
      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      pc.ondatachannel = (event) => {
        const channel = event.channel;
        channel.onmessage = async (messageEvent) => {
          const message = safeParse(messageEvent.data);
          if (message?.kind !== "command" || !message.id) return;
          try {
            const state = await onControl?.({
              command: message.command,
              value: message.value,
            });
            if (channel.readyState === "open") {
              channel.send(
                JSON.stringify({ kind: "state", id: message.id, ok: true, state: state || {} }),
              );
            }
          } catch (error) {
            if (channel.readyState === "open") {
              channel.send(
                JSON.stringify({
                  kind: "state",
                  id: message.id,
                  ok: false,
                  error: error?.message || "Commande non prise en charge.",
                }),
              );
            }
          }
        };
      };

      const queued = [];
      let flushTimer = null;
      const flush = () => {
        flushTimer = null;
        if (!queued.length) return;
        const batch = queued.splice(0, 12);
        sendSignal({ sessionId, cameraId, role: "camera", type: "candidate", payload: batch });
        if (queued.length && !flushTimer) flushTimer = setTimeout(flush, 350);
      };
      pc.onicecandidate = (event) => {
        if (!event.candidate) return;
        queued.push(event.candidate.toJSON());
        if (!flushTimer) flushTimer = setTimeout(flush, 350);
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "connected") setState("connected");
        else if (pc.connectionState === "connecting") setState("connecting");
        else if (pc.connectionState === "failed") setState("error");
        else if (pc.connectionState === "disconnected") setState("reconnecting");
        else if (pc.connectionState === "closed") setState("idle");
      };

      await pc.setRemoteDescription(description);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await sendSignal({
        sessionId,
        cameraId,
        role: "camera",
        type: "answer",
        payload: pc.localDescription.toJSON(),
      });
      setState("connecting");
    };

    (async () => {
      const orderedSignals = [...signals].sort(
        (left, right) => new Date(left.created_date || 0) - new Date(right.created_date || 0),
      );
      for (const signal of orderedSignals) {
        if (cancelled) return;
        if (processedRef.current.has(signal.id)) continue;
        processedRef.current.add(signal.id);
        const payload = safeParse(signal.payload);
        if (!payload) continue;
        try {
          if (signal.type === "offer") {
            await answerOffer(payload);
          } else if (signal.type === "candidate" && pcRef.current) {
            const candidates = Array.isArray(payload) ? payload : [payload];
            for (const candidate of candidates) {
              await pcRef.current.addIceCandidate(candidate).catch(() => {});
            }
          }
        } catch {
          setState("error");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [sessionId, cameraId, enabled, stream, signals, onControl]);

  useEffect(
    () => () => {
      if (pcRef.current) {
        try {
          pcRef.current.close();
        } catch {
          // already closed
        }
        pcRef.current = null;
      }
    },
    [],
  );

  return { state };
}
