export interface Block {
  id?: number
  name: string
  color: string
  icon?: string
  order: number
  createdAt: string
  updatedAt: string
}

export type QuestionType = 'normal' | 'case_study'

export interface Question {
  id?: number
  pdfSourceId: number
  blockId: number | null
  number: number
  text: string
  options: string[]
  correctIndex: number | null
  status: 'resolved' | 'pending_review'
  type: QuestionType
  // For case study questions
  caseStudyId?: number | null
  caseStudyOrder?: number | null
  timesCorrect: number
  timesWrong: number
  lastAnsweredAt: string | null
  createdAt: string
  updatedAt: string
}

export interface CaseStudy {
  id?: number
  pdfSourceId: number
  blockId: number | null
  title: string
  enunciado: string
  order: number
  questionCount: number
  createdAt: string
  updatedAt: string
}

export interface PDFSource {
  id?: number
  name: string
  fileHash: string
  totalQuestions: number
  totalCaseStudies: number
  blockId: number | null
  type: QuestionType
  importedAt: string
}

export interface TestResult {
  id?: number
  sessionId: string
  mode: 'normal' | 'case_study'
  blockIds: number[]
  score: number
  totalQuestions: number
  correctCount: number
  wrongCount: number
  duration: number // in seconds
  completedAt: string
}

export interface TestSession {
  id?: number
  mode: 'normal' | 'case_study'
  questionIds: number[]
  caseStudyId?: number | null
  currentIndex: number
  answers: (number | null)[]
  startedAt: string
  completedAt: string | null
}

export interface AppSettings {
  theme: 'light' | 'dark' | 'system'
  questionsPerTest: number
  showImmediateFeedback: boolean
  keyboardNavigation: boolean
  autoAdvance: boolean
  soundEnabled: boolean
  hapticsEnabled: boolean
}

// Settings table row in Dexie (key-value store)
export interface SettingsRow {
  id?: string
  key: keyof AppSettings
  value: AppSettings[keyof AppSettings]
}

export interface PDFExtractionResult {
  questions: Omit<Question, 'id' | 'createdAt' | 'updatedAt'>[]
  caseStudies: Omit<CaseStudy, 'id' | 'createdAt' | 'updatedAt'>[]
  duplicates: number
  pendingReview: number
  errors: string[]
}

export interface TestConfig {
  mode: 'normal' | 'case_study'
  questionCount: number
  blockIds: number[]
  onlyWrong: boolean
  onlyPending: boolean
  shuffle: boolean
}

export interface ImportConfig {
  pdfSourceName: string
  blockId: number | null
  newBlockName?: string
  type: QuestionType
}

// Default block colors
export const BLOCK_COLORS = [
  '#D70F21', // Sevilla Red
  '#C79100', // Gold
  '#0056A0', // Blue
  '#15803D', // Green
  '#7C2D12', // Brown
  '#6D28D9', // Purple
  '#EA580C', // Orange
  '#0891B2', // Cyan
  '#BE123C', // Rose
  '#166534', // Emerald
]

export const BLOCK_ICONS = [
  'Building', 'Scale', 'Landmark', 'BookOpen', 'FileText',
  'Globe', 'Shield', 'Award', 'GraduationCap', 'FolderOpen'
]