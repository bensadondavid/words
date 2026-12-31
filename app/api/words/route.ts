import { NextResponse } from 'next/server'

import { auth } from '@/lib/auth/auth'
import { withQueryProfile } from '@/lib/database/query-profiler'
import { getUserWordsPage } from '@/lib/words/get-user-words-page'

export async function GET(request: Request) {
  return withQueryProfile('api:GET /api/words', () => getWords(request))
}

async function getWords(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })

  if (!session) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  try {
    const params = new URL(request.url).searchParams
    const cursor = params.get('cursor') ?? undefined
    const page = await getUserWordsPage(
      session.user.id,
      cursor,
      params.get('q') ?? '',
      params.get('filter') ?? ''
    )
    return NextResponse.json(page, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    console.error('Unable to get words', error instanceof Error ? error.name : 'UnknownError')
    return NextResponse.json({ error: 'Impossible de charger les mots.' }, { status: 500 })
  }
}
