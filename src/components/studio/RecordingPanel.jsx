import { Circle, Loader2, Pause, Play, Square } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDuration } from "@/lib/format";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function RecordingPanel({
  state,
  elapsed,
  onStart,
  onPause,
  onResume,
  onStop,
  saving,
  recordQuality,
  onQualityChange,
  sourceCount,
}) {
  const isRecording = state === "recording";
  const isPaused = state === "paused";

  return (
    <div className="panel flex flex-wrap items-center gap-3 p-3 sm:p-4">
      {!isRecording && !isPaused ? (
        <button
          type="button"
          onClick={onStart}
          disabled={sourceCount === 0}
          className="flex items-center gap-2 rounded-xl bg-onair px-4 py-2.5 font-display text-sm font-semibold uppercase tracking-[0.12em] text-white transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Circle className="h-3.5 w-3.5 fill-current" />
          Enregistrer
        </button>
      ) : (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={isRecording ? onPause : onResume}
            className="flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 font-display text-sm font-semibold uppercase tracking-[0.12em] transition-colors hover:bg-accent"
          >
            {isRecording ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {isRecording ? "Pause" : "Reprendre"}
          </button>
          <button
            type="button"
            onClick={onStop}
            disabled={saving}
            className="flex items-center gap-2 rounded-xl bg-foreground px-3.5 py-2.5 font-display text-sm font-semibold uppercase tracking-[0.12em] text-background transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Square className="h-3.5 w-3.5 fill-current" />}
            Arrêter
          </button>
        </div>
      )}

      <div className="flex items-center gap-2">
        <span
          className={cn(
            "flex items-center gap-1.5 rounded-md px-2 py-1 font-display text-[10px] font-semibold uppercase tracking-[0.18em]",
            isRecording
              ? "bg-onair/15 text-onair"
              : isPaused
                ? "bg-standby/15 text-standby"
                : "bg-secondary text-muted-foreground",
          )}
        >
          <span className={cn("h-1.5 w-1.5 rounded-full bg-current", isRecording && "tally-live")} />
          {isRecording ? "Enregistrement" : isPaused ? "En pause" : "Prêt"}
        </span>
        <span className="font-mono text-lg tabular-nums">{formatDuration(elapsed)}</span>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <span className="label-xs hidden sm:inline">Qualité finale</span>
        <Select value={recordQuality} onValueChange={onQualityChange} disabled={isRecording || isPaused}>
          <SelectTrigger className="h-9 w-[120px] text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="720p">720p · HD</SelectItem>
            <SelectItem value="1080p">1080p · Full HD</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}