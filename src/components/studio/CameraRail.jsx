import { Radio, Wifi, WifiOff, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { connectionMeta, relativeFrom } from "@/lib/format";
import { effectiveConnectionState } from "@/lib/studio";

export default function CameraRail({ participants = [], activeId, onSelect }) {
  const connected = participants.filter(
    (participant) => effectiveConnectionState(participant) === "transmitting",
  ).length;

  return (
    <section className="panel p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-sm font-semibold uppercase tracking-[0.14em]">
          Sources caméra
        </h2>
        <span className="font-mono text-[11px] text-muted-foreground">
          {participants.length + 1}/5
        </span>
      </div>

      <ul className="mt-3 space-y-2">
        {participants.length === 0 && (
          <li className="rounded-xl border border-dashed border-border px-3 py-4 text-center text-[11px] leading-relaxed text-muted-foreground">
            Aucune caméra connectée.
            <br />
            Partagez le code d'accès pour en ajouter.
          </li>
        )}

        {participants.map((participant) => {
          const state = effectiveConnectionState(participant);
          const meta = connectionMeta(state);
          const isActive = participant.id === activeId;
          return (
            <li key={participant.id}>
              <button
                type="button"
                onClick={() => onSelect(participant.id)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors",
                  isActive
                    ? "border-onair/60 bg-onair/5"
                    : "border-border/70 hover:bg-accent/50",
                )}
              >
                <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-secondary">
                  {state === "transmitting" ? (
                    <Wifi className="h-4 w-4 text-live" />
                  ) : state === "disconnected" ? (
                    <WifiOff className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Radio className="h-4 w-4 text-standby" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-[13px] font-semibold uppercase tracking-[0.08em]">
                    {participant.name}
                  </p>
                  <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
                    {meta.label}
                    <span className="text-muted-foreground/60">
                      · {relativeFrom(participant.last_seen)}
                    </span>
                  </p>
                </div>
                {participant.torch && <Zap className="h-3.5 w-3.5 text-standby" />}
                {isActive && (
                  <span className="rounded bg-onair px-1.5 py-0.5 font-display text-[9px] font-semibold uppercase tracking-[0.14em] text-white">
                    Antenne
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      <p className="mt-3 text-[11px] text-muted-foreground">
        {connected} caméra{connected > 1 ? "s" : ""} en transmission
      </p>
    </section>
  );
}