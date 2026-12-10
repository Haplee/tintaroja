'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Play, FileText, BookOpen, TrendingUp, Target, Clock, Shield, ArrowRight, RotateCcw, BarChart2 } from 'lucide-react'
import { motion } from 'motion/react'
import { MainLayout } from '@/components/layout/MainLayout'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { useQuestions, useTestResults, usePDFSources, useStats, useBlocks, useRecentTestResults } from '@/hooks/useData'
import { clsx } from 'clsx'

// Sevilla FC crest icon component
function CrestIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return <img src="/icons/sevilla-crest.svg" alt="Sevilla FC" className={className} aria-hidden="true" />
}

// Simple chart component using inline SVG
function StatsChart({ data }: { data: number[] }) {
  if (data.length === 0) return null
  
  const max = Math.max(...data, 100)
  const width = 280
  const height = 100
  const stepX = width / (data.length - 1 || 1)
  
  const points = data.map((value, i) => {
    const x = i * stepX
    const y = height - (value / max) * (height - 20) - 10
    return `${x},${y}`
  }).join(' ')

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="w-full">
      <defs>
        <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.3" />
          <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d={`M${points}`}
        fill="none"
        stroke="var(--color-primary)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="dark:stroke-dark-primary"
        style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.1))' }}
      />
      <path
        d={`M${points} L${width},${height} L0,${height} Z`}
        fill="url(#chartGradient)"
      />
      {data.map((value, i) => (
        <circle
          key={i}
          cx={i * stepX}
          cy={height - (value / max) * (height - 20) - 10}
          r={4}
          fill="var(--color-primary)"
          className="dark:fill-dark-primary"
          stroke="white"
          strokeWidth={2}
        />
      ))}
    </svg>
  )
}

function QuickStatCard({ label, value, icon: Icon, colorClass, loading }: { 
  label: string
  value: number | string
  icon: React.ComponentType<{ className?: string }>
  colorClass: string
  loading: boolean
}) {
  return (
    <Card className="p-5 text-center">
      <div className={clsx('inline-flex items-center justify-center w-12 h-12 rounded-xl mb-3', colorClass + '/10')}>
        <Icon className={clsx('w-6 h-6', colorClass)} />
      </div>
      <div className="text-3xl font-display font-bold text-light-text dark:text-dark-text">
        {loading ? '—' : value}
      </div>
      <div className="text-xs text-light-text-secondary dark:text-dark-text-secondary mt-1">
        {label}
      </div>
    </Card>
  )
}

function ActionButton({ icon: Icon, title, description, count, onClick, colorClass, iconBgClass, variant = 'outline' }: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  description: string
  count?: number | string
  onClick: () => void
  colorClass: string
  iconBgClass: string
  variant?: 'outline' | 'ghost'
}) {
  return (
    <Link href="#" onClick={(e) => { e.preventDefault(); onClick(); }}>
      <Button variant={variant} className="w-full justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <span className={clsx('inline-flex items-center justify-center w-9 h-9 rounded-xl flex-shrink-0', iconBgClass)}>
            <Icon className={clsx('w-5 h-5', colorClass)} />
          </span>
          <div className="text-left min-w-0">
            <div className="font-medium text-light-text dark:text-dark-text truncate">{title}</div>
            <div className="text-xs text-light-text-secondary dark:text-dark-text-secondary truncate">{description}</div>
          </div>
        </div>
        {count !== undefined && (
          <span className={clsx('badge flex-shrink-0 ml-2', iconBgClass)}>
            {count}
          </span>
        )}
      </Button>
    </Link>
  )
}

export default function HomePage() {
  const { questions, loading: questionsLoading } = useQuestions()
  const { results, loading: resultsLoading } = useTestResults(10)
  const { sources, loading: sourcesLoading } = usePDFSources()
  const { blocks, loading: blocksLoading } = useBlocks()
  const { stats, loading: statsLoading, refresh: refreshStats } = useStats()
  const { results: recentResults } = useRecentTestResults(30)
  
  const loading = questionsLoading || resultsLoading || sourcesLoading || statsLoading

  const quickStats = [
    { 
      label: 'Preguntas', 
      value: stats.totalQuestions, 
      icon: FileText, 
      colorClass: 'text-light-primary dark:text-dark-primary',
      iconBgClass: 'bg-light-primary/10 dark:bg-dark-primary/10 text-light-primary dark:text-dark-primary'
    },
    { 
      label: 'Casos prácticos', 
      value: stats.totalCaseStudies, 
      icon: BookOpen, 
      colorClass: 'text-light-accent dark:text-dark-accent',
      iconBgClass: 'bg-light-accent/10 dark:bg-dark-accent/10 text-light-accent dark:text-dark-accent'
    },
    { 
      label: 'Tests completados', 
      value: stats.testsCompleted, 
      icon: Play, 
      colorClass: 'text-light-success dark:text-dark-success',
      iconBgClass: 'bg-light-success-bg dark:bg-dark-success-bg text-light-success dark:text-dark-success'
    },
    { 
      label: 'Racha de días', 
      value: stats.streak, 
      icon: TrendingUp, 
      colorClass: 'text-light-sunset dark:text-dark-sunset',
      iconBgClass: 'bg-light-sunset/10 dark:bg-dark-sunset/10 text-light-sunset dark:text-dark-sunset'
    },
  ]

  return (
    <MainLayout>
      <div className="space-y-8">
        {/* Hero Section */}
        <motion.section
          className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-light-primary/10 via-light-accent/10 to-light-surface dark:from-dark-primary/10 dark:via-dark-accent/10 dark:to-dark-surface border border-light-primary/20 dark:border-dark-primary/20 p-8 sm:p-12"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="relative z-10 max-w-4xl">
            <div className="flex items-center gap-2 mb-4">
              <Shield className="w-5 h-5 text-light-primary dark:text-dark-primary" />
              <span className="text-sm font-semibold text-light-primary dark:text-dark-primary uppercase tracking-wide">
                Bienvenido a TintaRoja
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-display font-bold text-light-text dark:text-dark-text mb-4 leading-tight">
              Tu banco de preguntas para <span className="text-light-primary dark:text-dark-primary">oposiciones</span>
            </h1>
            <p className="text-light-text-secondary dark:text-dark-text-secondary text-lg mb-6 max-w-2xl">
              Importa PDFs de tu academia, practica tests tipo test con corrección inmediata y rastrea tu evolución.
              Todo en local, sin base de datos externa.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/test?quick=true">
                <Button size="lg" className="gap-2">
                  <CrestIcon className="w-5 h-5" />
                  Test Rápido (20)
                </Button>
              </Link>
              <Link href="/test">
                <Button variant="outline" size="lg">
                  Test Personalizado
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>
          </div>
          
          {/* Decorative elements */}
          <div className="absolute top-0 right-0 w-72 h-72 bg-light-primary/5 dark:bg-dark-primary/5 rounded-full blur-3xl -translate-x-1/2 translate-y-1/2" />
          <div className="absolute bottom-0 left-0 w-72 h-72 bg-light-accent/5 dark:bg-dark-accent/5 rounded-full blur-3xl translate-x-1/2 -translate-y-1/2" />
        </motion.section>

        {/* Stats Grid */}
        <motion.section
          className="grid grid-cols-2 sm:grid-cols-4 gap-4"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
        >
          {quickStats.map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.15 + i * 0.05 }}
            >
              <QuickStatCard
                {...stat}
                loading={loading}
              />
            </motion.div>
          ))}
        </motion.section>

        {/* Main Content Grid */}
        <motion.section
          className="grid lg:grid-cols-3 gap-6"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          {/* Evolution Chart */}
          <motion.article className="lg:col-span-2 card p-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart2 className="w-5 h-5 text-light-primary dark:text-dark-primary" />
                Evolución de puntuaciones
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="h-48 flex items-center justify-center text-light-text-secondary dark:text-dark-text-secondary">
                  Cargando...
                </div>
              ) : recentResults.length > 0 ? (
                <div className="h-48">
                  <StatsChart 
                    data={recentResults.slice().reverse().map(r => r.score)}
                  />
                </div>
              ) : (
                <div className="h-48 flex flex-col items-center justify-center text-light-text-secondary dark:text-dark-text-secondary gap-3">
                  <TrendingUp className="w-12 h-12 opacity-30" />
                  <p>No hay tests completados aún</p>
                  <Link href="/test">
                    <Button variant="outline" size="sm" className="mt-2">
                      Realizar primer test
                    </Button>
                  </Link>
                </div>
              )}
            </CardContent>
          </motion.article>

          {/* Quick Actions */}
          <motion.article className="space-y-4">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CrestIcon className="w-5 h-5 text-light-accent dark:text-dark-accent" />
                Acciones rápidas
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 pt-0">
              <div className="grid sm:grid-cols-2 gap-3">
                <ActionButton
                  icon={FileText}
                  title="Importar PDFs"
                  description="Añadir nuevos exámenes"
                  count={sources.length}
                  onClick={() => {}}
                  colorClass="text-light-primary dark:text-dark-primary"
                  iconBgClass="bg-light-primary/10 dark:bg-dark-primary/10 text-light-primary dark:text-dark-primary"
                  variant="outline"
                />
                <Link href="/test?quick=true">
                  <ActionButton
                    icon={CrestIcon}
                    title="Test Rápido (20)"
                    description="Mezcla aleatoria general"
                    onClick={() => {}}
                    colorClass="text-light-success dark:text-dark-success"
                    iconBgClass="bg-light-success-bg dark:bg-dark-success-bg text-light-success dark:text-dark-success"
                    variant="outline"
                  />
                </Link>
                <Link href="/test?onlyWrong=true">
                  <ActionButton
                    icon={RotateCcw}
                    title="Repetir falladas"
                    description="Solo preguntas erradas"
                    count={stats.testsCompleted > 0 ? 'Disponible' : '—'}
                    onClick={() => {}}
                    colorClass="text-light-error dark:text-dark-error"
                    iconBgClass="bg-light-error-bg dark:bg-dark-error-bg text-light-error dark:text-dark-error"
                    variant="outline"
                  />
                </Link>
                <Link href="/banco">
                  <ActionButton
                    icon={BookOpen}
                    title="Banco de Preguntas"
                    description="Buscar, filtrar, editar"
                    count={stats.totalQuestions}
                    onClick={() => {}}
                    colorClass="text-light-accent dark:text-dark-accent"
                    iconBgClass="bg-light-accent/10 dark:bg-dark-accent/10 text-light-accent dark:text-dark-accent"
                    variant="outline"
                  />
                </Link>
                <Link href="/ajustes" className="sm:col-span-2">
                  <ActionButton
                    icon={Shield}
                    title="Ajustes y Backup"
                    description="Tema, bloques, exportar/importar"
                    onClick={() => {}}
                    colorClass="text-light-text-secondary dark:text-dark-text-secondary"
                    iconBgClass="bg-light-surface-border/50 dark:bg-dark-surface-border/50 text-light-text-secondary dark:text-dark-text-secondary"
                    variant="ghost"
                  />
                </Link>
              </div>
            </CardContent>
          </motion.article>
        </motion.section>

        {/* Recent Tests */}
        {results.length > 0 && (
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-display font-bold text-light-text dark:text-dark-text">
                Tests recientes
              </h2>
              <Link href="/test" className="text-sm text-light-primary dark:text-dark-primary hover:underline">
                Ver todos
              </Link>
            </div>
            <div className="overflow-x-auto rounded-xl border border-light-surface-border dark:border-dark-surface-border">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold text-light-text-secondary dark:text-dark-text-secondary bg-light-background dark:bg-dark-background border-b border-light-surface-border dark:border-dark-surface-border">Fecha</th>
                    <th className="px-4 py-3 text-left font-semibold text-light-text-secondary dark:text-dark-text-secondary bg-light-background dark:bg-dark-background border-b border-light-surface-border dark:border-dark-surface-border">Modo</th>
                    <th className="px-4 py-3 text-left font-semibold text-light-text-secondary dark:text-dark-text-secondary bg-light-background dark:bg-dark-background border-b border-light-surface-border dark:border-dark-surface-border">Puntuación</th>
                    <th className="px-4 py-3 text-left font-semibold text-light-text-secondary dark:text-dark-text-secondary bg-light-background dark:bg-dark-background border-b border-light-surface-border dark:border-dark-surface-border">Aciertos / Total</th>
                    <th className="px-4 py-3 text-left font-semibold text-light-text-secondary dark:text-dark-text-secondary bg-light-background dark:bg-dark-background border-b border-light-surface-border dark:border-dark-surface-border">Tiempo</th>
                  </tr>
                </thead>
                <tbody>
                  {results.slice(0, 5).map((result) => (
                    <tr key={result.id} className="transition-colors hover:bg-light-background/50 dark:hover:bg-dark-background/50">
                      <td className="px-4 py-3 text-light-text-secondary dark:text-dark-text-secondary">
                        {new Date(result.completedAt).toLocaleDateString('es-ES', {
                          day: '2-digit',
                          month: '2-digit',
                          year: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="px-4 py-3">
                        <span className={clsx(
                          'badge text-xs',
                          result.mode === 'case_study' 
                            ? 'bg-light-accent/10 dark:bg-dark-accent/10 text-light-accent dark:text-dark-accent'
                            : 'bg-light-primary/10 dark:bg-dark-primary/10 text-light-primary dark:text-dark-primary'
                        )}>
                          {result.mode === 'case_study' ? 'Caso Práctico' : 'Test Normal'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={clsx(
                          'badge font-semibold',
                          result.score >= 70 ? 'bg-light-success-bg dark:bg-dark-success-bg text-light-success dark:text-dark-success' :
                          result.score >= 50 ? 'bg-light-accent/10 dark:bg-dark-accent/10 text-light-accent dark:text-dark-accent border border-light-accent/30 dark:border-dark-accent/30' : 'bg-light-error-bg dark:bg-dark-error-bg text-light-error dark:text-dark-error'
                        )}>
                          {result.score}%
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-light-text-secondary dark:text-dark-text-secondary">
                        {result.correctCount} / {result.totalQuestions}
                      </td>
                      <td className="px-4 py-3 text-light-text-secondary dark:text-dark-text-secondary font-mono">
                        {Math.floor(result.duration / 60)}:{String(result.duration % 60).padStart(2, '0')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.section>
        )}

        {/* Empty State for no tests */}
        {results.length === 0 && !loading && (
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="card p-12 text-center"
          >
            <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-light-primary/10 dark:bg-dark-primary/10 flex items-center justify-center">
              <Play className="w-10 h-10 text-light-primary dark:text-dark-primary" />
            </div>
            <h3 className="text-lg font-medium text-light-text dark:text-dark-text mb-2">
              ¿Listo para empezar?
            </h3>
            <p className="text-light-text-secondary dark:text-dark-text-secondary mb-6 max-w-md mx-auto">
              Importa tus PDFs, configura un test y comienza a practicar. Verás tu evolución aquí.
            </p>
            <div className="flex flex-wrap gap-3 justify-center">
              <Link href="/importar">
                <Button variant="outline" className="gap-2">
                  <FileText className="w-4 h-4" />
                  Importar PDFs primero
                </Button>
              </Link>
              <Link href="/test?quick=true">
                <Button className="gap-2">
                  <CrestIcon className="w-4 h-4" />
                  Test Rápido (20)
                </Button>
              </Link>
            </div>
          </motion.section>
        )}
      </div>
    </MainLayout>
  )
}