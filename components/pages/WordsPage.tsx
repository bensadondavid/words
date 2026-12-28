'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, LoaderCircle } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { SpeakButton } from '@/components/ui/speak-button'
import type { WordFeedItem, WordsPageData } from '@/lib/words/types'

type WordsPageProps = {
  initialPage: WordsPageData
}

export default function WordsPage({ initialPage }: WordsPageProps) {
  const [words, setWords] = useState<WordFeedItem[]>(initialPage.words)
  const [nextCursor, setNextCursor] = useState(initialPage.nextCursor)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const sentinelRef = useRef<HTMLDivElement>(null)
  const loadingRef = useRef(false)

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingRef.current) return

    loadingRef.current = true
    setLoading(true)
    setError('')

    try {
      const response = await fetch(
        `/api/words?cursor=${encodeURIComponent(nextCursor)}`,
        { cache: 'no-store' }
      )
      const data = (await response.json().catch(() => null)) as
        | WordsPageData
        | { error?: string }
        | null

      if (!response.ok || !data || !('words' in data)) {
        throw new Error(
          data && 'error' in data && data.error
            ? data.error
            : 'Impossible de charger les mots suivants.'
        )
      }

      setWords((currentWords) => {
        const knownIds = new Set(currentWords.map(({ id }) => id))
        const newWords = data.words.filter(({ id }) => !knownIds.has(id))
        return [...currentWords, ...newWords]
      })
      setNextCursor(data.nextCursor)
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : 'Impossible de charger les mots suivants.'
      )
    } finally {
      loadingRef.current = false
      setLoading(false)
    }
  }, [nextCursor])

  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel || !nextCursor) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void loadMore()
      },
      { rootMargin: '300px 0px' }
    )

    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [loadMore, nextCursor])

  return (
    <section className="mx-auto w-full min-w-0 max-w-6xl px-4 pt-6 pb-12 sm:px-6 lg:px-8">
      <div className="w-full min-w-0">
        <header className="mb-8 flex items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">Mes mots</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {words.length} {words.length > 1 ? 'mots affichés' : 'mot affiché'}
            </p>
          </div>
        </header>

        {words.length === 0 ? (
          <div className="rounded-xl border border-dashed px-4 py-12 text-center">
            <p className="font-medium">Aucun mot pour le moment</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Ajoutez des mots depuis l’une de vos listes.
            </p>
            <Button asChild className="mt-5">
              <Link href="/account/lists">Voir mes listes</Link>
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-foreground/20 border-y border-foreground">
            {words.map((word) => <WordRow key={word.id} word={word} />)}
          </div>
        )}

        <div
          ref={sentinelRef}
          aria-hidden="true"
          className="h-px w-full"
        />

        <div className="flex min-h-20 items-center justify-center py-5 text-sm text-muted-foreground">
          {loading ? (
            <span className="flex items-center gap-2">
              <LoaderCircle className="size-4 animate-spin" />
              Chargement de 50 mots...
            </span>
          ) : error ? (
            <div className="text-center">
              <p className="text-destructive">{error}</p>
              <Button type="button" variant="outline" onClick={loadMore} className="mt-3">
                Réessayer
              </Button>
            </div>
          ) : nextCursor ? (
            <span>Faites défiler pour charger la suite</span>
          ) : words.length > 0 ? (
            <span>Tous les mots sont affichés</span>
          ) : null}
        </div>
      </div>
    </section>
  )
}

function WordRow({ word }: { word: WordFeedItem }) {
  return (
    <article className="grid items-center gap-3 py-5 transition-colors hover:bg-secondary/15 sm:grid-cols-[1fr_1.4fr_0.8fr] sm:gap-6 sm:px-3">
      <div className="min-w-0">
        <span className="text-xs font-medium text-muted-foreground capitalize">{word.language}</span>
        <div className="flex items-center gap-2">
          <h2 dir="auto" className="font-serif text-3xl wrap-anywhere">{word.text}</h2>
          <SpeakButton text={word.text} language={word.language}/>
        </div>
      </div>
      <dl className="flex min-w-0 flex-wrap gap-x-6 gap-y-2">
        {word.translations.map(t=>(
          <div key={t.id} className="min-w-0">
            <dt className="text-xs text-muted-foreground capitalize">{t.language}</dt>
            <dd className="flex items-center gap-2 font-medium">
              <bdi className="wrap-anywhere">{t.text}</bdi>
              <SpeakButton text={t.text} language={t.language}/>
            </dd>
          </div>
        ))}
      </dl>
      <Link href={`/account/lists/${word.list.id}`} className="flex min-w-0 items-center gap-2 py-2 text-sm hover:underline sm:justify-end">
        <span className="truncate">{word.list.name}</span><ArrowRight className="size-4 shrink-0"/>
      </Link>
    </article>
  )
}
