'use client'

import { answerPool, distractors, normalizeAnswer, type ReviewCard } from '@/lib/study/practice'
import { Sprint } from './Sprint'
import { Flashcards } from './Flashcards'
import Link from 'next/link'
import { saveProgress, resumeRound } from '@/app/account/test/history'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import { useMemo, useState, useRef } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  Gamepad2,
  LoaderCircle,
  Trophy,
  X,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SpeakButton } from '@/components/ui/speak-button'

type GameTranslation = { id: string; text: string; language: string; note?: string | null }
type GameWord = {
  id: string
  text: string
  note?: string | null
  translations: GameTranslation[]
}

export type GameList = {
  id: string
  source: 'personal' | 'official'
  name: string
  language: string
  translationLanguages: string[]
  wordCount: number
}

const modeLabels = {
  writing: 'Écriture',
  quiz: 'QCM',
  cards: 'Flashcards',
  sprint: 'Contre-la-montre',
}
type GameMode = keyof typeof modeLabels
type GameDirection = 'forward' | 'reverse' | 'mixed'
type Screen = 'setup' | 'playing' | 'results'

type Question = ReviewCard & {
  id: string
  options: string[]
  reverse: boolean
}

type AnswerResult = {
  question: Question
  answer: string
  correct: boolean
}

type QuestionAmount = 10 | 20 | 50 | 'all'

const questionAmounts: QuestionAmount[] = [10, 20, 50, 'all']

function shuffle<T>(values: T[]) {
  const result = [...values]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1))
    ;[result[index], result[randomIndex]] = [result[randomIndex], result[index]]
  }
  return result
}

function unique(values: string[]) {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))]
}

// Both game endpoints return translations filtered to the requested language.
function supportsQuiz(words: GameWord[], direction: GameDirection) {
  const source = answerPool(words.map((word) => word.text))
  const target = answerPool(words.flatMap((word) => word.translations.map((t) => t.text)))
  return (
    (direction === 'forward' || source.length >= 4) &&
    (direction === 'reverse' || target.length >= 4)
  )
}

function getInitialTargetLanguage(list?: GameList) {
  return list?.translationLanguages[0] ?? ''
}

function getGameListKey(list: Pick<GameList, 'id' | 'source'>) {
  return `${list.source}:${list.id}`
}

function isGameWord(value: unknown): value is GameWord {
  if (!value || typeof value !== 'object') return false

  const word = value as Partial<GameWord>
  return (
    typeof word.id === 'string' &&
    typeof word.text === 'string' &&
    (word.note == null || typeof word.note === 'string') &&
    Array.isArray(word.translations) &&
    word.translations.length > 0 &&
    word.translations.every(
      (translation) =>
        Boolean(translation) &&
        typeof translation.id === 'string' &&
        typeof translation.text === 'string' &&
        typeof translation.language === 'string' &&
        (translation.note == null || typeof translation.note === 'string')
    )
  )
}

export default function GamePage({
  lists,
  initialListKey,
  history,
  autoDue,
  reviews,
}: {
  lists: GameList[]
  reviews: ReviewCard[]
  history: Array<{
    id: string
    mode: string
    date: string
    attempted: number
    correct: number
    canResume: boolean
    finished: boolean
    list?: string
  }>
  autoDue: boolean
  initialListKey?: string
}) {
  const requestedList = lists.find((list) => getGameListKey(list) === initialListKey)
  const firstList =
    requestedList ??
    lists.find((list) => list.wordCount > 0 && list.translationLanguages.length > 0) ??
    lists[0]
  const [dueRound, setDueRound] = useState<ReviewCard[] | null>(
    autoDue && reviews.length ? reviews : null
  )
  const router = useRouter()
  const tracking = useRef({ id: '', attempted: 0, correct: 0 })
  const [roundId, setRoundId] = useState(0)
  const [screen, setScreen] = useState<Screen>('setup')
  const [selectedListKey, setSelectedListKey] = useState(firstList ? getGameListKey(firstList) : '')
  const [targetLanguage, setTargetLanguage] = useState(getInitialTargetLanguage(firstList))
  const [mode, setMode] = useState<GameMode>('writing')
  const [direction, setDirection] = useState<GameDirection>('forward')
  const [amount, setAmount] = useState<QuestionAmount>(10)
  const [questions, setQuestions] = useState<Question[]>([])
  const [questionIndex, setQuestionIndex] = useState(0)
  const [answer, setAnswer] = useState('')
  const [feedback, setFeedback] = useState<AnswerResult | null>(null)
  const [results, setResults] = useState<AnswerResult[]>([])
  const [loadingGame, setLoadingGame] = useState(false)
  const [setupError, setSetupError] = useState('')

  const selectedList = useMemo(
    () => lists.find((list) => getGameListKey(list) === selectedListKey),
    [lists, selectedListKey]
  )

  const availableWordCount = selectedList?.wordCount ?? 0
  const quizAvailable = availableWordCount >= 4

  function changeList(listKey: string) {
    const nextList = lists.find((list) => getGameListKey(list) === listKey)
    setSelectedListKey(listKey)
    setTargetLanguage(getInitialTargetLanguage(nextList))
    setSetupError('')
  }

  function createQuestions(
    words: GameWord[],
    list: GameList,
    restored?: NonNullable<Awaited<ReturnType<typeof resumeRound>>>
  ) {
    const modeForRound = restored?.mode ?? mode
    const language = restored?.language ?? targetLanguage
    const pool = restored ? [...words, ...restored.choices] : words
    const currentSourceAnswers =
      modeForRound === 'quiz' ? answerPool(pool.map((word) => word.text)) : []
    const currentTargetAnswers =
      modeForRound === 'quiz'
        ? answerPool(
            pool.flatMap((word) => word.translations.map((translation) => translation.text))
          )
        : []
    const questionLimit =
      mode === 'sprint' || amount === 'all' ? words.length : Math.min(amount, words.length)
    const byId = new Map(words.map((w) => [w.id, w]))
    const selectedWords = restored
      ? restored.pending.map(([id]) => {
          const word = byId.get(id)
          if (!word) throw new Error('Un mot de cette partie a été supprimé.')
          return word
        })
      : shuffle(words).slice(0, questionLimit)

    return selectedWords.map((word, index) => {
      const matchingTranslations = word.translations.filter(
        (translation) => translation.language === language
      )
      const translations = unique(matchingTranslations.map((translation) => translation.text))
      const resolvedDirection =
        direction === 'mixed' ? (Math.random() > 0.5 ? 'forward' : 'reverse') : direction
      const isForward = restored ? !restored.pending[index][1] : resolvedDirection === 'forward'
      const promptTranslation = isForward
        ? undefined
        : matchingTranslations[Math.floor(Math.random() * matchingTranslations.length)]
      const acceptedAnswers = isForward ? translations : [word.text]
      const possibleAnswers = isForward ? currentTargetAnswers : currentSourceAnswers
      const alternatives =
        modeForRound === 'quiz' ? distractors(possibleAnswers, acceptedAnswers) : []

      if (modeForRound === 'quiz' && alternatives.length !== 3)
        throw new Error('Pas assez de réponses distinctes.')
      return {
        reverse: !isForward,
        wordId: word.id,
        translationId: matchingTranslations[0].id,
        official: list.source === 'official',
        id: `${word.id}-${resolvedDirection}-${index}`,
        prompt: isForward ? word.text : (promptTranslation?.text ?? ''),
        promptNote: isForward ? word.note : promptTranslation?.note,
        promptLanguage: isForward ? list.language : language,
        answerLanguage: isForward ? language : list.language,
        acceptedAnswers,
        options: shuffle([acceptedAnswers[0], ...alternatives]),
      }
    })
  }

  function beginRound(roundQuestions: Question[]) {
    tracking.current = { id: crypto.randomUUID(), attempted: 0, correct: 0 }
    window.scrollTo(0, 0)
    setRoundId((id) => id + 1)
    setQuestions(roundQuestions)
    setQuestionIndex(0)
    setAnswer('')
    setFeedback(null)
    setResults([])
    setScreen('playing')
  }

  async function startGame() {
    if (!selectedList || !targetLanguage || loadingGame) return
    setLoadingGame(true)
    setSetupError('')

    try {
      const loadWords = async (bounded: boolean) => {
        const params = new URLSearchParams({ language: targetLanguage })
        if (bounded) params.set('amount', String(amount))
        const gamePath =
          selectedList.source === 'official'
            ? `/api/official-lists/${selectedList.id}/game`
            : `/api/lists/${selectedList.id}/game`
        const response = await fetch(`${gamePath}?${params}`, {
          cache: 'no-store',
        })
        const data = (await response.json().catch(() => null)) as
          | { words: GameWord[] }
          | { error?: string }
          | null

        if (!response.ok || !data || !('words' in data)) {
          throw new Error(
            data && 'error' in data && data.error
              ? data.error
              : 'Impossible de charger les mots de la partie.'
          )
        }

        if (
          !Array.isArray(data.words) ||
          !data.words.every(
            (word) =>
              isGameWord(word) && word.translations.some((t) => t.language === targetLanguage)
          )
        ) {
          throw new Error('Les données reçues pour la partie sont invalides.')
        }

        return data.words
      }
      const bounded = mode !== 'sprint' && amount !== 'all'
      let words = await loadWords(bounded)
      // Repeated translations may leave a sample without enough distinct choices.
      if (
        bounded &&
        mode === 'quiz' &&
        !supportsQuiz(words, direction) &&
        words.length < availableWordCount
      ) {
        words = await loadWords(false)
      }

      if (!words.length) {
        throw new Error(`Cette liste ne contient aucun mot traduit en ${targetLanguage}.`)
      }

      if (mode === 'quiz' && !supportsQuiz(words, direction)) {
        throw new Error('Le QCM nécessite au moins quatre réponses différentes.')
      }

      beginRound(createQuestions(words, selectedList))
    } catch (error) {
      setSetupError(error instanceof Error ? error.message : 'Une erreur est survenue.')
    } finally {
      setLoadingGame(false)
    }
  }

  async function resume(id: string) {
    setLoadingGame(true)
    try {
      const state = await resumeRound(id)
      const list =
        state &&
        lists.find((l) => l.id === state.listId && (l.source === 'official') === state.official)
      if (!state || !list) throw new Error('Cette partie est indisponible.')
      const remaining = createQuestions(state.words, list, state)
      setMode(state.mode)
      setTargetLanguage(state.language)
      setSelectedListKey(getGameListKey(list))
      beginRound(remaining)
      tracking.current = { id, attempted: state.attempted, correct: state.correct }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Reprise impossible.')
    } finally {
      setLoadingGame(false)
    }
  }

  function record(attempted: number, correct: number, pending: Question[], finished: boolean) {
    if (!attempted) return
    if (!tracking.current.id) tracking.current.id = crypto.randomUUID()
    const base = tracking.current
    // Bound the checkpoint payload for very large lists. No answers or notes are stored.
    const remaining =
      pending.length && pending.length <= 5000
        ? { language: targetLanguage, pending: pending.map((q) => [q.wordId, q.reverse]) }
        : null
    void saveProgress({
      id: base.id,
      listId: dueRound ? null : selectedList?.id,
      official: !dueRound && selectedList?.source === 'official',
      mode: dueRound ? 'due' : mode,
      attempted: base.attempted + attempted,
      correct: base.correct + correct,
      finished,
      remaining,
    })
      .then((ok) => {
        if (!ok) toast.error('Partie non synchronisée.')
        else if (finished) router.refresh()
      })
      .catch(() => toast.error('Historique indisponible.'))
  }

  function submitAnswer(value = answer) {
    const question = questions[questionIndex]
    if (!question || feedback || !value.trim()) return

    const result = {
      question,
      answer: value.trim(),
      correct: question.acceptedAnswers.some(
        (validAnswer) => normalizeAnswer(validAnswer) === normalizeAnswer(value)
      ),
    }
    const remaining = questions.slice(questionIndex + 1)
    if (!result.correct) remaining.push(question)
    if (results.length === 0 || (results.length + 1) % 5 === 0 || !remaining.length)
      record(
        results.length + 1,
        correctCount + Number(result.correct),
        remaining,
        !remaining.length
      )
    setAnswer(value)
    setFeedback(result)
    setResults((current) => [...current, result])

    if (!result.correct) {
      setQuestions((current) => [...current, { ...question, options: shuffle(question.options) }])
    }
  }

  function nextQuestion() {
    if (questionIndex === questions.length - 1) {
      setScreen('results')
      return
    }
    setQuestionIndex((current) => current + 1)
    setAnswer('')
    setFeedback(null)
  }

  function leaveGame() {
    if (screen === 'playing' && results.length) {
      const pending = questions.slice(questionIndex + Number(!!feedback))
      if (pending.length) record(results.length, correctCount, pending, false)
    }
    router.refresh()
    setScreen('setup')
    setQuestions([])
    setResults([])
    setFeedback(null)
    setAnswer('')
  }

  const currentQuestion = questions[questionIndex]
  const correctCount = results.filter((result) => result.correct).length
  const incorrectAttempts = results.filter((result) => !result.correct).length
  const questionGoal = new Set(questions.map((question) => question.id)).size
  const masteredCount = new Set(
    results.filter((result) => result.correct).map((result) => result.question.id)
  ).size
  const score = results.length ? Math.round((correctCount / results.length) * 100) : 0

  if (dueRound)
    return (
      <Flashcards
        progress={(n, c) => record(n, c, [], n === dueRound.length)}
        cards={dueRound}
        leave={() => setDueRound(null)}
      />
    )
  if (screen === 'playing' && currentQuestion) {
    if (mode === 'cards')
      return (
        <Flashcards
          progress={(n, c) => record(n, c, questions.slice(n), n === questions.length)}
          cards={questions}
          leave={leaveGame}
        />
      )
    if (mode === 'sprint')
      return (
        <Sprint
          complete={(n, c) => record(n, c, [], true)}
          key={roundId}
          cards={questions}
          leave={leaveGame}
          replay={startGame}
        />
      )
    return (
      <GameRound
        question={currentQuestion}
        questionIndex={questionIndex}
        total={questions.length}
        masteredCount={masteredCount}
        questionGoal={questionGoal}
        mode={mode}
        answer={answer}
        feedback={feedback}
        setAnswer={setAnswer}
        submitAnswer={submitAnswer}
        nextQuestion={nextQuestion}
        leaveGame={leaveGame}
      />
    )
  }

  if (screen === 'results') {
    return (
      <ResultsScreen
        score={score}
        correctCount={correctCount}
        results={results}
        incorrectAttempts={incorrectAttempts}
        replay={startGame}
        leaveGame={leaveGame}
      />
    )
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-12 pt-6 sm:px-6 lg:px-8">
      <header className="mb-8">
        <h1>Préparer ma partie</h1>
      </header>

      <section className="mb-7 flex flex-wrap items-center justify-between gap-4 border-l-4 border-[#635090] bg-secondary/50 p-5">
        <div>
          <h2 className="font-serif text-3xl">Répétition espacée</h2>
          <p className="mt-1 text-sm">
            {reviews.length
              ? 'Révisez les cartes arrivées à échéance, toutes listes confondues.'
              : 'Aucune carte à revoir maintenant. Utilisez les flashcards pour programmer vos révisions.'}
          </p>
        </div>
        {!!reviews.length && (
          <Button
            onClick={() => {
              window.scrollTo(0, 0)
              tracking.current = { id: crypto.randomUUID(), attempted: 0, correct: 0 }
              setDueRound(reviews)
            }}
          >
            Réviser {reviews.length} carte{reviews.length > 1 ? 's' : ''}
          </Button>
        )}
      </section>
      {history.length > 0 && (
        <details className="mb-6">
          <summary className="cursor-pointer">Historique et reprise des séances</summary>
          {history.map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-2 border-b py-3 text-sm"
            >
              <span>
                {r.date} · {r.list} · {modeLabels[r.mode as GameMode] ?? 'Révisions'} · {r.correct}/
                {r.attempted} {r.mode === 'cards' || r.mode === 'due' ? 'connues' : 'correctes'} ·{' '}
                {r.finished ? 'Terminée' : 'Interrompue'}
              </span>
              {r.canResume && (
                <Button disabled={loadingGame} onClick={() => resume(r.id)}>
                  Reprendre
                </Button>
              )}
            </div>
          ))}
        </details>
      )}
      {!lists.length ? (
        <EmptyGameState />
      ) : (
        <div className="grid gap-6 @min-[950px]:grid-cols-[minmax(0,1fr)_320px]">
          <fieldset disabled={loadingGame} className="min-w-0 border-t border-foreground">
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <SelectField
                label="Liste"
                value={selectedListKey}
                onChange={changeList}
                options={lists.map((list) => ({
                  value: getGameListKey(list),
                  label: list.source === 'official' ? `${list.name} · Officielle` : list.name,
                }))}
              />
              <SelectField
                label="Langue à traduire"
                value={targetLanguage}
                onChange={(language) => {
                  setTargetLanguage(language)
                  setSetupError('')
                }}
                disabled={!selectedList?.translationLanguages.length}
                options={(selectedList?.translationLanguages ?? []).map((language) => ({
                  value: language,
                  label: language,
                }))}
              />
            </div>

            <OptionGroup label="Mode de jeu" columns="sm:grid-cols-2">
              <OptionButton
                active={mode === 'cards'}
                onClick={() => setMode('cards')}
                title="Flashcards"
                description="Retournez la carte et évaluez votre réponse."
              />
              <OptionButton
                active={mode === 'sprint'}
                onClick={() => setMode('sprint')}
                title="Contre-la-montre"
                description="Écrivez le plus de traductions possible en 60 secondes."
              />
              <OptionButton
                active={mode === 'writing'}
                onClick={() => setMode('writing')}
                title="Écriture"
                description="Écrivez vous-même la traduction."
              />
              <OptionButton
                active={mode === 'quiz'}
                onClick={() => setMode('quiz')}
                title="QCM"
                description="Choisissez parmi quatre réponses."
                disabled={!quizAvailable}
              />
            </OptionGroup>

            <OptionGroup label="Sens de traduction" columns="sm:grid-cols-3">
              <OptionButton
                active={direction === 'forward'}
                onClick={() => setDirection('forward')}
                title={`${selectedList?.language ?? 'Original'} → ${targetLanguage || 'Traduction'}`}
              />
              <OptionButton
                active={direction === 'reverse'}
                onClick={() => setDirection('reverse')}
                title={`${targetLanguage || 'Traduction'} → ${selectedList?.language ?? 'Original'}`}
              />
              <OptionButton
                active={direction === 'mixed'}
                onClick={() => setDirection('mixed')}
                title="Aléatoire"
              />
            </OptionGroup>

            {mode !== 'sprint' && (
              <fieldset className="mt-7">
                <legend className="text-sm font-semibold">Nombre de questions</legend>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {questionAmounts.map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={amount === value}
                      onClick={() => setAmount(value)}
                      className={`rounded-lg border px-2 py-2.5 text-sm font-semibold transition-colors ${
                        amount === value
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'bg-background hover:border-primary'
                      }`}
                    >
                      {value === 'all' ? 'Toute la liste' : value}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}

            {availableWordCount === 0 && (
              <Warning>
                Cette liste ne contient aucun mot traduit en {targetLanguage || 'langue cible'}.
              </Warning>
            )}
            {mode === 'quiz' && !quizAvailable && (
              <Warning>
                Le QCM nécessite au moins quatre réponses différentes. Choisissez le mode écriture
                ou ajoutez des mots.
              </Warning>
            )}
            {setupError && <Warning>{setupError}</Warning>}

            <Button
              size="lg"
              className="mt-7 w-full"
              onClick={startGame}
              disabled={
                loadingGame ||
                !targetLanguage ||
                availableWordCount === 0 ||
                (mode === 'quiz' && !quizAvailable)
              }
            >
              {loadingGame ? (
                <>
                  <LoaderCircle className="size-4 animate-spin" />
                  Préparation…
                </>
              ) : (
                <>
                  Commencer la partie <ArrowRight className="size-4" />
                </>
              )}
            </Button>
          </fieldset>

          <aside className="h-fit min-w-0 rounded-xl border border-foreground bg-[#f9df9a] p-5 sm:p-6 lg:sticky lg:top-24">
            <div className="flex size-11 items-center justify-center rounded-full bg-background text-primary">
              <Gamepad2 className="size-5" />
            </div>
            <h2 className="mt-4 font-serif text-4xl wrap-anywhere">
              {selectedList?.name ?? 'Votre partie'}
            </h2>
            <dl className="mt-5 grid gap-4 text-sm **:border-current/25">
              <Stat label="Mots disponibles" value={availableWordCount} />
              <Stat
                label="Source"
                value={
                  selectedList?.source === 'official'
                    ? 'Bibliothèque officielle'
                    : 'Liste personnelle'
                }
              />
              <Stat
                label={mode === 'sprint' ? 'Durée' : 'Questions prévues'}
                value={
                  mode === 'sprint'
                    ? '60 secondes'
                    : amount === 'all'
                      ? availableWordCount
                      : Math.min(amount, availableWordCount)
                }
              />
              <Stat label="Mode" value={modeLabels[mode]} last />
            </dl>
          </aside>
        </div>
      )}
    </div>
  )
}

function GameRound({
  question,
  questionIndex,
  total,
  masteredCount,
  questionGoal,
  mode,
  answer,
  feedback,
  setAnswer,
  submitAnswer,
  nextQuestion,
  leaveGame,
}: {
  question: Question
  questionIndex: number
  total: number
  masteredCount: number
  questionGoal: number
  mode: GameMode
  answer: string
  feedback: AnswerResult | null
  setAnswer: (value: string) => void
  submitAnswer: (value?: string) => void
  nextQuestion: () => void
  leaveGame: () => void
}) {
  const buttonLabel = questionIndex === total - 1 ? 'Voir les résultats' : 'Question suivante'

  return (
    <div className="mx-auto flex min-h-[calc(100svh-3rem)] w-full max-w-4xl flex-col px-4 pb-10 pt-2 sm:px-6 lg:px-8">
      <div className="mb-8 flex items-center justify-between gap-4">
        <Button variant="ghost" onClick={leaveGame} className="-ml-3">
          <ArrowLeft className="size-4" /> Quitter
        </Button>
        <p className="text-sm font-semibold text-muted-foreground">
          {masteredCount} / {questionGoal} mots réussis
        </p>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-secondary">
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-300"
          style={{ width: `${(masteredCount / questionGoal) * 100}%` }}
        />
      </div>

      <div className="flex flex-1 items-center justify-center py-8">
        <section className="w-full border-t-4 border-foreground bg-card p-5 sm:p-10">
          <div className="mb-9 text-center">
            <span className="rounded-full bg-secondary/60 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-primary">
              {question.promptLanguage} → {question.answerLanguage}
            </span>
            <p className="mt-7 text-sm font-medium text-muted-foreground">
              Quelle est la traduction de
            </p>
            <div className="mt-2 flex items-center justify-center gap-2">
              <h1 className="break-words text-3xl font-bold sm:text-5xl">{question.prompt}</h1>
              <SpeakButton
                text={question.prompt}
                language={question.promptLanguage}
                className="size-9"
              />
            </div>
            {question.promptNote && (
              <p className="mx-auto mt-2 w-fit max-w-xl break-words rounded-lg bg-secondary px-3 py-1.5 text-sm text-muted-foreground sm:text-base">
                <span className="font-semibold text-foreground">Note :</span> {question.promptNote}
              </p>
            )}
          </div>

          {mode === 'writing' ? (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                if (feedback) nextQuestion()
                else submitAnswer()
              }}
              className="mx-auto max-w-xl"
            >
              <Input
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                placeholder="Écrivez votre réponse…"
                aria-label="Votre réponse"
                autoFocus
                autoComplete="off"
                disabled={Boolean(feedback)}
                className="h-14 text-center text-lg"
              />
              {feedback && <Feedback result={feedback} />}
              <Button
                type="submit"
                size="lg"
                className="mt-5 w-full"
                disabled={!feedback && !answer.trim()}
              >
                {feedback ? buttonLabel : 'Valider'} <ArrowRight className="size-4" />
              </Button>
            </form>
          ) : (
            <div className="mx-auto grid max-w-2xl gap-3 sm:grid-cols-2">
              {question.options.map((option) => {
                const selected = feedback?.answer === option
                const correct = question.acceptedAnswers.some(
                  (validAnswer) => normalizeAnswer(validAnswer) === normalizeAnswer(option)
                )
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => submitAnswer(option)}
                    disabled={Boolean(feedback)}
                    className={`min-h-16 rounded-xl border px-4 py-3 text-left font-semibold transition-colors disabled:cursor-default ${
                      feedback && correct
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                        : feedback && selected
                          ? 'border-red-500 bg-red-50 text-red-800'
                          : 'bg-background hover:border-primary hover:bg-primary/5'
                    }`}
                  >
                    {option}
                  </button>
                )
              })}
              {feedback && (
                <div className="sm:col-span-2">
                  <Feedback result={feedback} />
                  <Button size="lg" className="mt-5 w-full" onClick={nextQuestion}>
                    {buttonLabel} <ArrowRight className="size-4" />
                  </Button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function ResultsScreen({
  score,
  correctCount,
  results,
  incorrectAttempts,
  replay,
  leaveGame,
}: {
  score: number
  correctCount: number
  results: AnswerResult[]
  incorrectAttempts: number
  replay: () => void
  leaveGame: () => void
}) {
  const groupedResults = [
    ...results
      .reduce<Map<string, AnswerResult[]>>((groups, result) => {
        const attempts = groups.get(result.question.id) ?? []
        attempts.push(result)
        groups.set(result.question.id, attempts)
        return groups
      }, new Map())
      .values(),
  ]

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-12 pt-4 sm:px-6 lg:px-8">
      <section className="rounded-3xl border bg-card p-6 text-center sm:p-10">
        <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-secondary/60 text-primary">
          <Trophy className="size-8" />
        </div>
        <p className="mt-5 text-sm font-semibold uppercase tracking-wider text-primary">
          Partie terminée
        </p>
        <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{score} % de précision</h1>
        <p className="mt-2 text-muted-foreground">
          {correctCount} mot{correctCount > 1 ? 's' : ''} maîtrisé{correctCount > 1 ? 's' : ''} en{' '}
          {results.length} tentative{results.length > 1 ? 's' : ''}
        </p>
        {incorrectAttempts > 0 && (
          <p className="mt-2 text-sm font-medium text-primary">
            {incorrectAttempts} erreur{incorrectAttempts > 1 ? 's' : ''} corrigée
            {incorrectAttempts > 1 ? 's' : ''} grâce aux nouvelles tentatives.
          </p>
        )}
        <div className="mx-auto mt-8 flex max-w-2xl flex-col gap-3 sm:flex-row sm:justify-center">
          <Button size="lg" variant="outline" onClick={replay}>
            <Gamepad2 className="size-4" /> Rejouer
          </Button>
          <Button size="lg" variant="ghost" onClick={leaveGame}>
            Modifier les options
          </Button>
        </div>
      </section>

      <section className="mt-6 overflow-hidden rounded-2xl border bg-card">
        <div className="border-b px-5 py-4 sm:px-6">
          <h2 className="font-bold">Récapitulatif</h2>
          <p className="text-sm text-muted-foreground">Vos réponses et leurs corrections.</p>
        </div>
        <div className="divide-y">
          {groupedResults.map((attempts) => {
            const finalResult = attempts[attempts.length - 1]
            const wrongAnswers = attempts
              .filter((attempt) => !attempt.correct)
              .map((attempt) => attempt.answer)

            return (
              <div
                key={finalResult.question.id}
                className="grid gap-3 px-5 py-4 sm:grid-cols-[1fr_1.5fr_auto] sm:items-center sm:px-6"
              >
                <ResultValue
                  label="Mot"
                  value={finalResult.question.prompt}
                  language={finalResult.question.promptLanguage}
                  note={finalResult.question.promptNote}
                />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Réponse attendue</p>
                  <div className="flex min-w-0 items-center gap-1">
                    <p className="min-w-0 break-words font-medium text-emerald-700">
                      {finalResult.question.acceptedAnswers.join(' / ')}
                    </p>
                    <SpeakButton
                      text={finalResult.question.acceptedAnswers[0]}
                      language={finalResult.question.answerLanguage}
                    />
                  </div>
                  {wrongAnswers.length > 0 && (
                    <p className="mt-1 break-words text-xs text-muted-foreground">
                      Réponse{wrongAnswers.length > 1 ? 's' : ''} incorrecte
                      {wrongAnswers.length > 1 ? 's' : ''} : {wrongAnswers.join(' · ')}
                    </p>
                  )}
                </div>
                <span className="inline-flex w-fit items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                  <Check className="size-3.5" />
                  {attempts.length === 1
                    ? 'Du premier coup'
                    : `Réussi en ${attempts.length} essais`}
                </span>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}

function Feedback({ result }: { result: AnswerResult }) {
  return (
    <div
      role="status"
      className={`mt-4 flex gap-3 rounded-xl border p-4 text-left ${
        result.correct
          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
          : 'border-red-200 bg-red-50 text-red-900'
      }`}
    >
      {result.correct ? (
        <Check className="mt-0.5 size-5 shrink-0" />
      ) : (
        <X className="mt-0.5 size-5 shrink-0" />
      )}
      <div className="min-w-0 flex-1">
        <p className="font-bold">{result.correct ? 'Bonne réponse !' : 'Pas tout à fait'}</p>
        {!result.correct && (
          <p className="mt-1 text-sm">
            Réponse attendue : {result.question.acceptedAnswers.join(' / ')}
          </p>
        )}
      </div>
      <SpeakButton
        text={result.question.acceptedAnswers[0]}
        language={result.question.answerLanguage}
      />
    </div>
  )
}

function SelectField({
  label,
  value,
  onChange,
  options,
  disabled = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
  disabled?: boolean
}) {
  return (
    <label className="grid gap-2 text-sm font-semibold">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className="h-11 w-full rounded-md border bg-background px-3 font-normal outline-none disabled:cursor-not-allowed disabled:opacity-60 focus:ring-2 focus:ring-ring"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}

function OptionGroup({
  label,
  columns,
  children,
}: {
  label: string
  columns: string
  children: React.ReactNode
}) {
  return (
    <fieldset className="mt-7">
      <legend className="text-sm font-semibold">{label}</legend>
      <div className={`mt-3 grid gap-2 ${columns}`}>{children}</div>
    </fieldset>
  )
}

function OptionButton({
  active,
  onClick,
  title,
  description,
  disabled = false,
}: {
  active: boolean
  onClick: () => void
  title: string
  description?: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      disabled={disabled}
      className={`rounded-lg border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
        active
          ? 'border-primary bg-secondary text-primary shadow-[2px_2px_0_var(--foreground)]'
          : 'bg-background hover:border-primary'
      }`}
    >
      <span className="block break-words text-sm font-bold">{title}</span>
      {description && (
        <span className="mt-1 block text-xs text-muted-foreground">{description}</span>
      )}
    </button>
  )
}

function Warning({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-6 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <CircleAlert className="mt-0.5 size-4 shrink-0" /> {children}
    </div>
  )
}

function Stat({
  label,
  value,
  last = false,
}: {
  label: string
  value: React.ReactNode
  last?: boolean
}) {
  return (
    <div className={`flex items-center justify-between gap-3 pb-3 ${last ? '' : 'border-b'}`}>
      <dt className="text-foreground">{label}</dt>
      <dd className="font-bold">{value}</dd>
    </div>
  )
}

function ResultValue({
  label,
  value,
  language,
  note,
}: {
  label: string
  value: string
  language: string
  note?: string | null
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="flex min-w-0 items-center gap-1">
        <p className="min-w-0 break-words font-semibold">{value}</p>
        <SpeakButton text={value} language={language} />
      </div>
      {note && <p className="mt-0.5 break-words text-xs text-muted-foreground">Note : {note}</p>}
    </div>
  )
}

function EmptyGameState() {
  return (
    <section className="rounded-2xl border border-dashed bg-card px-5 py-16 text-center">
      <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-background text-primary">
        <Gamepad2 className="size-6" />
      </div>
      <h2 className="mt-4 text-xl font-bold">Aucune liste disponible</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
        Créez votre première liste et ajoutez-y quelques mots pour commencer une partie.
      </p>
      <Button asChild className="mt-6">
        <Link href="/account/lists">Créer une liste</Link>
      </Button>
    </section>
  )
}
