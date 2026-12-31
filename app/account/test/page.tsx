import { publishedCatalog } from "@/lib/study/catalog";
import { redirect } from "next/navigation";

import { dueCards } from "@/lib/study/reviews";
import GamePage, { type GameList } from "@/components/pages/GamePage";
import { getCurrentSession } from "@/lib/auth/get-current-session";
import { prisma } from "@/lib/database/prisma";
import { withQueryProfile } from "@/lib/database/query-profiler";

type GamePageProps = {
  searchParams: Promise<{ list?: string | string[]; due?: string }>;
};

export default async function Page({ searchParams }: GamePageProps) {
  return withQueryProfile("page:/account/test", () => renderPage(searchParams));
}

async function renderPage(searchParams: GamePageProps["searchParams"]) {
  const session = await getCurrentSession();

  if (!session) redirect("/login");

  const [query, reviews, userLists, officialLists, history] = await Promise.all(
    [
      searchParams,
      dueCards(session.user.id),
      prisma.list.findMany({
        where: { userId: session.user.id },
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          name: true,
          language: true,
          translationLists: {
            orderBy: { createdAt: "asc" },
            select: { language: true },
          },
          _count: { select: { words: true } },
        },
      }),
      publishedCatalog(),
      // Avoid transferring potentially large checkpoint queues until resume is requested.
      prisma.$queryRaw<
        {
          id: string;
          mode: string;
          attempted: number;
          correct: number;
          updatedAt: Date;
          finishedAt: Date | null;
          listId: string | null;
          official: boolean;
          canResume: boolean;
        }[]
      >`
      SELECT id, mode, attempted, correct, "updatedAt", "finishedAt", "listId", official, checkpoint IS NOT NULL AS "canResume"
      FROM "StudyRound" WHERE "userId"=${session.user.id} ORDER BY "updatedAt" DESC LIMIT 15`,
    ],
  );

  const lists: GameList[] = [
    ...officialLists.map((list) => ({
      id: list.id,
      source: "official" as const,
      name: list.name,
      language: list.language,
      translationLanguages: list.translationLanguages.map(
        ({ language }) => language,
      ),
      wordCount: list._count.words,
    })),
    ...userLists.map((list) => ({
      id: list.id,
      source: "personal" as const,
      name: list.name,
      language: list.language,
      translationLanguages: list.translationLists.map(
        ({ language }) => language,
      ),
      wordCount: list._count.words,
    })),
  ];
  const initialListKey =
    typeof query.list === "string" ? query.list : undefined;

  return (
    <GamePage
      autoDue={query.due === "1"}
      history={history.map((r) => ({
        id: r.id,
        mode: r.mode,
        attempted: r.attempted,
        correct: r.correct,
        date: r.updatedAt.toLocaleString("fr-FR", {
          timeZone: "Asia/Jerusalem",
        }),
        canResume: r.canResume,
        finished: !!r.finishedAt,
        list: lists.find(
          (l) => l.id === r.listId && (l.source === "official") === r.official,
        )?.name,
      }))}
      reviews={reviews}
      lists={lists}
      initialListKey={initialListKey}
    />
  );
}
