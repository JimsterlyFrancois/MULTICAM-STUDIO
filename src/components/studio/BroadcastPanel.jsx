import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Download, Radio, Share2, Smartphone, Youtube } from "lucide-react";
import { toast } from "sonner";
import { cloudflare } from "@/api/cloudflareClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function BroadcastPanel({ session }) {
  const [open, setOpen] = useState(false);
  const [rtmpUrl, setRtmpUrl] = useState(session?.broadcast_rtmp_url || "");
  const [streamKey, setStreamKey] = useState(session?.broadcast_note || "");
  const [saving, setSaving] = useState(false);

  const saveRtmp = async () => {
    setSaving(true);
    try {
      await cloudflare.entities.Session.update(session.id, {
        broadcast_target: "rtmp",
        broadcast_rtmp_url: rtmpUrl.trim(),
        broadcast_note: streamKey.trim(),
      });
      toast.success("Configuration de diffusion enregistrée.");
      setOpen(false);
    } catch {
      toast.error("La configuration n'a pas pu être enregistrée.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">
          <Radio className="h-3.5 w-3.5" />
          Diffusion
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-xl uppercase tracking-[0.08em]">
            Diffusion et partage
          </DialogTitle>
          <DialogDescription>
            Trois modes distincts : ils n'offrent pas les mêmes possibilités.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="video" className="mt-2">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="video">Vidéo</TabsTrigger>
            <TabsTrigger value="rtmp">RTMP</TabsTrigger>
            <TabsTrigger value="apps">Application</TabsTrigger>
          </TabsList>

          <TabsContent value="video" className="mt-4 space-y-3 text-sm">
            <div className="flex items-start gap-3 rounded-xl border border-border/70 p-3">
              <Share2 className="mt-0.5 h-4 w-4 text-info" />
              <div>
                <p className="font-medium">Partager une vidéo enregistrée</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  La production terminée se partage depuis la bibliothèque : feuille de partage
                  du téléphone, téléchargement, ou envoi vers WhatsApp. C'est le mode le plus
                  simple et il fonctionne hors ligne.
                </p>
                <Button asChild size="sm" variant="outline" className="mt-2">
                  <Link to="/library">Ouvrir la bibliothèque</Link>
                </Button>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-border/70 p-3">
              <Download className="mt-0.5 h-4 w-4 text-muted-foreground" />
              <div>
                <p className="font-medium">Exporter vers la galerie</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Depuis la bibliothèque, téléchargez le fichier puis enregistrez-le dans la
                  galerie de l'appareil.
                </p>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="rtmp" className="mt-4 space-y-3">
            <div className="space-y-2">
              <Label htmlFor="rtmp-url" className="text-xs">
                Adresse du serveur RTMP
              </Label>
              <Input
                id="rtmp-url"
                placeholder="rtmp://a.rtmp.youtube.com/live2"
                value={rtmpUrl}
                onChange={(event) => setRtmpUrl(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="rtmp-key" className="text-xs">
                Clé de diffusion
              </Label>
              <Input
                id="rtmp-key"
                type="password"
                placeholder="Clé fournie par la plateforme"
                value={streamKey}
                onChange={(event) => setStreamKey(event.target.value)}
              />
            </div>
            <p className="rounded-xl border border-standby/30 bg-standby/5 p-3 text-xs leading-relaxed text-muted-foreground">
              La configuration est conservée avec la session. L'envoi RTMP réel demande un
              encodeur externe : un navigateur ne peut pas pousser un flux RTMP directement.
              Utilisez un encodeur ou l'application native pour diffuser en direct.
            </p>
            <div className="flex items-center gap-2">
              <Button onClick={saveRtmp} disabled={saving || !rtmpUrl.trim()} size="sm">
                Enregistrer la configuration
              </Button>
              <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Youtube className="h-3.5 w-3.5" /> YouTube · Facebook Live
              </span>
            </div>
          </TabsContent>

          <TabsContent value="apps" className="mt-4 space-y-3 text-sm">
            <div className="flex items-start gap-3 rounded-xl border border-border/70 p-3">
              <Smartphone className="mt-0.5 h-4 w-4 text-live" />
              <div>
                <p className="font-medium">Transmettre vers une application tierce</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Un partage direct dans une application (WhatsApp, Instagram, TikTok) n'est
                  possible qu'avec un fichier terminé, via la feuille de partage du téléphone.
                  Une diffusion en direct dans ces applications n'est pas proposée ici : elles
                  ne l'autorisent pas depuis un navigateur.
                </p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Une diffusion vers une plateforme distante nécessite une connexion Internet. La
              capture, la réalisation et la bibliothèque continuent de fonctionner sans réseau.
            </p>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}