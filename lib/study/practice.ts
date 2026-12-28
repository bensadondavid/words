export type Card = {
  wordId: string;
  prompt: string;
  promptNote?: string | null;
  promptLanguage: string;
  answerLanguage: string;
  acceptedAnswers: string[];
};

export function normalizeAnswer(value: string) {
  return value
    .trim()
    .toLocaleLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ");
}

export const sprintDuration = 60;

// Use an absolute deadline so a throttled background tab cannot extend the round.
export function secondsLeft(deadline: number, now: number) {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

export type Rating = "again" | "hard" | "known";
export const ratingLabels = {
  again: "À revoir",
  hard: "Hésitation",
  known: "Je connais",
};

export function schedule(rating: Rating, previousDays: number, now: number) {
  const days =
    rating === "again"
      ? 0
      : rating === "hard"
        ? 1
        : Math.min(180, Math.max(3, previousDays * 2));
  return { days, dueAt: now + (days ? days * 86400000 : 600000) };
}

export type ReviewCard = Card & { translationId: string; official: boolean };
