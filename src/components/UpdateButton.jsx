import { useState } from "react";
import { Download, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import packageInfo from "../../package.json";
import { isAndroidApp } from "@/lib/nativeApp";

const RELEASE_API = "https://api.github.com/repos/JimsterlyFrancois/MULTICAM-STUDIO/releases/latest";

function versionParts(value) {
  const match = String(value || "").trim().replace(/^v/i, "").match(/^(\\d+)\\.(\\d+)\\.(\\d+)/);
  return match ? match.slice(1, 4).map(Number) : null;
}

function isNewer(candidate, current) {
  const next = versionParts(candidate);
  const installed = versionParts(current);
  if (!next || !installed) return false;
  for (let index = 0; index < 3; index += 1) {
    if (next[index] !== installed[index]) return next[index] > installed[index];
  }
  return false;
}

export default function UpdateButton({ compact = false }) {
  const [state, setState] = useState("idle");
  const [latestVersion, setLatestVersion] = useState("");
  const [releaseUrl, setReleaseUrl] = useState("");

  const handleClick = async () => {
    const desktop = typeof window !== "undefined" ? window.multicamDesktopUpdates : null;
    const android = isAndroidApp();

    try {
      if (desktop) {
        if (state === "available") {
          setState("installing");
          const result = await desktop.install();
          if (result?.started) {
            toast.info("Installation de la mise à jour lancée. MULTICAM STUDIO va redémarrer.");
          } else {
            setState("idle");
            toast.info("MULTICAM STUDIO est déjà à jour.");
          }
          return;
        }

        setState("checking");
        const result = await desktop.check();
        if (result.available) {
          setLatestVersion(result.latestVersion || "");
          setReleaseUrl(result.releaseUrl || "");
          setState("available");
          toast.success(`Version ${result.latestVersion} disponible.`);
        } else {
          setState("idle");
          toast.info("MULTICAM STUDIO est à jour.");
        }
        return;
      }

      if (state === "available" && releaseUrl) {
        window.location.assign(releaseUrl);
        return;
      }

      setState("checking");
      const response = await fetch(RELEASE_API, {
        headers: { Accept: "application/vnd.github+json" },
        cache: "no-store",
      });
      if (!response.ok) throw new Error(response.status === 404
        ? "Aucune mise à jour publiée pour le moment."
        : "Impossible de vérifier les mises à jour.");
      const release = await response.json();
      const version = String(release.tag_name || "").replace(/^v/i, "");
      const assets = Array.isArray(release.assets) ? release.assets : [];
      const apk = assets.find((asset) => /\\.apk$/i.test(asset.name));
      const url = android ? apk?.browser_download_url : release.html_url;

      if (release.draft || release.prerelease || !url || !isNewer(version, packageInfo.version)) {
        setState("idle");
        toast.info("Aucune nouvelle version disponible.");
        return;
      }

      setLatestVersion(version);
      setReleaseUrl(android ? release.html_url : url);
      setState("available");
      toast.success(android
        ? `APK ${version} disponible. Ouvrez la page de publication pour l’installer.`
        : `Version ${version} disponible.`);
    } catch (error) {
      setState("idle");
      toast.error(error?.message || "La vérification des mises à jour a échoué.");
    }
  };

  const label = state === "checking"
    ? "Vérification"
    : state === "installing"
      ? "Installation"
      : state === "available"
        ? (isAndroidApp() ? "Télécharger APK" : `Installer ${latestVersion}`)
        : (compact ? "Mise à jour" : "Vérifier les mises à jour");

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={state === "checking" || state === "installing"}
      title="Vérifier les mises à jour de MULTICAM STUDIO"
      aria-label="Vérifier les mises à jour"
      className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-border/80 px-2.5 py-2 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-60"
    >
      {state === "checking" || state === "installing"
        ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
        : state === "available"
          ? <Download className="h-3.5 w-3.5" />
          : <RefreshCw className="h-3.5 w-3.5" />}
      {!compact || state === "available" ? label : <span className="hidden sm:inline">{label}</span>}
    </button>
  );
}
