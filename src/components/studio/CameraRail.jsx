import {
  Camera,
  CameraOff,
  Flashlight,
  Mic,
  MicOff,
  Radio,
  WifiOff,
} from "lucide-react";
import { cn } from "@/lib/utils";
import StreamVideo from "@/components/studio/StreamVideo";

function ControlButton({ label, disabled, active, onClick, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 text-[11px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-35",
        active
          ? "border-standby/50 bg-standby/10 text-standby"
          : "border-border/70 text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
      {label}
    </button>
  );
}

export default function CameraRail({
  items = [],
  activeId,
  onSelect,
  controlStates = {},
  onCommand,
}) {
  const remoteCount = items.filter((item) => item.id !== "local").length;
  const transmitting = items.filter((item) => item.id !== "local" && item.stream).length;

  return (
    <section className="panel min-w-0 p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-sm font-semibold uppercase tracking-[0.14em]">
          Caméras connectées
        </h2>
        <span className="font-mono text-[11px] text-muted-foreground">
          {transmitting}/{Math.max(4, remoteCount)} en direct
        </span>
      </div>

      {items.length === 0 ? (
        <div className="mt-3 rounded-xl border border-dashed border-border px-3 py-7 text-center">
          <CameraOff className="mx-auto h-5 w-5 text-muted-foreground/50" />
          <p className="mt-2 text-xs text-muted-foreground">
            Aucune image reçue. Partagez le code d'appairage aux téléphones.
          </p>
        </div>
      ) : (
        <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
          {items.map((item) => {
            const isLocal = item.id === "local";
            const control = controlStates[item.id] || {};
            const microphoneMuted = control.microphoneMuted ?? item.microphone_muted ?? false;
            const torchOn = control.torchOn ?? item.torch ?? false;
            const commandReady = Boolean(item.stream && control.channelOpen);
            const selected = activeId === item.id;

            return (
              <article
                key={item.id}
                className={cn(
                  "w-[230px] shrink-0 overflow-hidden rounded-xl border bg-card/60 transition-colors",
                  selected ? "border-onair/70 ring-1 ring-onair/30" : "border-border/70",
                )}
              >
                <button
                  type="button"
                  onClick={() => onSelect(item.id)}
                  className="block w-full text-left"
                >
                  <div className="relative aspect-video bg-black">
                    {item.stream ? (
                      <StreamVideo stream={item.stream} />
                    ) : (
                      <div className="grid h-full w-full place-items-center text-muted-foreground/50">
                        {item.id === "local" ? (
                          <CameraOff className="h-5 w-5" />
                        ) : (
                          <WifiOff className="h-5 w-5" />
                        )}
                      </div>
                    )}
                    <span
                      className={cn(
                        "absolute left-2 top-2 rounded px-1.5 py-1 font-display text-[9px] font-semibold uppercase tracking-[0.14em]",
                        selected ? "bg-onair text-white" : "bg-black/70 text-white/80",
                      )}
                    >
                      {selected ? "Programme" : item.stream ? "En direct" : "En attente"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                    <span className="truncate font-display text-xs font-semibold uppercase tracking-[0.1em]">
                      {item.name}
                    </span>
                    <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          item.stream ? "bg-live" : "bg-muted-foreground/40",
                        )}
                      />
                      {item.stream ? "Flux reçu" : "Hors ligne"}
                    </span>
                  </div>
                </button>

                {!isLocal && (
                  <div className="flex gap-2 border-t border-border/60 p-2">
                    <ControlButton
                      label={microphoneMuted ? "Micro coupé" : "Micro actif"}
                      disabled={!commandReady || control.pending === "microphone"}
                      active={microphoneMuted}
                      onClick={() => onCommand(item.id, "microphone", !microphoneMuted)}
                    >
                      {microphoneMuted ? (
                        <MicOff className="h-3.5 w-3.5" />
                      ) : (
                        <Mic className="h-3.5 w-3.5" />
                      )}
                    </ControlButton>
                    <ControlButton
                      label={torchOn ? "Flash allumé" : "Flash éteint"}
                      disabled={!commandReady || control.pending === "torch"}
                      active={torchOn}
                      onClick={() => onCommand(item.id, "torch", !torchOn)}
                    >
                      <Flashlight className="h-3.5 w-3.5" />
                    </ControlButton>
                  </div>
                )}

                {control.error && (
                  <p className="px-2.5 pb-2 text-[10px] leading-relaxed text-onair">
                    {control.error}
                  </p>
                )}
                {isLocal && (
                  <div className="flex items-center gap-1.5 border-t border-border/60 px-2.5 py-2 text-[10px] text-muted-foreground">
                    <Radio className="h-3 w-3" />
                    Caméra locale du PC
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
