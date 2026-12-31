import Link from "next/link";
import { Brand } from "@/components/layout/Brand";
import { Button } from "@/components/ui/button";

export function PageStatus({ retry }: { retry?: () => void }) {
  return (
    <section className="flex min-h-[70svh] flex-col items-center justify-center px-6 py-12 text-center">
      <div className="notebook relative rounded-r-xl px-8 py-5">
        <Brand />
      </div>
      <h1 className="mt-8 font-serif text-5xl tracking-tight">
        {retry ? "La page n’a pas pu s’afficher" : "Page introuvable"}
      </h1>
      <p className="mt-4 max-w-sm text-sm text-muted-foreground">
        {retry
          ? "Réessaie dans un instant ou reviens à l’accueil."
          : "Vérifie l’adresse ou reviens à l’accueil pour retrouver tes listes."}
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        {retry && <Button onClick={() => retry()}>Réessayer</Button>}
        <Button asChild variant={retry ? "outline" : "default"}>
          <Link href="/" prefetch={false}>
            Retour à l’accueil
          </Link>
        </Button>
      </div>
    </section>
  );
}
