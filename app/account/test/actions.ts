"use server";

import { z } from "zod";
import { getCurrentSession } from "@/lib/auth/get-current-session";
import { prisma } from "@/lib/database/prisma";
import { schedule } from "@/lib/study/practice";

const schema = z.object({
  translationId: z.string().min(1).max(128),
  official: z.boolean(),
  rating: z.enum(["again", "hard", "known"]),
});

export async function rateCard(input: unknown) {
  const session = await getCurrentSession();
  const parsed = schema.safeParse(input);
  if (!session || !parsed.success)
    return { error: "Reconnectez-vous pour enregistrer cette carte." };
  const userId = session.user.id;
  const { translationId: id, official, rating } = parsed.data;
  const select = {
    reviews: { where: { userId }, select: { intervalDays: true, dueAt: true } },
  } as const;
  const target = official
    ? await prisma.officialTranslationWord.findFirst({
        where: { id, word: { list: { published: true } } },
        select,
      })
    : await prisma.translationWord.findFirst({
        where: { id, word: { list: { userId } } },
        select,
      });
  if (!target)
    return { error: "Cette carte n’est plus accessible. Rechargez la page." };

  const previous = target.reviews[0];
  const now = Date.now();
  // Extra practice before the deadline cannot repeatedly inflate a known interval.
  if (previous && previous.dueAt.getTime() > now && rating === "known") {
    return { dueAt: previous.dueAt.getTime() };
  }
  const { days, dueAt } = schedule(rating, previous?.intervalDays ?? 0, now);
  const data = { intervalDays: days, dueAt: new Date(dueAt) };
  const source = official
    ? { officialTranslationId: id }
    : { translationId: id };
  await prisma.review.upsert({
    where: official
      ? { userId_officialTranslationId: { userId, officialTranslationId: id } }
      : { userId_translationId: { userId, translationId: id } },
    create: { userId, ...source, ...data },
    update: data,
  });
  return { dueAt };
}
