import { prisma } from '@/lib/database/prisma'
import type { WordsPageData } from '@/lib/words/types'

export const WORDS_PAGE_SIZE = 50

export async function getUserWordsPage(
  userId: string,
  cursor?: string,
  query = '',
  filter = ''
): Promise<WordsPageData> {
  const search = {
    contains: query
      .trim()
      .slice(0, 100)
      .replace(/[\\%_]/g, '\\$&'),
    mode: 'insensitive' as const,
  }
  const rows = await prisma.word.findMany({
    where: {
      list: { userId },
      ...(query
        ? { OR: [{ text: search }, { translationsWords: { some: { text: search } } }] }
        : {}),
      ...(filter === 'favorites' ? { favorite: true } : {}),
      ...(filter === 'hard'
        ? {
            translationsWords: {
              some: { reviews: { some: { userId, intervalDays: { lte: 1 } } } },
            },
          }
        : {}),
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: WORDS_PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: {
      list: { select: { id: true, name: true } },
      translationsWords: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          text: true,
          language: true,
          reviews: { where: { userId }, select: { intervalDays: true } },
        },
      },
    },
  })

  const hasMore = rows.length > WORDS_PAGE_SIZE
  const pageRows = hasMore ? rows.slice(0, WORDS_PAGE_SIZE) : rows

  return {
    words: pageRows.flatMap((word) =>
      word.list
        ? [
            {
              id: word.id,
              text: word.text,
              language: word.language,
              list: word.list,
              favorite: word.favorite,
              translations: word.translationsWords.map(({ reviews, ...t }) => ({
                ...t,
                interval: reviews[0]?.intervalDays ?? null,
              })),
            },
          ]
        : []
    ),
    nextCursor: hasMore ? (pageRows.at(-1)?.id ?? null) : null,
  }
}
