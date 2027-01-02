import { useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Camera, Clapperboard, Film, HardDrive, Layers, Radio } from "lucide-react";
import { cloudflare } from "@/api/cloudflareClient";
import { mySessions } from "@/lib/server-fns";
import { items } from "@/lib/db";
import { formatBytes, formatDuration, sessionStatusMeta } from "@/lib/format";
import { storageEstimate } from "@/lib/offlineLibrary";
import { useAuth } from "@/lib/AuthContext";
import { deviceId, rememberedSessions } from "@/lib/guest";
import { readDeviceMode, saveDeviceMode } from "@/lib/deviceMode";
import DeviceModePicker from "@/components/auth/DeviceModePicker";
import { isAndroidApp } from "@/lib/nativeApp";
import { saveLocalHostToken } from "@/lib/localHost";

export const Route = createFileRoute("/_authed/")({
  component: HomePage,
});

function Stat({ icon: Icon, label, value, hint }) {
  return (
    <div className="panel flex items-center gap-3 p-4">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent/70 text-foreground">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="label-xs">{label}</p>
        <p className="mt-0.5 truncate font-display text-xl font-semibold leading-none">{value}</p>
        {hint && <p className="mt-1 truncate text-[11px] text-muted-foreground">{hint}</p>}
      </div>
    </div>
  );
}

function HomePage() {
  const androidApp = isAndroidApp();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [productions, setProductions] = useState([]);
  const [stats, setStats] = useState({ active: 0, productions: 0, size: 0, shots: 0 });
  const [storage, setStorage] = useState(null);
  const [hostAddresses, setHostAddresses] = useState([]);
  const [hostToken, setHostToken] = useState("");

  const firstName = (user?.full_name || "").split(" ")[0];

  useEffect(() => {
    if (androidApp) {
      navigate({ to: "/camera", replace: true });
      return;
    }
    setMode(readDeviceMode() || "");
  }, [androidApp, navigate]);

  const chooseMode = (next) => {
    saveDeviceMode(next);
    setMode(next);
    if (next === "camera") navigate({ to: "/camera" });
  };

  useEffect(() => {
    if (androidApp || window.location.port !== "43117") return undefined;
    let active = true;
    fetch("/api/host")
      .then((response) => response.ok ? response.json() : null)
      .then((result) => {
        if (active) {
          setHostAddresses(Array.isArray(result?.addresses) ? result.addresses : []);
          setHostToken(result?.token || "");
          saveLocalHostToken(result?.token || "");
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [androidApp]);

  useEffect(() => {
    if (androidApp) return undefined;
    let alive = true;
    (async () => {
      try {
        const device = deviceId();
        const [sessionResult, productionPage] = await Promise.all([
          mySessions({ data: { ids: rememberedSessions(), limit: 20, deviceId: device } }),
          cloudflare.entities.Production.filter(
            { device_id: device },
            { sort: "-recorded_at", limit: 4 },
          ),
        ]);
        if (!alive) return;
        const allSessions = sessionResult?.sessions || [];
        const productionList = items(productionPage);
        setSessions(allSessions.slice(0, 3));
        setProductions(productionList);

        const [productionCount, shotsCount, sizeResult] = await Promise.all([
          cloudflare.entities.Production.count({ device_id: device }).catch(
            () => productionList.length,
          ),
          cloudflare.entities.ShotLog.count({}).catch(() => 0),
          cloudflare.entities.Production.aggregate({
            query: { device_id: device },
            sum: ["size_bytes"],
          }).catch(() => null),
        ]);
        if (!alive) return;
        const totalSize =
          sizeResult?.rows?.[0]?.sum_size_bytes ??
          productionList.reduce((sum, item) => sum + (item.size_bytes || 0), 0);
        setStats({
          active: allSessions.filter((session) => session.status !== "ended").length,
          productions: productionCount,
          size: totalSize,
          shots: shotsCount,
        });
      } catch {
        // the dashboard stays empty if the data cannot be read
      }
      setStorage(await storageEstimate());
    })();
    return () => {
      alive = false;
    };
  }, [androidApp]);

  if (androidApp) return null;

  return (
    <div className="space-y-6">
      {mode === "" && (
        <section className="panel p-4 sm:p-5">
          <DeviceModePicker value="" onChange={chooseMode} />
        </section>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label-xs">Console de production</p>
          <h1 className="mt-1 font-display text-3xl font-semibold uppercase tracking-[0.04em] sm:text-4xl">
            {firstName ? firstName : "Studio"}
          </h1>
        </div>
        <span className="flex items-center gap-2 rounded-full border border-border/80 px-3 py-1.5 text-[11px] text-muted-foreground">
          <span className="h-1.5 w-1.5 rounded-full bg-live" />
          4 caméras mobiles max.
        </span>
      </div>

      <section className="console-mesh relative overflow-hidden rounded-3xl border border-border/80 p-6 sm:p-9">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-onair/10 blur-3xl" />
        <div className="relative max-w-2xl">
          <p className="label-xs text-standby">Studio multicaméra</p>
          <h2 className="mt-3 font-display text-4xl font-semibold uppercase leading-[0.95] tracking-[0.01em] sm:text-6xl">
            Cinq téléphones.
            <br />
            Un seul studio.
          </h2>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Réalisez et enregistrez avec vos téléphones.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link
              to="/sessions"
              className="group inline-flex items-center justify-center gap-2 rounded-xl bg-foreground px-5 py-3 text-sm font-semibold text-background transition-transform hover:-translate-y-0.5"
            >
              <Clapperboard className="h-4 w-4" />
              Ouvrir la régie
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              to="/camera"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card/70 px-5 py-3 text-sm font-semibold transition-colors hover:bg-accent"
            >
              <Camera className="h-4 w-4" />
              Rejoindre
            </Link>
          </div>
        </div>
      </section>

      {hostAddresses.length > 0 && (
        <section className="panel space-y-2 p-4">
          <div>
            <p className="label-xs">Connexion des téléphones · réseau local</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Connectez les appareils au même Wi-Fi, puis saisissez l’une de ces adresses dans l’application Android.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {hostAddresses.map((address) => (
              <button
                key={address}
                type="button"
                onClick={() => navigator.clipboard?.writeText(`http://${address}:43117`)}
                className="rounded-lg border border-border px-3 py-2 font-mono text-xs hover:bg-accent"
                title="Copier l’adresse"
              >
                http://{address}:43117
              </button>
            ))}
          </div>
          {hostToken && (
            <div className="mt-2 rounded-lg border border-border/70 p-3">
              <p className="label-xs">Clé privée de liaison Android</p>
              <p className="mt-1 break-all font-mono text-[11px] text-muted-foreground">{hostToken}</p>
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(hostToken)}
                className="mt-2 rounded-md border border-border px-2.5 py-1.5 text-[11px] font-medium hover:bg-accent"
              >
                Copier la clé privée
              </button>
              <p className="mt-2 text-[10px] text-muted-foreground">
                Gardez cette clé confidentielle. Elle autorise uniquement vos appareils à accéder au service local.
              </p>
            </div>
          )}
        </section>
      )}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          icon={Radio}
          label="Sessions actives"
          value={String(stats.active)}
          hint="4 sources mobiles max."
        />
        <Stat icon={Film} label="Productions" value={String(stats.productions)} hint="enregistrées" />
        <Stat
          icon={HardDrive}
          label="Stockage utilisé"
          value={formatBytes(storage?.usage || stats.size)}
          hint={storage?.quota ? `sur ${formatBytes(storage.quota)}` : "espace local"}
        />
        <Stat icon={Layers} label="Plans réalisés" value={String(stats.shots)} hint="changements de caméra" />
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold uppercase tracking-[0.14em]">
              Sessions récentes
            </h3>
            <Link to="/sessions" className="text-[11px] text-muted-foreground hover:text-foreground">
              Tout voir
            </Link>
          </div>
          {sessions.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-border px-3 py-6 text-center text-[11px] leading-relaxed text-muted-foreground">
              Aucune session.
              <br />
              Créer une session
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
              {sessions.map((session) => {
                const meta = sessionStatusMeta(session.status);
                return (
                  <li key={session.id}>
                    <Link
                      to={session.status === "ended" ? "/sessions" : "/studio/$sessionId"}
                      params={session.status === "ended" ? undefined : { sessionId: session.id }}
                      className="flex items-center gap-3 rounded-xl border border-border/70 bg-background/40 px-3 py-2.5 transition-colors hover:bg-accent/50"
                    >
                      <span className="grid h-9 w-9 place-items-center rounded-lg bg-accent/70">
                        <Radio className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{session.title}</p>
                        <p className="font-mono text-[11px] tracking-[0.2em] text-muted-foreground">
                          {session.join_code}
                        </p>
                      </div>
                      <span className="flex items-center gap-1.5 rounded-full border border-border/70 px-2 py-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                        <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                        {session.devices} cam.
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="panel p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold uppercase tracking-[0.14em]">
              Dernières productions
            </h3>
            <Link to="/library" className="text-[11px] text-muted-foreground hover:text-foreground">
              Bibliothèque
            </Link>
          </div>
          {productions.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-border px-3 py-6 text-center text-[11px] leading-relaxed text-muted-foreground">
              Aucune production.
              <br />
              Enregistrer depuis la régie
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
              {productions.map((production) => (
                <li key={production.id}>
                  <Link
                    to="/library"
                    className="flex items-center gap-3 rounded-xl border border-border/70 bg-background/40 px-3 py-2.5 transition-colors hover:bg-accent/50"
                  >
                    <span className="grid h-9 w-9 place-items-center rounded-lg bg-accent/70">
                      <Film className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{production.title}</p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {formatDuration(production.duration_seconds)} ·{" "}
                        {formatBytes(production.size_bytes)}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

    </div>
  );
}