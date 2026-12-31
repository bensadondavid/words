import { redirect } from 'next/navigation'

import WordsPage from '@/components/pages/WordsPage'
import { getCurrentSession } from '@/lib/auth/get-current-session'
import { withQueryProfile } from '@/lib/database/query-profiler'
import { getUserWordsPage } from '@/lib/words/get-user-words-page'

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; filter?: string }>
}) {
  const values = await searchParams
  const q = typeof values.q === 'string' ? values.q.trim().slice(0, 100) : ''
  const filter =
    typeof values.filter === 'string' && ['favorites', 'hard'].includes(values.filter)
      ? values.filter
      : ''
  return withQueryProfile('page:/account/words', () => renderPage(q, filter))
}

async function renderPage(q: string, filter: string) {
  const session = await getCurrentSession()

  if (!session) redirect('/login')

  const initialPage = await getUserWordsPage(session.user.id, undefined, q, filter)
  return (
    <WordsPage key={JSON.stringify([q, filter])} q={q} filter={filter} initialPage={initialPage} />
  )
}
