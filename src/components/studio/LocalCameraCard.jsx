import { Camera, CameraOff, Lightbulb, SwitchCamera } from "lucide-react";
import { cn } from "@/lib/utils";

export default function LocalCameraCard({
  enabled,
  onToggle,
  facing,
  onFlip,
  torchOn,
  onTorch,
  error,
  stream,
}) {
  return (
    <section className="panel p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-sm font-semibold uppercase tracking-[0.14em]">
          Caméra du PC (facultative)
        </h2>
        <button
          type="button"
          onClick={onToggle}
          className={cn(
            "rounded-lg border px-2.5 py-1 font-display text-[10px] font-semibold uppercase tracking-[0.14em] transition-colors",
            enabled
              ? "border-live/40 bg-live/10 text-live"
              : "border-border text-muted-foreground hover:text-foreground",
          )}
        >
          {enabled ? "Active" : "Activer"}
        </button>
      </div>

      <div className="mt-3 overflow-hidden rounded-xl border border-border/70 bg-black">
        <div className="relative aspect-video">
          {stream ? (
            <video
              ref={(element) => {
                if (element && element.srcObject !== stream) element.srcObject = stream;
              }}
              autoPlay
              playsInline
              muted
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="grid h-full w-full place-items-center">
              <CameraOff className="h-5 w-5 text-muted-foreground/60" />
            </div>
          )}
        </div>
      </div>

      {error && <p className="mt-2 text-[11px] leading-relaxed text-onair">{error}</p>}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onFlip}
          className="flex items-center justify-center gap-1.5 rounded-lg border border-border py-2 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <SwitchCamera className="h-3.5 w-3.5" />
          {facing === "front" ? "Avant" : "Arrière"}
        </button>
        <button
          type="button"
          onClick={onTorch}
          disabled={!enabled}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-lg border py-2 text-[11px] font-medium transition-colors disabled:opacity-40",
            torchOn
              ? "border-standby/50 bg-standby/10 text-standby"
              : "border-border text-muted-foreground hover:text-foreground",
          )}
        >
          <Lightbulb className="h-3.5 w-3.5" />
          Torche
        </button>
      </div>
      <p className="mt-2 flex items-center gap-1 text-[10px] text-muted-foreground">
        <Camera className="h-3 w-3" />
        La caméra du PC est facultative. Les téléphones connectés peuvent assurer toute la captation.
      </p>
    </section>
  );
}