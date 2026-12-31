"use server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth/get-current-session";
import { prisma } from "@/lib/database/prisma";
import { Prisma } from "@/lib/database/prisma/client";
import { sampleWords } from "@/lib/study/sample";

const identifier = z.string().min(1).max(128);
const checkpoint = z.object({
  language: z.string().min(1).max(50),
  pending: z
    .array(z.tuple([identifier, z.boolean()]))
    .min(1)
    .max(5000),
});
const progress = z.object({
  id: z.uuid(),
  mode: z.enum(["writing", "quiz", "sprint", "cards", "due"]),
  listId: identifier.nullable(),
  official: z.boolean(),
  attempted: z.number().int().min(1).max(1000000),
  correct: z.number().int().min(0).max(1000000),
  remaining: checkpoint.nullable(),
  finished: z.boolean(),
});

// Scores are self-reported learning history, never an authorization or reward signal.
export async function saveProgress(input: unknown) {
  const session = await getCurrentSession();
  const parsed = progress.safeParse(input);
  if (!session || !parsed.success) return false;
  const {
    id,
    mode,
    listId,
    official,
    attempted,
    correct,
    remaining,
    finished,
  } = parsed.data;
  const userId = session.user.id;
  if (correct > attempted || (mode === "due") !== (listId === null))
    return false;
  if (listId) {
    const list = official
      ? await prisma.officialList.findFirst({
          where: { id: listId, published: true },
          select: { id: true },
        })
      : await prisma.list.findFirst({
          where: { id: listId, userId },
          select: { id: true },
        });
    if (!list) return false;
  }
  const data = {
    attempted,
    correct,
    checkpoint: finished || !remaining ? Prisma.DbNull : remaining,
    finishedAt: finished ? new Date() : null,
  };
  // Late saves from another tab cannot reopen a completed round or roll back progress.
  const updated = await prisma.studyRound.updateMany({
    where: {
      id,
      userId,
      listId,
      official,
      mode,
      finishedAt: null,
      attempted: { lte: attempted },
    },
    data,
  });
  if (updated.count) return true;
  const created = await prisma.studyRound.createMany({
    data: [{ id, userId, listId, official, mode, ...data }],
    skipDuplicates: true,
  });
  return created.count === 1;
}

export async function resumeRound(id: string) {
  const session = await getCurrentSession();
  if (!session || !z.uuid().safeParse(id).success) return null;
  const userId = session.user.id;
  const row = await prisma.studyRound.findFirst({
    where: { id, userId, finishedAt: null },
  });
  const state = checkpoint.safeParse(row?.checkpoint);
  if (
    !row?.listId ||
    !state.success ||
    !(row.mode === "writing" || row.mode === "quiz" || row.mode === "cards")
  )
    return null;
  const { language, pending } = state.data;
  const words = await sampleWords(
    userId,
    row.listId,
    row.official,
    language,
    0,
    pending.map(([word]) => word),
  );
  const choices =
    row.mode === "quiz"
      ? await sampleWords(userId, row.listId, row.official, language, 50)
      : [];
  return {
    language,
    pending,
    words,
    choices,
    mode: row.mode as "writing" | "quiz" | "cards",
    listId: row.listId,
    official: row.official,
    attempted: row.attempted,
    correct: row.correct,
  };
}
