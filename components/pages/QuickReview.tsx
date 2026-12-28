"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SpeakButton } from "@/components/ui/speak-button";

type ReviewWord = {
  text: string;
  language: string;
  translationsWords: { text: string; language: string; id: string }[];
};

// This is a local preview of recent words. It never records a game attempt.
export function QuickReview({ words }: { words: ReviewWord[] }) {
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const word = words[index];
  if (!word) return null;

  function move(step: number) {
    setRevealed(false);
    setIndex((index + step + words.length) % words.length);
  }

  return (
    <section
      aria-label="Révision rapide"
      className="flex min-h-72 min-w-0 flex-col rounded-xl border border-foreground bg-secondary p-5 shadow-[4px_4px_0_var(--foreground)] sm:p-6"
    >
      <div className="flex justify-between border-b border-current/30 pb-3 text-sm font-semibold">
        Révision rapide{" "}
        <span>
          {index + 1} / {words.length}
        </span>
      </div>
      <div aria-live="polite" className="my-auto py-5 text-center">
        <div className="flex items-center justify-center gap-2">
          <p dir="auto" className="font-serif text-5xl wrap-anywhere">
            {word.text}
          </p>
          <SpeakButton text={word.text} language={word.language} />
        </div>
        {revealed &&
          word.translationsWords.map((t) => (
            <p key={t.id} className="mt-2 wrap-anywhere">
              <span className="text-sm">{t.language} · </span>
              <bdi>{t.text}</bdi>
            </p>
          ))}
      </div>
      <div className="flex items-center justify-center gap-1 sm:gap-3">
        {words.length > 1 && (
          <Button
            size="icon"
            variant="ghost"
            aria-label="Mot précédent"
            onClick={() => move(-1)}
          >
            <ArrowLeft />
          </Button>
        )}
        <Button
          className="min-w-0 px-2 text-xs sm:px-4 sm:text-sm"
          aria-expanded={revealed}
          onClick={() => setRevealed(!revealed)}
        >
          {revealed ? "Masquer la traduction" : "Voir la traduction"}
        </Button>
        {words.length > 1 && (
          <Button
            size="icon"
            variant="ghost"
            aria-label="Mot suivant"
            onClick={() => move(1)}
          >
            <ArrowRight />
          </Button>
        )}
      </div>
    </section>
  );
}
