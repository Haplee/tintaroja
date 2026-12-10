import * as pdfjsLib from 'pdfjs-dist'
import type { Question, PDFExtractionResult, CaseStudy } from '@/types'

export type { PDFExtractionResult }

// Configure pdfjs worker
if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'
}

// pdfjs-dist v4+ types
interface PDFTextItem {
  str: string
  transform: number[]
  fontName: string
  width: number
  height: number
  dir: string
  color?: number[]
  fontSize?: number
}

interface TextItem {
  str: string
  transform: number[]
  fontName: string
  width: number
  height: number
  dir: string
  color?: number[]
  fontSize?: number
  x?: number
  y?: number
}

interface OperatorItem {
  fn: number
  args: (string | number)[]
}

interface PageContent {
  items: TextItem[]
  operators: OperatorItem[]
}

/**
 * CEAPRO-specific patterns for headers, footers, and noise
 * These are aggressive to catch all the repetitive garbage in CEAPRO PDFs
 */
const HEADER_FOOTER_PATTERNS = [
  // CEAPRO branding
  /CEAPRO/i,
  /Academia\s+CEAPRO/i,
  // Page numbering
  /P[áa]gina\s+\d+\s*(?:de|\/)\s*\d+/i,
  /P[áa]gina\s+\d+/i,
  /^\s*\d+\s*$/,
  // Copyright/legal
  /Queda\s+prohibida\s+la\s+reproducci[oó]n/i,
  /reproducci[oó]n\s+sin\s+permiso/i,
  /Uso\s+exclusivo\s+de/i,
  // Contact info
  /Tel[ée]fono/i,
  /www\./i,
  /email/i,
  /@/,
  // Document metadata
  /Oposiciones/i,
  /Test\s+de\s+conocimientos/i,
  /Modelo\s+de\s+examen/i,
  /Equipo\s+Docente/i,
  // Watermarks
  /WATERMARK/i,
  /MARCA\s+DE\s+AGUA/i,
  // Page headers with codes
  /\b\d{1,3}\s*(?:MEMORIA|TEMA|TEMA\s+\d+)/i,
  /Uso\s+exclusivo\s+de\s+[A-Z][a-z]+\s+[A-Z][a-z]+/i,
  /N[úu]mero\s+de\s+colegiado/i,
  /DNI\s*:/i,
  /N[úu]mero\s+de\s+orden/i,
  // Dates
  /\d{1,2}\s*\/\s*\d{1,2}\s*\/\s*\d{2,4}/,
  // Solutions section headers
  /HOJA\s+DE\s+SOLUCIONES?/i,
  /SOLUCIONES?\s+DE\s+TEST/i,
  /CUESTIONARIO\s+DE\s+EVALUACI[OÓ]N/i,
]

const QUESTION_START_PATTERN = /^\s*(\d{1,3})[\.\-\)]\s+/
// Option patterns: a), b), c), d) or a., b., c., d) or a-, b-, etc.
const OPTION_PATTERN = /^\s*([a-dA-D])[\)\.\-\:]\s+/
const CASE_STUDY_PATTERN = /^(?:Caso\s+pr[áa]ctico|Supuesto\s+pr[áa]ctico|Caso\s+\d+)\s*[:\-]?\s*/i
const SOLUTIONS_HEADER_PATTERN = /^(?:HOJA\s+DE\s+SOLUCIONES?|SOLUCIONES?\s+DE\s+TEST|CUESTIONARIO\s+DE\s+EVALUACI[OÓ]N)\s*$/i

// Pattern to detect answer key in solutions section: "1. a" or "1 a" or "1) a"
const SOLUTION_LINE_PATTERN = /^\s*(\d{1,3})[\.\-\:\)]?\s*([a-dA-D])\s*$/

function isHeaderFooter(text: string): boolean {
  const normalized = text.trim()
  if (normalized.length < 3) return true
  return HEADER_FOOTER_PATTERNS.some((pattern) => pattern.test(normalized))
}

function isSolutionsHeader(text: string): boolean {
  return SOLUTIONS_HEADER_PATTERN.test(text.trim())
}

function normalizeText(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/[^\S\r\n]+/g, ' ')
    .trim()
}

/**
 * Enhanced text block merging that preserves structural boundaries
 * while combining continuation lines for questions and options
 */
function mergeTextBlocks(blocks: Array<{ text: string; color?: number[]; fontSize?: number }>): Array<{ text: string; color?: number[]; fontSize?: number }> {
  const merged: Array<{ text: string; color?: number[]; fontSize?: number }> = []
  let currentText = ''
  let currentColor: number[] | undefined
  let currentFontSize: number | undefined

  for (const block of blocks) {
    const text = normalizeText(block.text)
    if (!text) continue

    // Check if this block starts a new structural element
    const isStructural = 
      QUESTION_START_PATTERN.test(text) ||
      OPTION_PATTERN.test(text) ||
      CASE_STUDY_PATTERN.test(text) ||
      SOLUTIONS_HEADER_PATTERN.test(text) ||
      SOLUTION_LINE_PATTERN.test(text) ||
      isHeaderFooter(text)

    if (isStructural && currentText) {
      merged.push({ text: currentText, color: currentColor, fontSize: currentFontSize })
      currentText = text
      currentColor = block.color
      currentFontSize = block.fontSize
    } else {
      currentText += (currentText ? ' ' : '') + text
      // Preserve red color if any part has it
      if (block.color && isRedColor(block.color)) {
        currentColor = block.color
      } else if (!currentColor) {
        currentColor = block.color
      }
      // Track largest font size (likely question text)
      if (block.fontSize && (!currentFontSize || block.fontSize > currentFontSize)) {
        currentFontSize = block.fontSize
      }
    }
  }

  if (currentText) {
    merged.push({ text: currentText, color: currentColor, fontSize: currentFontSize })
  }

  return merged
}

function normalizeForHash(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Robust red color detection for CEAPRO PDFs
 * Handles RGB (0-1), CMYK-converted, and spot colors
 */
function isRedColor(color?: number[]): boolean {
  if (!color || color.length < 3) return false
  
  const [r, g, b] = color.map((c) => Math.round(c * 255))
  
  // Standard red: R dominant, significantly higher than G and B
  const isStandardRed = r > 150 && r > g * 1.6 && r > b * 1.6
  
  // Darker reds (common in printed PDFs): R > 100, still dominant
  const isDarkRed = r > 100 && r > g * 1.4 && r > b * 1.4 && r > 150
  
  // Very saturated reds: R very high, G and B very low
  const isSaturatedRed = r > 200 && g < 50 && b < 50
  
  // Orange-reds (sometimes used for answers)
  const isOrangeRed = r > 180 && g > 80 && g < 150 && b < 60 && r > g * 1.2
  
  return isStandardRed || isDarkRed || isSaturatedRed || isOrangeRed
}

function isLikelyCaseStudy(text: string): boolean {
  return CASE_STUDY_PATTERN.test(text) || text.length > 200
}

async function extractPageContent(page: pdfjsLib.PDFPageProxy): Promise<PageContent> {
  const textContent = await page.getTextContent()
  const operatorList = await page.getOperatorList()

  const items: TextItem[] = (textContent.items as Array<{ str?: string; transform?: number[]; fontName?: string; width?: number; height?: number; dir?: string; color?: number[]; fontSize?: number }>)
    .filter((item): item is PDFTextItem => !!item.str && !!item.transform)
    .map((item) => ({
      str: item.str!,
      transform: item.transform!,
      fontName: item.fontName || '',
      width: item.width || 0,
      height: item.height || 0,
      dir: item.dir || 'ltr',
      color: item.color,
      fontSize: item.fontSize,
      x: item.transform?.[4],
      y: item.transform?.[5],
    }))

  const operators: OperatorItem[] = operatorList.fnArray.map((fn, idx) => ({
    fn,
    args: operatorList.argsArray[idx],
  }))

  return { items, operators }
}

function extractTextWithColors(pageContent: PageContent): Array<{ text: string; color?: number[]; fontSize?: number }> {
  const result: Array<{ text: string; color?: number[]; fontSize?: number }> = []
  let currentText = ''
  let currentColor: number[] | undefined
  let currentFontSize: number | undefined

  // Sort items by Y position (top to bottom) then X (left to right)
  const sortedItems = [...pageContent.items].sort((a, b) => {
    const yDiff = (b.y || 0) - (a.y || 0)
    if (Math.abs(yDiff) > 5) return yDiff
    return (a.x || 0) - (b.x || 0)
  })

  sortedItems.forEach((item) => {
    const text = normalizeText(item.str)
    if (!text) return

    if (item.color && item.color.length >= 3) {
      if (currentText && JSON.stringify(item.color) !== JSON.stringify(currentColor)) {
        result.push({ text: currentText, color: currentColor, fontSize: currentFontSize })
        currentText = text
        currentColor = item.color
        currentFontSize = item.fontSize
      } else {
        currentText += (currentText ? ' ' : '') + text
        currentColor = item.color
        currentFontSize = item.fontSize
      }
    } else {
      currentText += (currentText ? ' ' : '') + text
      currentFontSize = item.fontSize
    }
  })

  if (currentText) {
    result.push({ text: currentText, color: currentColor, fontSize: currentFontSize })
  }

  return result
}

interface ParsedQuestion {
  number: number
  text: string
  options: string[]
  optionColors: (number[] | undefined)[]
  correctIndex: number | null
  isCaseStudy?: boolean
  caseStudyTitle?: string
  caseStudyEnunciado?: string
  fromSolutionsSection?: boolean
  solutionFromKey?: string | null
}

interface CaseStudyData {
  title: string
  enunciado: string
}

/**
 * Parse questions from merged text blocks with full CEAPRO support
 */
function parseQuestionsFromText(textBlocks: Array<{ text: string; color?: number[]; fontSize?: number }>): {
  questions: ParsedQuestion[]
  caseStudies: { title: string; enunciado: string; questions: ParsedQuestion[] }[]
  solutions: Map<number, string> // question number -> option letter
} {
  const mergedBlocks = mergeTextBlocks(textBlocks)
  
  const questions: ParsedQuestion[] = []
  const caseStudies: { title: string; enunciado: string; questions: ParsedQuestion[] }[] = []
  const solutions = new Map<number, string>()
  
  let currentQuestion: Partial<ParsedQuestion> | null = null
  let currentOptionIndex = -1
  let currentOptionText = ''
  let currentOptionColor: number[] | undefined
  let optionColors: (number[] | undefined)[] = []
  let currentCaseStudy: CaseStudyData | null = null
  let inCaseStudyEnunciado = false
  let caseStudyEnunciadoParts: string[] = []
  let inSolutionsSection = false
  let currentCaseStudyQuestions: ParsedQuestion[] = []

  const pushOption = () => {
    if (currentOptionText.trim() && currentQuestion) {
      currentQuestion.options = currentQuestion.options || []
      // Clean option text: remove any trailing option markers
      let cleanText = currentOptionText.trim()
      // Remove trailing "a)" "b)" etc that might have been captured
      cleanText = cleanText.replace(/\s+[a-dA-D][\)\.\-\:]\s*$/, '')
      currentQuestion.options.push(cleanText)
      optionColors.push(currentOptionColor)
      currentOptionText = ''
      currentOptionColor = undefined
    }
  }

  const pushQuestion = () => {
    if (currentQuestion && currentQuestion.text && currentQuestion.options && currentQuestion.options.length > 0) {
      // Determine correct answer from red color
      let correctIndex: number | null = null
      optionColors.forEach((color, idx) => {
        if (color && isRedColor(color)) {
          correctIndex = idx
        }
      })

      const finalQuestion = {
        number: currentQuestion.number || questions.length + 1,
        text: currentQuestion.text.trim(),
        options: currentQuestion.options,
        optionColors,
        correctIndex,
        isCaseStudy: currentQuestion.isCaseStudy || false,
        caseStudyTitle: currentQuestion.caseStudyTitle,
        caseStudyEnunciado: currentQuestion.caseStudyEnunciado,
        fromSolutionsSection: inSolutionsSection,
        solutionFromKey: null,
      }

      if (inCaseStudyEnunciado && currentCaseStudy) {
        currentCaseStudyQuestions.push(finalQuestion)
      } else {
        questions.push(finalQuestion)
      }
    }
    currentQuestion = null
    currentOptionIndex = -1
    optionColors = []
  }

  const pushCaseStudy = () => {
    if (currentCaseStudy && currentCaseStudyQuestions.length > 0) {
      caseStudies.push({
        title: currentCaseStudy.title,
        enunciado: currentCaseStudy.enunciado,
        questions: [...currentCaseStudyQuestions],
      })
      currentCaseStudyQuestions = []
    }
    currentCaseStudy = null
    inCaseStudyEnunciado = false
    caseStudyEnunciadoParts = []
  }

  mergedBlocks.forEach((block) => {
    const text = block.text
    const color = block.color

    // Check for solutions section header
    if (isSolutionsHeader(text)) {
      pushQuestion()
      pushCaseStudy()
      inSolutionsSection = true
      return
    }

    // Check for solution lines in solutions section (e.g., "1. a" or "1 a")
    if (inSolutionsSection) {
      const solMatch = text.match(SOLUTION_LINE_PATTERN)
      if (solMatch) {
        const qNum = parseInt(solMatch[1], 10)
        const optLetter = solMatch[2].toLowerCase()
        solutions.set(qNum, optLetter)
      }
      return
    }

    // Check for case study header
    const caseStudyMatch = text.match(CASE_STUDY_PATTERN)
    if (caseStudyMatch && !inCaseStudyEnunciado) {
      pushQuestion()
      pushCaseStudy()
      inCaseStudyEnunciado = true
      currentCaseStudy = {
        title: text.trim(),
        enunciado: '',
      }
      caseStudyEnunciadoParts = []
      return
    }

    // Check for question start
    const questionMatch = text.match(QUESTION_START_PATTERN)
    if (questionMatch) {
      if (inCaseStudyEnunciado && currentCaseStudy) {
        currentCaseStudy.enunciado = caseStudyEnunciadoParts.join(' ').trim()
        inCaseStudyEnunciado = false
      }
      pushQuestion()
      currentQuestion = {
        number: parseInt(questionMatch[1], 10),
        text: text.substring(questionMatch[0].length).trim(),
        options: [],
        isCaseStudy: !!currentCaseStudy,
        caseStudyTitle: currentCaseStudy?.title,
        caseStudyEnunciado: currentCaseStudy?.enunciado,
      }
      currentOptionIndex = -1
      return
    }

    // Check for option start
    const optionMatch = text.match(OPTION_PATTERN)
    if (optionMatch && currentQuestion) {
      pushOption()
      currentOptionIndex++
      currentOptionText = text.substring(optionMatch[0].length).trim()
      currentOptionColor = color
      return
    }

    // Continue current option, question text, or case study enunciado
    if (inCaseStudyEnunciado) {
      caseStudyEnunciadoParts.push(text)
      return
    }

    if (currentQuestion) {
      if (currentOptionIndex >= 0) {
        currentOptionText += ' ' + text
        if (color && isRedColor(color)) {
          currentOptionColor = color
        }
      } else {
        currentQuestion.text += ' ' + text
      }
    }
  })

  // Handle case study enunciado at end - use local variable with type assertion to avoid TypeScript narrowing issues
  const finalCaseStudy = currentCaseStudy as CaseStudyData | null
  if (inCaseStudyEnunciado && finalCaseStudy) {
    finalCaseStudy.enunciado = caseStudyEnunciadoParts.join(' ').trim()
  }

  // Push last option and question
  pushOption()
  pushQuestion()
  pushCaseStudy()

  // Apply solutions from answer key to questions
  if (solutions.size > 0) {
    const applySolution = (q: ParsedQuestion) => {
      const solLetter = solutions.get(q.number)
      if (solLetter) {
        const optIndex = solLetter.charCodeAt(0) - 'a'.charCodeAt(0)
        if (optIndex >= 0 && optIndex < q.options.length) {
          q.correctIndex = optIndex
          q.solutionFromKey = solLetter
        }
      }
    }
    questions.forEach(applySolution)
    caseStudies.forEach(cs => cs.questions.forEach(applySolution))
  }

  return { questions, caseStudies, solutions }
}

function buildQuestionHash(q: ParsedQuestion): string {
  // Hash based on question text + options IN ORDER (preserves option order)
  const normalizedText = normalizeForHash(q.text)
  const normalizedOptions = q.options.map(normalizeForHash).join('|')
  return `${normalizedText}|${normalizedOptions}`
}

interface MinimalQuestion {
  text: string
  options: string[]
  optionColors: any[]
  correctIndex: number | null
  status: 'resolved' | 'pending_review'
  type: Question['type']
}

function buildQuestionHashFromDB(q: MinimalQuestion): string {
  const normalizedText = normalizeForHash(q.text)
  const normalizedOptions = q.options.map(normalizeForHash).join('|')
  return `${normalizedText}|${normalizedOptions}`
}

function deduplicateQuestions(
  questions: ParsedQuestion[],
  existingQuestions: MinimalQuestion[] = []
): Omit<Question, 'id' | 'createdAt' | 'updatedAt'>[] {
  const seen = new Map<string, ParsedQuestion>()

  // First pass: intra-PDF deduplication
  questions.forEach((q) => {
    const key = buildQuestionHash(q)
    const existing = seen.get(key)
    
    if (!existing) {
      seen.set(key, q)
    } else {
      // Prefer version with correct answer
      const existingHasAnswer = existing.correctIndex !== null || existing.optionColors.some(c => c && isRedColor(c))
      const currentHasAnswer = q.correctIndex !== null || q.optionColors.some(c => c && isRedColor(c))
      
      if (currentHasAnswer && !existingHasAnswer) {
        seen.set(key, q)
      } else if (currentHasAnswer === existingHasAnswer) {
        // Prefer more complete version
        const currentCompleteness = q.text.length + q.options.join('').length
        const existingCompleteness = existing.text.length + existing.options.join('').length
        if (currentCompleteness > existingCompleteness) {
          seen.set(key, q)
        }
      }
    }
  })

  // Second pass: inter-PDF deduplication against existing DB
  const existingHashes = new Set(existingQuestions.map(buildQuestionHashFromDB))
  
  return Array.from(seen.values())
    .filter(q => !existingHashes.has(buildQuestionHash(q)))
    .map((q) => {
      let correctIndex: number | null = q.correctIndex
      if (correctIndex === null) {
        q.optionColors.forEach((color, idx) => {
          if (color && isRedColor(color)) {
            correctIndex = idx
          }
        })
      }

      const hasRedAnswer = q.correctIndex !== null || q.optionColors.some(c => c && isRedColor(c))
      const hasValidStructure = q.options.length >= 2 && q.text.length > 10
      const status = (hasRedAnswer && hasValidStructure) ? 'resolved' : 'pending_review'

      return {
        pdfSourceId: 0,
        blockId: null,
        number: q.number,
        text: q.text,
        options: q.options,
        correctIndex,
        status,
        type: q.isCaseStudy ? 'case_study' : 'normal',
        caseStudyId: null,
        caseStudyOrder: null,
        timesCorrect: 0,
        timesWrong: 0,
        lastAnsweredAt: null,
      }
    })
}

export async function extractQuestionsFromPDF(
  file: File,
  pdfSourceId: number,
  existingQuestions: MinimalQuestion[] = [],
  onProgress?: (page: number, total: number) => void
): Promise<PDFExtractionResult> {
  const errors: string[] = []
  let duplicates = 0
  let pendingReview = 0
  let totalCaseStudies = 0

  try {
    const arrayBuffer = await file.arrayBuffer()
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise

    const allQuestions: ParsedQuestion[] = []
    const allCaseStudies: { title: string; enunciado: string; questions: ParsedQuestion[] }[] = []

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      try {
        if (onProgress) onProgress(pageNum, pdf.numPages)
        
        const page = await pdf.getPage(pageNum)
        const pageContent = await extractPageContent(page)
        const textBlocks = extractTextWithColors(pageContent)

        // Filter out header/footer blocks
        const filteredBlocks = textBlocks.filter(
          (block) => !isHeaderFooter(block.text) && block.text.length > 1
        )

        const { questions, caseStudies } = parseQuestionsFromText(filteredBlocks)
        allQuestions.push(...questions)
        allCaseStudies.push(...caseStudies)
      } catch (pageError) {
        errors.push(`Página ${pageNum}: ${(pageError as Error).message}`)
      }
    }

    // Convert case studies to proper format for PDFExtractionResult
    const caseStudyResults: Omit<CaseStudy, 'id' | 'createdAt' | 'updatedAt'>[] = allCaseStudies.map(cs => ({
      pdfSourceId: 0,
      blockId: null,
      title: cs.title,
      enunciado: cs.enunciado,
      order: 0, // Will be set later
      questionCount: cs.questions.length,
    }))

    // Convert case study questions to flat format with caseStudyId placeholder
    const caseStudyQuestions: Omit<Question, 'id' | 'createdAt' | 'updatedAt'>[] = []
    allCaseStudies.forEach((cs) => {
      cs.questions.forEach((q, qIndex) => {
        caseStudyQuestions.push({
          pdfSourceId: 0,
          blockId: null,
          number: q.number,
          text: q.text,
          options: q.options,
          correctIndex: q.correctIndex,
          status: q.correctIndex !== null ? 'resolved' : 'pending_review',
          type: 'case_study',
          caseStudyId: 0, // Will be set when case study is created
          caseStudyOrder: qIndex + 1,
          timesCorrect: 0,
          timesWrong: 0,
          lastAnsweredAt: null,
        })
      })
      totalCaseStudies++
    })

    // Deduplicate regular questions
    const uniqueQuestions = deduplicateQuestions(allQuestions, existingQuestions)
    duplicates = allQuestions.length - uniqueQuestions.length
    pendingReview = uniqueQuestions.filter((q) => q.status === 'pending_review').length

    return {
      questions: [...uniqueQuestions, ...caseStudyQuestions],
      caseStudies: caseStudyResults,
      duplicates,
      pendingReview,
      errors,
    }
  } catch (error) {
    errors.push(`Error general: ${(error as Error).message}`)
    return {
      questions: [],
      caseStudies: [],
      duplicates: 0,
      pendingReview: 0,
      errors,
    }
  }
}

export function generateFileHash(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = async (e) => {
      const buffer = e.target?.result as ArrayBuffer
      const hashBuffer = await crypto.subtle.digest('SHA-256', buffer)
      const hashArray = Array.from(new Uint8Array(hashBuffer))
      const hashHex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
      resolve(hashHex)
    }
    reader.readAsArrayBuffer(file.slice(0, 1024 * 1024))
  })
}