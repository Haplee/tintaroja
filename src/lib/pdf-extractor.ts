import * as pdfjsLib from 'pdfjs-dist'
import type { Question, PDFExtractionResult, CaseStudy } from '@/types'

export type { PDFExtractionResult }

// Configure pdfjs worker
if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'
}

// pdfjs-dist v4+ types - TextContentItem is not exported, use a generic interface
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
  color?: number[] // RGB values 0-1
}

interface OperatorItem {
  fn: number
  args: (string | number)[]
}

interface PageContent {
  items: TextItem[]
  operators: OperatorItem[]
}

// Extended patterns for CEAPRO PDFs
const HEADER_FOOTER_PATTERNS = [
  /CEAPRO/i,
  /P[áa]gina\s+\d+\s*(?:de|\/)\s*\d+/i,
  /Queda\s+prohibida\s+la\s+reproducci[oó]n/i,
  /Uso\s+exclusivo\s+de/i,
  /\d{1,2}\s*\/\s*\d{1,2}\s*\/\s*\d{2,4}/, // dates
  /^\s*\d+\s*$/, // page numbers alone
  /Tel[ée]fono/i,
  /www\./i,
  /email/i,
  /@/,
  /Academia/i,
  /Oposiciones/i,
  /Test\s+de\s+conocimientos/i,
  /Modelo\s+de\s+examen/i,
  /HOJA\s+DE\s+SOLUCIONES?/i,
  /SOLUCIONES?\s+DE\s+TEST/i,
  /CUESTIONARIO\s+DE\s+EVALUACI[OÓ]N/i,
  /WATERMARK/i,
  /MARCA\s+DE\s+AGUA/i,
]

const QUESTION_START_PATTERN = /^\s*(\d+)[\.\-\)]\s+/
// Support both 3-option (a,b,c) and 4-option (a,b,c,d) questions
const OPTION_PATTERN = /^\s*([a-dA-D])[\)\.\-]\s+/
const CASE_STUDY_PATTERN = /^(?:Caso\s+pr[áa]ctico|Supuesto\s+pr[áa]ctico|Caso\s+\d+)\s*[:\-]?\s*/i
const SOLUTIONS_HEADER_PATTERN = /^(?:HOJA\s+DE\s+SOLUCIONES?|SOLUCIONES?\s+DE\s+TEST|CUESTIONARIO\s+DE\s+EVALUACI[OÓ]N)\s*$/i

function isHeaderFooter(text: string): boolean {
  return HEADER_FOOTER_PATTERNS.some((pattern) => pattern.test(text))
}

function isSolutionsHeader(text: string): boolean {
  return SOLUTIONS_HEADER_PATTERN.test(text)
}

function normalizeText(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/[^\S\r\n]+/g, ' ')
    .trim()
}

function normalizeForHash(text: string): string {
  // More aggressive normalization for deduplication
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Improved red color detection
 * Handles RGB values (0-1), CMYK converted to RGB, and spot colors
 * CEAPRO red typically appears as:
 * - Pure red: RGB(1, 0, 0) or RGB(255, 0, 0)
 * - Dark red: RGB(0.7, 0, 0) or RGB(180, 0, 0)
 * - Spot color: may appear as special color space
 */
function isRedColor(color?: number[]): boolean {
  if (!color || color.length < 3) return false
  
  const [r, g, b] = color.map((c) => Math.round(c * 255))
  
  // Standard red detection: R dominant, significantly higher than G and B
  const isStandardRed = r > 150 && r > g * 1.6 && r > b * 1.6
  
  // Darker reds (common in printed PDFs): R > 100, still dominant
  const isDarkRed = r > 100 && r > g * 1.4 && r > b * 1.4 && r > 150
  
  // Very saturated reds: R very high, G and B very low
  const isSaturatedRed = r > 200 && g < 50 && b < 50
  
  return isStandardRed || isDarkRed || isSaturatedRed
}

function isLikelyCaseStudy(text: string): boolean {
  return CASE_STUDY_PATTERN.test(text) || text.length > 200
}

async function extractPageContent(page: pdfjsLib.PDFPageProxy): Promise<PageContent> {
  const textContent = await page.getTextContent()
  const operatorList = await page.getOperatorList()

  const items: TextItem[] = (textContent.items as Array<{ str?: string; transform?: number[]; fontName?: string; width?: number; height?: number; dir?: string; color?: number[] }>)
    .filter((item): item is PDFTextItem => !!item.str && !!item.transform)
    .map((item) => ({
      str: item.str!,
      transform: item.transform!,
      fontName: item.fontName || '',
      width: item.width || 0,
      height: item.height || 0,
      dir: item.dir || 'ltr',
      color: item.color,
    }))

  const operators: OperatorItem[] = operatorList.fnArray.map((fn, idx) => ({
    fn,
    args: operatorList.argsArray[idx],
  }))

  return { items, operators }
}

function extractTextWithColors(pageContent: PageContent): Array<{ text: string; color?: number[] }> {
  const result: Array<{ text: string; color?: number[] }> = []
  let currentText = ''
  let currentColor: number[] | undefined

  pageContent.items.forEach((item) => {
    const text = normalizeText(item.str)
    if (!text) return

    if (item.color && item.color.length >= 3) {
      // If color changes, push previous and start new
      if (currentText && JSON.stringify(item.color) !== JSON.stringify(currentColor)) {
        result.push({ text: currentText, color: currentColor })
        currentText = text
        currentColor = item.color
      } else {
        currentText += (currentText ? ' ' : '') + text
        currentColor = item.color
      }
    } else {
      currentText += (currentText ? ' ' : '') + text
    }
  })

  if (currentText) {
    result.push({ text: currentText, color: currentColor })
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
}

function parseQuestionsFromText(textBlocks: Array<{ text: string; color?: number[] }>): ParsedQuestion[] {
  const questions: ParsedQuestion[] = []
  let currentQuestion: Partial<ParsedQuestion> | null = null
  let currentOptionIndex = -1
  let currentOptionText = ''
  let currentOptionColor: number[] | undefined
  let optionColors: (number[] | undefined)[] = []
  let currentCaseStudy: { title: string; enunciado: string } | null = null as { title: string; enunciado: string } | null
  let inCaseStudyEnunciado = false
  let caseStudyEnunciadoParts: string[] = []
  let inSolutionsSection = false

  const pushOption = () => {
    if (currentOptionText.trim() && currentQuestion) {
      currentQuestion.options = currentQuestion.options || []
      currentQuestion.options.push(currentOptionText.trim())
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

      questions.push({
        number: currentQuestion.number || questions.length + 1,
        text: currentQuestion.text,
        options: currentQuestion.options,
        optionColors,
        correctIndex,
        isCaseStudy: currentQuestion.isCaseStudy,
        caseStudyTitle: currentQuestion.caseStudyTitle,
        caseStudyEnunciado: currentQuestion.caseStudyEnunciado,
        fromSolutionsSection: inSolutionsSection,
      })
    }
    currentQuestion = null
    currentOptionIndex = -1
    optionColors = []
  }

  textBlocks.forEach((block) => {
    const text = block.text
    const color = block.color

    // Check for solutions section header (e.g., "HOJA DE SOLUCIONES")
    if (isSolutionsHeader(text)) {
      inSolutionsSection = true
      return
    }

    // Check for case study header
    const caseStudyMatch = text.match(CASE_STUDY_PATTERN)
    if (caseStudyMatch && !inCaseStudyEnunciado) {
      pushQuestion()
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

    // Check for option start (supports both 3 and 4 options)
    const optionMatch = text.match(OPTION_PATTERN)
    if (optionMatch && currentQuestion) {
      pushOption()
      currentOptionIndex++
      currentOptionText = text.substring(optionMatch[0].length).trim()
      currentOptionColor = color
      return
    }

    // Continue current option or question text or case study enunciado
    if (inCaseStudyEnunciado) {
      caseStudyEnunciadoParts.push(text)
      return
    }

    if (currentQuestion) {
      if (currentOptionIndex >= 0) {
        currentOptionText += ' ' + text
        // If this part is red, mark the option as red
        if (color && isRedColor(color)) {
          currentOptionColor = color
        }
      } else {
        currentQuestion.text += ' ' + text
      }
    }
  })

  // Handle case study enunciado at end
  if (inCaseStudyEnunciado && currentCaseStudy) {
    currentCaseStudy.enunciado = caseStudyEnunciadoParts.join(' ').trim()
  }

  // Push last option and question
  pushOption()
  pushQuestion()

  return questions
}

function buildQuestionHash(q: ParsedQuestion): string {
  // Normalized hash for deduplication: question text + sorted options
  const normalizedText = normalizeForHash(q.text)
  const normalizedOptions = q.options.map(normalizeForHash).sort().join('|')
  return `${normalizedText}|${normalizedOptions}`
}

// Minimal question type for deduplication
interface MinimalQuestion {
  text: string
  options: string[]
  optionColors: any[]
  correctIndex: number | null
  status: 'resolved' | 'pending_review'
  type: Question['type']
}

function buildQuestionHashFromDB(q: MinimalQuestion): string {
  // Normalized hash for deduplication: question text + sorted options
  const normalizedText = normalizeForHash(q.text)
  const normalizedOptions = q.options.map(normalizeForHash).sort().join('|')
  return `${normalizedText}|${normalizedOptions}`
}

function deduplicateQuestions(
  questions: ParsedQuestion[],
  existingQuestions: MinimalQuestion[] = []
): Omit<Question, 'id' | 'createdAt' | 'updatedAt'>[] {
  const seen = new Map<string, ParsedQuestion>()

  // First pass: deduplicate within the new questions (intra-PDF)
  questions.forEach((q) => {
    const key = buildQuestionHash(q)

    const existing = seen.get(key)
    if (!existing) {
      seen.set(key, q)
    } else {
      // Keep the one with correct answer (resolved status)
      const existingHasAnswer = existing.optionColors.some(c => c && isRedColor(c))
      const currentHasAnswer = q.optionColors.some(c => c && isRedColor(c))
      
      if (currentHasAnswer && !existingHasAnswer) {
        seen.set(key, q)
      }
      // If both have or both don't have answer, keep the one with more complete data
      else if (currentHasAnswer === existingHasAnswer) {
        const currentCompleteness = q.text.length + q.options.join('').length
        const existingCompleteness = existing.text.length + existing.options.join('').length
        if (currentCompleteness > existingCompleteness) {
          seen.set(key, q)
        }
      }
    }
  })

  // Second pass: check against existing questions in database for inter-PDF deduplication
  const existingHashes = new Set(existingQuestions.map(buildQuestionHashFromDB))
  
  // Convert to final Question format
  return Array.from(seen.values())
    .filter(q => !existingHashes.has(buildQuestionHash(q))) // Filter out inter-PDF duplicates
    .map((q) => {
      let correctIndex: number | null = null
      q.optionColors.forEach((color, idx) => {
        if (color && isRedColor(color)) {
          correctIndex = idx
        }
      })

      // Determine if pending_review
      const hasRedAnswer = q.optionColors.some(c => c && isRedColor(c))
      const hasValidStructure = q.options.length >= 2 && q.text.length > 10
      const status = (hasRedAnswer && hasValidStructure) ? 'resolved' : 'pending_review'

      return {
        pdfSourceId: 0, // Will be set later
        blockId: null, // Will be set later
        number: q.number,
        text: q.text,
        options: q.options,
        correctIndex,
        status,
        type: q.isCaseStudy ? 'case_study' : 'normal',
        caseStudyId: null, // Will be set if we parse case studies separately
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
  existingQuestions: MinimalQuestion[] = []
): Promise<PDFExtractionResult> {
  const errors: string[] = []
  let duplicates = 0
  let pendingReview = 0

  try {
    const arrayBuffer = await file.arrayBuffer()
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise

    const allQuestions: ParsedQuestion[] = []

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      try {
        const page = await pdf.getPage(pageNum)
        const pageContent = await extractPageContent(page)
        const textBlocks = extractTextWithColors(pageContent)

        // Filter out header/footer blocks
        const filteredBlocks = textBlocks.filter(
          (block) => !isHeaderFooter(block.text) && block.text.length > 1
        )

        const questions = parseQuestionsFromText(filteredBlocks)
        allQuestions.push(...questions)
      } catch (pageError) {
        errors.push(`Página ${pageNum}: ${(pageError as Error).message}`)
      }
    }

    // Deduplicate (intra-PDF + inter-PDF)
    const uniqueQuestions = deduplicateQuestions(allQuestions, existingQuestions)
    duplicates = allQuestions.length - uniqueQuestions.length
    pendingReview = uniqueQuestions.filter((q) => q.status === 'pending_review').length

    return {
      questions: uniqueQuestions,
      caseStudies: [], // Case studies handled separately if needed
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
    reader.readAsArrayBuffer(file.slice(0, 1024 * 1024)) // First 1MB for hash
  })
}