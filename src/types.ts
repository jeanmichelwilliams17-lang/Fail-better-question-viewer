export type QuestionStatus = "unreviewed" | "correct" | "needs_recheck"

export interface RawQuestion {
  Exam: string
  Subject: string
  Month: string
  Year: string | number
  Paper: string | number
  Number: string | number
  Question: string
  "Answer A"?: string
  "Answer B"?: string
  "Answer C"?: string
  "Answer D"?: string
  "Answer E"?: string
  "Answer F"?: string
  "Diagram Present"?: string | boolean
  [key: string]: unknown
}

export interface Question {
  id: string
  exam: string
  subject: string
  month: string
  year: string
  paper: string
  number: string
  question: string
  answers: { label: string; value: string }[]
  diagramPresent: boolean
}

export interface QuestionMeta extends Question {
  status: QuestionStatus
  note: string
  updatedAt: number
}

export type StatusFilter = "all" | QuestionStatus
export type DiagramFilter = "all" | "yes" | "no"
export type SortOption =
  | "default"
  | "year_desc"
  | "year_asc"
  | "exam_asc"
  | "exam_desc"
  | "subject_asc"
  | "status"
