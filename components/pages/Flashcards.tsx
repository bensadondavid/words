"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SpeakButton } from "@/components/ui/speak-button";
import {
  ratingLabels,
  type Rating,
  type ReviewCard,
} from "@/lib/study/practice";
import { rateCard } from "@/app/account/test/actions";

export function Flashcards({
  cards,
  progress,
  leave,
}: {
  cards: ReviewCard[];
  progress: (attempted: number, known: number) => void;
  leave: () => void;
}) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [known, setKnown] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [next, setNext] = useState<number>();
  const [last, setLast] = useState<number>();
  const card = cards[index];

  function finish() {
    if (index > 0 && index < cards.length) progress(index, known);
    router.refresh();
    leave();
  }

  async function rate(rating: Rating) {
    if (!revealed || saving) return;
    setSaving(true);
    setError("");
    try {
      const result = await rateCard({
        rating,
        translationId: card.translationId,
        official: card.official,
      });
      if (result.dueAt === undefined) {
        setError(result.error);
        return;
      }
      setNext(Math.min(next ?? Infinity, result.dueAt));
      setLast(result.dueAt);
      setRevealed(false);
      const count = known + Number(rating === "known");
      setKnown(count);
      if (index === 0 || (index + 1) % 5 === 0 || index + 1 === cards.length)
        progress(index + 1, count);
      setIndex(index + 1);
    } catch {
      setError("Enregistrement impossible. Réessayez pour passer à la suite.");
    } finally {
      setSaving(false);
    }
  }

  const format = (time: number) =>
    new Date(time).toLocaleString("fr-FR", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  if (!card)
    return (
      <section className="mx-auto max-w-xl px-5 py-12 text-center">
        <h1>Série terminée</h1>
        <p className="mt-5">
          {index} carte{index > 1 ? "s" : ""} enregistrée{index > 1 ? "s" : ""}.
        </p>
        {next && (
          <p className="mt-2">
            Prochaine révision de cette série le {format(next)}.
          </p>
        )}
        <Button className="mt-6" onClick={finish}>
          Retour au jeu
        </Button>
      </section>
    );

  return (
    <section className="mx-auto max-w-xl px-4 py-5">
      <div className="mb-5 flex items-center justify-between">
        <Button variant="ghost" disabled={saving} onClick={finish}>
          <ArrowLeft />
          Quitter
        </Button>
        <span>
          Carte {index + 1} / {cards.length}
        </span>
      </div>
      <div className="rounded-xl border border-foreground bg-secondary p-5 text-center shadow-[4px_4px_0_var(--foreground)]">
        <p className="text-sm capitalize">
          {card.promptLanguage} → {card.answerLanguage}
        </p>
        <div className="flex min-h-36 items-center justify-center gap-2">
          <h1 dir="auto">{card.prompt}</h1>
          <SpeakButton text={card.prompt} language={card.promptLanguage} />
        </div>
        {card.promptNote && (
          <p className="mb-4 wrap-anywhere">{card.promptNote}</p>
        )}
        {revealed ? (
          <div
            aria-live="polite"
            className="flex items-center justify-center gap-2 border-t border-current/30 py-5"
          >
            <bdi className="font-serif text-4xl wrap-anywhere">
              {card.acceptedAnswers[0]}
            </bdi>
            <SpeakButton
              text={card.acceptedAnswers[0]}
              language={card.answerLanguage}
            />
          </div>
        ) : (
          <Button onClick={() => setRevealed(true)}>
            <RotateCw />
            Retourner la carte
          </Button>
        )}
      </div>
      {revealed && (
        <div className="mt-6 grid grid-cols-3 gap-2">
          {(["again", "hard", "known"] as const).map((r) => (
            <Button
              key={r}
              variant={r === "known" ? "default" : "outline"}
              className="h-14 px-1 text-xs sm:text-sm"
              disabled={saving}
              onClick={() => rate(r)}
            >
              {ratingLabels[r]}
            </Button>
          ))}
        </div>
      )}
      <p
        role="status"
        className="mt-5 text-center text-sm text-muted-foreground"
      >
        {saving
          ? "Enregistrement…"
          : error ||
            (last
              ? "Carte précédente à revoir le " + format(last)
              : "Votre choix détermine la prochaine date de révision.")}
      </p>
    </section>
  );
}
