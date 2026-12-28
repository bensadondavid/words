"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import { toast } from "sonner";
import { changeShare } from "@/app/partage/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";

export function ShareList({
  listId,
  active,
}: {
  listId: string;
  active: boolean;
}) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [enabled, setEnabled] = useState(active);
  async function change(operation: "create" | "replace" | "revoke") {
    setBusy(true);
    try {
      const result = await changeShare({ listId, operation });
      if (result.error || result.token === undefined) {
        toast.error(result.error || "Partage impossible.");
        return;
      }
      setEnabled(!!result.token);
      setUrl(
        result.token ? window.location.origin + "/partage#" + result.token : "",
      );
      if (!result.token) toast.success("Lien désactivé.");
    } catch {
      toast.error(
        "Impossible de modifier le partage. Rechargez la page pour vérifier son état.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Share2 />
          Partager
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Partager cette liste</DialogTitle>
          <DialogDescription>
            Toute personne ayant le lien peut consulter le titre, les mots et
            leurs traductions, y compris vos futurs ajouts. Vos notes restent
            privées.
          </DialogDescription>
        </DialogHeader>
        {url && (
          <>
            <input
              className="w-full min-w-0 rounded-md border p-3 text-sm"
              aria-label="Lien de partage"
              value={url}
              readOnly
              onFocus={(e) => e.target.select()}
            />
            <Button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  toast.success("Lien copié.");
                } catch {
                  toast.error(
                    "Sélectionnez le lien et copiez-le manuellement.",
                  );
                }
              }}
            >
              Copier le lien
            </Button>
          </>
        )}
        {enabled && !url && (
          <p className="text-sm">
            Un lien est actif. Créer un nouveau lien désactivera le précédent.
          </p>
        )}
        {!url && (
          <Button
            disabled={busy}
            onClick={() => change(enabled ? "replace" : "create")}
          >
            {enabled ? "Remplacer le lien" : "Créer le lien"}
          </Button>
        )}
        {enabled && (
          <Button
            variant="destructive"
            disabled={busy}
            onClick={() => change("revoke")}
          >
            Désactiver le lien
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
