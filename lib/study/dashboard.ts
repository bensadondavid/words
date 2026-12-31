import { prisma } from "@/lib/database/prisma";

type ListSummary = {
  id: string;
  name: string;
  language: string;
  words: number;
  languages: string[];
  recent: number;
  rank: number;
  playable: number;
};
type Summary = {
  lists: ListSummary[];
  listCount: number;
  languageCount: number;
  totalWords: number;
  dailyGoal: number;
};

// Return only the notebooks and chart rows we display, even for large libraries.
export async function dashboard(userId: string) {
  const [row] = await prisma.$queryRaw<Summary[]>`
 WITH owned AS (
   SELECT l.id,l.name,l.language,l."updatedAt",
     (SELECT count(*)::int FROM "Word" w WHERE w."listId"=l.id) AS words,
     ARRAY(SELECT t.language FROM "TranslationLists" t WHERE t."listId"=l.id ORDER BY t."createdAt") AS languages
   FROM "List" l WHERE l."userId"=${userId}
 ), ranked AS (
   SELECT *,row_number() OVER(ORDER BY "updatedAt" DESC,id) AS recent,
    row_number() OVER(ORDER BY words DESC,"updatedAt" DESC,id) AS rank,
    row_number() OVER(ORDER BY (words>0) DESC,"updatedAt" DESC,id) AS playable
   FROM owned
 )
 SELECT (SELECT "dailyGoal" FROM "user" WHERE id=${userId}) AS "dailyGoal",
 count(*)::int AS "listCount",coalesce(sum(words),0)::int AS "totalWords",
 (SELECT count(distinct lang)::int FROM owned,unnest(array_prepend(language,languages)) AS lang) AS "languageCount",
 coalesce(json_agg(ranked ORDER BY recent) FILTER(WHERE recent<=3 OR rank<=5 OR playable=1),'[]') AS lists
 FROM ranked`;
  return {
    ...row,
    lists: row.lists.map((l) => ({
      ...l,
      _count: { words: l.words },
      translationLists: l.languages.map((language) => ({ language })),
    })),
  };
}
