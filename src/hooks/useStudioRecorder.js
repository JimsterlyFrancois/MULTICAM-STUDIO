import { useCallback, useRef, useState } from "react";
import { StudioRecorder } from "@/lib/studioRecorder";

export function useStudioRecorder({ draw, getAudioStream, resolution = "720p" }) {
  const [state, setState] = useState("idle");
  const [elapsed, setElapsed] = useState(0);
  const recorderRef = useRef(null);
  const drawRef = useRef(draw);
  const audioRef = useRef(getAudioStream);
  drawRef.current = draw;
  audioRef.current = getAudioStream;

  const start = useCallback(async () => {
    if (recorderRef.current) return;
    const canvas = document.createElement("canvas");
    canvas.width = resolution === "1080p" ? 1920 : 1280;
    canvas.height = resolution === "1080p" ? 1080 : 720;

    const recorder = new StudioRecorder({
      canvas,
      draw: (ctx, width, height) => drawRef.current?.(ctx, width, height),
      fps: 30,
      onTick: (seconds) => setElapsed(seconds),
    });
    await recorder.start({ audioStream: audioRef.current?.() ?? null });
    recorderRef.current = recorder;
    setElapsed(0);
    setState("recording");
  }, [resolution]);

  const pause = useCallback(() => {
    recorderRef.current?.pause();
    setState("paused");
  }, []);

  const resume = useCallback(() => {
    recorderRef.current?.resume();
    setState("recording");
  }, []);

  const stop = useCallback(async () => {
    const recorder = recorderRef.current;
    recorderRef.current = null;
    setState("idle");
    if (!recorder) return null;
    const result = await recorder.stop();
    setElapsed(0);
    return result;
  }, []);

  const setAudioStream = useCallback((stream) => {
    recorderRef.current?.setAudioStream(stream);
  }, []);

  return { state, elapsed, start, pause, resume, stop, setAudioStream };
}