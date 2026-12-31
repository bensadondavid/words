"use client";

import "./globals.css";
import { PageStatus } from "@/components/layout/PageStatus";

export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="fr">
      <head>
        <title>Erreur de chargement · Words</title>
      </head>
      <body className="bg-background text-foreground [--font-serif:Georgia,serif] [--font-sans:Arial,sans-serif]">
        <PageStatus retry={retry} />
      </body>
    </html>
  );
}
