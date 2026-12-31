import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, Loader2, Power, VideoOff } from "lucide-react";
import { toast } from "sonner";
import { cloudflare } from "@/api/cloudflareClient";
import { studioTick } from "@/lib/server-fns";
import { useLocalCamera } from "@/hooks/useLocalCamera";
import { useRemoteCameras } from "@/hooks/useRemoteCameras";
import { useStudioRecorder } from "@/hooks/useStudioRecorder";
import { drawCover } from "@/lib/studioRecorder";
import { deleteLocalVideo, saveLocalVideo, storageEstimate } from "@/lib/offlineLibrary";
import { effectiveConnectionState } from "@/lib/studio";
import { deviceId } from "@/lib/guest";
import ProgramMonitor from "@/components/studio/ProgramMonitor";
import SourceStrip from "@/components/studio/SourceStrip";
import RecordingPanel from "@/components/studio/RecordingPanel";
import CameraRail from "@/components/studio/CameraRail";
import LocalCameraCard from "@/components/studio/LocalCameraCard";
import BroadcastPanel from "@/components/studio/BroadcastPanel";
import JoinCode from "@/components/studio/JoinCode";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export default function DirectorConsole({ sessionId }) {
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [signals, setSignals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState(null);
  const [localEnabled, setLocalEnabled] = useState(false);
  const [facing, setFacing] = useState("back");
  const [recordQuality, setRecordQuality] = useState("720p");
  const [soundOn, setSoundOn] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [saving, setSaving] = useState(false);

  const sourcesRef = useRef({});
  const activeRef = useRef({ id: null, prevId: null, at: 0 });
  const activeStreamRef = useRef(null);
  const shotsRef = useRef([]);
  const initializedRef = useRef(false);

  const local = useLocalCamera({ enabled: localEnabled, facing, resolution: "720p", audio: true });
  const {
    streams: remoteStreams,
    controlStates,
    sendCommand: sendRemoteCommand,
  } = useRemoteCameras({
    sessionId,
    cameras: participants,
    signals,
  });

  const handleRemoteCommand = (cameraId, command, value) => {
    const sent = sendRemoteCommand(cameraId, command, value);
    if (!sent) {
      toast.error("La caméra doit être en transmission pour recevoir cette commande.");
    }
  };

  useEffect(() => {
    let alive = true;
    let timer = null;

    const loop = async () => {
      if (!alive) return;
      let delay = 3000;

      if (typeof document !== "undefined" && document.hidden) {
        delay = 8000;
      } else {
        try {
          const snapshot = await studioTick({ data: { sessionId, deviceId: deviceId() } });
          if (!alive) return;
          if (!snapshot?.session) {
            setLoading(false);
            delay = 6000;
          } else {
            setSession(snapshot.session);
            setParticipants(snapshot.participants || []);
            setSignals(snapshot.signals || []);
            if (!initializedRef.current) {
              setRecordQuality(snapshot.session.record_quality || "720p");
              initializedRef.current = true;
            }
            setLoading(false);
            const negotiating = (snapshot.participants || []).some(
              (participant) => participant.transmission_state === "transmitting",
            );
            delay = negotiating ? 1600 : 3200;
          }
        } catch {
          if (alive) setLoading(false);
          delay = 5000;
        }
      }

      if (alive) timer = setTimeout(loop, delay);
    };

    loop();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [sessionId]);

  const sources = useMemo(() => {
    const list = [];
    if (local.stream) list.push({ id: "local", name: "CAM RÉAL", stream: local.stream });
    for (const participant of participants) {
      const stream = remoteStreams[participant.id];
      if (stream) list.push({ id: participant.id, name: participant.name, stream });
    }
    return list;
  }, [local.stream, participants, remoteStreams]);

  const stripItems = useMemo(() => {
    const list = [];
    if (local.stream) {
      list.push({ id: "local", name: "CAM RÉAL", stream: local.stream, local: true });
    }
    for (const participant of participants) {
      list.push({
        id: participant.id,
        name: participant.name,
        stream: remoteStreams[participant.id] || null,
        state: effectiveConnectionState(participant),
        torch: participant.torch,
        microphone_muted: participant.microphone_muted,
      });
    }
    return list;
  }, [local.stream, participants, remoteStreams]);

  useEffect(() => {
    if (activeId && sources.some((source) => source.id === activeId)) return;
    if (sources.length > 0) setActiveId(sources[0].id);
  }, [sources, activeId]);

  useEffect(() => {
    activeRef.current = { id: activeId, prevId: activeRef.current.id, at: performance.now() };
  }, [activeId]);

  const handleSourceRef = useCallback((id, element) => {
    if (element) sourcesRef.current[id] = element;
    else delete sourcesRef.current[id];
  }, []);

  const draw = useCallback((ctx, width, height) => {
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, width, height);
    const { id, prevId, at } = activeRef.current;
    const current = sourcesRef.current[id];
    const previous = prevId ? sourcesRef.current[prevId] : null;
    const progress = Math.min(1, (performance.now() - at) / 500);
    if (previous && current && previous !== current && progress < 1) {
      drawCover(ctx, previous, width, height, 1);
      drawCover(ctx, current, width, height, progress);
    } else if (current) {
      drawCover(ctx, current, width, height, 1);
    }
  }, []);

  const recorder = useStudioRecorder({
    draw,
    getAudioStream: () => activeStreamRef.current,
    resolution: recordQuality,
  });

  const activeName = useMemo(
    () => stripItems.find((item) => item.id === activeId)?.name || "",
    [stripItems, activeId],
  );

  useEffect(() => {
    const active = sources.find((source) => source.id === activeId);
    activeStreamRef.current = active?.stream || null;
    if (recorder.state === "recording") recorder.setAudioStream(activeStreamRef.current);
  }, [sources, activeId, recorder.state, recorder.setAudioStream]);

  useEffect(() => {
    if (!session || !activeId) return;
    if (session.active_camera_id === activeId) return;
    cloudflare.entities.Session.update(session.id, { active_camera_id: activeId }).catch(() => {});
    setSession((prev) => (prev ? { ...prev, active_camera_id: activeId } : prev));
    if (recorder.state === "recording") {
      const at = new Date().toISOString();
      shotsRef.current = [
        ...shotsRef.current,
        { camera_id: activeId, camera_name: activeName, at },
      ];
      cloudflare.entities.ShotLog.create({
        session_id: session.id,
        camera_id: activeId,
        camera_name: activeName,
        transition: "cut",
        at,
      }).catch(() => {});
    }
  }, [activeId, session?.id, session?.active_camera_id, activeName, recorder.state]);

  const setRecordingState = (state, extra = {}) => {
    cloudflare.entities.Session.update(sessionId, { recording_state: state, ...extra }).catch(() => {});
    setSession((prev) => (prev ? { ...prev, recording_state: state, ...extra } : prev));
  };

  const handleStart = async () => {
    if (sources.length === 0) {
      toast.error("Connectez au moins un téléphone caméra avant de démarrer l’enregistrement.");
      return;
    }
    try {
      const estimate = await storageEstimate();
      if (estimate?.quota && estimate.quota - estimate.usage < 300 * 1024 * 1024) {
        toast.warning("Espace de stockage faible : libérez de la place avant une longue production.");
      }
      await recorder.start();
      shotsRef.current = [
        { camera_id: activeId, camera_name: activeName, at: new Date().toISOString() },
      ];
      setRecordingState("recording", { status: "live" });
      toast.success("Enregistrement lancé.");
    } catch {
      toast.error("L'enregistrement n'a pas pu démarrer sur cet appareil.");
    }
  };

  const handlePause = () => {
    recorder.pause();
    setRecordingState("paused");
  };

  const handleResume = () => {
    recorder.resume();
    setRecordingState("recording", { status: "live" });
  };

  const handleStop = async () => {
    setSaving(true);
    try {
      const result = await recorder.stop();
      setRecordingState("idle");
      if (!result || result.size === 0) {
        toast.error("Aucune image n'a été capturée.");
        return;
      }
      const extension = result.mimeType.includes("mp4") ? "mp4" : "webm";
      const file = new File([result.blob], `production-${Date.now()}.${extension}`, {
        type: result.mimeType,
      });
      let file_uri = null;
      try { ({ file_uri } = await cloudflare.integrations.Core.UploadPrivateFile({ file })); } catch { /* Keep the local recording even when cloud storage is offline. */ }
      const production = await cloudflare.entities.Production.create({
        title: `${session.title} — ${new Date().toLocaleDateString("fr-FR")}`,
        session_id: session.id,
        session_title: session.title,
        device_id: deviceId(),
        recorded_at: new Date().toISOString(),
        duration_seconds: Math.round(result.duration),
        size_bytes: result.size,
        file_uri,
        mime_type: result.mimeType,
        status: "ready",
        camera_count: sources.length,
        shot_log: JSON.stringify(shotsRef.current),
      });
      const storedLocally = await saveLocalVideo(production.id, result.blob);
      if (!storedLocally) {
        await cloudflare.entities.Production.delete(production.id).catch(() => {});
        throw new Error("La vidéo n’a pas pu être écrite dans la bibliothèque locale. Vérifiez l’espace disponible.");
      }
      try {
        await cloudflare.entities.Production.update(production.id, { offline_ready: true });
      } catch (metadataError) {
        await deleteLocalVideo(production.id);
        await cloudflare.entities.Production.delete(production.id).catch(() => {});
        throw metadataError;
      }
      toast.success("Production enregistrée dans la bibliothèque locale.");
    } catch {
      toast.error("La production n'a pas pu être sauvegardée.");
    } finally {
      setSaving(false);
    }
  };

  const handleEnd = async () => {
    if (recorder.state !== "idle") await recorder.stop().catch(() => {});
    await cloudflare.entities.Session.update(sessionId, {
      status: "ended",
      recording_state: "idle",
      ended_at: new Date().toISOString(),
    }).catch(() => {});
    toast.success("Session terminée. Les productions restent dans la bibliothèque.");
    navigate({ to: "/sessions" });
  };

  const handleTorch = async () => {
    const applied = await local.setTorch(!local.torchOn);
    if (!applied) toast.error("La lampe n'est pas disponible sur cet appareil.");
  };

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="grid min-h-screen place-items-center bg-background px-6 text-center">
        <div>
          <VideoOff className="mx-auto h-7 w-7 text-muted-foreground" />
          <p className="mt-3 font-display text-xl font-semibold uppercase tracking-[0.1em]">
            Session introuvable
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Elle a peut-être été terminée ou supprimée.
          </p>
          <Button asChild variant="outline" className="mt-4">
            <Link to="/sessions">Retour aux sessions</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 flex flex-wrap items-center gap-2 border-b border-border/70 bg-background/90 px-3 py-2.5 backdrop-blur sm:px-4">
        <Link
          to="/sessions"
          className="grid h-8 w-8 place-items-center rounded-lg border border-border/70 text-muted-foreground transition-colors hover:text-foreground"
          aria-label="Retour aux sessions"
        >
          <ChevronLeft className="h-4 w-4" />
        </Link>
        <div className="min-w-0">
          <p className="font-display text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            Régie · {session.status === "ended" ? "Terminée" : "En cours"}
          </p>
          <h1 className="truncate font-display text-base font-semibold uppercase leading-tight tracking-[0.06em] sm:text-lg">
            {session.title}
          </h1>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <img
            src="/brand/multicam-studio-logo.webp"
            alt="MULTICAM STUDIO"
            className="h-9 w-9 rounded-lg border border-border/70 object-cover"
          />
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5">
                <Power className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Terminer</span>
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Terminer la session ?</AlertDialogTitle>
                <AlertDialogDescription>
                  Les caméras seront déconnectées. Les productions déjà enregistrées restent
                  disponibles dans la bibliothèque.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Annuler</AlertDialogCancel>
                <AlertDialogAction onClick={handleEnd}>Terminer</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </header>

      <section className="mx-3 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-standby/30 bg-standby/5 p-4 sm:mx-4">
        <div className="min-w-0">
          <p className="label-xs">Code d’appairage</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Saisissez ce code dans l’espace caméra de vos téléphones.
          </p>
        </div>
        <JoinCode code={session.join_code} />
        <span className="font-mono text-xs text-muted-foreground">
          {participants.length}/4 téléphones
        </span>
      </section>

      <div className="grid gap-3 p-3 sm:gap-4 sm:p-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-3">
          <ProgramMonitor
            sources={sources}
            activeId={activeId}
            activeName={activeName}
            recordingState={recorder.state}
            elapsed={recorder.elapsed}
            onSourceRef={handleSourceRef}
            soundOn={soundOn}
            onToggleSound={() => setSoundOn((value) => !value)}
            fullscreen={fullscreen}
            onToggleFullscreen={() => setFullscreen((value) => !value)}
          />



          <RecordingPanel
            state={recorder.state}
            elapsed={recorder.elapsed}
            onStart={handleStart}
            onPause={handlePause}
            onResume={handleResume}
            onStop={handleStop}
            saving={saving}
            recordQuality={recordQuality}
            onQualityChange={setRecordQuality}
            sourceCount={sources.length}
          />

        </div>

        <aside className="space-y-3 xl:sticky xl:top-[76px] xl:self-start">
          <BroadcastPanel session={session} />
          <CameraRail
            items={stripItems}
            activeId={activeId}
            onSelect={setActiveId}
            controlStates={controlStates}
            onCommand={handleRemoteCommand}
          />
          <LocalCameraCard
            enabled={localEnabled}
            onToggle={() => setLocalEnabled((value) => !value)}
            facing={facing}
            onFlip={() => setFacing((value) => (value === "front" ? "back" : "front"))}
            torchOn={local.torchOn}
            onTorch={handleTorch}
            error={local.error}
            stream={local.stream}
          />
        </aside>
      </div>

      {fullscreen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black">
          <div className="flex-1 p-2">
            <ProgramMonitor
              sources={sources}
              activeId={activeId}
              activeName={activeName}
              recordingState={recorder.state}
              elapsed={recorder.elapsed}
              onSourceRef={handleSourceRef}
              soundOn={soundOn}
              onToggleSound={() => setSoundOn((value) => !value)}
              fullscreen={fullscreen}
              onToggleFullscreen={() => setFullscreen(false)}
            />
          </div>
          <div className="px-2 pb-3">
            <SourceStrip
              items={stripItems}
              activeId={activeId}
              onSelect={setActiveId}
              localActive={localEnabled}
              onAddLocal={() => setLocalEnabled(true)}
            />
          </div>
        </div>
      )}
    </div>
  );
}