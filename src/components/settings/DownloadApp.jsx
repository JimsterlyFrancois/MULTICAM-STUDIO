import { useEffect, useState } from "react";
import { Download, Loader2, Monitor, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { cloudflare } from "@/api/cloudflareClient";
import { items } from "@/lib/db";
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

const EMPTY = { apk_url: "", apk_version: "", exe_url: "", exe_version: "" };

function DownloadRow({ icon: Icon, title, subtitle, url, filename }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border/70 p-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-accent">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{title}</p>
        <p className="truncate text-[11px] text-muted-foreground">{subtitle}</p>
      </div>
      {url ? (
        <Button asChild size="sm" className="gap-1.5">
          <a href={url} download={filename} target="_blank" rel="noreferrer">
            <Download className="h-3.5 w-3.5" /> Télécharger
          </a>
        </Button>
      ) : (
        <span className="rounded-md border border-border/70 px-2 py-1 text-[10px] uppercase tracking-widest text-muted-foreground">
          Bientôt
        </span>
      )}
    </div>
  );
}

export default function DownloadApp({ isAdmin }) {
  const [release, setRelease] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const page = await cloudflare.entities.AppRelease.list({ sort: "-created_date", limit: 1 });
        if (!alive) return;
        const stored = items(page)[0] ?? null;
        if (stored) {
          setRelease(stored);
          setForm({
            apk_url: stored.apk_url || "",
            apk_version: stored.apk_version || "",
            exe_url: stored.exe_url || "",
            exe_version: stored.exe_version || "",
          });
        }
      } catch {
        // no release configured yet
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      if (release) {
        await cloudflare.entities.AppRelease.update(release.id, form);
        setRelease({ ...release, ...form });
      } else {
        const created = await cloudflare.entities.AppRelease.create(form);
        setRelease(created);
      }
      toast.success("Fichiers enregistrés.");
    } catch {
      toast.error("Les liens n'ont pas pu être enregistrés.");
    } finally {
      setSaving(false);
    }
  };

  const apk = release?.apk_url?.trim();
  const exe = release?.exe_url?.trim();

  return (
    <section className="panel p-4 sm:p-5">
      <h2 className="font-display text-sm font-semibold uppercase tracking-[0.14em]">
        Application installable
      </h2>
      <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
        Installez MULTICAM STUDIO sur un téléphone Android ou un ordinateur Windows.
      </p>

      <Button onClick={() => setOpen(true)} className="mt-3 gap-2" disabled={loading}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
        Télécharger l'application
      </Button>

      {isAdmin && (
        <div className="mt-4 rounded-xl border border-dashed border-border/70 p-3">
          <p className="label-xs">Fichiers à publier</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="apk_url" className="text-[11px]">
                Lien du fichier APK
              </Label>
              <Input
                id="apk_url"
                value={form.apk_url}
                onChange={(event) => setForm({ ...form, apk_url: event.target.value })}
                placeholder="https://…"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="apk_version" className="text-[11px]">
                Version APK
              </Label>
              <Input
                id="apk_version"
                value={form.apk_version}
                onChange={(event) => setForm({ ...form, apk_version: event.target.value })}
                placeholder="1.0.0"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="exe_url" className="text-[11px]">
                Lien du fichier EXE
              </Label>
              <Input
                id="exe_url"
                value={form.exe_url}
                onChange={(event) => setForm({ ...form, exe_url: event.target.value })}
                placeholder="https://…"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="exe_version" className="text-[11px]">
                Version EXE
              </Label>
              <Input
                id="exe_version"
                value={form.exe_version}
                onChange={(event) => setForm({ ...form, exe_version: event.target.value })}
                placeholder="1.0.0"
              />
            </div>
          </div>
          <Button size="sm" onClick={save} disabled={saving} className="mt-3 gap-2">
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Enregistrer les liens
          </Button>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-lg uppercase tracking-[0.06em]">
              Choisissez votre version
            </DialogTitle>
            <DialogDescription>
              Le fichier se télécharge sur l'appareil, puis s'installe en un geste.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <DownloadRow
              icon={Smartphone}
              title="Android · APK"
              subtitle={release?.apk_version ? `Version ${release.apk_version}` : "Fichier d'installation"}
              url={apk}
              filename="multicam-studio.apk"
            />
            <DownloadRow
              icon={Monitor}
              title="Windows · EXE"
              subtitle={release?.exe_version ? `Version ${release.exe_version}` : "Fichier d'installation"}
              url={exe}
              filename="multicam-studio.exe"
            />
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}