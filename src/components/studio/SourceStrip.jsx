import { Plus, Video } from "lucide-react";
import StreamVideo from "@/components/studio/StreamVideo";
import { cn } from "@/lib/utils";

export default function SourceStrip({ items = [], activeId, onSelect, onAddLocal, localActive }) {
  return (
    <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            className={cn(
              "group relative w-[126px] shrink-0 overflow-hidden rounded-xl border bg-black text-left transition-all sm:w-[150px]",
              isActive
                ? "border-onair ring-2 ring-onair/40"
                : "border-border/80 hover:border-foreground/30",
            )}
          >
            <div className="relative aspect-video w-full">
              {item.stream ? (
                <StreamVideo stream={item.stream} />
              ) : (
                <div className="grid h-full w-full place-items-center bg-secondary/60">
                  <Video className="h-5 w-5 text-muted-foreground/60" />
                </div>
              )}
              {isActive && (
                <span className="absolute left-1.5 top-1.5 rounded bg-onair px-1.5 py-0.5 font-display text-[9px] font-semibold uppercase tracking-[0.14em] text-white">
                  Antenne
                </span>
              )}
              {!item.stream && (
                <span className="absolute inset-x-1.5 bottom-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-white/70">
                  Hors ligne
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 px-2 py-1.5">
              <span
                className={cn(
                  "h-1.5 w-1.5 shrink-0 rounded-full",
                  item.stream ? "bg-live" : "bg-muted-foreground/40",
                )}
              />
              <span className="truncate font-display text-[11px] font-semibold uppercase tracking-[0.1em]">
                {item.name}
              </span>
            </div>
          </button>
        );
      })}

      {!localActive && (
        <button
          type="button"
          onClick={onAddLocal}
          className="flex w-[126px] shrink-0 flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border bg-card/40 px-2 py-4 text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground sm:w-[150px]"
        >
          <Plus className="h-4 w-4" />
          <span className="font-display text-[10px] uppercase tracking-[0.14em]">
            Caméra réalisateur
          </span>
        </button>
      )}
    </div>
  );
}