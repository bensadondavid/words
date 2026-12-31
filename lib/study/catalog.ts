import { unstable_cache } from 'next/cache'
import { prisma } from '@/lib/database/prisma'

// Cache published summaries only. Playing and resuming always check the database.
export const publishedCatalog = unstable_cache(
  async () =>
    prisma.officialList.findMany({
      where: { published: true },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        name: true,
        description: true,
        language: true,
        translationLanguages: {
          orderBy: { createdAt: 'asc' },
          select: { language: true },
        },
        _count: { select: { words: true } },
      },
    }),
  ['official-summaries-v1'],
  { tags: ['official-catalog'], revalidate: 300 }
)
