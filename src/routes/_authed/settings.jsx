import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { HardDrive, Loader2, Monitor, Moon, Save, Sun } from "lucide-react";
import { toast } from "sonner";
import { cloudflare } from "@/api/cloudflareClient";
import { first, items } from "@/lib/db";
import { formatBytes } from "@/lib/format";
import { storageEstimate } from "@/lib/offlineLibrary";
import { useAuth } from "@/lib/AuthContext";
import { useTheme } from "@/lib/theme";
import DownloadApp from "@/components/settings/DownloadApp";
import DeleteAccount from "@/components/settings/DeleteAccount";
import DeviceModePicker from "@/components/auth/DeviceModePicker";
import { guessDeviceMode, modePath, readDeviceMode, saveDeviceMode } from "@/lib/deviceMode";
import {
  readLocalCapture,
  readLocalPreferences,
  saveLocalCapture,
  saveLocalPreferences,
} from "@/lib/devicePrefs";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authed/settings")({
  component: SettingsPage,
});

const DEFAULTS = {
  theme: "dark",
  default_quality: "auto",
  record_quality: "720p",
  share_target: "system",
  storage_warning_mb: 500,
  auto_reconnect: true,
};

const CAPTURE_DEFAULTS = {
  camera_name: "CAMÉRA 1",
  facing: "back",
  resolution: "720p",
  fps: 30,
  stream_quality: "auto",
  torch_enabled: false,
};

function Row({ label, hint, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 py-3 last:border-0">
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        {hint && <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{hint}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function SettingsPage() {
  const { setTheme, preference } = useTheme();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [deviceMode, setDeviceMode] = useState("director");
  const [preferences, setPreferences] = useState(DEFAULTS);
  const [capture, setCapture] = useState(CAPTURE_DEFAULTS);
  const [preferenceId, setPreferenceId] = useState(null);
  const [captureId, setCaptureId] = useState(null);
  const [storage, setStorage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => setDeviceMode(readDeviceMode() || guessDeviceMode()), []);

  useEffect(() => {
    let alive = true;
    (async () => {
      // Without an account, the preferences live on this device.
      if (!user) {
        const storedPreferences = readLocalPreferences();
        const storedCapture = readLocalCapture();
        if (storedPreferences) setPreferences({ ...DEFAULTS, ...storedPreferences });
        if (storedCapture) setCapture({ ...CAPTURE_DEFAULTS, ...storedCapture });
        setLoading(false);
        setStorage(await storageEstimate());
        return;
      }
      try {
        const [preferencePage, capturePage] = await Promise.all([
          cloudflare.entities.UserPreferences.list({ sort: "-created_date", limit: 1 }),
          cloudflare.entities.CaptureSettings.list({ sort: "-created_date", limit: 1 }),
        ]);
        if (!alive) return;
        const storedPreferences = first(preferencePage);
        const storedCapture = first(capturePage);
        if (storedPreferences) {
          setPreferenceId(storedPreferences.id);
          setPreferences({ ...DEFAULTS, ...storedPreferences });
        }
        if (storedCapture) {
          setCaptureId(storedCapture.id);
          setCapture({ ...CAPTURE_DEFAULTS, ...storedCapture });
        }
        void items(preferencePage);
      } catch {
        // defaults stay in place
      } finally {
        if (alive) setLoading(false);
      }
      setStorage(await storageEstimate());
    })();
    return () => {
      alive = false;
    };
  }, [user]);

  const update = (patch) => setPreferences((prev) => ({ ...prev, ...patch }));
  const updateCapture = (patch) => setCapture((prev) => ({ ...prev, ...patch }));

  const changeMode = (mode) => {
    setDeviceMode(mode);
    saveDeviceMode(mode);
    toast.success(mode === "camera" ? "Mode caméra activé." : "Mode régie activé.");
    navigate({ to: modePath(mode) });
  };

  const save = async () => {
    setSaving(true);
    try {
      const payload = {
        theme: preferences.theme,
        default_quality: preferences.default_quality,
        record_quality: preferences.record_quality,
        share_target: preferences.share_target,
        storage_warning_mb: Number(preferences.storage_warning_mb) || 500,
        auto_reconnect: Boolean(preferences.auto_reconnect),
      };
      const capturePayload = {
        camera_name: capture.camera_name,
        facing: capture.facing,
        resolution: capture.resolution,
        fps: Number(capture.fps) || 30,
        stream_quality: capture.stream_quality,
        torch_enabled: Boolean(capture.torch_enabled),
      };

      if (!user) {
        saveLocalPreferences(payload);
        saveLocalCapture(capturePayload);
        toast.success("Réglages enregistrés sur cet appareil.");
        return;
      }

      if (preferenceId) await cloudflare.entities.UserPreferences.update(preferenceId, payload);
      else {
        const created = await cloudflare.entities.UserPreferences.create(payload);
        setPreferenceId(created.id);
      }

      if (captureId) await cloudflare.entities.CaptureSettings.update(captureId, capturePayload);
      else {
        const created = await cloudflare.entities.CaptureSettings.create(capturePayload);
        setCaptureId(created.id);
      }

      toast.success("Réglages enregistrés.");
    } catch {
      toast.error("Les réglages n'ont pas pu être enregistrés.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="grid place-items-center py-20">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <p className="label-xs">Configuration</p>
        <h1 className="mt-1 font-display text-3xl font-semibold uppercase tracking-[0.04em] sm:text-4xl">
          Réglages
        </h1>
      </div>

      <section className="panel p-4 sm:p-5">
        <h2 className="font-display text-sm font-semibold uppercase tracking-[0.14em]">
          Mode de connexion
        </h2>
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
          Ce que fait cet appareil dans une session. Changer de mode vous emmène directement
          à l'écran correspondant.
        </p>
        <div className="mt-3">
          <DeviceModePicker value={deviceMode} onChange={changeMode} />
        </div>
      </section>

      <section className="panel p-4 sm:p-5">
        <h2 className="font-display text-sm font-semibold uppercase tracking-[0.14em]">
          Apparence
        </h2>
        <div className="mt-2">
          <Row label="Thème" hint="Le thème sombre est optimisé pour la régie en conditions sombres.">
            <div className="flex gap-1 rounded-lg border border-border p-1">
              <button
                type="button"
                onClick={() => setTheme("system")}
                className={`flex min-h-9 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs transition-colors ${
                  preference === "system" ? "bg-foreground text-background" : "text-muted-foreground"
                }`}
              >
                <Monitor className="h-3.5 w-3.5" /> Auto
              </button>
              <button
                type="button"
                onClick={() => {
                  setTheme("dark");
                  update({ theme: "dark" });
                }}
                className={`flex min-h-9 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs transition-colors ${
                  preference === "dark" ? "bg-foreground text-background" : "text-muted-foreground"
                }`}
              >
                <Moon className="h-3.5 w-3.5" /> Sombre
              </button>
              <button
                type="button"
                onClick={() => {
                  setTheme("light");
                  update({ theme: "light" });
                }}
                className={`flex min-h-9 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs transition-colors ${
                  preference === "light" ? "bg-foreground text-background" : "text-muted-foreground"
                }`}
              >
                <Sun className="h-3.5 w-3.5" /> Clair
              </button>
            </div>
          </Row>
        </div>
      </section>

      <section className="panel p-4 sm:p-5">
        <h2 className="font-display text-sm font-semibold uppercase tracking-[0.14em]">
          Capture
        </h2>
        <div className="mt-2">
          <Row label="Objectif par défaut">
            <Select
              value={capture.facing}
              onValueChange={(value) => updateCapture({ facing: value })}
            >
              <SelectTrigger className="h-9 w-[150px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="back">Caméra arrière</SelectItem>
                <SelectItem value="front">Caméra avant</SelectItem>
              </SelectContent>
            </Select>
          </Row>
          <Row label="Résolution de capture">
            <Select
              value={capture.resolution}
              onValueChange={(value) => updateCapture({ resolution: value })}
            >
              <SelectTrigger className="h-9 w-[150px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="480p">480p · SD</SelectItem>
                <SelectItem value="720p">720p · HD</SelectItem>
                <SelectItem value="1080p">1080p · Full HD</SelectItem>
              </SelectContent>
            </Select>
          </Row>
          <Row
            label="Qualité de transmission"
            hint="Qualité des flux envoyés à la régie, distincte de la qualité d'enregistrement."
          >
            <Select
              value={capture.stream_quality}
              onValueChange={(value) => updateCapture({ stream_quality: value })}
            >
              <SelectTrigger className="h-9 w-[150px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">Automatique</SelectItem>
                <SelectItem value="high">Élevée</SelectItem>
                <SelectItem value="medium">Moyenne</SelectItem>
                <SelectItem value="low">Économique</SelectItem>
              </SelectContent>
            </Select>
          </Row>
          <Row label="Fréquence d'images">
            <Select
              value={String(capture.fps || 30)}
              onValueChange={(value) => updateCapture({ fps: Number(value) })}
            >
              <SelectTrigger className="h-9 w-[150px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="24">24 i/s</SelectItem>
                <SelectItem value="30">30 i/s</SelectItem>
                <SelectItem value="60">60 i/s</SelectItem>
              </SelectContent>
            </Select>
          </Row>
        </div>
      </section>

      <section className="panel p-4 sm:p-5">
        <h2 className="font-display text-sm font-semibold uppercase tracking-[0.14em]">
          Enregistrement et partage
        </h2>
        <div className="mt-2">
          <Row label="Qualité d'enregistrement par défaut">
            <Select
              value={preferences.record_quality}
              onValueChange={(value) => update({ record_quality: value })}
            >
              <SelectTrigger className="h-9 w-[150px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="720p">720p · HD</SelectItem>
                <SelectItem value="1080p">1080p · Full HD</SelectItem>
              </SelectContent>
            </Select>
          </Row>
          <Row label="Partage par défaut">
            <Select
              value={preferences.share_target}
              onValueChange={(value) => update({ share_target: value })}
            >
              <SelectTrigger className="h-9 w-[170px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="system">Feuille de partage</SelectItem>
                <SelectItem value="download">Téléchargement</SelectItem>
                <SelectItem value="whatsapp">WhatsApp</SelectItem>
              </SelectContent>
            </Select>
          </Row>
          <Row
            label="Alerte de stockage"
            hint="Un avertissement s'affiche avant un enregistrement si l'espace libre passe sous ce seuil."
          >
            <Select
              value={String(preferences.storage_warning_mb)}
              onValueChange={(value) => update({ storage_warning_mb: Number(value) })}
            >
              <SelectTrigger className="h-9 w-[150px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="250">250 Mo</SelectItem>
                <SelectItem value="500">500 Mo</SelectItem>
                <SelectItem value="1000">1 Go</SelectItem>
              </SelectContent>
            </Select>
          </Row>
          <Row label="Reconnexion automatique" hint="Une caméra qui revient en ligne rejoint la session.">
            <Switch
              checked={Boolean(preferences.auto_reconnect)}
              onCheckedChange={(value) => update({ auto_reconnect: value })}
            />
          </Row>
        </div>
      </section>

      <section className="panel p-4 sm:p-5">
        <h2 className="font-display text-sm font-semibold uppercase tracking-[0.14em]">
          Stockage
        </h2>
        <div className="mt-3 flex items-center gap-3 rounded-xl border border-border/70 p-3">
          <HardDrive className="h-4 w-4 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <p className="text-sm">
              {storage ? formatBytes(storage.usage) : "—"} utilisés
            </p>
            <p className="text-[11px] text-muted-foreground">
              {storage ? `sur ${formatBytes(storage.quota)} disponibles` : "Estimation indisponible"}
            </p>
          </div>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
          Les vidéos restent sur l'appareil et ne sont jamais supprimées automatiquement.
        </p>
      </section>

      <DownloadApp isAdmin={user?.role === "admin"} />

      {user && <DeleteAccount />}

      <div className="flex justify-end">
        <Button onClick={save} disabled={saving} className="gap-2">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Enregistrer les réglages
        </Button>
      </div>
    </div>
  );
}