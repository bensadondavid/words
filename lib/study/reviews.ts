import { prisma } from "@/lib/database/prisma";
import type { ReviewCard } from "./practice";

export async function dueCards(userId: string): Promise<ReviewCard[]> {
  const select = {
    id: true,
    language: true,
    text: true,
    word: { select: { id: true, text: true, language: true, note: true } },
  } as const;
  const reviews = await prisma.review.findMany({
    where: {
      userId,
      dueAt: { lte: new Date() },
      OR: [
        { translation: { word: { list: { userId } } } },
        { officialTranslation: { word: { list: { published: true } } } },
      ],
    },
    orderBy: [{ dueAt: "asc" }, { id: "asc" }],
    take: 20,
    select: { translation: { select }, officialTranslation: { select } },
  });
  return reviews.flatMap((row) => {
    const t = row.translation ?? row.officialTranslation;
    if (!t) return [];
    return [
      {
        translationId: t.id,
        official: !!row.officialTranslation,
        wordId: t.word.id,
        prompt: t.word.text,
        promptLanguage: t.word.language,
        promptNote: t.word.note,
        acceptedAnswers: [t.text],
        answerLanguage: t.language,
      },
    ];
  });
}
