'use client'

import { useState, useEffect, useCallback } from 'react'
import { 
  db, 
  getAllQuestions, 
  getTestResults, 
  getPDFSources, 
  getQuestionsByStatus,
  getBlocks,
  getCaseStudies,
  getQuestionsByBlockIds,
  getQuestionsByType,
  getQuestionsByCaseStudy,
  getCaseStudiesByBlock,
  getWrongQuestions,
  getPendingReviewQuestions,
  searchQuestions,
  getTotalQuestions,
  getTotalCaseStudies,
  getRecentTestResults,
  addBlock,
  updateBlock,
  deleteBlock,
  reorderBlocks,
  addQuestion,
  updateQuestion,
  deleteQuestion,
  updateQuestionStats,
  addPDFSource,
  getPDFSourceByHash,
  deletePDFSource,
  addCaseStudy,
  bulkAddCaseStudies,
  bulkAddQuestions,
  getSettings as getSettingsDB,
  saveSetting,
  getTestResultsByMode,
  getPDFSourcesByBlock,
  updateCaseStudy,
  deleteCaseStudy,
} from '@/lib/db'
import type { Question, TestResult, PDFSource, AppSettings, Block, CaseStudy, SettingsRow } from '@/types'

// Hook for blocks
export function useBlocks() {
  const [blocks, setBlocks] = useState<Block[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadBlocks = useCallback(async () => {
    try {
      setLoading(true)
      const data = await getBlocks()
      setBlocks(data)
      setError(null)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadBlocks()
  }, [loadBlocks])

  const createBlock = useCallback(async (block: Omit<Block, 'id' | 'createdAt' | 'updatedAt'>) => {
    const id = await addBlock(block)
    const newBlock = { ...block, id, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
    setBlocks(prev => [...prev, newBlock].sort((a, b) => a.order - b.order))
    return id
  }, [])

  const editBlock = useCallback(async (id: number, updates: Partial<Block>) => {
    await updateBlock(id, updates)
    setBlocks(prev => prev.map(b => b.id === id ? { ...b, ...updates, updatedAt: new Date().toISOString() } : b))
  }, [])

  const removeBlock = useCallback(async (id: number) => {
    const success = await deleteBlock(id)
    if (success) {
      setBlocks(prev => prev.filter(b => b.id !== id))
    }
    return success
  }, [])

  const sortBlocks = useCallback(async (blockIds: number[]) => {
    await reorderBlocks(blockIds)
    setBlocks(prev => {
      const map = new Map(prev.map(b => [b.id, b]))
      return blockIds.map((id, i) => ({ ...map.get(id)!, order: i }))
    })
  }, [])

  const refresh = useCallback(() => {
    loadBlocks()
  }, [loadBlocks])

  return { blocks, loading, error, createBlock, editBlock, removeBlock, sortBlocks, refresh }
}

// Hook for case studies
export function useCaseStudies(blockId?: number) {
  const [caseStudies, setCaseStudies] = useState<CaseStudy[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadCaseStudies = useCallback(async () => {
    try {
      setLoading(true)
      const data = blockId !== undefined 
        ? await getCaseStudiesByBlock(blockId)
        : await getCaseStudies()
      setCaseStudies(data)
      setError(null)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }, [blockId])

  useEffect(() => {
    loadCaseStudies()
  }, [loadCaseStudies])

  const createCaseStudy = useCallback(async (caseStudy: Omit<CaseStudy, 'id' | 'createdAt' | 'updatedAt'>) => {
    const id = await addCaseStudy(caseStudy)
    const newCaseStudy = { ...caseStudy, id, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
    setCaseStudies(prev => [...prev, newCaseStudy].sort((a, b) => a.order - b.order))
    return id
  }, [])

  const editCaseStudy = useCallback(async (id: number, updates: Partial<CaseStudy>) => {
    await updateCaseStudy(id, updates)
    setCaseStudies(prev => prev.map(c => c.id === id ? { ...c, ...updates, updatedAt: new Date().toISOString() } : c))
  }, [])

  const removeCaseStudy = useCallback(async (id: number) => {
    await deleteCaseStudy(id)
    setCaseStudies(prev => prev.filter(c => c.id !== id))
  }, [])

  const refresh = useCallback(() => {
    loadCaseStudies()
  }, [loadCaseStudies])

  return { caseStudies, loading, error, createCaseStudy, editCaseStudy, removeCaseStudy, refresh }
}

// Hook for questions
export function useQuestions(filters?: { blockIds?: number[]; type?: Question['type']; caseStudyId?: number; status?: Question['status'] }) {
  const [questions, setQuestions] = useState<Question[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Primitive, stable values so the callback deps are statically verifiable
  const blockIdsKey = filters?.blockIds?.join(',') ?? ''
  const type = filters?.type
  const caseStudyId = filters?.caseStudyId
  const status = filters?.status

  const loadQuestions = useCallback(async () => {
    try {
      setLoading(true)
      const blockIds = blockIdsKey ? blockIdsKey.split(',').map(Number) : []
      let data: Question[]
      
      if (caseStudyId) {
        data = await getQuestionsByCaseStudy(caseStudyId)
      } else if (blockIds.length > 0) {
        data = await getQuestionsByBlockIds(blockIds)
      } else if (type) {
        data = await getQuestionsByType(type)
      } else if (status) {
        data = await getQuestionsByStatus(status)
      } else {
        data = await getAllQuestions()
      }
      
      setQuestions(data)
      setError(null)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }, [blockIdsKey, type, caseStudyId, status])

  useEffect(() => {
    loadQuestions()
  }, [loadQuestions])

  const createQuestion = useCallback(async (question: Omit<Question, 'id' | 'createdAt' | 'updatedAt'>) => {
    const id = await addQuestion(question)
    const newQuestion = { ...question, id, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
    setQuestions(prev => [...prev, newQuestion])
    return id
  }, [])

  const bulkCreateQuestions = useCallback(async (questions: Omit<Question, 'id' | 'createdAt' | 'updatedAt'>[]) => {
    await bulkAddQuestions(questions)
    await loadQuestions()
  }, [loadQuestions])

  const editQuestion = useCallback(async (id: number, updates: Partial<Question>) => {
    await updateQuestion(id, updates)
    setQuestions(prev => prev.map(q => q.id === id ? { ...q, ...updates, updatedAt: new Date().toISOString() } : q))
  }, [])

  const removeQuestion = useCallback(async (id: number) => {
    await deleteQuestion(id)
    setQuestions(prev => prev.filter(q => q.id !== id))
  }, [])

  const answerQuestion = useCallback(async (id: number, correct: boolean) => {
    await updateQuestionStats(id, correct)
    setQuestions(prev => prev.map(q => {
      if (q.id !== id) return q
      return {
        ...q,
        timesCorrect: correct ? (q.timesCorrect || 0) + 1 : q.timesCorrect,
        timesWrong: correct ? q.timesWrong : (q.timesWrong || 0) + 1,
        lastAnsweredAt: new Date().toISOString(),
      }
    }))
  }, [])

  const refresh = useCallback(() => {
    loadQuestions()
  }, [loadQuestions])

  return { questions, loading, error, createQuestion, bulkCreateQuestions, editQuestion, removeQuestion, answerQuestion, refresh }
}

// Hook for test results
export function useTestResults(limit = 50, mode?: 'normal' | 'case_study') {
  const [results, setResults] = useState<TestResult[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadResults = useCallback(async () => {
    try {
      setLoading(true)
      const data = mode 
        ? await getTestResultsByMode(mode, limit)
        : await getTestResults(limit)
      setResults(data)
      setError(null)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }, [limit, mode])

  useEffect(() => {
    loadResults()
  }, [loadResults])

  const addResult = useCallback(async (result: Omit<TestResult, 'id'>) => {
    const id = await db.testResults.add({ ...result, completedAt: new Date().toISOString() })
    const newResult = { ...result, id, completedAt: new Date().toISOString() }
    setResults(prev => [newResult, ...prev].slice(0, limit))
    return id
  }, [limit])

  const refresh = useCallback(() => {
    loadResults()
  }, [loadResults])

  return { results, loading, error, addResult, refresh }
}

// Hook for PDF sources
export function usePDFSources(blockId?: number) {
  const [sources, setSources] = useState<PDFSource[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadSources = useCallback(async () => {
    try {
      setLoading(true)
      const data = blockId !== undefined
        ? await getPDFSourcesByBlock(blockId)
        : await getPDFSources()
      setSources(data)
      setError(null)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }, [blockId])

  useEffect(() => {
    loadSources()
  }, [loadSources])

  const createSource = useCallback(async (source: Omit<PDFSource, 'id' | 'importedAt'>) => {
    const id = await addPDFSource(source)
    const newSource = { ...source, id, importedAt: new Date().toISOString() }
    setSources(prev => [newSource, ...prev])
    return id
  }, [])

  const checkDuplicate = useCallback(async (fileHash: string) => {
    return getPDFSourceByHash(fileHash)
  }, [])

  const removeSource = useCallback(async (id: number) => {
    await deletePDFSource(id)
    setSources(prev => prev.filter(s => s.id !== id))
  }, [])

  const refresh = useCallback(() => {
    loadSources()
  }, [loadSources])

  return { sources, loading, error, createSource, checkDuplicate, removeSource, refresh }
}

// Hook for wrong questions
export function useWrongQuestions() {
  const [questions, setQuestions] = useState<Question[]>([])
  const [loading, setLoading] = useState(true)

  const loadQuestions = useCallback(async () => {
    try {
      setLoading(true)
      const data = await getWrongQuestions()
      setQuestions(data)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadQuestions()
  }, [loadQuestions])

  return { questions, loading, refresh: loadQuestions }
}

// Hook for pending review questions
export function usePendingReview() {
  const [questions, setQuestions] = useState<Question[]>([])
  const [loading, setLoading] = useState(true)

  const loadQuestions = useCallback(async () => {
    try {
      setLoading(true)
      const data = await getPendingReviewQuestions()
      setQuestions(data)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadQuestions()
  }, [loadQuestions])

  return { questions, loading, refresh: loadQuestions }
}

// Hook for search
export function useSearchQuestions(query: string) {
  const [questions, setQuestions] = useState<Question[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!query.trim()) {
      setQuestions([])
      return
    }
    const timer = setTimeout(async () => {
      setLoading(true)
      try {
        const data = await searchQuestions(query)
        setQuestions(data)
      } finally {
        setLoading(false)
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [query])

  return { questions, loading }
}

// Hook for stats
export function useStats() {
  const [stats, setStats] = useState({
    totalQuestions: 0,
    totalCaseStudies: 0,
    testsCompleted: 0,
    avgScore: 0,
    streak: 0,
  })
  const [loading, setLoading] = useState(true)

  const loadStats = useCallback(async () => {
    try {
      setLoading(true)
      const [totalQuestions, totalCaseStudies, results] = await Promise.all([
        getTotalQuestions(),
        getTotalCaseStudies(),
        getTestResults(100),
      ])
      
      const testsCompleted = results.length
      const avgScore = results.length > 0
        ? Math.round(results.reduce((sum, r) => sum + r.score, 0) / results.length)
        : 0
      
      // Calculate streak
      let streak = 0
      const sortedResults = [...results].sort((a, b) => 
        new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
      )
      
      if (sortedResults.length > 0) {
        const today = new Date()
        today.setHours(0, 0, 0, 0)
        
        for (const result of sortedResults) {
          const resultDate = new Date(result.completedAt)
          resultDate.setHours(0, 0, 0, 0)
          const diffDays = Math.floor((today.getTime() - resultDate.getTime()) / (1000 * 60 * 60 * 24))
          
          if (diffDays === streak) {
            streak++
            today.setDate(today.getDate() - 1)
          } else if (diffDays > streak) {
            break
          }
        }
      }

      setStats({ totalQuestions, totalCaseStudies, testsCompleted, avgScore, streak })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadStats()
  }, [loadStats])

  return { stats, loading, refresh: loadStats }
}

// Hook for settings
export function useSettings() {
  const [settings, setSettings] = useState<Record<string, unknown>>({})
  const [loading, setLoading] = useState(true)

  const loadSettings = useCallback(async () => {
    try {
      setLoading(true)
      const all = await db.settings.toArray()
      const obj: Record<string, unknown> = {}
      all.forEach(s => { obj[s.key] = s.value })
      setSettings(obj)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadSettings()
  }, [loadSettings])

  const updateSetting = useCallback(async (key: string, value: AppSettings[keyof AppSettings]) => {
    const settingsKey = key as keyof AppSettings
    await saveSetting(settingsKey, value)
    setSettings(prev => ({ ...prev, [key]: value }))
  }, [])

  return { settings, loading, updateSetting, refresh: loadSettings }
}

// Hook for recent test results for charts
export function useRecentTestResults(days = 30) {
  const [results, setResults] = useState<TestResult[]>([])
  const [loading, setLoading] = useState(true)

  const loadResults = useCallback(async () => {
    try {
      setLoading(true)
      const data = await getRecentTestResults(days)
      setResults(data)
    } finally {
      setLoading(false)
    }
  }, [days])

  useEffect(() => {
    loadResults()
  }, [loadResults])

  return { results, loading, refresh: loadResults }
}