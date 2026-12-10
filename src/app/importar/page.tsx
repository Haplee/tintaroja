'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import { 
  Upload, FileText, Loader2, CheckCircle, AlertCircle, X, 
  Plus, FolderPlus, Eye, Trash2, Settings, Download, 
  RefreshCw, BarChart2, AlertTriangle, Check, Link,
  Building, Scale, Landmark, BookOpen, FileText as FileTextIcon,
  Globe, Shield, Award, GraduationCap, FolderOpen
} from 'lucide-react'
import { motion, AnimatePresence } from 'motion/react'
import { clsx } from 'clsx'
import { MainLayout } from '@/components/layout/MainLayout'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { useBlocks, usePDFSources } from '@/hooks/useData'
import { extractQuestionsFromPDF, generateFileHash, type PDFExtractionResult } from '@/lib/pdf-extractor'
import { bulkAddQuestions, bulkAddCaseStudies, addPDFSource, getPDFSourceByHash, db, getAllQuestionsForDeduplication, deletePDFSource } from '@/lib/db'
import type { Block, ImportConfig, PDFSource, Question } from '@/types'
import { BLOCK_COLORS, BLOCK_ICONS } from '@/types'

const FILE_TYPE_LABELS = {
  normal: 'Test Normal',
  case_study: 'Caso Práctico',
} as const

const FILE_TYPE_ICONS = {
  normal: FileText,
  case_study: Settings,
} as const

const FILE_TYPE_COLORS = {
  normal: 'text-light-primary dark:text-dark-primary bg-light-primary/10 dark:bg-dark-primary/10',
  case_study: 'text-light-accent dark:text-dark-accent bg-light-accent/10 dark:bg-dark-accent/10',
} as const

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Building,
  Scale,
  Landmark,
  BookOpen,
  FileText: FileTextIcon,
  Globe,
  Shield,
  Award,
  GraduationCap,
  FolderOpen,
}

interface FileUploadState {
  file: File
  id: string
  progress: number
  status: 'pending' | 'processing' | 'completed' | 'error' | 'duplicate' | 'skipped'
  result?: PDFExtractionResult
  error?: string
  config: ImportConfig
}

interface MinimalQuestion {
  text: string
  options: string[]
  optionColors: any[]
  correctIndex: number | null
  status: 'resolved' | 'pending_review'
  type: Question['type']
}

function formatFileSize(bytes: number): string {
  const mb = bytes / 1024 / 1024
  return mb < 1 ? `${(bytes / 1024).toFixed(0)} KB` : `${mb.toFixed(1)} MB`
}

function DropZone({ 
  isDragActive, 
  getRootProps, 
  getInputProps, 
  files, 
  isProcessing 
}: { 
  isDragActive: boolean
  getRootProps: () => React.HTMLAttributes<HTMLDivElement>
  getInputProps: () => React.HTMLAttributes<HTMLInputElement>
  files: FileUploadState[]
  isProcessing: boolean
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2 }}
    >
      <div
        {...getRootProps()}
        className={clsx(
          'relative rounded-2xl border-2 border-dashed p-8 sm:p-12 text-center transition-all',
          'bg-light-surface dark:bg-dark-surface',
          isDragActive 
            ? 'border-light-primary dark:border-dark-primary bg-light-primary/5 dark:bg-dark-primary/5' 
            : 'border-light-surface-border dark:border-dark-surface-border hover:border-light-primary/50 dark:hover:border-dark-primary/50'
        )}
      >
        <input {...getInputProps()} />
        <div className={clsx('mx-auto mb-4 w-16 h-16 rounded-2xl flex items-center justify-center', isDragActive ? 'bg-light-primary/10 dark:bg-dark-primary/10' : 'bg-light-surface-border/50 dark:bg-dark-surface-border/50')}>
          <Upload className={clsx('w-8 h-8', isDragActive ? 'text-light-primary dark:text-dark-primary' : 'text-light-text-secondary dark:text-dark-text-secondary')} />
        </div>
        <p className={clsx('text-lg font-medium', isDragActive ? 'text-light-primary dark:text-dark-primary' : 'text-light-text dark:text-dark-text')}>
          {isDragActive ? 'Suelta los PDFs aquí' : 'Arrastra y suelta PDFs aquí, o haz clic para seleccionar'}
        </p>
        <p className="text-light-text-secondary dark:text-dark-text-secondary mt-1">
          Soporta múltiples archivos · Detección automática de rojo · Limpieza headers/footers CEAPRO · Deduplicación por hash y contenido
        </p>
        {files.filter(f => f.status === 'pending').length > 0 && (
          <p className="text-sm text-light-accent dark:text-dark-accent mt-2">
            {files.filter(f => f.status === 'pending').length} archivo{files.filter(f => f.status === 'pending').length !== 1 ? 's' : ''} listo{files.filter(f => f.status === 'pending').length !== 1 ? 's' : ''} para procesar
          </p>
        )}
      </div>
    </motion.div>
  )
}

function FileItem({ 
  fileState, 
  index, 
  blocks, 
  removeFile, 
  retryFile,
  formatFileSize 
}: { 
  fileState: FileUploadState
  index: number
  blocks: Block[]
  removeFile: (id: string) => void
  retryFile: (id: string) => void
  formatFileSize: (bytes: number) => string
}) {
  return (
    <motion.div
      key={fileState.id}
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className={clsx(
        'card p-4 flex flex-col sm:flex-row sm:items-center gap-4',
        fileState.status === 'error' && 'border-light-error/30 dark:border-dark-error/30',
        fileState.status === 'duplicate' && 'border-light-accent/30 dark:border-dark-accent/30 opacity-70'
      )}
    >
      <div className={clsx('flex items-center gap-3 min-w-0 flex-1', fileState.status === 'processing' && 'animate-pulse')}>
        <div className={clsx('w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0', FILE_TYPE_COLORS[fileState.config.type])}>
          {fileState.config.type === 'normal' ? (
            <FileText className="w-6 h-6" />
          ) : (
            <Settings className="w-6 h-6" />
          )}
        </div>
        <div className="min-w-0">
          <p className="font-medium text-light-text dark:text-dark-text truncate">{fileState.file.name}</p>
          <div className="flex flex-wrap gap-2 mt-1 text-xs text-light-text-secondary dark:text-dark-text-secondary">
            <span className={clsx('badge', FILE_TYPE_COLORS[fileState.config.type])}>
              {FILE_TYPE_LABELS[fileState.config.type]}
            </span>
            {fileState.config.blockId && (
              <span className="badge badge-info">
                {blocks.find(b => b.id === fileState.config.blockId)?.name}
              </span>
            )}
            <span className="badge badge-info">{formatFileSize(fileState.file.size)}</span>
          </div>
          {fileState.status === 'processing' && (
            <div className="mt-2 h-2 bg-light-surface-border dark:bg-dark-surface-border rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-light-primary dark:bg-dark-primary rounded-full"
                animate={{ width: `${fileState.progress}%` }}
                transition={{ duration: 0.3 }}
              />
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:flex-shrink-0">
        {fileState.status === 'completed' && (
          <>
            <div className="flex items-center gap-2 text-sm text-light-success dark:text-dark-success">
              <CheckCircle className="w-4 h-4" />
              <span>
                {fileState.result?.questions.length || 0} preg.
                {fileState.result?.caseStudies.length && (
                  <> · {fileState.result!.caseStudies.length} casos</>
                )}
                {fileState.result?.duplicates && (
                  <> · {fileState.result.duplicates} dup.</>
                )}
                {fileState.result?.pendingReview && (
                  <> · <span className="text-light-accent dark:text-dark-accent">{fileState.result.pendingReview} pend.</span></>
                )}
              </span>
            </div>
            <Button variant="ghost" size="sm" onClick={() => removeFile(fileState.id)}>
              <X className="w-4 h-4" />
            </Button>
          </>
        )}
        {fileState.status === 'duplicate' && (
          <>
            <div className="flex items-center gap-2 text-sm text-light-accent dark:text-dark-accent max-w-xs">
              <AlertCircle className="w-4 h-4" />
              <span className="truncate">{fileState.error}</span>
            </div>
            <Button variant="ghost" size="sm" onClick={() => removeFile(fileState.id)}>
              <X className="w-4 h-4" />
            </Button>
          </>
        )}
        {fileState.status === 'error' && (
          <>
            <div className="flex items-center gap-2 text-sm text-light-error dark:text-dark-error max-w-xs">
              <AlertCircle className="w-4 h-4" />
              <span className="truncate">{fileState.error}</span>
            </div>
            <Button variant="ghost" size="sm" onClick={() => retryFile(fileState.id)}>
              <RefreshCw className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={() => removeFile(fileState.id)}>
              <X className="w-4 h-4" />
            </Button>
          </>
        )}
        {fileState.status === 'pending' && (
          <>
            <span className="text-xs text-light-text-secondary dark:text-dark-text-secondary px-2 py-1 bg-light-surface-border/50 dark:bg-dark-surface-border/50 rounded">
              Pendiente
            </span>
            <Button variant="ghost" size="sm" onClick={() => removeFile(fileState.id)}>
              <X className="w-4 h-4" />
            </Button>
          </>
        )}
      </div>
    </motion.div>
  )
}

function SummaryCard({ summary }: { summary: { totalQuestions: number; totalCaseStudies: number; totalDuplicates: number; totalPendingReview: number; totalErrors: number } }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="card p-4 bg-light-primary/5 dark:bg-dark-primary/5 border-light-primary/20 dark:border-dark-primary/20"
    >
      <h4 className="font-semibold text-light-primary dark:text-dark-primary mb-3 flex items-center gap-2">
        <BarChart2 className="w-5 h-5" />
        Resumen de importación
      </h4>
      <div className="grid sm:grid-cols-5 gap-4 text-center">
        <div>
          <div className="text-2xl font-display font-bold text-light-text dark:text-dark-text">{summary.totalQuestions}</div>
          <div className="text-xs text-light-text-secondary dark:text-dark-text-secondary">Preguntas nuevas</div>
        </div>
        <div>
          <div className="text-2xl font-display font-bold text-light-accent dark:text-dark-accent">{summary.totalCaseStudies}</div>
          <div className="text-xs text-light-text-secondary dark:text-dark-text-secondary">Casos prácticos</div>
        </div>
        <div>
          <div className="text-2xl font-display font-bold text-light-accent dark:text-dark-accent">{summary.totalDuplicates}</div>
          <div className="text-xs text-light-text-secondary dark:text-dark-text-secondary">Duplicados omitidos</div>
        </div>
        <div>
          <div className="text-2xl font-display font-bold text-light-error dark:text-dark-error">{summary.totalPendingReview}</div>
          <div className="text-xs text-light-text-secondary dark:text-dark-text-secondary">Pendientes revisión</div>
        </div>
        <div>
          <div className="text-2xl font-display font-bold text-light-error dark:text-dark-error">{summary.totalErrors}</div>
          <div className="text-xs text-light-text-secondary dark:text-dark-text-secondary">Errores</div>
        </div>
      </div>
      {summary.totalPendingReview > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-3 p-3 bg-light-accent/10 dark:bg-dark-accent/10 rounded-xl border border-light-accent/20 dark:border-dark-accent/20"
        >
          <div className="flex items-center justify-between">
            <p className="text-sm text-light-accent dark:text-dark-accent flex items-center gap-1">
              <AlertTriangle className="w-4 h-4" />
              Hay <strong>{summary.totalPendingReview}</strong> pregunta{summary.totalPendingReview !== 1 ? 's' : ''} sin respuesta detectada.
            </p>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => { window.location.href = '/banco?estado=pending_review'; }}
              className="gap-1"
            >
              Ir a revisar
              <Eye className="w-3.5 h-3.5" />
            </Button>
          </div>
        </motion.div>
      )}
    </motion.div>
  )
}

function EmptyState() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="text-center py-16"
    >
      <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-light-surface-border/50 dark:bg-dark-surface-border/50 flex items-center justify-center">
        <FileText className="w-10 h-10 text-light-text-secondary dark:text-dark-text-secondary" />
      </div>
      <h3 className="text-lg font-medium text-light-text dark:text-dark-text mb-1">
        No hay archivos seleccionados
      </h3>
      <p className="text-light-text-secondary dark:text-dark-text-secondary mb-6">
        Arrastra PDFs arriba o haz clic en la zona de subida
      </p>
      <div className="text-xs text-light-text-secondary dark:text-dark-text-secondary max-w-sm mx-auto space-y-1">
        <p>• Se omite automáticamente si el PDF ya fue importado (hash SHA-256)</p>
        <p>• Preguntas sin respuesta en rojo → marcadas como <span className="font-medium text-light-accent dark:text-dark-accent">Pendientes de revisión</span></p>
        <p>• Preguntas repetidas en el mismo PDF o entre semanas → deduplicadas</p>
      </div>
    </motion.div>
  )
}

function HistoryTab({ 
  sources, 
  blocks, 
  activeTab, 
  setActiveTab, 
  deletePDFSource, 
  refreshSources 
}: { 
  sources: PDFSource[]
  blocks: Block[]
  activeTab: 'import' | 'history'
  setActiveTab: (tab: 'import' | 'history') => void
  deletePDFSource: (id: number) => Promise<void>
  refreshSources: () => void
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4"
    >
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-light-text dark:text-dark-text">Historial de importaciones</h3>
        {sources.length > 0 && (
          <span className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
            {sources.length} PDFs importados
          </span>
        )}
      </div>
      {sources.length === 0 ? (
        <div className="card p-12 text-center">
          <FileText className="w-16 h-16 mx-auto mb-4 text-light-text-secondary/30 dark:text-dark-text-secondary/30" />
          <p className="text-light-text-secondary dark:text-dark-text-secondary">No hay PDFs importados aún</p>
        </div>
      ) : (
        <div className="space-y-2">
            {sources.map(source => {
              const SourceIcon = FILE_TYPE_ICONS[source.type]
              return (
                <motion.div
                  key={source.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="card p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={clsx('w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0', FILE_TYPE_COLORS[source.type])}>
                      <SourceIcon className="w-5 h-5" />
                    </div>
                <div className="min-w-0">
                  <p className="font-medium text-light-text dark:text-dark-text truncate">{source.name}</p>
                  <div className="flex flex-wrap gap-2 mt-1 text-xs text-light-text-secondary dark:text-dark-text-secondary">
                    <span className={clsx('badge', FILE_TYPE_COLORS[source.type])}>
                      {FILE_TYPE_LABELS[source.type]}
                    </span>
                    <span className="badge badge-info">{source.totalQuestions} preguntas</span>
                    {source.totalCaseStudies > 0 && (
                      <span className="badge badge-info">{source.totalCaseStudies} casos</span>
                    )}
                    {source.blockId && (
                      <span className="badge badge-info">
                        {blocks.find(b => b.id === source.blockId)?.name}
                      </span>
                    )}
                    <span className="badge badge-info">
                      {new Date(source.importedAt).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
                <Button variant="ghost" size="sm" onClick={() => deletePDFSource(source.id!).then(refreshSources)}>
                  <Trash2 className="w-4 h-4" />
                </Button>
                  </div>
              </motion.div>
            )
          })}
        </div>
      )}
    </motion.div>
  )
}

function SourceItem({ 
  source, 
  blocks, 
  onDelete 
}: { 
  source: PDFSource
  blocks: Block[]
  onDelete: () => void
}) {
  const SourceIcon = FILE_TYPE_ICONS[source.type]
  return (
    <motion.div
      key={source.id}
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      className="card p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className={clsx('w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0', FILE_TYPE_COLORS[source.type])}>
          <SourceIcon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="font-medium text-light-text dark:text-dark-text truncate">{source.name}</p>
          <div className="flex flex-wrap gap-2 mt-1 text-xs text-light-text-secondary dark:text-dark-text-secondary">
            <span className={clsx('badge', FILE_TYPE_COLORS[source.type])}>
              {FILE_TYPE_LABELS[source.type]}
            </span>
            <span className="badge badge-info">{source.totalQuestions} preguntas</span>
            {source.totalCaseStudies > 0 && (
              <span className="badge badge-info">{source.totalCaseStudies} casos</span>
            )}
            {source.blockId && (
              <span className="badge badge-info">
                {blocks.find(b => b.id === source.blockId)?.name}
              </span>
            )}
            <span className="badge badge-info">
              {new Date(source.importedAt).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={onDelete}>
          <Trash2 className="w-4 h-4" />
        </Button>
        </div>
      </motion.div>
    )
  }

function BlockModal({ 
  show, 
  onClose, 
  onCreate, 
  blocks,
  newBlockName, 
  setNewBlockName, 
  newBlockColor, 
  setNewBlockColor, 
  newBlockIcon, 
  setNewBlockIcon 
}: { 
  show: boolean
  onClose: () => void
  onCreate: () => Promise<void>
  blocks: Block[]
  newBlockName: string
  setNewBlockName: (name: string) => void
  newBlockColor: string
  setNewBlockColor: (color: string) => void
  newBlockIcon: string
  setNewBlockIcon: (icon: string) => void
}) {
  if (!show) return null

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <motion.div
          className="card w-full max-w-md p-6"
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          onClick={e => e.stopPropagation()}
        >
          <h3 className="text-lg font-semibold text-light-text dark:text-dark-text mb-4">Nuevo bloque / carpeta</h3>
          
          <div className="space-y-4">
            <div>
              <label className="label">Nombre</label>
              <Input
                value={newBlockName}
                onChange={e => setNewBlockName(e.target.value)}
                placeholder="Ej: Función Pública, Derecho Constitucional..."
                autoFocus
              />
            </div>
            
            <div>
              <label className="label">Color</label>
              <div className="flex flex-wrap gap-2">
                {BLOCK_COLORS.map(color => (
                  <button
                    key={color}
                    onClick={() => setNewBlockColor(color)}
                    className={clsx(
                      'w-8 h-8 rounded-lg border-2 transition-all',
                      newBlockColor === color 
                        ? 'border-white dark:border-gray-900 scale-110 shadow-lg' 
                        : 'border-transparent hover:scale-105'
                    )}
                    style={{ backgroundColor: color }}
                    aria-label={color}
                  />
                ))}
              </div>
            </div>
            
            <div>
              <label className="label">Icono</label>
              <div className="flex flex-wrap gap-2">
                {BLOCK_ICONS.map(iconName => (
                  <button
                    key={iconName}
                    onClick={() => setNewBlockIcon(iconName)}
                    className={clsx(
                      'w-10 h-10 rounded-lg border-2 flex items-center justify-center transition-all',
                      newBlockIcon === iconName
                        ? 'border-light-primary dark:border-dark-primary bg-light-primary/10 dark:bg-dark-primary/10'
                        : 'border-light-surface-border dark:border-dark-surface-border hover:border-light-primary/50 dark:hover:border-dark-primary/50'
                    )}
                  >
                    {(() => {
  const IconComponent = ICON_MAP[iconName]
  return IconComponent ? <IconComponent className={clsx('w-5 h-5', newBlockIcon === iconName ? 'text-light-primary dark:text-dark-primary' : 'text-light-text-secondary dark:text-dark-text-secondary')} /> : null
})()}
                  </button>
                ))}
              </div>
            </div>
          </div>
          
          <div className="flex gap-2 mt-6">
            <Button variant="outline" className="flex-1" onClick={onClose}>
              Cancelar
            </Button>
            <Button 
              className="flex-1" 
              onClick={onCreate}
              disabled={!newBlockName.trim()}
            >
              <FolderPlus className="w-4 h-4 mr-1" />
              Crear
            </Button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}

export default function ImportPage() {
  const { blocks, createBlock, loading: blocksLoading } = useBlocks()
  const { sources, checkDuplicate, refresh: refreshSources } = usePDFSources()
  const [files, setFiles] = useState<FileUploadState[]>([])
  const [activeTab, setActiveTab] = useState<'import' | 'history'>('import')
  const [showBlockModal, setShowBlockModal] = useState(false)
  const [newBlockName, setNewBlockName] = useState('')
  const [newBlockColor, setNewBlockColor] = useState(BLOCK_COLORS[0])
  const [newBlockIcon, setNewBlockIcon] = useState(BLOCK_ICONS[0])
  const [defaultType, setDefaultType] = useState<'normal' | 'case_study'>('normal')
  const [defaultBlockId, setDefaultBlockId] = useState<number | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [globalProgress, setGlobalProgress] = useState(0)
  const [existingQuestionsCache, setExistingQuestionsCache] = useState<MinimalQuestion[]>([])
  const processingIndexRef = useRef(0)
  const abortControllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    const loadExistingQuestions = async () => {
      try {
        const questions = await getAllQuestionsForDeduplication()
        setExistingQuestionsCache(questions)
      } catch (err) {
        console.warn('Could not load existing questions for deduplication:', err)
      }
    }
    loadExistingQuestions()
  }, [])

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const newFiles: FileUploadState[] = acceptedFiles
      .filter(f => f.type === 'application/pdf')
      .map(file => ({
        file,
        id: `${file.name}-${Date.now()}-${Math.random()}`,
        progress: 0,
        status: 'pending' as const,
        config: {
          pdfSourceName: file.name.replace(/\.pdf$/i, ''),
          blockId: defaultBlockId,
          type: defaultType,
        },
      }))
    setFiles(prev => [...prev, ...newFiles])
    setGlobalProgress(0)
  }, [defaultBlockId, defaultType])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
    multiple: true,
    noClick: false,
    noKeyboard: false,
  })

  const processFile = async (fileState: FileUploadState, index: number): Promise<void> => {
    setFiles(prev => prev.map((f, i) => i === index ? { ...f, status: 'processing' as const, progress: 5 } : f))
    
    try {
      const fileHash = await generateFileHash(fileState.file)
      const existing = await checkDuplicate(fileHash)
      
      if (existing) {
        setFiles(prev => prev.map((f, i) => i === index ? { 
          ...f, 
          status: 'duplicate' as const, 
          progress: 100,
          error: `Ya importado como "${existing.name}" (${new Date(existing.importedAt).toLocaleDateString()})`
        } : f))
        return
      }

      setFiles(prev => prev.map((f, i) => i === index ? { ...f, progress: 20 } : f))
      const pdfSourceId = await addPDFSource({
        name: fileState.config.pdfSourceName,
        fileHash,
        totalQuestions: 0,
        totalCaseStudies: 0,
        blockId: fileState.config.blockId,
        type: fileState.config.type,
      })

      setFiles(prev => prev.map((f, i) => i === index ? { ...f, progress: 40 } : f))
      
      const result = await extractQuestionsFromPDF(fileState.file, pdfSourceId, existingQuestionsCache)
      
      setFiles(prev => prev.map((f, i) => i === index ? { ...f, progress: 70, result } : f))

      if (result.questions.length > 0) {
        const questionsWithSource = result.questions.map(q => ({ 
          ...q, 
          pdfSourceId,
          blockId: fileState.config.blockId,
          type: fileState.config.type,
        }))
        await bulkAddQuestions(questionsWithSource)
        
        const minimalQuestions = questionsWithSource.map(q => ({
          text: q.text,
          options: q.options,
          optionColors: (q as any).optionColors || [],
          correctIndex: q.correctIndex,
          status: q.status,
          type: q.type,
        }))
        setExistingQuestionsCache(prev => [...prev, ...minimalQuestions])
      }
      
      if (result.caseStudies.length > 0) {
        const caseStudiesWithSource = result.caseStudies.map(c => ({ 
          ...c, 
          pdfSourceId,
          blockId: fileState.config.blockId,
        }))
        await bulkAddCaseStudies(caseStudiesWithSource)
      }

      await db.pdfSources.update(pdfSourceId, {
        totalQuestions: result.questions.length,
        totalCaseStudies: result.caseStudies.length,
      })

      await refreshSources()

      setFiles(prev => prev.map((f, i) => i === index ? { 
        ...f, 
        status: 'completed' as const, 
        progress: 100 
      } : f))
    } catch (err) {
      setFiles(prev => prev.map((f, i) => i === index ? { 
        ...f, 
        status: 'error' as const, 
        progress: 100,
        error: (err as Error).message 
      } : f))
    }
  }

  const processAllFiles = async () => {
    const pendingFiles = files.filter(f => f.status === 'pending')
    if (pendingFiles.length === 0) return
    
    setIsProcessing(true)
    abortControllerRef.current = new AbortController()
    processingIndexRef.current = 0
    
    const totalPending = pendingFiles.length
    let processed = 0
    
    for (let i = 0; i < files.length; i++) {
      if (abortControllerRef.current?.signal.aborted) break
      if (files[i].status === 'pending') {
        await processFile(files[i], i)
        processed++
        setGlobalProgress(Math.round((processed / totalPending) * 100))
        processingIndexRef.current = i + 1
      }
    }
    
    setIsProcessing(false)
    setGlobalProgress(100)
  }

  const cancelProcessing = () => {
    abortControllerRef.current?.abort()
    setIsProcessing(false)
  }

  const removeFile = (id: string) => {
    setFiles(prev => prev.filter(f => f.id !== id))
  }

  const clearCompleted = () => {
    setFiles(prev => prev.filter(f => f.status !== 'completed' && f.status !== 'duplicate'))
    setGlobalProgress(0)
  }

  const retryFile = (id: string) => {
    setFiles(prev => prev.map(f => f.id === id ? { ...f, status: 'pending' as const, progress: 0, error: undefined } : f))
  }

  const getSummary = () => {
    const completed = files.filter(f => f.status === 'completed')
    const totalQuestions = completed.reduce((sum, f) => sum + (f.result?.questions.length || 0), 0)
    const totalCaseStudies = completed.reduce((sum, f) => sum + (f.result?.caseStudies.length || 0), 0)
    const totalDuplicates = completed.reduce((sum, f) => sum + (f.result?.duplicates || 0), 0)
    const totalPendingReview = completed.reduce((sum, f) => sum + (f.result?.pendingReview || 0), 0)
    const totalErrors = files.filter(f => f.status === 'error').length
    return { totalQuestions, totalCaseStudies, totalDuplicates, totalPendingReview, totalErrors }
  }

  const summary = getSummary()

  const handleCreateBlock = async () => {
    if (!newBlockName.trim()) return
    await createBlock({
      name: newBlockName.trim(),
      color: newBlockColor,
      icon: newBlockIcon,
      order: blocks.length,
    })
    setShowBlockModal(false)
    setNewBlockName('')
  }

  return (
    <MainLayout>
      <div className="space-y-6 max-w-5xl mx-auto">
        {/* Header */}
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div>
            <h1 className="text-2xl font-display font-bold text-light-text dark:text-dark-text">
              Importar PDFs
            </h1>
            <p className="text-light-text-secondary dark:text-dark-text-secondary mt-1">
              Arrastra y suelta tus PDFs de la academia. Se detectarán preguntas y casos prácticos automáticamente.
            </p>
          </div>
          
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setActiveTab('history')}>
              <Download className="w-4 h-4 mr-2" />
              Historial
            </Button>
          </div>
        </motion.div>

        {/* Default Config */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="card p-4"
        >
          <h3 className="font-semibold text-light-text dark:text-dark-text mb-4 flex items-center gap-2">
            <Settings className="w-5 h-5 text-light-text-secondary dark:text-dark-text-secondary" />
            Configuración por defecto para el lote
          </h3>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="label">Bloque / Carpeta</label>
              <Select
                value={defaultBlockId?.toString() || ''}
                onChange={(e) => setDefaultBlockId(e.target.value ? parseInt(e.target.value) : null)}
                options={[
                  { value: '', label: '— Sin bloque (General) —' },
                  ...blocks.map(b => ({ value: b.id!.toString(), label: b.name }))
                ]}
                placeholder="Seleccionar bloque"
              />
              <button
                type="button"
                onClick={() => setShowBlockModal(true)}
                className="mt-2 text-sm text-light-primary dark:text-dark-primary hover:underline flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Nuevo bloque
              </button>
            </div>
            
            <div>
              <label className="label">Tipo de contenido</label>
              <Select
                value={defaultType}
                onChange={(e) => setDefaultType(e.target.value as 'normal' | 'case_study')}
                options={[
                  { value: 'normal', label: 'Test Normal (preguntas sueltas)' },
                  { value: 'case_study', label: 'Caso Práctico (enunciado + preguntas)' },
                ]}
              />
            </div>
            
            <div>
              <label className="label">Deduplicación</label>
              <Select
                value="auto"
                disabled
                options={[
                  { value: 'auto', label: 'Automática (hash + contenido)' },
                ]}
              />
            </div>
          </div>
        </motion.div>

        {/* Global Progress */}
        {(isProcessing || globalProgress > 0) && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="card p-4"
          >
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-medium text-light-text dark:text-dark-text flex items-center gap-2">
                {isProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Procesando lote...
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4 text-light-success dark:text-dark-success" />
                    Procesamiento completado
                  </>
                )}
              </h3>
              {isProcessing && (
                <Button variant="ghost" size="sm" onClick={cancelProcessing} className="text-light-error dark:text-dark-error">
                  <X className="w-3.5 h-3.5 mr-1" />
                  Cancelar
                </Button>
              )}
            </div>
            <div className="h-2 bg-light-surface-border dark:bg-dark-surface-border rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-light-primary dark:bg-dark-primary rounded-full"
                animate={{ width: `${globalProgress}%` }}
                transition={{ duration: 0.5, ease: 'easeOut' }}
              />
            </div>
            <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary mt-1 text-right">
              {globalProgress}%
            </p>
          </motion.div>
        )}

        {/* Drop Zone */}
        <DropZone 
          isDragActive={isDragActive} 
          getRootProps={getRootProps} 
          getInputProps={getInputProps} 
          files={files} 
          isProcessing={isProcessing} 
        />

        {/* Process Button */}
        {files.some(f => f.status === 'pending') && !isProcessing && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex justify-center"
          >
            <Button 
              size="lg"
              onClick={processAllFiles}
              className="gap-2 min-w-[280px]"
            >
              <FileText className="w-5 h-5" />
              Procesar {files.filter(f => f.status === 'pending').length} archivo{files.filter(f => f.status === 'pending').length !== 1 ? 's' : ''}
            </Button>
          </motion.div>
        )}

        {/* Files List */}
        <AnimatePresence>
          {files.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-2">
                <h3 className="font-semibold text-light-text dark:text-dark-text">
                  Archivos ({files.length})
                </h3>
                <div className="flex flex-wrap gap-2">
                  {files.some(f => f.status === 'completed' || f.status === 'duplicate') && (
                    <Button variant="ghost" size="sm" onClick={clearCompleted}>
                      <Trash2 className="w-3.5 h-3.5 mr-1" />
                      Limpiar completados
                    </Button>
                  )}
                </div>
              </div>

              {files.map((fileState, index) => (
                <FileItem
                  key={fileState.id}
                  fileState={fileState}
                  index={index}
                  blocks={blocks}
                  removeFile={removeFile}
                  retryFile={retryFile}
                  formatFileSize={formatFileSize}
                />
              ))}

              {/* Summary */}
              <SummaryCard summary={summary} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Empty State */}
        {files.length === 0 && !isProcessing && (
          <EmptyState />
        )}

        {/* History Tab */}
        <HistoryTab 
          sources={sources} 
          blocks={blocks} 
          activeTab={activeTab} 
          setActiveTab={setActiveTab} 
          deletePDFSource={deletePDFSource} 
          refreshSources={refreshSources} 
        />
      </div>

      {/* New Block Modal */}
      <BlockModal
        show={showBlockModal}
        onClose={() => setShowBlockModal(false)}
        onCreate={handleCreateBlock}
        blocks={blocks}
        newBlockName={newBlockName}
        setNewBlockName={setNewBlockName}
        newBlockColor={newBlockColor}
        setNewBlockColor={setNewBlockColor}
        newBlockIcon={newBlockIcon}
        setNewBlockIcon={setNewBlockIcon}
      />
    </MainLayout>
  )
}