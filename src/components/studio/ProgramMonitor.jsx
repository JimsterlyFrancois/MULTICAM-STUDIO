import { useEffect, useRef } from "react";
import { Maximize2, Minimize2, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDuration } from "@/lib/format";

function SourceLayer({ source, active, onRef }) {
  const ref = useRef(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (element.srcObject !== source.stream) element.srcObject = source.stream || null;
  }, [source.stream]);

  useEffect(() => {
    const element = ref.current;
    onRef?.(source.id, element);
    return () => onRef?.(source.id, null);
  }, [source.id, onRef]);

  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted
      className={cn(
        "absolute inset-0 h-full w-full object-cover transition-opacity duration-500",
        active ? "opacity-100" : "opacity-0",
      )}
    />
  );
}

function MonitorButton({ onClick, label, active, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        "grid h-8 w-8 place-items-center rounded-md border border-white/15 text-white/80 backdrop-blur transition-colors hover:bg-white/15 hover:text-white",
        active && "bg-white/20 text-white",
      )}
    >
      {children}
    </button>
  );
}

export default function ProgramMonitor({
  sources = [],
  activeId,
  activeName,
  recordingState = "idle",
  elapsed = 0,
  onSourceRef,
  soundOn,
  onToggleSound,
  fullscreen,
  onToggleFullscreen,
}) {
  const audioRef = useRef(null);
  const activeStream = sources.find((source) => source.id === activeId)?.stream;

  useEffect(() => {
    const element = audioRef.current;
    if (!element) return;
    element.srcObject = soundOn ? activeStream || null : null;
  }, [activeStream, soundOn]);

  const isRecording = recordingState === "recording";
  const isPaused = recordingState === "paused";

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-black">
      <div className="relative aspect-video w-full">
        {sources.map((source) => (
          <SourceLayer
            key={source.id}
            source={source}
            active={source.id === activeId}
            onRef={onSourceRef}
          />
        ))}

        {sources.length === 0 && (
          <div className="absolute inset-0 grid place-items-center px-6 text-center">
            <div>
              <p className="font-display text-lg font-semibold uppercase tracking-[0.16em] text-white/80">
                Aucune source vidéo
              </p>
              <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-white/45">
                Activez la caméra de cet appareil ou demandez à une caméra de rejoindre la
                session avec le code d'accès.
              </p>
            </div>
          </div>
        )}

        {isRecording && (
          <div className="pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-onair/80" />
        )}

        <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 bg-gradient-to-b from-black/75 to-transparent px-3 py-2.5">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2 py-1 font-display text-[10px] font-semibold uppercase tracking-[0.18em]",
                isRecording
                  ? "bg-onair text-white"
                  : isPaused
                    ? "bg-standby text-black"
                    : "bg-white/10 text-white/75",
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full bg-current",
                  isRecording && "tally-live",
                )}
              />
              {isRecording ? "REC" : isPaused ? "PAUSE" : "PRÊT"}
            </span>
            <span className="font-mono text-xs tabular-nums text-white/85">
              {formatDuration(elapsed)}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <MonitorButton
              onClick={onToggleSound}
              label={soundOn ? "Couper le son" : "Écouter le programme"}
              active={soundOn}
            >
              {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </MonitorButton>
            <MonitorButton
              onClick={onToggleFullscreen}
              label={fullscreen ? "Quitter le plein écran" : "Plein écran"}
              active={fullscreen}
            >
              {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </MonitorButton>
          </div>
        </div>

        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/85 to-transparent px-3 py-2.5">
          <div className="min-w-0">
            <p className="font-display text-[10px] uppercase tracking-[0.22em] text-white/45">
              À l'antenne
            </p>
            <p className="truncate font-display text-lg font-semibold uppercase leading-tight text-white">
              {activeName || "Aucune source"}
            </p>
          </div>
          <span className="shrink-0 rounded-md border border-white/15 px-2 py-1 font-display text-[10px] uppercase tracking-[0.18em] text-white/60">
            Programme
          </span>
        </div>
      </div>
      <audio ref={audioRef} autoPlay playsInline className="hidden" />
    </div>
  );
}