'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Keyboard,
  ListChecks,
  Play,
  RotateCcw,
  Shuffle,
  Trophy,
  X,
} from 'lucide-react'
import { clsx } from 'clsx'
import { MainLayout } from '@/components/layout/MainLayout'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { useBlocks, useQuestions, useTestResults } from '@/hooks/useData'
import type { Question } from '@/types'

const COUNT_OPTIONS = [10, 20, 30, 50] as const
const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E']

type Phase = 'config' | 'running' | 'summary'

interface SessionResult {
  score: number
  correctCount: number
  wrongCount: number
  total: number
  duration: number
}

export default function TestPage() {
  const { blocks } = useBlocks()
  const { questions, loading, answerQuestion } = useQuestions()
  const { addResult } = useTestResults()

  const [phase, setPhase] = useState<Phase>('config')
  const [mode, setMode] = useState<'normal' | 'case_study'>('normal')
  const [count, setCount] = useState<number | 'all'>(20)
  const [selectedBlockIds, setSelectedBlockIds] = useState<number[]>([])
  const [shuffle, setShuffle] = useState(true)
  const [onlyWrong, setOnlyWrong] = useState(false)
  const [onlyPending, setOnlyPending] = useState(false)

  const [sessionQuestions, setSessionQuestions] = useState<Question[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answers, setAnswers] = useState<(number | null)[]>([])
  const [revealed, setRevealed] = useState(false)
  const [result, setResult] = useState<SessionResult | null>(null)
  const startedAtRef = useRef(0)

  const pool = useMemo(
    () =>
      questions.filter(question => {
        if (question.correctIndex === null) return false
        if (question.type !== mode) return false
        if (
          selectedBlockIds.length > 0 &&
          (question.blockId === null || !selectedBlockIds.includes(question.blockId))
        ) {
          return false
        }
        if (onlyWrong && question.timesWrong === 0) return false
        if (onlyPending && question.status !== 'pending_review') return false
        return true
      }),
    [questions, mode, selectedBlockIds, onlyWrong, onlyPending]
  )

  const availableCount = count === 'all' ? pool.length : Math.min(pool.length, count)

  const currentQuestion = sessionQuestions[currentIndex]
  const currentAnswer = answers[currentIndex] ?? null

  const wrongQuestions = useMemo(
    () => sessionQuestions.filter((question, index) => answers[index] !== question.correctIndex),
    [sessionQuestions, answers]
  )

  const startTest = useCallback(
    (source?: Question[]) => {
      const base = source ?? pool
      if (base.length === 0) return
      let ordered = [...base]
      if (shuffle) ordered = ordered.sort(() => Math.random() - 0.5)
      if (!source && count !== 'all') ordered = ordered.slice(0, count)
      setSessionQuestions(ordered)
      setAnswers(new Array<number | null>(ordered.length).fill(null))
      setCurrentIndex(0)
      setRevealed(false)
      setResult(null)
      startedAtRef.current = Date.now()
      setPhase('running')
    },
    [pool, shuffle, count]
  )

  const selectOption = useCallback(
    (optionIndex: number) => {
      if (phase !== 'running' || revealed) return
      const question = sessionQuestions[currentIndex]
      if (!question) return
      setAnswers(prev => {
        const next = [...prev]
        next[currentIndex] = optionIndex
        return next
      })
      setRevealed(true)
      if (question.id !== undefined && question.correctIndex !== null) {
        void answerQuestion(question.id, optionIndex === question.correctIndex)
      }
    },
    [phase, revealed, sessionQuestions, currentIndex, answerQuestion]
  )

  const finishTest = useCallback(async () => {
    const correctCount = sessionQuestions.reduce(
      (acc, question, index) => acc + (answers[index] === question.correctIndex ? 1 : 0),
      0
    )
    const total = sessionQuestions.length
    const wrongCount = total - correctCount
    const duration = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000))
    const score = total > 0 ? Math.round((correctCount / total) * 100) : 0

    setResult({ score, correctCount, wrongCount, total, duration })
    setPhase('summary')

    try {
      await addResult({
        sessionId: crypto.randomUUID(),
        mode,
        blockIds: selectedBlockIds,
        score,
        totalQuestions: total,
        correctCount,
        wrongCount,
        duration,
        completedAt: new Date().toISOString(),
      })
    } catch (error) {
      console.error('No se pudo guardar el resultado del test', error)
    }
  }, [sessionQuestions, answers, mode, selectedBlockIds, addResult])

  const goNext = useCallback(() => {
    if (!revealed) return
    if (currentIndex < sessionQuestions.length - 1) {
      setCurrentIndex(index => index + 1)
      setRevealed(false)
      return
    }
    void finishTest()
  }, [revealed, currentIndex, sessionQuestions.length, finishTest])

  const repeatWrong = useCallback(() => {
    const wrong = sessionQuestions.filter((question, index) => answers[index] !== question.correctIndex)
    if (wrong.length === 0) return
    startTest(wrong)
  }, [sessionQuestions, answers, startTest])

  const backToConfig = useCallback(() => {
    setPhase('config')
    setSessionQuestions([])
    setAnswers([])
    setResult(null)
  }, [])

  const toggleBlock = (blockId: number) => {
    setSelectedBlockIds(prev =>
      prev.includes(blockId) ? prev.filter(id => id !== blockId) : [...prev, blockId]
    )
  }

  useEffect(() => {
    if (phase !== 'running') return
    const onKeyDown = (event: KeyboardEvent) => {
      const question = sessionQuestions[currentIndex]
      if (!question) return
      const key = event.key.toLowerCase()

      if (!revealed) {
        const letterIndex = ['a', 'b', 'c', 'd', 'e'].indexOf(key)
        const numberIndex = ['1', '2', '3', '4', '5'].indexOf(key)
        const optionIndex = letterIndex >= 0 ? letterIndex : numberIndex
        if (optionIndex >= 0 && optionIndex < question.options.length) {
          event.preventDefault()
          selectOption(optionIndex)
        }
        return
      }

      if (key === 'enter' || key === ' ') {
        event.preventDefault()
        goNext()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [phase, sessionQuestions, currentIndex, revealed, selectOption, goNext])

  return (
    <MainLayout>
      <div className="mx-auto max-w-3xl space-y-6">
        {phase === 'config' && (
          <>
            <div>
              <h1 className="text-2xl font-display font-bold text-light-text dark:text-dark-text">
                Realizar test
              </h1>
              <p className="mt-1 text-light-text-secondary dark:text-dark-text-secondary">
                Configura una sesión rápida y practica con feedback inmediato.
              </p>
            </div>

            <Card padding="md" className="space-y-6">
              <div>
                <p className="label">Tipo de preguntas</p>
                <div className="grid grid-cols-2 gap-3">
                  {([
                    { value: 'normal', label: 'Test Normal', desc: 'Preguntas tipo test' },
                    { value: 'case_study', label: 'Casos Prácticos', desc: 'Supuestos con contexto' },
                  ] as const).map(item => (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setMode(item.value)}
                      className={clsx(
                        'rounded-xl border-2 p-4 text-left transition-all',
                        mode === item.value
                          ? 'border-light-primary bg-light-primary/5 dark:border-dark-primary dark:bg-dark-primary/5'
                          : 'border-light-surface-border hover:border-light-primary/50 dark:border-dark-surface-border dark:hover:border-dark-primary/50'
                      )}
                    >
                      <span className="block font-semibold text-light-text dark:text-dark-text">
                        {item.label}
                      </span>
                      <span className="mt-1 block text-xs text-light-text-secondary dark:text-dark-text-secondary">
                        {item.desc}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="label">Número de preguntas</p>
                <div className="flex flex-wrap gap-2">
                  {COUNT_OPTIONS.map(option => (
                    <Button
                      key={option}
                      type="button"
                      size="sm"
                      variant={count === option ? 'primary' : 'outline'}
                      onClick={() => setCount(option)}
                    >
                      {option}
                    </Button>
                  ))}
                  <Button
                    type="button"
                    size="sm"
                    variant={count === 'all' ? 'primary' : 'outline'}
                    onClick={() => setCount('all')}
                  >
                    Todas
                  </Button>
                </div>
              </div>

              {blocks.length > 0 && (
                <div>
                  <p className="label">Bloques</p>
                  <div className="flex flex-wrap gap-2">
                    {blocks.map(block => {
                      const active = block.id !== undefined && selectedBlockIds.includes(block.id)
                      return (
                        <button
                          key={block.id}
                          type="button"
                          onClick={() => block.id !== undefined && toggleBlock(block.id)}
                          className={clsx(
                            'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors',
                            active
                              ? 'border-transparent text-white'
                              : 'border-light-surface-border text-light-text-secondary dark:border-dark-surface-border dark:text-dark-text-secondary'
                          )}
                          style={active ? { backgroundColor: block.color } : undefined}
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: active ? '#ffffff' : block.color }}
                          />
                          {block.name}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                {([
                  { active: shuffle, set: setShuffle, label: 'Aleatorio', icon: Shuffle },
                  { active: onlyWrong, set: setOnlyWrong, label: 'Solo falladas', icon: AlertTriangle },
                  { active: onlyPending, set: setOnlyPending, label: 'Solo pendientes', icon: ListChecks },
                ] as const).map(({ active, set, label, icon: Icon }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => set(!active)}
                    className={clsx(
                      'flex items-center gap-2 rounded-xl border-2 px-3 py-2.5 text-sm font-medium transition-all',
                      active
                        ? 'border-light-primary bg-light-primary/10 text-light-text dark:border-dark-primary dark:bg-dark-primary/10 dark:text-dark-text'
                        : 'border-light-surface-border text-light-text-secondary dark:border-dark-surface-border dark:text-dark-text-secondary'
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                    {active && <Check className="ml-auto h-3.5 w-3.5" />}
                  </button>
                ))}
              </div>

              <div className="flex flex-col gap-3 border-t border-light-surface-border pt-4 dark:border-dark-surface-border sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
                  {loading
                    ? 'Cargando preguntas…'
                    : `${availableCount} pregunta${availableCount === 1 ? '' : 's'} disponible${availableCount === 1 ? '' : 's'}`}
                  {!loading && onlyPending && pool.length === 0
                    ? ' · revisa las pendientes en el Banco antes de testearlas'
                    : ''}
                </p>
                <Button onClick={() => startTest()} disabled={loading || pool.length === 0} className="gap-2">
                  <Play className="h-4 w-4" />
                  Empezar test
                </Button>
              </div>
            </Card>
          </>
        )}

        {phase === 'running' && currentQuestion && (
          <>
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
                <span className="font-semibold text-light-text dark:text-dark-text">{currentIndex + 1}</span>
                {' / '}
                {sessionQuestions.length}
              </p>
              <div className="flex items-center gap-2">
                <span className="badge badge-info inline-flex items-center gap-1">
                  <Keyboard className="h-3 w-3" /> A-D · Enter
                </span>
                <Button variant="ghost" size="sm" onClick={backToConfig}>
                  Salir
                </Button>
              </div>
            </div>

            <div className="h-1.5 overflow-hidden rounded-full bg-light-surface-border dark:bg-dark-surface-border">
              <div
                className="h-full bg-light-primary transition-all dark:bg-dark-primary"
                style={{
                  width: `${((currentIndex + (revealed ? 1 : 0)) / sessionQuestions.length) * 100}%`,
                }}
              />
            </div>

            <Card padding="md">
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <span className="badge badge-info">
                  {currentQuestion.type === 'case_study' ? 'Caso práctico' : 'Test normal'}
                </span>
                {currentQuestion.blockId !== null && (
                  <span className="badge badge-info">
                    {blocks.find(block => block.id === currentQuestion.blockId)?.name ?? 'Sin bloque'}
                  </span>
                )}
              </div>

              <p className="whitespace-pre-line text-lg leading-relaxed text-light-text dark:text-dark-text">
                {currentQuestion.text}
              </p>

              <div className="mt-6 space-y-2">
                {currentQuestion.options.map((option, index) => {
                  const isCorrect = currentQuestion.correctIndex === index
                  const isChosen = currentAnswer === index
                  return (
                    <button
                      key={index}
                      type="button"
                      onClick={() => selectOption(index)}
                      disabled={revealed}
                      className={clsx(
                        'flex w-full items-start gap-3 rounded-xl border-2 p-3 text-left transition-all disabled:cursor-default',
                        !revealed &&
                          'border-light-surface-border hover:border-light-primary/60 dark:border-dark-surface-border dark:hover:border-dark-primary/60',
                        revealed &&
                          isCorrect &&
                          'border-light-success bg-light-success/10 dark:border-dark-success dark:bg-dark-success/10',
                        revealed &&
                          isChosen &&
                          !isCorrect &&
                          'border-light-error bg-light-error/10 dark:border-dark-error dark:bg-dark-error/10',
                        revealed &&
                          !isCorrect &&
                          !isChosen &&
                          'border-light-surface-border opacity-60 dark:border-dark-surface-border'
                      )}
                    >
                      <span
                        className={clsx(
                          'flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg text-sm font-bold',
                          revealed && isCorrect
                            ? 'bg-light-success text-white dark:bg-dark-success'
                            : revealed && isChosen
                              ? 'bg-light-error text-white dark:bg-dark-error'
                              : 'bg-light-surface-border text-light-text dark:bg-dark-surface-border dark:text-dark-text'
                        )}
                      >
                        {revealed && isCorrect ? (
                          <Check className="h-4 w-4" />
                        ) : revealed && isChosen ? (
                          <X className="h-4 w-4" />
                        ) : (
                          OPTION_LETTERS[index] ?? index + 1
                        )}
                      </span>
                      <span className="text-light-text dark:text-dark-text">{option}</span>
                    </button>
                  )
                })}
              </div>

              {revealed && (
                <div className="mt-4 flex justify-end">
                  <Button onClick={goNext} className="gap-2">
                    {currentIndex < sessionQuestions.length - 1 ? 'Siguiente' : 'Ver resultados'}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </Card>
          </>
        )}

        {phase === 'summary' && result && (
          <>
            <Card padding="md" className="text-center">
              <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-2xl bg-light-primary/10 dark:bg-dark-primary/10">
                <Trophy className="h-10 w-10 text-light-primary dark:text-dark-primary" />
              </div>
              <h2 className="text-2xl font-display font-bold text-light-text dark:text-dark-text">
                Test completado
              </h2>
              <p className="mt-2 text-4xl font-display font-bold text-light-primary dark:text-dark-primary">
                {result.score}%
              </p>
              <p className="text-light-text-secondary dark:text-dark-text-secondary">
                {result.correctCount} de {result.total} correctas ·{' '}
                {Math.floor(result.duration / 60)}m {result.duration % 60}s
              </p>

              <div className="mt-6 grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-light-success/10 p-3 dark:bg-dark-success/10">
                  <p className="text-xl font-bold text-light-success dark:text-dark-success">{result.correctCount}</p>
                  <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary">Correctas</p>
                </div>
                <div className="rounded-xl bg-light-error/10 p-3 dark:bg-dark-error/10">
                  <p className="text-xl font-bold text-light-error dark:text-dark-error">{result.wrongCount}</p>
                  <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary">Falladas</p>
                </div>
                <div className="rounded-xl bg-light-surface-border/40 p-3 dark:bg-dark-surface-border/40">
                  <p className="text-xl font-bold text-light-text dark:text-dark-text">{result.total}</p>
                  <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary">Total</p>
                </div>
              </div>

              <div className="mt-6 flex flex-col gap-2 sm:flex-row">
                {result.wrongCount > 0 && (
                  <Button onClick={repeatWrong} variant="secondary" className="flex-1 gap-2">
                    <RotateCcw className="h-4 w-4" /> Repetir falladas
                  </Button>
                )}
                <Button onClick={backToConfig} variant="outline" className="flex-1 gap-2">
                  <ListChecks className="h-4 w-4" /> Nuevo test
                </Button>
              </div>
            </Card>

            {wrongQuestions.length > 0 && (
              <Card padding="md">
                <CardHeader>
                  <CardTitle>Preguntas falladas</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {wrongQuestions.map((question, index) => (
                    <div
                      key={question.id ?? `wrong-${index}`}
                      className="rounded-xl border border-light-surface-border p-3 dark:border-dark-surface-border"
                    >
                      <p className="text-sm text-light-text dark:text-dark-text">{question.text}</p>
                      <p className="mt-1 text-xs text-light-success dark:text-dark-success">
                        Correcta:{' '}
                        {question.correctIndex !== null ? question.options[question.correctIndex] : '—'}
                      </p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </MainLayout>
  )
}
