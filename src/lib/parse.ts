import type { RawQuestion, Question } from "@/types"

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"]

// Matches strings that already contain any \( or \[ math delimiter anywhere.
// Used to avoid double-wrapping mixed plain+math strings like:
//   "Mass \( m \); weight less than \( w \)"
const HAS_INLINE_MATH_RE = /\\\(|\\\[|\$\$/

// Matches a bare $...$ single-dollar expression (the whole string)
const SINGLE_DOLLAR_RE = /^\s*\$(.+)\$\s*$/s

// Matches a string wrapped in plain parens: ( content )
const PAREN_WRAPPED_RE = /^\s*\(\s*(.+?)\s*\)\s*$/s

// Matches any LaTeX command like \frac, \sqrt, \text, etc.
const HAS_LATEX_RE = /\\[a-zA-Z]/

function ensureMathMode(text: string): string {
  if (!text) return text

  // Already contains math delimiters anywhere — leave completely untouched.
  // This handles both:
  //   - "\( \frac{x}{y} \)"  (pure math)
  //   - "Mass \( m \); weight less than \( w \)"  (mixed plain + math)
  //   - "\text{Find } \( \frac{d}{dx}(x) \)"  (mixed \text{} + math)
  if (HAS_INLINE_MATH_RE.test(text)) return text

  // Convert $...$ (whole string) to \(...\)
  const dollarMatch = text.match(SINGLE_DOLLAR_RE)
  if (dollarMatch) return `\\(${dollarMatch[1]}\\)`

  // AI sometimes outputs ( \text{...} ) instead of \( \text{...} \)
  const parenMatch = text.match(PAREN_WRAPPED_RE)
  if (parenMatch && HAS_LATEX_RE.test(parenMatch[1])) {
    return `\\(${parenMatch[1]}\\)`
  }

  // Entire string is \text{...} — wrap in \( ... \) so KaTeX renders it,
  // but keep \text{} inside so the export can recover it.
  const outerTextMatch = text.match(/^\\text\{([\s\S]*)\}$/)
  if (outerTextMatch) {
    return `\\(${text}\\)`
  }

  // String contains \text{} mixed with other content (or stripped above).
  // Wrap in \( ... \) so KaTeX can render it. \text{} inside math mode works.
  if (HAS_LATEX_RE.test(text)) return `\\(${text}\\)`
  return text
}

export function normaliseQuestion(raw: RawQuestion, index: number): Question {
  const year = String(raw.Year ?? "")
  const paper = String(raw.Paper ?? "")
  const number = String(raw.Number ?? "")
  const id = `${raw.Exam ?? "?"}-${year}-${raw.Subject ?? "?"}-P${paper}-Q${number}-${index}`

  const answers = LETTERS.map((letter) => {
    const key = `Answer ${letter}`
    const value = raw[key]
    if (value == null || value === "") return null
    return { label: letter, value: ensureMathMode(String(value)) }
  }).filter((x): x is { label: string; value: string } => x !== null)

  const dp = raw["Diagram Present"]
  let diagramPresent = false
  if (typeof dp === "boolean") diagramPresent = dp
  else if (typeof dp === "string") {
    diagramPresent = dp.toUpperCase() === "TRUE" || dp.toUpperCase() === "YES"
  }

  return {
    id,
    exam: String(raw.Exam ?? ""),
    subject: String(raw.Subject ?? ""),
    month: String(raw.Month ?? ""),
    year,
    paper,
    number,
    question: ensureMathMode(String(raw.Question ?? "")),
    answers,
    diagramPresent,
  }
}

export function normaliseQuestions(raw: unknown): Question[] {
  if (!Array.isArray(raw)) {
    throw new Error("JSON must be an array of questions")
  }
  return raw.map((item, i) => normaliseQuestion(item as RawQuestion, i))
}
