"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  normalizeAnswer,
  secondsLeft,
  sprintDuration,
  type Card,
} from "@/lib/study/practice";

type Attempt = { answer: string; correct: boolean };

export function Sprint({
  cards,
  complete,
  leave,
  replay,
}: {
  cards: Card[];
  complete: (attempted: number, correct: number) => void;
  leave: () => void;
  replay: () => void;
}) {
  const [deadline] = useState(() => Date.now() + sprintDuration * 1000);
  const [remaining, setRemaining] = useState(sprintDuration);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [answer, setAnswer] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const current = cards[attempts.length];
  const score = attempts.filter((a) => a.correct).length;
  const done = !current || remaining === 0;

  const recorded = useRef(false);
  useEffect(() => {
    if (done && !recorded.current) {
      recorded.current = true;
      complete(attempts.length, score);
    }
  }, [done, attempts.length, score, complete]);

  useEffect(() => {
    if (done) return;
    const tick = () => setRemaining(secondsLeft(deadline, Date.now()));
    const id = window.setInterval(tick, 150);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [deadline, done]);

  function submit(value: string) {
    if (done || Date.now() >= deadline) {
      setRemaining(0);
      return;
    }
    const correct = current.acceptedAnswers.some(
      (a) => normalizeAnswer(value) === normalizeAnswer(a),
    );
    setAttempts([...attempts, { answer: value, correct }]);
    setAnswer("");
    input.current?.focus();
  }

  if (done)
    return (
      <section className="mx-auto max-w-2xl p-5">
        <p>{remaining === 0 ? "Temps écoulé !" : "Liste terminée !"}</p>
        <h1 className="my-5">
          {score} bonne{score === 1 ? "" : "s"} réponse{score === 1 ? "" : "s"}{" "}
          sur {attempts.length}
        </h1>
        <div className="mb-7 flex flex-wrap gap-3">
          <Button onClick={replay}>Rejouer</Button>
          <Button variant="outline" onClick={leave}>
            Modifier les options
          </Button>
        </div>
        {attempts.map((a, i) => (
          <div key={cards[i].wordId} className="border-t py-3 wrap-anywhere">
            <strong>{cards[i].prompt}</strong> →{" "}
            {cards[i].acceptedAnswers.join(" / ")}
            <p className={a.correct ? "text-emerald-800" : "text-red-800"}>
              {a.correct
                ? "Correct"
                : a.answer
                  ? "Votre réponse · " + a.answer
                  : "Passé"}
            </p>
          </div>
        ))}
      </section>
    );

  const last = attempts.at(-1);
  return (
    <section className="mx-auto max-w-xl px-4 py-6">
      <div className="flex items-center justify-between">
        <Button variant="ghost" onClick={leave}>
          Quitter
        </Button>
        <span className="text-sm">
          {score} point{score === 1 ? "" : "s"}
        </span>
        <strong
          role="timer"
          className={
            remaining <= 10 ? "text-red-700 tabular-nums" : "tabular-nums"
          }
        >
          {remaining} s
        </strong>
      </div>
      <div className="mt-4 h-2 bg-muted">
        <div
          className="h-full bg-[#7856bf] transition-[width]"
          style={{ width: (100 * remaining) / sprintDuration + "%" }}
        />
      </div>
      <form
        className="mt-8 text-center"
        onSubmit={(e) => {
          e.preventDefault();
          if (answer.trim()) submit(answer.trim());
        }}
      >
        <p>
          {current.promptLanguage} → {current.answerLanguage}
        </p>
        <h1 dir="auto" className="mt-5">
          {current.prompt}
        </h1>
        <p className="my-3 wrap-anywhere">{current.promptNote}</p>
        <Input
          ref={input}
          dir="auto"
          autoFocus
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Votre traduction"
          aria-label="Votre traduction"
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          className="h-14 text-center text-lg"
        />
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Button type="button" variant="outline" onClick={() => submit("")}>
            Passer
          </Button>
          <Button disabled={!answer.trim()}>Valider</Button>
        </div>
        <p aria-live="polite" className="mt-6 wrap-anywhere">
          {last &&
            (last.correct
              ? "Bravo !"
              : cards[attempts.length - 1].prompt +
                " → " +
                cards[attempts.length - 1].acceptedAnswers.join(" / "))}
        </p>
      </form>
    </section>
  );
}
