'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { setFavorite } from '@/app/account/words/actions'
import { offlineCards, prepareDeck } from '@/lib/study/offline'
import { Star } from 'lucide-react'
import { toast } from 'sonner'
import Link from 'next/link'
import { ArrowRight, LoaderCircle } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { SpeakButton } from '@/components/ui/speak-button'
import type { WordFeedItem, WordsPageData } from '@/lib/words/types'

type WordsPageProps = {
  initialPage: WordsPageData
  q: string
  filter: string
}

export default function WordsPage({ initialPage, q, filter }: WordsPageProps) {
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
        `/api/words?${new URLSearchParams({ cursor: nextCursor, q, filter })}`,
        { cache: 'no-store' },
      )
      const data = (await response.json().catch(() => null)) as
        | WordsPageData
        | { error?: string }
        | null

      if (!response.ok || !data || !('words' in data)) {
        throw new Error(
          data && 'error' in data && data.error
            ? data.error
            : 'Impossible de charger les mots suivants.',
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
        loadError instanceof Error ? loadError.message : 'Impossible de charger les mots suivants.',
      )
    } finally {
      loadingRef.current = false
      setLoading(false)
    }
  }, [nextCursor, q, filter])

  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel || !nextCursor) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void loadMore()
      },
      { rootMargin: '300px 0px' },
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

        <form className="mb-5 flex flex-wrap gap-2">
          <input
            name="q"
            className="min-w-0 flex-auto rounded-lg border px-3 py-2"
            aria-label="Mot ou traduction"
            placeholder="Mot ou traduction"
            maxLength={100}
            defaultValue={q}
          />
          <select
            className="rounded-lg border px-3 py-2"
            name="filter"
            aria-label="Filtrer"
            defaultValue={filter}
          >
            <option value="">Tous les mots</option>
            <option value="favorites">Favoris</option>
            <option value="hard">À revoir ou hésitants</option>
          </select>
          <Button>Rechercher</Button>
        </form>
        <details className="mb-4 text-sm">
          <summary className="cursor-pointer underline">Réviser hors ligne</summary>
          <p className="my-3 max-w-xl">
            La copie contient les mots affichés et leurs traductions. Elle remplace la précédente et
            reste lisible par toute personne utilisant ce navigateur. La déconnexion efface la copie
            du navigateur, mais pas les fichiers téléchargés.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            {!!words.length && (
              <Button
                variant="outline"
                onClick={async () => {
                  try {
                    if (await prepareDeck(words)) return toast.success('Copie hors ligne prête.')
                  } catch {}
                  toast.error('Copie impossible. Tu peux télécharger le fichier.')
                }}
              >
                Enregistrer sur cet appareil
              </Button>
            )}
            <a className="underline" href="/revision.html">
              Ouvrir la copie
            </a>
          </div>
          {!!words.length && (
            <button
              className="mb-4 underline text-sm"
              onClick={() => {
                if (
                  !window.confirm(
                    'Télécharger les mots affichés dans un fichier privé lisible hors ligne ? Toute personne ayant ce fichier pourra lire les traductions.',
                  )
                )
                  return
                const url = URL.createObjectURL(
                  new Blob([offlineCards(words)], { type: 'text/html;charset=utf-8' }),
                )
                const a = document.createElement('a')
                a.href = url
                a.download = 'words-revision.html'
                a.click()
                setTimeout(() => URL.revokeObjectURL(url), 30000)
              }}
            >
              Télécharger les mots affichés
            </button>
          )}
        </details>
        {words.length === 0 && (q || filter) ? (
          <Link href="/account/words" className="underline">
            Aucun résultat · Réinitialiser
          </Link>
        ) : words.length === 0 ? (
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
            {words.map((word) => (
              <WordRow
                key={word.id}
                word={word}
                onToggle={async () => {
                  try {
                    if (!(await setFavorite(word.id, !word.favorite))) throw new Error()
                    setWords((prev) =>
                      prev
                        .map((w) => (w.id === word.id ? { ...w, favorite: !word.favorite } : w))
                        .filter((w) => filter !== 'favorites' || w.favorite),
                    )
                  } catch {
                    toast.error('Impossible de modifier ce favori.')
                  }
                }}
              />
            ))}
          </div>
        )}

        <div ref={sentinelRef} aria-hidden="true" className="h-px w-full" />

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

function WordRow({ word, onToggle }: { word: WordFeedItem; onToggle: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  return (
    <article className="grid items-center gap-3 py-5 transition-colors hover:bg-secondary/15 sm:grid-cols-[1fr_1.4fr_0.8fr] sm:gap-6 sm:px-3">
      <div className="min-w-0">
        <span className="text-xs font-medium text-muted-foreground capitalize">
          {word.language}
        </span>
        <div className="flex items-center gap-2">
          <h2 dir="auto" className="font-serif text-3xl wrap-anywhere">
            {word.text}
          </h2>
          <Button
            variant="ghost"
            size="icon"
            disabled={busy}
            aria-pressed={word.favorite}
            aria-label={'Favori ' + word.text}
            onClick={async () => {
              setBusy(true)
              try {
                await onToggle()
              } finally {
                setBusy(false)
              }
            }}
          >
            <Star fill={word.favorite ? 'currentColor' : 'none'} />
          </Button>
          <SpeakButton text={word.text} language={word.language} />
        </div>
      </div>
      <dl className="flex min-w-0 flex-wrap gap-x-6 gap-y-2">
        {word.translations.map((t) => (
          <div key={t.id} className="min-w-0">
            <dt className="text-xs text-muted-foreground capitalize">
              {t.language}
              {t.interval !== null &&
                ' · ' +
                  (t.interval === 0
                    ? 'À revoir'
                    : t.interval === 1
                      ? 'Hésitation'
                      : 'Intervalle ' + t.interval + ' j')}
            </dt>
            <dd className="flex items-center gap-2 font-medium">
              <bdi className="wrap-anywhere">{t.text}</bdi>
              <SpeakButton text={t.text} language={t.language} />
            </dd>
          </div>
        ))}
      </dl>
      <Link
        href={`/account/lists/${word.list.id}`}
        className="flex min-w-0 items-center gap-2 py-2 text-sm hover:underline sm:justify-end"
      >
        <span className="truncate">{word.list.name}</span>
        <ArrowRight className="size-4 shrink-0" />
      </Link>
    </article>
  )
}
