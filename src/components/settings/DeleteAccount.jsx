import { useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cloudflare } from "@/api/cloudflareClient";
import { useAuth } from "@/lib/AuthContext";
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
} from "@/components/ui/alert-dialog";

export default function DeleteAccount() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    if (!user?.id) return;
    setBusy(true);
    try {
      await cloudflare.entities.User.delete(user.id);
      toast.success("Compte supprimé.");
      await logout();
    } catch (error) {
      if (error?.status === 403) {
        toast.error("Le compte propriétaire de l'application ne peut pas être supprimé.");
      } else {
        toast.error("La suppression du compte a échoué.");
      }
    } finally {
      setBusy(false);
      setOpen(false);
    }
  };

  return (
    <section className="panel p-4 sm:p-5">
      <h2 className="font-display text-sm font-semibold uppercase tracking-[0.14em]">Compte</h2>
      <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
        La suppression efface votre compte, vos sessions et vos productions. Elle est définitive.
      </p>
      <Button variant="outline" onClick={() => setOpen(true)} className="mt-3 gap-2 text-onair">
        <Trash2 className="h-4 w-4" />
        Supprimer mon compte
      </Button>

      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer votre compte ?</AlertDialogTitle>
            <AlertDialogDescription>
              Votre compte et tout son contenu seront effacés. Cette action est irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={remove} disabled={busy} className="gap-2">
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Supprimer définitivement
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}