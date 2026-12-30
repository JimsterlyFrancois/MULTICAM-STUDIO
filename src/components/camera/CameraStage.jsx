import { CameraOff, ChevronLeft, Circle, FlipHorizontal2, Lightbulb, Loader2, Settings2, Square } from "lucide-react";
import { cn } from "@/lib/utils";
import JoinCode from "@/components/studio/JoinCode";

const LINK_LABELS = {
  idle: { label: "Non transmise", tone: "bg-muted-foreground/50" },
  connecting: { label: "Connexion…", tone: "bg-standby" },
  connected: { label: "Reliée à la régie", tone: "bg-live" },
  reconnecting: { label: "Reconnexion…", tone: "bg-standby" },
  error: { label: "Erreur de transmission", tone: "bg-onair" },
};

export default function CameraStage({
  session,
  participant,
  stream,
  error,
  onAir,
  linkState,
  transmitting,
  onToggle,
  facing,
  onFlip,
  torchOn,
  onTorch,
  onSettings,
  onLeave,
  ended,
}) {
  const link = LINK_LABELS[linkState] || LINK_LABELS.idle;

  return (
    <div className="relative min-h-[100svh] w-full overflow-hidden bg-black">
      {stream ? (
        <video
          ref={(element) => {
            if (element && element.srcObject !== stream) element.srcObject = stream;
          }}
          autoPlay
          playsInline
          muted
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 grid place-items-center px-8 text-center">
          <div>
            <CameraOff className="mx-auto h-7 w-7 text-white/40" />
            <p className="mt-3 font-display text-lg font-semibold uppercase tracking-[0.16em] text-white/80">
              Caméra en attente
            </p>
            <p className="mx-auto mt-2 max-w-xs text-xs leading-relaxed text-white/45">
              Démarrez la transmission pour envoyer votre image à la régie. Vous pouvez vérifier
              votre cadrage ici.
            </p>
          </div>
        </div>
      )}

      {onAir && <div className="pointer-events-none absolute inset-0 ring-4 ring-inset ring-onair/80" />}

      <div className="absolute inset-x-0 top-0 flex items-start gap-2 bg-gradient-to-b from-black/80 to-transparent p-3">
        <button
          type="button"
          onClick={onLeave}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/15 text-white/80 backdrop-blur transition-colors hover:bg-white/10"
          aria-label="Quitter la session"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-[10px] uppercase tracking-[0.22em] text-white/50">
            {session?.title || "Session"}
          </p>
          <h1 className="truncate font-display text-lg font-semibold uppercase leading-tight text-white">
            {participant?.name || "Caméra"}
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-[11px] text-white/60">
            <span className={cn("h-1.5 w-1.5 rounded-full", link.tone)} />
            {link.label}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {onAir && (
            <span className="flex items-center gap-1.5 rounded-md bg-onair px-2 py-1 font-display text-[10px] font-semibold uppercase tracking-[0.16em] text-white">
              <Circle className="h-2 w-2 fill-current" />
              À l'antenne
            </span>
          )}
          <button
            type="button"
            onClick={onSettings}
            className="grid h-9 w-9 place-items-center rounded-lg border border-white/15 text-white/80 backdrop-blur transition-colors hover:bg-white/10"
            aria-label="Réglages caméra"
          >
            <Settings2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {session?.join_code && (
        <div className="absolute right-3 top-[92px] rounded-lg border border-white/15 bg-black/40 px-2 py-1 backdrop-blur">
          <span className="font-mono text-[10px] tracking-[0.22em] text-white/70">
            {session.join_code}
          </span>
        </div>
      )}

      {error && (
        <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 rounded-xl border border-onair/40 bg-black/80 p-3 text-center backdrop-blur">
          <p className="text-xs leading-relaxed text-white/80">{error}</p>
        </div>
      )}

      {ended && (
        <div className="absolute inset-0 grid place-items-center bg-black/85 px-8 text-center backdrop-blur">
          <div>
            <p className="font-display text-xl font-semibold uppercase tracking-[0.12em] text-white">
              Session terminée
            </p>
            <p className="mx-auto mt-2 max-w-xs text-xs leading-relaxed text-white/50">
              Le réalisateur a clôturé la production. Votre appareil peut rejoindre une nouvelle
              session.
            </p>
            <button
              type="button"
              onClick={onLeave}
              className="mt-4 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-black"
            >
              Retour à l'accueil caméra
            </button>
          </div>
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-3 pb-5 pt-10">
        <div className="mx-auto flex max-w-md items-center justify-between gap-2">
          <button
            type="button"
            onClick={onFlip}
            className="grid h-12 w-12 place-items-center rounded-full border border-white/20 text-white/85 backdrop-blur transition-colors hover:bg-white/10"
            aria-label="Changer de caméra"
          >
            <FlipHorizontal2 className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={onToggle}
            className={cn(
              "flex h-16 flex-1 items-center justify-center gap-2 rounded-full font-display text-sm font-semibold uppercase tracking-[0.14em] transition-transform active:scale-[0.98]",
              transmitting
                ? "bg-white text-black"
                : "bg-onair text-white shadow-[0_0_30px_hsl(var(--onair)/0.35)]",
            )}
          >
            {transmitting ? (
              <>
                <Square className="h-4 w-4 fill-current" />
                Arrêter
              </>
            ) : (
              <>
                <Circle className="h-4 w-4 fill-current" />
                Transmettre
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onTorch}
            className={cn(
              "grid h-12 w-12 place-items-center rounded-full border backdrop-blur transition-colors",
              torchOn
                ? "border-standby/60 bg-standby/20 text-standby"
                : "border-white/20 text-white/85 hover:bg-white/10",
            )}
            aria-label="Lampe torche"
          >
            <Lightbulb className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-2.5 text-center font-display text-[10px] uppercase tracking-[0.2em] text-white/40">
          {facing === "front" ? "Caméra avant" : "Caméra arrière"} ·{" "}
          {transmitting ? "En transmission" : "Image locale"}
        </p>
      </div>

      {transmitting && linkState === "connecting" && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/60 p-3 backdrop-blur">
          <Loader2 className="h-5 w-5 animate-spin text-white/80" />
        </div>
      )}
    </div>
  );
}