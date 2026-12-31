'use server'

import { updateTag, revalidatePath } from 'next/cache'
import { z } from 'zod'

import { getAdminUserId } from '@/lib/auth/admin'
import { getCurrentSession } from '@/lib/auth/get-current-session'
import { prisma } from '@/lib/database/prisma'
import { withQueryProfile } from '@/lib/database/query-profiler'

const publishSchema = z.object({
  sourceListId: z.string().min(1),
  description: z.string().trim().max(500).optional(),
})

export async function publishOfficialList(input: unknown) {
  return withQueryProfile('action:publishOfficialList', () => runPublishOfficialList(input))
}

async function runPublishOfficialList(input: unknown) {
  const adminUserId = await getAdminUserId()
  if (!adminUserId) return { error: 'Action réservée aux administrateurs.' }

  const parsed = publishSchema.safeParse(input)
  if (!parsed.success) return { error: 'Les informations sont invalides.' }

  try {
    const sourceList = await prisma.list.findFirst({
      where: { id: parsed.data.sourceListId, userId: adminUserId },
      select: {
        name: true,
        language: true,
        translationLists: {
          orderBy: { createdAt: 'asc' },
          select: { language: true, note: true },
        },
        words: {
          orderBy: { createdAt: 'asc' },
          select: {
            text: true,
            language: true,
            note: true,
            translationsWords: {
              orderBy: { createdAt: 'asc' },
              select: { text: true, language: true, note: true },
            },
          },
        },
      },
    })

    if (!sourceList) return { error: 'Liste source introuvable.' }
    if (!sourceList.words.length) return { error: 'La liste source est vide.' }
    if (!sourceList.translationLists.length) {
      return { error: 'La liste source ne possède aucune langue de traduction.' }
    }

    const officialList = await prisma.$transaction(
      async (tx) => {
        const copy = await tx.officialList.create({
          data: {
            name: sourceList.name,
            description: parsed.data.description || null,
            language: sourceList.language,
            published: true,
            translationLanguages: {
              create: sourceList.translationLists.map((translation) => ({
                language: translation.language,
                note: translation.note,
              })),
            },
            words: {
              create: sourceList.words.map((word) => ({
                text: word.text,
                language: word.language,
                note: word.note,
                translations: {
                  create: word.translationsWords.map((translation) => ({
                    text: translation.text,
                    language: translation.language,
                    note: translation.note,
                  })),
                },
              })),
            },
          },
          select: { id: true },
        })

        await tx.adminEvent.create({
          data: { userId: adminUserId, action: 'Publication', targetId: copy.id },
        })
        return copy
      },
      { timeout: 30000 }
    )
    updateTag('official-catalog')
    revalidatePath('/account/admin')
    revalidatePath('/account/library')
    revalidatePath('/account/test')

    return { success: true, officialListId: officialList.id }
  } catch (error) {
    console.error(
      'Unable to publish official list',
      error instanceof Error ? error.name : 'UnknownError'
    )
    return { error: 'Impossible de publier cette liste.' }
  }
}

export async function reportList(input: unknown) {
  const session = await getCurrentSession()
  const parsed = z
    .object({ id: z.string().min(1).max(128), reason: z.string().trim().min(1).max(500) })
    .safeParse(input)
  if (!session || !parsed.success) return { error: 'Signalement invalide.' }
  const { id: listId, reason } = parsed.data
  const userId = session.user.id
  const list = await prisma.officialList.findFirst({
    where: { id: listId, published: true },
    select: { id: true },
  })
  if (!list) return { error: 'Liste indisponible.' }
  await prisma.report.upsert({
    where: { userId_listId: { userId, listId } },
    create: { userId, listId, reason },
    update: { reason, resolvedAt: null, createdAt: new Date() },
  })
  revalidatePath('/account/admin')
  return {}
}
