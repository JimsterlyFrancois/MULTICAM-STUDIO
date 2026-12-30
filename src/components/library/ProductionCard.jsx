import { Download, Film, Loader2, MoreVertical, Pencil, Play, Share2, Trash2 } from "lucide-react";
import { formatBytes, formatDate, formatDuration } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function ProductionCard({
  production,
  offline,
  onPlay,
  onRename,
  onDelete,
  onShare,
  onExport,
  downloading = false,
}) {
  return (
    <article className="panel group overflow-hidden">
      <button
        type="button"
        onClick={onPlay}
        className="relative block w-full overflow-hidden bg-black text-left"
      >
        <div className="relative aspect-video w-full">
          <div className="absolute inset-0 hatch bg-gradient-to-br from-secondary via-background to-secondary/40" />
          <div className="absolute inset-0 grid place-items-center">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white backdrop-blur transition-transform group-hover:scale-105">
              <Play className="h-4 w-4 fill-current" />
            </span>
          </div>
          <span className="absolute bottom-2 left-2 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[10px] text-white/80">
            {formatDuration(production.duration_seconds)}
          </span>
          {offline && (
            <span className="absolute right-2 top-2 rounded bg-live/20 px-1.5 py-0.5 font-display text-[9px] uppercase tracking-[0.14em] text-live">
              Hors ligne
            </span>
          )}
        </div>
      </button>

      <div className="flex items-start gap-2 p-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{production.title}</p>
          <p className="truncate text-[11px] text-muted-foreground">
            {formatDate(production.recorded_at)} · {formatBytes(production.size_bytes)}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
            {production.camera_count || 1} caméra{(production.camera_count || 1) > 1 ? "s" : ""}
            {production.session_title ? ` · ${production.session_title}` : ""}
          </p>
        </div>
        <Button
          variant="outline"
          size="icon"
          className="h-9 w-9 shrink-0"
          aria-label="Télécharger la vidéo sur l'appareil"
          onClick={onExport}
          disabled={downloading}
        >
          {downloading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 shrink-0"
              aria-label="Actions de la production"
            >
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onClick={onPlay}>
              <Play className="mr-2 h-3.5 w-3.5" /> Lire
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onRename}>
              <Pencil className="mr-2 h-3.5 w-3.5" /> Renommer
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onShare}>
              <Share2 className="mr-2 h-3.5 w-3.5" /> Partager
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onExport}>
              <Download className="mr-2 h-3.5 w-3.5" /> Télécharger
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onDelete} className="text-onair focus:text-onair">
              <Trash2 className="mr-2 h-3.5 w-3.5" /> Supprimer
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </article>
  );
}

export function EmptyLibrary() {
  return (
    <div className="rounded-2xl border border-dashed border-border px-6 py-16 text-center">
      <Film className="mx-auto h-6 w-6 text-muted-foreground" />
      <p className="mt-3 font-display text-lg font-semibold uppercase tracking-[0.1em]">
        Bibliothèque vide
      </p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
        Lancez un enregistrement depuis la régie : la production apparaîtra ici avec sa durée et
        sa taille.
      </p>
    </div>
  );
}