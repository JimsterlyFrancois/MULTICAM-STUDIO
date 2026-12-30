import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Download, HardDrive, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cloudflare } from "@/api/cloudflareClient";
import { items } from "@/lib/db";
import { formatBytes, formatDate } from "@/lib/format";
import { deviceId } from "@/lib/guest";
import {
  deleteLocalVideo,
  getLocalVideo,
  localVideoIds,
  storageEstimate,
} from "@/lib/offlineLibrary";
import ProductionCard, { EmptyLibrary } from "@/components/library/ProductionCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authed/library")({
  component: LibraryPage,
});

function LibraryPage() {
  const [productions, setProductions] = useState([]);
  const [offlineIds, setOfflineIds] = useState([]);
  const [storage, setStorage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [playing, setPlaying] = useState(null);
  const [sourceUrl, setSourceUrl] = useState(null);
  const [renaming, setRenaming] = useState(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleting, setDeleting] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);

  const load = async () => {
    try {
      const page = await cloudflare.entities.Production.filter(
        { device_id: deviceId() },
        { sort: "-recorded_at", limit: 50 },
      );
      setProductions(items(page));
    } catch {
      setProductions([]);
    } finally {
      setLoading(false);
    }
    setOfflineIds(await localVideoIds());
    setStorage(await storageEstimate());
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(
    () => () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    },
    [sourceUrl],
  );

  const resolveBlob = async (production) => getLocalVideo(production.id);

  const openPlayer = async (production) => {
    setPlaying(production);
    setSourceUrl(null);
    const blob = await resolveBlob(production);
    if (blob) {
      setSourceUrl(URL.createObjectURL(blob));
      return;
    }
    if (production.file_uri) {
      try {
        const { signed_url } = await cloudflare.integrations.Core.CreateFileSignedUrl({
          file_uri: production.file_uri,
        });
        setSourceUrl(signed_url);
      } catch {
        toast.error("La vidéo n'est pas disponible pour le moment.");
      }
    }
  };

  const closePlayer = () => {
    if (sourceUrl?.startsWith("blob:")) URL.revokeObjectURL(sourceUrl);
    setSourceUrl(null);
    setPlaying(null);
  };

  const exportVideo = async (production) => {
    setDownloadingId(production.id);
    try {
      const blob = await resolveBlob(production);
      let url = null;
      let temporary = false;
      if (blob) {
        url = URL.createObjectURL(blob);
        temporary = true;
      } else if (production.file_uri) {
        const { signed_url } = await cloudflare.integrations.Core.CreateFileSignedUrl({
          file_uri: production.file_uri,
        });
        url = signed_url;
      }
      if (!url) {
        toast.error("Aucun fichier disponible pour cette production.");
        return;
      }
      const mime = production.mime_type || blob?.type || "video/mp4";
      const extension = mime.includes("mp4") ? "mp4" : "webm";
      const safeTitle = (production.title || "production").replace(/[\\/:*?"<>|]+/g, "-").trim();
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${safeTitle}.${extension}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      if (temporary) setTimeout(() => URL.revokeObjectURL(url), 4000);
      toast.success(`Fichier ${extension.toUpperCase()} enregistré dans les téléchargements.`);
    } catch {
      toast.error("Le téléchargement a échoué.");
    } finally {
      setDownloadingId(null);
    }
  };

  const shareVideo = async (production) => {
    const blob = await resolveBlob(production);
    const extension = (production.mime_type || "video/webm").includes("mp4") ? "mp4" : "webm";
    if (blob && navigator.canShare) {
      const file = new File([blob], `${production.title}.${extension}`, {
        type: production.mime_type || "video/webm",
      });
      if (navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: production.title });
          return;
        } catch {
          // the user cancelled or sharing was refused
        }
      }
    }
    await exportVideo(production);
  };

  const submitRename = async () => {
    if (!renaming) return;
    const nextTitle = renameValue.trim();
    if (!nextTitle) return;
    try {
      await cloudflare.entities.Production.update(renaming.id, { title: nextTitle });
      setProductions((prev) =>
        prev.map((item) => (item.id === renaming.id ? { ...item, title: nextTitle } : item)),
      );
      toast.success("Production renommée.");
    } catch {
      toast.error("Le renommage a échoué.");
    } finally {
      setRenaming(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await cloudflare.entities.Production.delete(deleting.id);
      await deleteLocalVideo(deleting.id);
      setProductions((prev) => prev.filter((item) => item.id !== deleting.id));
      setOfflineIds((prev) => prev.filter((id) => id !== deleting.id));
      toast.success("Production supprimée.");
    } catch {
      toast.error("La suppression a échoué.");
    } finally {
      setDeleting(null);
    }
  };

  const totalSize = productions.reduce((sum, item) => sum + (item.size_bytes || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label-xs">Productions</p>
          <h1 className="mt-1 font-display text-3xl font-semibold uppercase tracking-[0.04em] sm:text-4xl">
            Bibliothèque
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {productions.length} production{productions.length > 1 ? "s" : ""} ·{" "}
            {formatBytes(totalSize)}
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-border/80 px-3 py-2 text-[11px] text-muted-foreground">
          <HardDrive className="h-3.5 w-3.5" />
          {storage
            ? `${formatBytes(storage.usage)} utilisés sur ${formatBytes(storage.quota)}`
            : "Stockage local"}
        </div>
      </div>

      {loading ? (
        <div className="grid place-items-center py-16">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : productions.length === 0 ? (
        <EmptyLibrary />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {productions.map((production) => (
            <ProductionCard
              key={production.id}
              production={production}
              offline={offlineIds.includes(production.id)}
              downloading={downloadingId === production.id}
              onPlay={() => openPlayer(production)}
              onRename={() => {
                setRenaming(production);
                setRenameValue(production.title);
              }}
              onDelete={() => setDeleting(production)}
              onShare={() => shareVideo(production)}
              onExport={() => exportVideo(production)}
            />
          ))}
        </div>
      )}

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        Les productions enregistrées sur cet appareil restent lisibles sans connexion. Une vidéo
        n'est jamais supprimée automatiquement, même hors ligne.
      </p>

      <Dialog open={Boolean(playing)} onOpenChange={(value) => !value && closePlayer()}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="font-display text-lg uppercase tracking-[0.06em]">
              {playing?.title}
            </DialogTitle>
            <DialogDescription>
              {playing ? `${formatDate(playing.recorded_at)} · ${formatBytes(playing.size_bytes)}` : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="overflow-hidden rounded-xl bg-black">
            {sourceUrl ? (
              <video src={sourceUrl} controls autoPlay playsInline className="aspect-video w-full" />
            ) : (
              <div className="grid aspect-video place-items-center">
                <Loader2 className="h-5 w-5 animate-spin text-white/60" />
              </div>
            )}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => playing && shareVideo(playing)}>
              Partager
            </Button>
            <Button size="sm" className="gap-1.5" onClick={() => playing && exportVideo(playing)}>
              <Download className="h-3.5 w-3.5" /> Télécharger
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(renaming)} onOpenChange={(value) => !value && setRenaming(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-display text-lg uppercase tracking-[0.06em]">
              Renommer la production
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Label htmlFor="rename" className="label-xs">
              Nom
            </Label>
            <Input
              id="rename"
              value={renameValue}
              onChange={(event) => setRenameValue(event.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setRenaming(null)}>
                Annuler
              </Button>
              <Button onClick={submitRename}>Enregistrer</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleting)} onOpenChange={(value) => !value && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer cette production ?</AlertDialogTitle>
            <AlertDialogDescription>
              « {deleting?.title} » sera supprimée définitivement, y compris sa copie locale.
              Cette action est différente de l'arrêt d'une session.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Supprimer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}