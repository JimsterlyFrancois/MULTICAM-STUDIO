import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, Loader2, Plus, Radio } from "lucide-react";
import { toast } from "sonner";
import { mySessions } from "@/lib/server-fns";
import { createSession } from "@/lib/studio";
import { rememberedSessions } from "@/lib/guest";
import { formatDate, sessionStatusMeta } from "@/lib/format";
import JoinCode from "@/components/studio/JoinCode";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authed/sessions")({
  component: SessionsPage,
});

function SessionsPage() {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [directorName, setDirectorName] = useState("");
  const [quality, setQuality] = useState("720p");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);

  const load = async () => {
    try {
      const result = await mySessions({ data: { ids: rememberedSessions(), limit: 20 } });
      setSessions(result?.sessions || []);
    } catch {
      setSessions([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (event) => {
    event.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const session = await createSession({ title, directorName, recordQuality: quality });
      setOpen(false);
      setTitle("");
      navigate({ to: "/studio/$sessionId", params: { sessionId: session.id } });
    } catch {
      setError("La session n'a pas pu être créée.");
    } finally {
      setCreating(false);
    }
  };

  const active = sessions.filter((session) => session.status !== "ended");
  const past = sessions.filter((session) => session.status === "ended");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label-xs">Réalisation</p>
          <h1 className="mt-1 font-display text-3xl font-semibold uppercase tracking-[0.04em] sm:text-4xl">
            Sessions
          </h1>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">
            Une session regroupe un réalisateur et jusqu'à quatre caméras. Le code d'accès
            autorise les appareils.
          </p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              Nouvelle session
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="font-display text-xl uppercase tracking-[0.08em]">
                Nouvelle production
              </DialogTitle>
              <DialogDescription>
                Un code d'accès à six caractères sera généré pour connecter les caméras.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="session-title" className="label-xs">
                  Nom de la production
                </Label>
                <Input
                  id="session-title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Clip promo — Studio A"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="director" className="label-xs">
                  Réalisateur
                </Label>
                <Input
                  id="director"
                  value={directorName}
                  onChange={(event) => setDirectorName(event.target.value)}
                  placeholder="Votre nom"
                />
              </div>
              <div className="space-y-2">
                <Label className="label-xs">Qualité d'enregistrement</Label>
                <Select value={quality} onValueChange={setQuality}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="720p">720p · HD</SelectItem>
                    <SelectItem value="1080p">1080p · Full HD</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {error && <p className="text-xs text-onair">{error}</p>}
              <Button type="submit" disabled={creating} className="w-full gap-2">
                {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radio className="h-4 w-4" />}
                Créer et ouvrir la régie
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="grid place-items-center py-16">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : sessions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border px-6 py-14 text-center">
          <Radio className="mx-auto h-6 w-6 text-muted-foreground" />
          <p className="mt-3 font-display text-lg font-semibold uppercase tracking-[0.1em]">
            Aucune session
          </p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            Créez votre première production pour obtenir un code d'accès caméra.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {[
            { label: "En cours", items: active },
            { label: "Terminées", items: past },
          ]
            .filter((group) => group.items.length > 0)
            .map((group) => (
              <section key={group.label}>
                <h2 className="label-xs mb-2">{group.label}</h2>
                <ul className="grid gap-2 md:grid-cols-2">
                  {group.items.map((session) => {
                    const meta = sessionStatusMeta(session.status);
                    return (
                      <li
                        key={session.id}
                        className="panel flex flex-wrap items-center gap-3 p-3.5"
                      >
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-secondary">
                          <Radio className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{session.title}</p>
                          <p className="flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
                            <span className="flex items-center gap-1.5">
                              <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                              {meta.label}
                            </span>
                            <span>· {session.devices}/4 caméras</span>
                            <span>· {formatDate(session.started_at, false)}</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <JoinCode code={session.join_code} compact />
                          {session.status !== "ended" ? (
                            <Button asChild size="sm" className="gap-1.5">
                              <Link to="/studio/$sessionId" params={{ sessionId: session.id }}>
                                Régie
                                <ArrowRight className="h-3.5 w-3.5" />
                              </Link>
                            </Button>
                          ) : (
                            <Button asChild size="sm" variant="outline">
                              <Link to="/library">Bibliothèque</Link>
                            </Button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
        </div>
      )}

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        Terminer une session ne supprime aucune vidéo. Les productions restent dans la
        bibliothèque et peuvent être lues hors ligne.
      </p>
    </div>
  );
}