import { useCallback, useEffect, useState } from "react";

const RESOLUTION_HEIGHTS = { "480p": 480, "720p": 720, "1080p": 1080 };

export function useLocalCamera({ enabled, facing = "back", resolution = "720p", audio = true }) {
  const [stream, setStream] = useState(null);
  const [error, setError] = useState(null);
  const [torchOn, setTorchOn] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setStream(null);
      setTorchOn(false);
      return undefined;
    }
    let active = true;
    let current = null;

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("Caméra non disponible sur cet appareil");
        }
        const height = RESOLUTION_HEIGHTS[resolution] || 720;
        current = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: facing === "front" ? "user" : "environment",
            width: { ideal: Math.round((height * 16) / 9) },
            height: { ideal: height },
          },
          audio,
        });
        if (!active) {
          current.getTracks().forEach((track) => track.stop());
          return;
        }
        setStream(current);
        setError(null);
      } catch (mediaError) {
        if (!active) return;
        setStream(null);
        setError(
          mediaError?.name === "NotAllowedError"
            ? "Accès refusé : autorisez la caméra et le micro dans le navigateur."
            : "Caméra indisponible : vérifiez les autorisations de l'appareil.",
        );
      }
    })();

    return () => {
      active = false;
      current?.getTracks().forEach((track) => track.stop());
    };
  }, [enabled, facing, resolution, audio]);

  const setTorch = useCallback(async (value) => {
    const track = stream?.getVideoTracks?.()[0];
    if (!track) return false;
    try {
      await track.applyConstraints({ advanced: [{ torch: Boolean(value) }] });
      setTorchOn(Boolean(value));
      return true;
    } catch {
      setTorchOn(false);
      return false;
    }
  }, [stream]);

  return { stream, error, torchOn, setTorch };
}
