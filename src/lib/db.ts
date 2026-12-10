import Dexie, { type Table } from 'dexie'
import type { Question, PDFSource, TestResult, TestSession, AppSettings, SettingsRow, Block, CaseStudy } from '@/types'

export class TintaRojaDB extends Dexie {
  questions!: Table<Question>
  pdfSources!: Table<PDFSource>
  testResults!: Table<TestResult>
  testSessions!: Table<TestSession>
  settings!: Table<SettingsRow>
  blocks!: Table<Block>
  caseStudies!: Table<CaseStudy>

  constructor() {
    super('TintaRojaDB')
    this.version(2).stores({
      questions: '++id, pdfSourceId, blockId, number, text, *options, correctIndex, status, type, caseStudyId, caseStudyOrder, createdAt, updatedAt',
      pdfSources: '++id, name, fileHash, totalQuestions, totalCaseStudies, blockId, type, importedAt',
      testResults: '++id, sessionId, mode, *blockIds, score, totalQuestions, correctCount, wrongCount, duration, completedAt',
      testSessions: '++id, mode, *questionIds, caseStudyId, currentIndex, *answers, startedAt, completedAt',
      settings: '++id, key, value',
      blocks: '++id, name, color, icon, order, createdAt, updatedAt',
      caseStudies: '++id, pdfSourceId, blockId, title, enunciado, order, questionCount, createdAt, updatedAt',
    })

    // Migration from v1 to v2
    this.version(2).upgrade(async (tx) => {
      // Add default block for existing data
      const existingBlocks = await tx.table('blocks').count()
      if (existingBlocks === 0) {
        const defaultBlock = {
          name: 'General',
          color: '#D70F21',
          icon: 'FolderOpen',
          order: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }
        await tx.table('blocks').add(defaultBlock)
      }
      // Update existing questions and pdfSources with default blockId
      const defaultBlockId = 1
      await tx.table('questions').where('blockId').equals(0).modify({ blockId: defaultBlockId })
      await tx.table('pdfSources').where('blockId').equals(0).modify({ blockId: defaultBlockId, type: 'normal', totalCaseStudies: 0 })
      await tx.table('caseStudies').where('blockId').equals(0).modify({ blockId: defaultBlockId })
    })
  }
}

export const db = new TintaRojaDB()

// Helper functions
export async function getSettings(): Promise<AppSettings> {
  const settings = await db.settings.toArray()
  const defaults: AppSettings = {
    theme: 'system',
    questionsPerTest: 20,
    showImmediateFeedback: true,
    keyboardNavigation: true,
    autoAdvance: false,
    soundEnabled: true,
    hapticsEnabled: false,
  }
  const result: Record<keyof AppSettings, AppSettings[keyof AppSettings]> = { ...defaults }
  settings.forEach((s) => {
    const k = s.key as keyof AppSettings
    if (k in defaults) {
      result[k] = s.value as AppSettings[keyof AppSettings]
    }
  })
  return result as AppSettings
}

export async function saveSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
  await db.settings.put({ id: key as string, key, value })
}

// Blocks
export async function getBlocks(): Promise<Block[]> {
  return db.blocks.orderBy('order').toArray()
}

export async function getBlock(id: number): Promise<Block | undefined> {
  return db.blocks.get(id)
}

export async function addBlock(block: Omit<Block, 'id' | 'createdAt' | 'updatedAt'>) {
  const now = new Date().toISOString()
  return db.blocks.add({ ...block, createdAt: now, updatedAt: now })
}

export async function updateBlock(id: number, updates: Partial<Block>) {
  return db.blocks.update(id, { ...updates, updatedAt: new Date().toISOString() })
}

export async function deleteBlock(id: number) {
  // Don't delete if it's the default "General" block
  const block = await db.blocks.get(id)
  if (block?.name === 'General') return false
  await db.blocks.delete(id)
  // Update questions and sources to null blockId
  await db.questions.where('blockId').equals(id).modify({ blockId: null })
  await db.pdfSources.where('blockId').equals(id).modify({ blockId: null })
  await db.caseStudies.where('blockId').equals(id).modify({ blockId: null })
  return true
}

export async function reorderBlocks(blockIds: number[]) {
  await db.transaction('rw', db.blocks, async () => {
    for (let i = 0; i < blockIds.length; i++) {
      await db.blocks.update(blockIds[i], { order: i, updatedAt: new Date().toISOString() })
    }
  })
}

// Questions
export async function getAllQuestions(): Promise<Question[]> {
  return db.questions.orderBy('number').toArray()
}

export async function getQuestionsBySource(pdfSourceId: number): Promise<Question[]> {
  return db.questions.where('pdfSourceId').equals(pdfSourceId).toArray()
}

export async function getQuestionsByBlock(blockId: number): Promise<Question[]> {
  return db.questions.where('blockId').equals(blockId).toArray()
}

export async function getQuestionsByBlockIds(blockIds: number[]): Promise<Question[]> {
  if (blockIds.length === 0) return getAllQuestions()
  return db.questions.where('blockId').anyOf(blockIds).toArray()
}

export async function getQuestionsByStatus(status: Question['status']): Promise<Question[]> {
  return db.questions.where('status').equals(status).toArray()
}

export async function getAllQuestionsForDeduplication(): Promise<Array<{ text: string; options: string[]; optionColors: any[]; correctIndex: number | null; status: 'resolved' | 'pending_review'; type: Question['type'] }>> {
  // Returns minimal data needed for hash-based deduplication
  const questions = await db.questions.toArray()
  return questions.map(q => ({ 
    text: q.text, 
    options: q.options, 
    optionColors: (q as any).optionColors || [],
    correctIndex: q.correctIndex,
    status: q.status,
    type: q.type,
  }))
}

export async function getQuestionsByType(type: Question['type']): Promise<Question[]> {
  return db.questions.where('type').equals(type).toArray()
}

export async function getQuestionsByCaseStudy(caseStudyId: number): Promise<Question[]> {
  return db.questions.where('caseStudyId').equals(caseStudyId).sortBy('caseStudyOrder')
}

export async function getWrongQuestions(): Promise<Question[]> {
  const all = await getAllQuestions()
  return all.filter((q) => q.timesWrong > q.timesCorrect)
}

export async function getPendingReviewQuestions(): Promise<Question[]> {
  return db.questions.where('status').equals('pending_review').toArray()
}

export async function searchQuestions(query: string): Promise<Question[]> {
  const lowerQuery = query.toLowerCase()
  const all = await getAllQuestions()
  return all.filter(
    (q) =>
      q.text.toLowerCase().includes(lowerQuery) ||
      q.options.some((opt) => opt.toLowerCase().includes(lowerQuery))
  )
}

export async function addQuestion(question: Omit<Question, 'id' | 'createdAt' | 'updatedAt'>) {
  const now = new Date().toISOString()
  return db.questions.add({ ...question, createdAt: now, updatedAt: now })
}

export async function bulkAddQuestions(questions: Omit<Question, 'id' | 'createdAt' | 'updatedAt'>[]) {
  const now = new Date().toISOString()
  return db.questions.bulkAdd(questions.map(q => ({ ...q, createdAt: now, updatedAt: now })))
}

export async function updateQuestion(id: number, updates: Partial<Question>) {
  return db.questions.update(id, { ...updates, updatedAt: new Date().toISOString() })
}

export async function deleteQuestion(id: number) {
  return db.questions.delete(id)
}

export async function updateQuestionStats(id: number, correct: boolean) {
  const question = await db.questions.get(id)
  if (!question) return
  const updates: Partial<Question> = {
    lastAnsweredAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
  if (correct) {
    updates.timesCorrect = (question.timesCorrect || 0) + 1
  } else {
    updates.timesWrong = (question.timesWrong || 0) + 1
  }
  return db.questions.update(id, updates)
}

// Case Studies
export async function getCaseStudies(): Promise<CaseStudy[]> {
  return db.caseStudies.orderBy('order').toArray()
}

export async function getCaseStudiesByBlock(blockId: number): Promise<CaseStudy[]> {
  return db.caseStudies.where('blockId').equals(blockId).toArray()
}

export async function getCaseStudiesBySource(pdfSourceId: number): Promise<CaseStudy[]> {
  return db.caseStudies.where('pdfSourceId').equals(pdfSourceId).toArray()
}

export async function getCaseStudy(id: number): Promise<CaseStudy | undefined> {
  return db.caseStudies.get(id)
}

export async function addCaseStudy(caseStudy: Omit<CaseStudy, 'id' | 'createdAt' | 'updatedAt'>) {
  const now = new Date().toISOString()
  return db.caseStudies.add({ ...caseStudy, createdAt: now, updatedAt: now })
}

export async function bulkAddCaseStudies(caseStudies: Omit<CaseStudy, 'id' | 'createdAt' | 'updatedAt'>[]) {
  const now = new Date().toISOString()
  return db.caseStudies.bulkAdd(caseStudies.map(c => ({ ...c, createdAt: now, updatedAt: now })))
}

export async function updateCaseStudy(id: number, updates: Partial<CaseStudy>) {
  return db.caseStudies.update(id, { ...updates, updatedAt: new Date().toISOString() })
}

export async function deleteCaseStudy(id: number) {
  // Also delete associated questions
  const questions = await db.questions.where('caseStudyId').equals(id).toArray()
  await db.questions.bulkDelete(questions.map(q => q.id!))
  return db.caseStudies.delete(id)
}

// PDF Sources
export async function addPDFSource(source: Omit<PDFSource, 'id' | 'importedAt'>) {
  return db.pdfSources.add({ ...source, importedAt: new Date().toISOString() })
}

export async function getPDFSources(): Promise<PDFSource[]> {
  return db.pdfSources.orderBy('importedAt').reverse().toArray()
}

export async function getPDFSourcesByBlock(blockId: number): Promise<PDFSource[]> {
  return db.pdfSources.where('blockId').equals(blockId).toArray()
}

export async function getPDFSource(id: number): Promise<PDFSource | undefined> {
  return db.pdfSources.get(id)
}

export async function updatePDFSource(id: number, updates: Partial<PDFSource>) {
  return db.pdfSources.update(id, updates)
}

export async function deletePDFSource(id: number) {
  // Delete associated questions and case studies
  const questions = await db.questions.where('pdfSourceId').equals(id).toArray()
  await db.questions.bulkDelete(questions.map(q => q.id!))
  const caseStudies = await db.caseStudies.where('pdfSourceId').equals(id).toArray()
  await db.caseStudies.bulkDelete(caseStudies.map(c => c.id!))
  return db.pdfSources.delete(id)
}

export async function getPDFSourceByHash(fileHash: string): Promise<PDFSource | undefined> {
  return db.pdfSources.where('fileHash').equals(fileHash).first()
}

// Test Results
export async function saveTestResult(result: Omit<TestResult, 'id'>) {
  return db.testResults.add({ ...result, completedAt: new Date().toISOString() })
}

export async function getTestResults(limit = 50): Promise<TestResult[]> {
  return db.testResults.orderBy('completedAt').reverse().limit(limit).toArray()
}

export async function getTestResultsByMode(mode: 'normal' | 'case_study', limit = 50): Promise<TestResult[]> {
  return db.testResults.where('mode').equals(mode).reverse().limit(limit).toArray()
}

export async function getRecentTestResults(days = 30): Promise<TestResult[]> {
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - days)
  const cutoffISO = cutoff.toISOString()
  return db.testResults.where('completedAt').above(cutoffISO).reverse().toArray()
}

export async function getTestResultsByBlock(blockId: number, limit = 50): Promise<TestResult[]> {
  return db.testResults.where('blockIds').equals(blockId).reverse().limit(limit).toArray()
}

// Export/Import
export async function exportAllData(): Promise<string> {
  const [questions, pdfSources, testResults, settings, blocks, caseStudies] = await Promise.all([
    db.questions.toArray(),
    db.pdfSources.toArray(),
    db.testResults.toArray(),
    db.settings.toArray(),
    db.blocks.toArray(),
    db.caseStudies.toArray(),
  ])
  return JSON.stringify(
    { questions, pdfSources, testResults, settings, blocks, caseStudies, exportedAt: new Date().toISOString() },
    null,
    2
  )
}

export async function importAllData(json: string): Promise<{ success: boolean; error?: string }> {
  try {
    const data = JSON.parse(json)
    if (!data.questions || !data.pdfSources || !data.testResults || !data.settings || !data.blocks || !data.caseStudies) {
      return { success: false, error: 'Formato de archivo inválido' }
    }

    await db.transaction('rw', [db.questions, db.pdfSources, db.testResults, db.settings, db.blocks, db.caseStudies], async () => {
      await Promise.all([
        db.questions.clear(),
        db.pdfSources.clear(),
        db.testResults.clear(),
        db.settings.clear(),
        db.blocks.clear(),
        db.caseStudies.clear(),
      ])
      await Promise.all([
        db.questions.bulkAdd(data.questions),
        db.pdfSources.bulkAdd(data.pdfSources),
        db.testResults.bulkAdd(data.testResults),
        db.settings.bulkAdd(data.settings),
        db.blocks.bulkAdd(data.blocks),
        db.caseStudies.bulkAdd(data.caseStudies),
      ])
    })
    return { success: true }
  } catch (e) {
    return { success: false, error: 'Error al importar: ' + (e as Error).message }
  }
}

export async function clearAllData() {
  await db.transaction('rw', db.questions, db.pdfSources, db.testResults, db.caseStudies, async () => {
    await Promise.all([
      db.questions.clear(),
      db.pdfSources.clear(),
      db.testResults.clear(),
      db.caseStudies.clear(),
    ])
  })
}

// Stats helpers
export async function getTotalQuestions(): Promise<number> {
  return db.questions.count()
}

export async function getTotalCaseStudies(): Promise<number> {
  return db.caseStudies.count()
}

export async function getQuestionsCountByBlock(blockId: number): Promise<number> {
  return db.questions.where('blockId').equals(blockId).count()
}

export async function getQuestionsCountByType(type: Question['type']): Promise<number> {
  return db.questions.where('type').equals(type).count()
}