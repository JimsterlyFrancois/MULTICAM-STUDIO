import { useState } from "react";
import { useNavigate, createFileRoute } from "@tanstack/react-router";
import { Camera, KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { isAndroidApp } from "@/lib/nativeApp";
import { savedLocalHostToken, savedLocalHostUrl, setLocalHostUrl, testLocalHostConnection } from "@/lib/localHost";
import { lookupSession } from "@/lib/server-fns";
import { joinAsCamera } from "@/lib/studio";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authed/camera/")({
  component: CameraJoinPage,
});

function CameraJoinPage() {
  const navigate = useNavigate();
  const androidApp = isAndroidApp();
  const [host, setHost] = useState(() => savedLocalHostUrl());
  const [hostToken, setHostToken] = useState(() => savedLocalHostToken());
  const [code, setCode] = useState("");
  const [name, setName] = useState(() => {
    if (typeof window === "undefined") return "CAMÉRA 1";
    return window.localStorage.getItem("mcs-camera-name") || "CAMÉRA 1";
  });
  const [facing, setFacing] = useState("back");
  const [quality, setQuality] = useState("auto");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const join = async (event) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (androidApp) {
        const connection = await testLocalHostConnection(host, hostToken);
        setHost(setLocalHostUrl(connection.base, hostToken));
      }
      const result = await lookupSession({ data: { code } });
      if (!result?.session) {
        setError("Aucune session active ne correspond à ce code.");
        return;
      }
      if (result.devices >= result.maxCameras) {
        setError("Cette session a atteint sa limite de quatre caméras.");
        return;
      }
      const participant = await joinAsCamera({
        session: result.session,
        name,
        facing,
        quality,
        resolution: result.session.record_quality || "720p",
      });
      window.localStorage.setItem("mcs-camera-name", name.trim() || "CAMÉRA 1");
      navigate({
        to: "/camera/$sessionId",
        params: { sessionId: result.session.id },
        search: { p: participant.id },
      });
    } catch (joinError) {
      setError(joinError?.message || "La connexion à la session a échoué.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg">
      <div className="mb-5">
        <p className="label-xs">Espace caméra</p>
        <h1 className="mt-1 font-display text-3xl font-semibold uppercase tracking-[0.04em]">
          Rejoindre une session
        </h1>
      </div>

      <form onSubmit={join} className="panel space-y-4 p-5">
        {androidApp && (
          <div className="space-y-2">
            <Label htmlFor="pc-host" className="label-xs">
              Adresse locale du PC
            </Label>
            <Input
              id="pc-host"
              value={host}
              onChange={(event) => setHost(event.target.value)}
              placeholder="http://192.168.1.20:43117"
              autoCapitalize="none"
              autoComplete="off"
              inputMode="url"
              required
            />
            <Label htmlFor="pc-token" className="label-xs">
              Clé privée de liaison
            </Label>
            <Input
              id="pc-token"
              value={hostToken}
              onChange={(event) => setHostToken(event.target.value.toLowerCase().replace(/[^a-f0-9]/g, "").slice(0, 64))}
              placeholder="64 caractères hexadécimaux"
              autoCapitalize="none"
              autoComplete="off"
              required
              minLength={64}
              maxLength={64}
            />
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Téléphone et PC doivent être sur le même Wi-Fi. Copiez l’adresse et la clé privée depuis l’écran d’accueil Windows. Ne partagez pas cette clé publiquement.
            </p>
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="code" className="label-xs">
            Code d'accès
          </Label>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="code"
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase().slice(0, 6))}
              placeholder="A1B2C3"
              autoCapitalize="characters"
              autoComplete="off"
              className="pl-9 font-mono text-lg tracking-[0.4em]"
              required
              minLength={4}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="camera-name" className="label-xs">
            Nom
          </Label>
          <Input
            id="camera-name"
            value={name}
            onChange={(event) => setName(event.target.value.slice(0, 24))}
            placeholder="CAMÉRA 1"
          />
          <div className="flex flex-wrap gap-1.5">
            {["CAMÉRA 1", "CAMÉRA 2", "PLAN LARGE", "INTERVENANT"].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setName(preset)}
                className="rounded-md border border-border px-2 py-1 font-display text-[10px] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:text-foreground"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label className="label-xs">Objectif</Label>
            <Select value={facing} onValueChange={setFacing}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="back">Caméra arrière</SelectItem>
                <SelectItem value="front">Caméra avant</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label className="label-xs">Qualité</Label>
            <Select value={quality} onValueChange={setQuality}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">Automatique</SelectItem>
                <SelectItem value="high">Élevée</SelectItem>
                <SelectItem value="medium">Moyenne</SelectItem>
                <SelectItem value="low">Économique</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {error && (
          <p className="rounded-lg border border-onair/30 bg-onair/5 px-3 py-2 text-xs leading-relaxed text-onair">
            {error}
          </p>
        )}

        <Button type="submit" disabled={loading || code.length < 4 || (androidApp && (!host.trim() || !/^[a-f0-9]{64}$/.test(hostToken)))} className="w-full gap-2">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
          Connecter
        </Button>

      </form>
    </div>
  );
}