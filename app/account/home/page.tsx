import { updateGoal } from "../words/actions";
import { dashboard } from "@/lib/study/dashboard";
import { Suspense } from "react";
import { QuickReview } from "@/components/pages/QuickReview";
import { Notebook } from "@/components/ui/notebook";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { redirect } from "next/navigation";

import { Button } from "@/components/ui/button";
import { getCurrentSession } from "@/lib/auth/get-current-session";
import { prisma } from "@/lib/database/prisma";
import { withQueryProfile } from "@/lib/database/query-profiler";

const DAY_COUNT = 30;
const dateKeyFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jerusalem",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const shortDateFormatter = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Asia/Jerusalem",
  day: "numeric",
  month: "short",
});

type ActivityPoint = {
  key: string;
  label: string;
  count: number;
};

type ActivityDatabaseRow = {
  key: string;
  count: number;
};

export default async function HomePage() {
  return withQueryProfile("page:/account/home", renderHomePage);
}

async function renderHomePage() {
  const session = await getCurrentSession();

  if (!session) redirect("/login");

  const today = new Date();

  const [
    { lists, totalWords, languageCount, listCount, dailyGoal },
    recentWords,
    activityRows,
  ] = await Promise.all([
    dashboard(session.user.id),
    prisma.word.findMany({
      where: { list: { userId: session.user.id } },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        text: true,
        language: true,
        list: { select: { id: true, name: true } },
        translationsWords: {
          orderBy: { createdAt: "asc" },
          select: { id: true, text: true, language: true },
        },
      },
    }),
    prisma.$queryRaw<ActivityDatabaseRow[]>`
      SELECT
        TO_CHAR(
          (word."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Jerusalem',
          'YYYY-MM-DD'
        ) AS "key",
        COUNT(*)::integer AS "count"
      FROM "Word" AS word
      INNER JOIN "List" AS list ON list."id" = word."listId"
      WHERE list."userId" = ${session.user.id}
        AND word."createdAt" >= (
          ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jerusalem')::date - ${DAY_COUNT - 1}::int)::timestamp
          AT TIME ZONE 'Asia/Jerusalem' AT TIME ZONE 'UTC'
        )
      GROUP BY 1
      ORDER BY 1
    `,
  ]);

  const activityCounts = new Map(
    activityRows.map(({ key, count }) => [key, count]),
  );

  const [todayYear, todayMonth, todayDay] = dateKeyFormatter
    .format(today)
    .split("-")
    .map(Number);
  const activityStart = new Date(
    Date.UTC(todayYear, todayMonth - 1, todayDay - (DAY_COUNT - 1), 12),
  );

  const activity: ActivityPoint[] = Array.from(
    { length: DAY_COUNT },
    (_, index) => {
      const date = new Date(activityStart);
      date.setUTCDate(activityStart.getUTCDate() + index);
      const key = date.toISOString().slice(0, 10);
      return {
        key,
        label: shortDateFormatter.format(date),
        count: activityCounts.get(key) ?? 0,
      };
    },
  );
  const distribution = [...lists]
    .sort((first, second) => second._count.words - first._count.words)
    .slice(0, 5);

  const formattedDate = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Asia/Jerusalem",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(today);

  const reviewWords = recentWords.filter(
    (word) => word.translationsWords.length,
  );
  const latest = lists.find((list) => list._count.words > 0);
  const playHref = latest
    ? `/account/test?list=personal:${encodeURIComponent(latest.id)}`
    : "/account/lists";

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="space-y-10">
        <header className="grid items-center gap-7 lg:grid-cols-[1fr_0.9fr] lg:gap-16">
          <div className="min-w-0">
            <p className="text-sm first-letter:uppercase">{formattedDate}</p>
            <h1 className="mt-3 lg:text-7xl! wrap-anywhere">
              Bonjour, <em>{session.user.name}</em>
            </h1>
            <p className="mt-3 text-sm">
              {totalWords} {totalWords > 1 ? "mots" : "mot"} · {listCount}{" "}
              {listCount > 1 ? "listes" : "liste"} · {languageCount}{" "}
              {languageCount > 1 ? "langues" : "langue"}
            </p>
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer">
                Objectif du jour · {activity.at(-1)?.count ?? 0} / {dailyGoal}{" "}
                mots ajoutés
              </summary>
              <form action={updateGoal} className="mt-3 flex flex-wrap gap-2">
                <input
                  className="w-24 rounded-lg border px-3"
                  aria-label="Mots par jour"
                  type="number"
                  name="goal"
                  min={1}
                  max={500}
                  defaultValue={dailyGoal}
                  required
                />
                <Button variant="outline">Enregistrer</Button>
              </form>
            </details>
            <div className="mt-6 flex flex-wrap gap-3">
              <Suspense fallback={null}>
                <DueLink userId={session.user.id} />
              </Suspense>
              <Button asChild>
                <Link href={playHref}>
                  {totalWords
                    ? "Réviser ma dernière liste"
                    : listCount
                      ? "Ajouter des mots"
                      : "Créer ma première liste"}
                  <ArrowRight />
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href={totalWords ? "/account/lists" : "/account/library"}>
                  {totalWords ? "Mes listes" : "Bibliothèque"}
                </Link>
              </Button>
            </div>
          </div>
          {reviewWords.length ? (
            <QuickReview
              key={reviewWords.map((word) => word.id).join(",")}
              words={reviewWords}
            />
          ) : (
            <Image
              src="/reader.svg"
              width={300}
              height={236}
              alt=""
              unoptimized
              loading="eager"
              className="mx-auto w-48 sm:w-72"
            />
          )}
        </header>

        <section>
          <SectionHeader title="Listes récentes" href="/account/lists" />
          {listCount ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {lists.slice(0, 3).map((list) => (
                <Notebook
                  key={list.id}
                  href={`/account/lists/${list.id}`}
                  title={list.name}
                  count={list._count.words}
                  language={list.language}
                  translations={list.translationLists.map((t) => t.language)}
                />
              ))}
            </div>
          ) : (
            <EmptySection
              text="Créez votre première liste pour commencer."
              href="/account/lists"
              action="Créer une liste"
            />
          )}
        </section>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
          <section className="min-w-0 border-t border-foreground pt-5">
            <div className="mb-6">
              <h2 className="font-serif text-3xl">Mots ajoutés</h2>
              <p className="text-sm text-muted-foreground">
                Votre activité durant les 30 derniers jours.
              </p>
            </div>
            <ActivityChart points={activity} />
          </section>

          <section className="border-t border-foreground pt-5">
            <div className="mb-6">
              <h2 className="font-serif text-3xl">Répartition par liste</h2>
              <p className="text-sm text-muted-foreground">
                Vos cinq listes les plus remplies.
              </p>
            </div>
            <DistributionChart lists={distribution} />
          </section>
        </div>
      </div>
    </section>
  );
}

function ActivityChart({ points }: { points: ActivityPoint[] }) {
  const peak = Math.max(...points.map(({ count }) => count));
  if (!peak) {
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">
        Aucun mot ajouté ces 30 derniers jours.
      </p>
    );
  }

  // Keep all 30 days visible while keeping the labels at a readable size.
  const scale = peak + (peak % 2);
  return (
    <div className="grid grid-cols-[auto_1fr] gap-x-3 text-xs tabular-nums text-muted-foreground">
      <div
        aria-hidden="true"
        className="-my-2 flex flex-col justify-between text-right"
      >
        <span>{scale}</span>
        <span>{scale / 2}</span>
        <span>0</span>
      </div>
      <ol
        aria-label="Mots ajoutés par jour"
        className="relative flex h-40 items-end gap-0.5 border-y before:absolute before:inset-x-0 before:top-1/2 before:border-t sm:gap-1"
      >
        {points.map(({ key, label, count }) => {
          const tooltip = `${label} · ${count} ${count > 1 ? "mots" : "mot"}`;
          return (
            <li
              key={key}
              title={tooltip}
              className="relative flex h-full min-w-0 flex-1 items-end"
            >
              <span className="sr-only">{tooltip}</span>
              <span
                className="w-full rounded-t-sm bg-[#7356b2]"
                style={{
                  height: `${(100 * count) / scale}%`,
                  minHeight: count ? 3 : 0,
                }}
              />
            </li>
          );
        })}
      </ol>
      <div aria-hidden="true" className="col-start-2 mt-3 flex justify-between">
        <span>{points[0].label}</span>
        <span>{points[14].label}</span>
        <span>{points[points.length - 1].label}</span>
      </div>
    </div>
  );
}

function DistributionChart({
  lists,
}: {
  lists: Array<{ id: string; name: string; _count: { words: number } }>;
}) {
  const maxWords = Math.max(1, ...lists.map((list) => list._count.words));

  if (lists.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">
        Aucune donnée à afficher.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      {lists.map((list) => (
        <div key={list.id}>
          <div className="mb-2 flex items-center justify-between gap-3 text-sm">
            <span className="min-w-0 truncate capitalize">{list.name}</span>
            <span className="shrink-0 font-medium tabular-nums">
              {list._count.words}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${(list._count.words / maxWords) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function SectionHeader({ title, href }: { title: string; href: string }) {
  return (
    <div className="mb-5 flex items-center justify-between gap-2 border-t border-foreground pt-4">
      <div>
        <h2 className="font-serif text-3xl">{title}</h2>
      </div>
      <Button asChild variant="ghost" size="sm">
        <Link href={href}>Tout voir</Link>
      </Button>
    </div>
  );
}

function EmptySection({
  text,
  href,
  action,
}: {
  text: string;
  href: string;
  action: string;
}) {
  return (
    <div className="px-5 py-10 text-center sm:px-6">
      <p className="text-sm text-muted-foreground">{text}</p>
      <Button asChild variant="outline" size="sm" className="mt-4">
        <Link href={href}>{action}</Link>
      </Button>
    </div>
  );
}

async function DueLink({ userId }: { userId: string }) {
  const count = await withQueryProfile("home:due", () =>
    prisma.review.count({
      where: {
        userId,
        dueAt: { lte: new Date() },
        OR: [
          { translation: { word: { list: { userId } } } },
          { officialTranslation: { word: { list: { published: true } } } },
        ],
      },
    }),
  );
  if (!count) return null;
  return (
    <Button asChild variant="secondary">
      <Link href="/account/test?due=1">
        {count} carte{count > 1 ? "s" : ""} à réviser
      </Link>
    </Button>
  );
}
