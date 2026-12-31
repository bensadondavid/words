import { prisma } from "@/lib/database/prisma";
import { Prisma } from "@/lib/database/prisma/client";

// Only server-selected identifiers enter SQL. Eligibility and access are checked
// in the same statement as sampling, even when restoring an old round.
export async function sampleWords(
  userId: string,
  listId: string,
  official: boolean,
  language: string,
  limit: number,
  ids?: string[],
) {
  const source = official
    ? Prisma.sql`"OfficialList" l JOIN "OfficialWord" w ON w."listId"=l.id JOIN "OfficialTranslationWord" t ON t."wordId"=w.id JOIN "OfficialTranslationList" lang ON lang."listId"=l.id AND lang.language=t.language`
    : Prisma.sql`"List" l JOIN "Word" w ON w."listId"=l.id JOIN "TranslationWord" t ON t."wordId"=w.id JOIN "TranslationLists" lang ON lang."listId"=l.id AND lang.language=t.language`;
  const access = official
    ? Prisma.sql`l.published`
    : Prisma.sql`l."userId"=${userId}`;
  const selection = ids
    ? Prisma.sql`AND w.id IN (${Prisma.join(ids)})`
    : Prisma.sql`ORDER BY random() LIMIT ${limit}`;
  const rows = await prisma.$queryRaw<
    {
      id: string;
      text: string;
      note: string | null;
      translationId: string;
      answer: string;
      translationNote: string | null;
    }[]
  >`
    SELECT w.id,w.text,w.note,t.id AS "translationId",t.text AS answer,t.note AS "translationNote"
    FROM ${source}
    WHERE l.id=${listId} AND ${access} AND t.language=${language} ${selection}`;
  return rows.map(
    ({ id, text, note, translationId, answer, translationNote }) => ({
      id,
      text,
      note,
      translations: [
        { id: translationId, text: answer, language, note: translationNote },
      ],
    }),
  );
}
