'use client'

import { Suspense, useState, useCallback, useMemo, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import { 
  Search, Filter, X, Edit, Trash2, Flag, BookOpen,
  ChevronDown, ChevronUp, MoreHorizontal, Check, Eye,
  CheckCheck, Minus, Plus, Copy, Download
} from 'lucide-react'
import { motion, AnimatePresence } from 'motion/react'
import { clsx } from 'clsx'
import { MainLayout } from '@/components/layout/MainLayout'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { useQuestions, useBlocks, useWrongQuestions, usePendingReview } from '@/hooks/useData'
import { updateQuestion, deleteQuestion, getQuestionsByType } from '@/lib/db'
import type { Question, Block } from '@/types'

// Sevilla FC crest icon component
function CrestIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return <img src="/icons/sevilla-crest.svg" alt="Sevilla FC" className={className} aria-hidden="true" />
}

const TYPE_LABELS = {
  normal: 'Test Normal',
  case_study: 'Caso Práctico',
}

const TYPE_COLORS = {
  normal: 'text-light-primary dark:text-dark-primary bg-light-primary/10 dark:bg-dark-primary/10',
  case_study: 'text-light-accent dark:text-dark-accent bg-light-accent/10 dark:bg-dark-accent/10',
}

const STATUS_COLORS = {
  resolved: 'text-light-success dark:text-dark-success bg-light-success-bg dark:bg-dark-success-bg',
  pending_review: 'text-light-accent dark:text-dark-accent bg-light-accent/10 dark:bg-dark-accent/10',
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D']

function QuickAssignButtons({ question, onAssign }: { question: Question; onAssign: (q: Question, idx: number) => void }) {
  if (question.status !== 'pending_review' || question.correctIndex !== null) return null
  
  return (
    <div className="flex flex-wrap gap-1 mt-2 pt-2 border-t border-light-surface-border dark:border-dark-surface-border">
      <span className="text-xs text-light-text-secondary dark:text-dark-text-secondary w-full">Asignar respuesta:</span>
      {question.options.map((_, i) => (
        <Button
          key={i}
          variant="outline"
          size="sm"
          className="gap-1 px-2 py-1"
          onClick={() => onAssign(question, i)}
        >
          {OPTION_LETTERS[i]}
        </Button>
      ))}
    </div>
  )
}

function QuestionOptions({ question, editingId, editData, setEditData, renderQuickAssignButtons }: { 
  question: Question
  editingId: number | null
  editData: Partial<Question>
  setEditData: (data: Partial<Question> | ((prev: Partial<Question>) => Partial<Question>)) => void
  renderQuickAssignButtons: (q: Question) => React.ReactNode | null
}) {
  if (editingId === question.id) {
    return (
      <div className="space-y-2">
        {(editData.options || question.options).map((opt, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="w-6 text-center text-light-text-secondary dark:text-dark-text-secondary font-mono">
              {String.fromCharCode(97 + i)})
            </span>
            <input
              type="text"
              value={editData.options?.[i] || opt}
              onChange={e => setEditData((prev: Partial<Question>) => ({
                ...prev,
                options: prev.options?.map((o, idx) => idx === i ? e.target.value : o) || []
              } as Partial<Question>))}
              className="flex-1 input"
            />
            <label className="flex items-center gap-1 cursor-pointer">
              <input
                type="radio"
                name={`correct-${question.id}`}
                checked={editData.correctIndex === i}
                onChange={() => setEditData((prev: Partial<Question>) => ({ ...prev, correctIndex: i }))}
                className="h-4 w-4 text-light-primary dark:text-dark-primary"
              />
              <span className="text-xs text-light-text-secondary dark:text-dark-text-secondary">Correcta</span>
            </label>
          </div>
        ))}
      </div>
    )
  }
  
  return (
    <>
      <div className="grid sm:grid-cols-2 gap-2">
        {question.options.map((option, i) => (
          <div
            key={i}
            className={clsx(
              'p-3 rounded-xl text-sm border-2 transition-all',
              question.correctIndex === i
                ? 'bg-light-success-bg dark:bg-dark-success-bg border-light-success dark:border-dark-success text-light-success dark:text-dark-success'
                : 'bg-light-background dark:bg-dark-background border-light-surface-border dark:border-dark-surface-border text-light-text dark:text-dark-text'
              )}
          >
            <span className="font-mono font-semibold mr-2">{String.fromCharCode(97 + i)})</span>
            {option}
            {question.correctIndex === i && (
              <Check className="inline-block w-4 h-4 ml-2" />
            )}
          </div>
        ))}
      </div>
      
      {renderQuickAssignButtons(question)}
      
      {question.lastAnsweredAt && (
        <p className="mt-3 text-xs text-light-text-secondary dark:text-dark-text-secondary">
          Última respuesta: {new Date(question.lastAnsweredAt).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' })} · 
          {question.timesCorrect > question.timesWrong ? '✓' : '✗'} 
          {question.timesCorrect}/{question.timesCorrect + question.timesWrong}
        </p>
      )}
    </>
  )
}

function QuestionCard({ 
  question, 
  index, 
  blocks, 
  selectedIds, 
  editingId, 
  editData, 
  setEditData,
  selectedIds: selectedIdsProp,
  onToggleSelect,
  onStartEdit,
  onSaveEdit,
  onCancelEdit,
  onDelete,
  renderQuickAssignButtons,
}: {
  question: Question
  index: number
  blocks: Block[]
  selectedIds: number[]
  editingId: number | null
  editData: Partial<Question>
  setEditData: (data: Partial<Question>) => void
  onToggleSelect: (id: number) => void
  onStartEdit: (q: Question) => void
  onSaveEdit: (id: number) => void
  onCancelEdit: () => void
  onDelete: (id: number) => void
  renderQuickAssignButtons: (q: Question) => React.ReactNode | null
}) {
  const blocksData = blocks
  
  return (
    <motion.div
      key={question.id}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.02, 0.3) }}
      className={clsx('card overflow-hidden', editingId === question.id && 'ring-2 ring-light-primary dark:ring-dark-primary')}
    >
      <div className={clsx('p-4 border-b border-light-surface-border dark:border-dark-surface-border bg-light-background/50 dark:bg-dark-background/50', selectedIdsProp.includes(question.id ?? -1) && 'bg-light-primary/5 dark:bg-dark-primary/5')}>
        <div className="flex flex-wrap items-start gap-3">
          <input
            type="checkbox"
            checked={selectedIdsProp.includes(question.id ?? -1)}
            onChange={() => onToggleSelect(question.id!)}
            className="mt-1 h-4 w-4 rounded border-light-surface-border dark:border-dark-surface-border text-light-primary dark:text-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
          />
          
          <div className="flex items-center gap-2">
            <span className={clsx('badge font-mono', TYPE_COLORS[question.type])}>
              {TYPE_LABELS[question.type]}
            </span>
            {question.status === 'pending_review' && (
              <span className={clsx('badge', STATUS_COLORS.pending_review)}>
                <Flag className="w-3 h-3 mr-1" />
                Pendiente
              </span>
            )}
            {question.caseStudyId && (
              <span className="badge badge-info">
                Caso #{question.caseStudyOrder}
              </span>
            )}
          </div>
          
          <div className="flex-1 min-w-0 text-sm text-light-text-secondary dark:text-dark-text-secondary">
            {question.blockId && (
              <span className="badge badge-info mr-2">
                {blocksData.find(b => b.id === question.blockId)?.name}
              </span>
            )}
            <span className="font-mono">#{question.number}</span>
            {question.pdfSourceId && (
              <span className="ml-2">· PDF #{question.pdfSourceId}</span>
            )}
          </div>
          
          <div className="flex items-center gap-1">
            <span className={clsx('text-xs font-mono px-2 py-0.5 rounded', 
              question.timesWrong > question.timesCorrect 
                ? 'bg-light-error-bg dark:bg-dark-error-bg text-light-error dark:text-dark-error'
                : 'bg-light-success-bg dark:bg-dark-success-bg text-light-success dark:text-dark-success'
            )}>
              ✓{question.timesCorrect} ✗{question.timesWrong}
            </span>
            {editingId === question.id ? (
              <>
                <Button variant="ghost" size="sm" onClick={() => onSaveEdit(question.id!)} className="gap-1">
                  <Check className="w-3.5 h-3.5" />
                  Guardar
                </Button>
                <Button variant="ghost" size="sm" onClick={onCancelEdit}>
                  <X className="w-3.5 h-3.5" />
                </Button>
              </>
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={() => onStartEdit(question)}>
                  <Edit className="w-3.5 h-3.5" />
                </Button>
                <Button variant="ghost" size="sm" onClick={() => onDelete(question.id!)} className="text-light-error dark:text-dark-error hover:bg-light-error-bg dark:hover:bg-dark-error-bg">
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="p-4">
        <QuestionOptions
          question={question}
          editingId={editingId}
          editData={editData}
          setEditData={setEditData as (data: Partial<Question> | ((prev: Partial<Question>) => Partial<Question>)) => void}
          renderQuickAssignButtons={renderQuickAssignButtons}
        />
      </div>
    </motion.div>
  )
}

function QuestionList({ 
  filteredQuestions, 
  blocks, 
  selectedIds, 
  editingId, 
  editData, 
  setEditData,
  onToggleSelect,
  onStartEdit,
  onSaveEdit,
  onCancelEdit,
  onDelete,
  renderQuickAssignButtons,
}: {
  filteredQuestions: Question[]
  blocks: Block[]
  selectedIds: number[]
  editingId: number | null
  editData: Partial<Question>
  setEditData: (data: Partial<Question> | ((prev: Partial<Question>) => Partial<Question>)) => void
  onToggleSelect: (id: number) => void
  onStartEdit: (q: Question) => void
  onSaveEdit: (id: number) => void
  onCancelEdit: () => void
  onDelete: (id: number) => void
  renderQuickAssignButtons: (q: Question) => React.ReactNode | null
}) {
  return (
    <div className="space-y-3">
      {filteredQuestions.map((question, index) => (
        <QuestionCard
          key={question.id}
          question={question}
          index={index}
          blocks={blocks}
          selectedIds={selectedIds}
          editingId={editingId}
          editData={editData}
          setEditData={setEditData as (data: Partial<Question> | ((prev: Partial<Question>) => Partial<Question>)) => void}
          onToggleSelect={onToggleSelect}
          onStartEdit={onStartEdit}
          onSaveEdit={onSaveEdit}
          onCancelEdit={onCancelEdit}
          onDelete={onDelete}
          renderQuickAssignButtons={renderQuickAssignButtons}
        />
      ))}
    </div>
  )
}

function FilterToolbar({ 
  searchQuery, setSearchQuery, 
  selectedBlockIds, setSelectedBlockIds, blocks,
  selectedType, setSelectedType,
  selectedStatus, setSelectedStatus,
  filterMode, setFilterMode,
  showFilters, setShowFilters,
  hasActiveFilters,
  clearFilters,
  allQuestions, wrongQuestions, pendingQuestions,
}: {
  searchQuery: string
  setSearchQuery: (q: string) => void
  selectedBlockIds: number[]
  setSelectedBlockIds: (ids: number[]) => void
  blocks: Block[]
  selectedType: 'all' | 'normal' | 'case_study'
  setSelectedType: (t: 'all' | 'normal' | 'case_study') => void
  selectedStatus: 'all' | 'resolved' | 'pending_review'
  setSelectedStatus: (s: 'all' | 'resolved' | 'pending_review') => void
  filterMode: 'all' | 'wrong' | 'pending'
  setFilterMode: (m: 'all' | 'wrong' | 'pending') => void
  showFilters: boolean
  setShowFilters: (s: boolean) => void
  hasActiveFilters: boolean
  clearFilters: () => void
  allQuestions: Question[]
  wrongQuestions: Question[]
  pendingQuestions: Question[]
}) {
  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex flex-wrap gap-2"
      >
        <Button
          variant={filterMode === 'all' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setFilterMode('all')}
          className="gap-2"
        >
          <CrestIcon className="w-3.5 h-3.5" />
          Todas ({allQuestions.length})
        </Button>
        <Button
          variant={filterMode === 'wrong' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setFilterMode('wrong')}
          className="gap-2"
        >
          <X className="w-3.5 h-3.5" />
          Más falladas ({wrongQuestions.length})
        </Button>
        <Button
          variant={filterMode === 'pending' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setFilterMode('pending')}
          className="gap-2"
        >
          <Flag className="w-3.5 h-3.5" />
          Pendientes ({pendingQuestions.length})
        </Button>
      </motion.div>

      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="card p-4 space-y-4"
          >
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1 min-w-[200px]">
                <label className="label">Buscar</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-light-text-secondary dark:text-dark-text-secondary" />
                  <Input
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Buscar en enunciado u opciones..."
                    className="pl-10"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-light-text-secondary dark:text-dark-text-secondary"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
              
              <div className="flex-1 min-w-[180px]">
                <label className="label">Bloques</label>
                <Select
                  value={selectedBlockIds.join(',')}
                  onChange={e => setSelectedBlockIds(e.target.value ? e.target.value.split(',').map(Number) : [])}
                  options={[
                    { value: '', label: 'Todos los bloques' },
                    ...blocks.map(b => ({ value: b.id!.toString(), label: b.name })),
                  ]}
                  placeholder="Seleccionar bloques"
                  multiple
                />
              </div>
              
              <div className="min-w-[160px]">
                <label className="label">Tipo</label>
                <Select
                  value={selectedType}
                  onChange={e => setSelectedType(e.target.value as 'all' | 'normal' | 'case_study')}
                  options={[
                    { value: 'all', label: 'Todos los tipos' },
                    { value: 'normal', label: 'Test Normal' },
                    { value: 'case_study', label: 'Caso Práctico' },
                  ]}
                />
              </div>
              
              <div className="min-w-[160px]">
                <label className="label">Estado</label>
                <Select
                  value={selectedStatus}
                  onChange={e => setSelectedStatus(e.target.value as 'all' | 'resolved' | 'pending_review')}
                  options={[
                    { value: 'all', label: 'Todos los estados' },
                    { value: 'resolved', label: 'Resueltas' },
                    { value: 'pending_review', label: 'Pendientes revisión' },
                  ]}
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

function BulkActionsBar({ 
  selectedIds, 
  filteredQuestions, 
  onToggleSelectAll,
  onToggleSelectId,
  onBulkMarkResolved,
  onBulkDelete,
  onClearSelection,
  canBulkMarkResolved,
}: {
  selectedIds: number[]
  filteredQuestions: Question[]
  onToggleSelectAll: () => void
  onToggleSelectId: (id: number) => void
  onBulkMarkResolved: () => void
  onBulkDelete: () => void
  onClearSelection: () => void
  canBulkMarkResolved: boolean
}) {
  if (selectedIds.length === 0) return null
  
  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -10, height: 0 }}
        animate={{ opacity: 1, y: 0, height: 'auto' }}
        exit={{ opacity: 0, y: -10, height: 0 }}
        className="card p-3 bg-light-accent/5 dark:bg-dark-accent/5 border-light-accent/20 dark:border-dark-accent/20"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={selectedIds.length === filteredQuestions.length}
              onChange={onToggleSelectAll}
              className="h-4 w-4 rounded border-light-surface-border dark:border-dark-surface-border text-light-primary dark:text-dark-primary"
            />
            <span className="font-medium text-light-text dark:text-dark-text">
              {selectedIds.length} de {filteredQuestions.length} seleccionadas
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button 
              variant="primary" 
              size="sm" 
              onClick={onBulkMarkResolved}
              disabled={!canBulkMarkResolved}
              className="gap-1"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Marcar como resueltas
            </Button>
            <Button variant="ghost" size="sm" onClick={onBulkDelete} className="text-light-error dark:text-dark-error gap-1">
              <Trash2 className="w-3.5 h-3.5" />
              Eliminar
            </Button>
            <Button variant="ghost" size="sm" onClick={onClearSelection}>
              <X className="w-3.5 h-3.5" />
              Cancelar
            </Button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  )
}

function EmptyState({ hasActiveFilters, clearFilters }: { hasActiveFilters: boolean; clearFilters: () => void }) {
  return (
    <Card className="p-12 text-center">
      <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-light-surface-border/50 dark:bg-dark-surface-border/50 flex items-center justify-center">
        <Search className="w-8 h-8 text-light-text-secondary/30 dark:text-dark-text-secondary/30" />
      </div>
      <h3 className="text-lg font-medium text-light-text dark:text-dark-text mb-1">
        No hay preguntas que coincidan
      </h3>
      <p className="text-light-text-secondary dark:text-dark-text-secondary">
        {hasActiveFilters ? 'Intenta ajustar los filtros o limpiarlos' : 'Importa PDFs para empezar a practicar'}
      </p>
      {hasActiveFilters && (
        <Button variant="outline" className="mt-4" onClick={clearFilters}>
          <X className="w-4 h-4 mr-1" />
          Limpiar filtros
        </Button>
      )}
    </Card>
  )
}

function LoadingState() {
  return (
    <div className="flex items-center gap-2 text-sm text-light-text-secondary dark:text-dark-text-secondary">
      <svg className="animate-spin w-4 h-4 text-light-primary dark:text-dark-primary" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
      </svg>
      Cargando...
    </div>
  )
}

function ResultsSection({ 
  filteredQuestions, 
  blocks, 
  selectedIds, 
  editingId, 
  editData, 
  setEditData,
  onToggleSelect,
  onStartEdit,
  onSaveEdit,
  onCancelEdit,
  onDelete,
  renderQuickAssignButtons,
  hasActiveFilters,
  clearFilters,
  allLoading, wrongLoading, pendingLoading,
}: {
  filteredQuestions: Question[]
  blocks: Block[]
  selectedIds: number[]
  editingId: number | null
  editData: Partial<Question>
  setEditData: (data: Partial<Question> | ((prev: Partial<Question>) => Partial<Question>)) => void
  onToggleSelect: (id: number) => void
  onStartEdit: (q: Question) => void
  onSaveEdit: (id: number) => void
  onCancelEdit: () => void
  onDelete: (id: number) => void
  renderQuickAssignButtons: (q: Question) => React.ReactNode | null
  hasActiveFilters: boolean
  clearFilters: () => void
  allLoading: boolean
  wrongLoading: boolean
  pendingLoading: boolean
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2 }}
    >
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-semibold text-light-text dark:text-dark-text">
          {filteredQuestions.length} pregunta{filteredQuestions.length !== 1 ? 's' : ''} encontrada{filteredQuestions.length !== 1 ? 's' : ''}
        </h2>
        {(allLoading || wrongLoading || pendingLoading) && <LoadingState />}
      </div>

      {filteredQuestions.length === 0 ? (
        <EmptyState hasActiveFilters={hasActiveFilters} clearFilters={clearFilters} />
      ) : (
        <QuestionList
          filteredQuestions={filteredQuestions}
          blocks={blocks}
          selectedIds={selectedIds}
          editingId={editingId}
          editData={editData}
          setEditData={setEditData}
          onToggleSelect={onToggleSelect}
          onStartEdit={onStartEdit}
          onSaveEdit={onSaveEdit}
          onCancelEdit={onCancelEdit}
          onDelete={onDelete}
          renderQuickAssignButtons={renderQuickAssignButtons}
        />
      )}
    </motion.div>
  )
}

function BancoPageContent() {
  const searchParams = useSearchParams()
  const { blocks, loading: blocksLoading } = useBlocks()
  const { questions: allQuestions, loading: allLoading, refresh: refreshAll } = useQuestions()
  const { questions: wrongQuestions, loading: wrongLoading, refresh: refreshWrong } = useWrongQuestions()
  const { questions: pendingQuestions, loading: pendingLoading, refresh: refreshPending } = usePendingReview()
  
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedBlockIds, setSelectedBlockIds] = useState<number[]>([])
  const [selectedType, setSelectedType] = useState<'all' | 'normal' | 'case_study'>('all')
  const [selectedStatus, setSelectedStatus] = useState<'all' | 'resolved' | 'pending_review'>('all')
  const [filterMode, setFilterMode] = useState<'all' | 'wrong' | 'pending'>('all')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editData, setEditData] = useState<Partial<Question>>({}) as [
    Partial<Question>,
    (value: Partial<Question> | ((prev: Partial<Question>) => Partial<Question>)) => void
  ]
  const [showFilters, setShowFilters] = useState(false)
  const [selectedIds, setSelectedIds] = useState<number[]>([])

  useEffect(() => {
    const estado = searchParams.get('estado')
    if (estado === 'pending_review') {
      setFilterMode('pending')
      setSelectedStatus('pending_review')
    }
  }, [searchParams])

  const baseQuestions = useMemo(() => {
    if (filterMode === 'wrong') return wrongQuestions
    if (filterMode === 'pending') return pendingQuestions
    return allQuestions
  }, [filterMode, allQuestions, wrongQuestions, pendingQuestions])

  const filteredQuestions = useMemo(() => {
    return baseQuestions.filter(q => {
      if (searchQuery) {
        const lowerQuery = searchQuery.toLowerCase()
        const matchesText = q.text.toLowerCase().includes(lowerQuery)
        const matchesOptions = q.options.some(opt => opt.toLowerCase().includes(lowerQuery))
        if (!matchesText && !matchesOptions) return false
      }
      if (selectedBlockIds.length > 0) {
        if (!q.blockId || !selectedBlockIds.includes(q.blockId)) return false
      }
      if (selectedType !== 'all' && q.type !== selectedType) return false
      if (selectedStatus !== 'all' && q.status !== selectedStatus) return false
      return true
    })
  }, [baseQuestions, searchQuery, selectedBlockIds, selectedType, selectedStatus])

  const toggleBlock = (blockId: number) => {
    setSelectedBlockIds(prev => 
      prev.includes(blockId) 
        ? prev.filter(id => id !== blockId)
        : [...prev, blockId]
    )
  }

  const clearFilters = () => {
    setSearchQuery('')
    setSelectedBlockIds([])
    setSelectedType('all')
    setSelectedStatus('all')
    setFilterMode('all')
  }

  const hasActiveFilters = !!(searchQuery || selectedBlockIds.length > 0 || selectedType !== 'all' || selectedStatus !== 'all' || filterMode !== 'all')

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredQuestions.length) {
      setSelectedIds([])
    } else {
      setSelectedIds(filteredQuestions.map(q => q.id!))
    }
  }

  const toggleSelectId = (id: number) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    )
  }

  const clearSelection = () => {
    setSelectedIds([])
  }

  const quickAssignCorrect = async (question: Question, correctIndex: number) => {
    await updateQuestion(question.id!, { 
      correctIndex, 
      status: 'resolved' 
    })
    refreshAll()
  }

  const bulkMarkResolved = async () => {
    if (selectedIds.length === 0) return
    for (const id of selectedIds) {
      const question = filteredQuestions.find(q => q.id === id)
      if (question && question.correctIndex !== null) {
        await updateQuestion(id, { status: 'resolved' })
      }
    }
    refreshAll()
    clearSelection()
  }

  const bulkDelete = async () => {
    if (selectedIds.length === 0) return
    if (!confirm(`¿Eliminar ${selectedIds.length} preguntas permanentemente?`)) return
    for (const id of selectedIds) {
      await deleteQuestion(id)
    }
    refreshAll()
    clearSelection()
  }

  const canBulkMarkResolved = selectedIds.length > 0 && 
    filteredQuestions.some(q => selectedIds.includes(q.id!) && q.correctIndex !== null)

  const renderQuickAssignButtons = (question: Question) => {
    if (question.status !== 'pending_review' || question.correctIndex !== null) return null
    
    return (
      <div className="flex flex-wrap gap-1 mt-2 pt-2 border-t border-light-surface-border dark:border-dark-surface-border">
        <span className="text-xs text-light-text-secondary dark:text-dark-text-secondary w-full">Asignar respuesta:</span>
        {question.options.map((_, i) => (
          <Button
            key={i}
            variant="outline"
            size="sm"
            className="gap-1 px-2 py-1"
            onClick={() => quickAssignCorrect(question, i)}
          >
            {OPTION_LETTERS[i]}
          </Button>
        ))}
      </div>
    )
  }

  const startEdit = (question: Question) => {
    setEditingId(question.id!)
    setEditData({
      text: question.text,
      options: [...question.options],
      correctIndex: question.correctIndex,
      status: question.status,
    })
  }

  const saveEdit = async (id: number) => {
    await updateQuestion(id, editData)
    setEditingId(null)
    setEditData({})
    refreshAll()
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditData({})
  }

  const handleDelete = async (id: number) => {
    if (confirm('¿Eliminar esta pregunta permanentemente?')) {
      await deleteQuestion(id)
      refreshAll()
    }
  }

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' })
  }

  return (
    <MainLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div>
            <h1 className="text-2xl font-display font-bold text-light-text dark:text-dark-text">
              Banco de Preguntas
            </h1>
            <p className="text-light-text-secondary dark:text-dark-text-secondary mt-1">
              Busca, filtra y edita tus preguntas y casos prácticos
            </p>
          </div>
          
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setShowFilters(!showFilters)}>
              <Filter className="w-4 h-4 mr-2" />
              Filtros {hasActiveFilters && <span className="ml-1 px-1.5 py-0.5 text-xs bg-light-primary/10 dark:bg-dark-primary/10 text-light-primary dark:text-dark-primary rounded">{[searchQuery, selectedBlockIds.length, selectedType !== 'all', selectedStatus !== 'all', filterMode !== 'all'].filter(Boolean).length}</span>}
            </Button>
            {hasActiveFilters && (
              <Button variant="ghost" onClick={clearFilters}>
                <X className="w-4 h-4 mr-1" />
                Limpiar
              </Button>
            )}
          </div>
        </motion.div>

        <FilterToolbar
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          selectedBlockIds={selectedBlockIds}
          setSelectedBlockIds={setSelectedBlockIds}
          blocks={blocks}
          selectedType={selectedType}
          setSelectedType={setSelectedType}
          selectedStatus={selectedStatus}
          setSelectedStatus={setSelectedStatus}
          filterMode={filterMode}
          setFilterMode={setFilterMode}
          showFilters={showFilters}
          setShowFilters={setShowFilters}
          hasActiveFilters={hasActiveFilters}
          clearFilters={clearFilters}
          allQuestions={allQuestions}
          wrongQuestions={wrongQuestions}
          pendingQuestions={pendingQuestions}
        />

        <BulkActionsBar
          selectedIds={selectedIds}
          filteredQuestions={filteredQuestions}
          onToggleSelectAll={toggleSelectAll}
          onToggleSelectId={toggleSelectId}
          onBulkMarkResolved={bulkMarkResolved}
          onBulkDelete={bulkDelete}
          onClearSelection={clearSelection}
          canBulkMarkResolved={canBulkMarkResolved}
        />

        <ResultsSection
          filteredQuestions={filteredQuestions}
          blocks={blocks}
          selectedIds={selectedIds}
          editingId={editingId}
          editData={editData}
          setEditData={setEditData}
          onToggleSelect={toggleSelectId}
          onStartEdit={startEdit}
          onSaveEdit={saveEdit}
          onCancelEdit={cancelEdit}
          onDelete={handleDelete}
          renderQuickAssignButtons={renderQuickAssignButtons}
          hasActiveFilters={hasActiveFilters}
          clearFilters={clearFilters}
          allLoading={allLoading}
          wrongLoading={wrongLoading}
          pendingLoading={pendingLoading}
        />
      </div>
    </MainLayout>
  )
}

export default function BancoPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-center text-light-text-secondary dark:text-dark-text-secondary">
          Cargando…
        </div>
      }
    >
      <BancoPageContent />
    </Suspense>
  )
}