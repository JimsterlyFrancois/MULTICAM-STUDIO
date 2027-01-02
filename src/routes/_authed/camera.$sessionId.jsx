import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cloudflare } from "@/api/cloudflareClient";
import { cameraTick } from "@/lib/server-fns";
import { deviceId } from "@/lib/guest";
import { useLocalCamera } from "@/hooks/useLocalCamera";
import { useCameraPublisher } from "@/hooks/useCameraPublisher";
import CameraStage from "@/components/camera/CameraStage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authed/camera/$sessionId")({
  validateSearch: (search) => ({
    p: typeof search.p === "string" ? search.p : undefined,
  }),
  component: CameraSessionPage,
});

function CameraSessionPage() {
  const { sessionId } = Route.useParams();
  const { p: participantId } = Route.useSearch();
  const navigate = useNavigate();

  const [session, setSession] = useState(null);
  const [participant, setParticipant] = useState(null);
  const [signals, setSignals] = useState([]);
  const [transmitting, setTransmitting] = useState(false);
  const [facing, setFacing] = useState("back");
  const [resolution, setResolution] = useState("720p");
  const [quality, setQuality] = useState("auto");
  const [name, setName] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [booted, setBooted] = useState(false);
  const initialisedRef = useRef(false);

  const local = useLocalCamera({ enabled: transmitting, facing, resolution, audio: true });

  const persist = useCallback((patch) => {
    if (!participantId) return;
    cloudflare.entities.CameraParticipant.update(participantId, patch).catch(() => {});
  }, [participantId]);

  const handleRemoteControl = useCallback(async ({ command, value }) => {
    if (command === "microphone") {
      const audioTrack = local.stream?.getAudioTracks?.()[0];
      if (!audioTrack) throw new Error("Micro indisponible sur ce téléphone.");
      const microphoneMuted = Boolean(value);
      audioTrack.enabled = !microphoneMuted;
      persist({ microphone_muted: microphoneMuted });
      return { microphoneMuted };
    }

    if (command === "torch") {
      const torchOn = Boolean(value);
      const applied = await local.setTorch(torchOn);
      if (!applied) throw new Error("Flash non pris en charge par cette caméra.");
      persist({ torch: torchOn });
      return { torchOn };
    }

    throw new Error("Commande inconnue.");
  }, [local.stream, local.setTorch, persist]);

  const { state: linkState } = useCameraPublisher({
    sessionId,
    cameraId: participantId,
    stream: local.stream,
    enabled: transmitting,
    signals,
    onControl: handleRemoteControl,
  });

  useEffect(() => {
    if (!participantId) {
      navigate({ to: "/camera" });
    }
  }, [participantId, navigate]);

  useEffect(() => {
    if (!participantId) return undefined;
    let alive = true;
    let timer = null;

    const loop = async () => {
      if (!alive) return;
      let delay = 3200;

      if (typeof document !== "undefined" && document.hidden) {
        delay = 8000;
      } else {
        try {
          const snapshot = await cameraTick({
            data: { sessionId, participantId, deviceId: deviceId() },
          });
          if (!alive) return;
          setSession(snapshot.session);
          setParticipant(snapshot.participant);
          setSignals(snapshot.signals || []);
          if (!initialisedRef.current && snapshot.participant) {
            setName(snapshot.participant.name || "");
            setFacing(snapshot.participant.facing || "back");
            setResolution(snapshot.participant.resolution || "720p");
            setQuality(snapshot.participant.quality || "auto");
            initialisedRef.current = true;
          }
          setBooted(true);
          delay = snapshot.participant?.transmission_state === "transmitting" ? 1600 : 3200;
        } catch {
          if (alive) {
            toast.error("Cette session n'est plus accessible.");
            navigate({ to: "/camera" });
          }
          delay = 6000;
        }
      }

      if (alive) timer = setTimeout(loop, delay);
    };

    loop();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [sessionId, participantId, navigate]);

  useEffect(() => {
    if (!participantId || !initialisedRef.current) return;
    cloudflare.entities.CameraParticipant.update(participantId, {
      transmission_state: transmitting ? "transmitting" : "idle",
      connection_state: transmitting ? "transmitting" : "connected",
      last_seen: new Date().toISOString(),
    }).catch(() => {});
  }, [transmitting, participantId]);

  useEffect(() => {
    if (local.error && transmitting) setTransmitting(false);
  }, [local.error, transmitting]);

  const handleFlip = () => {
    const next = facing === "front" ? "back" : "front";
    setFacing(next);
    persist({ facing: next });
  };

  const handleTorch = async () => {
    const applied = await local.setTorch(!local.torchOn);
    if (!applied) toast.error("La lampe n'est pas disponible sur cet appareil.");
    persist({ torch: Boolean(!local.torchOn && applied) });
  };

  const handleLeave = async () => {
    setTransmitting(false);
    if (participantId) {
      await cloudflare.entities.CameraParticipant.update(participantId, {
        connection_state: "disconnected",
        transmission_state: "idle",
      }).catch(() => {});
    }
    navigate({ to: "/camera" });
  };

  const handleSettingsSave = async () => {
    setSettingsOpen(false);
    persist({ name: name.trim() || "CAMÉRA", quality, resolution, facing });
    toast.success("Réglages de la caméra enregistrés.");
  };

  const onAir = Boolean(session?.active_camera_id && session.active_camera_id === participantId);
  const ended = session?.status === "ended";

  if (!booted) {
    return (
      <div className="grid min-h-screen place-items-center bg-black">
        <Loader2 className="h-6 w-6 animate-spin text-white/60" />
      </div>
    );
  }

  return (
    <>
      <CameraStage
        session={session}
        participant={{ ...participant, name: name || participant?.name }}
        stream={local.stream}
        error={local.error}
        onAir={onAir}
        linkState={transmitting ? linkState : "idle"}
        transmitting={transmitting}
        onToggle={() => setTransmitting((value) => !value)}
        facing={facing}
        onFlip={handleFlip}
        torchOn={local.torchOn}
        onTorch={handleTorch}
        onSettings={() => setSettingsOpen(true)}
        onLeave={handleLeave}
        ended={ended}
      />

      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-xl uppercase tracking-[0.08em]">
              Réglages caméra
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="cam-name" className="label-xs">
                Nom affiché dans la régie
              </Label>
              <Input
                id="cam-name"
                value={name}
                onChange={(event) => setName(event.target.value.slice(0, 24))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label className="label-xs">Objectif</Label>
                <Select
                  value={facing}
                  onValueChange={(value) => {
                    setFacing(value);
                    persist({ facing: value });
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="back">Arrière</SelectItem>
                    <SelectItem value="front">Avant</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="label-xs">Qualité du flux</Label>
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
            <div className="space-y-2">
              <Label className="label-xs">Résolution de capture</Label>
              <Select
                value={resolution}
                onValueChange={(value) => {
                  setResolution(value);
                  persist({ resolution: value });
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="480p">480p · SD</SelectItem>
                  <SelectItem value="720p">720p · HD</SelectItem>
                  <SelectItem value="1080p">1080p · Full HD</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                La qualité du flux transmis est distincte de la qualité d'enregistrement choisie
                par le réalisateur.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSettingsOpen(false)}>
                Fermer
              </Button>
              <Button onClick={handleSettingsSave}>Enregistrer</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}