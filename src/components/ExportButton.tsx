import ExcelJS from "exceljs"
import { Download, Loader2 } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import type { Question, QuestionStatus } from "@/types"

interface ExportButtonProps {
  questions: Question[]
  getStatus: (id: string) => QuestionStatus
  getNote: (id: string) => string
  filename?: string
}

const statusText: Record<QuestionStatus, string> = {
  unreviewed: "Unreviewed",
  correct: "Correct",
  needs_recheck: "Needs recheck",
}

const ANSWER_LETTERS = ["A", "B", "C", "D", "E", "F"] as const

/**
 * Converts stored LaTeX to the validated form:
 *   LaTeX("text $math$ text").parsingMode(.onlyEquations)
 *
 * - Strips \text{...} wrappers, keeping plain text
 * - Converts \( ... \) to $...$
 * - Strips \text{} inside math blocks too
 * - Double-escapes backslashes inside math so they survive Swift string literals
 */
function toRenderedLatex(text: string): string {
  let result = ""
  let i = 0

  while (i < text.length) {
    // \text{...} — extract content as plain text
    if (text.startsWith("\\text{", i)) {
      let depth = 1
      let j = i + 6
      while (j < text.length && depth > 0) {
        if (text[j] === "{") depth++
        else if (text[j] === "}") depth--
        j++
      }
      if (depth === 0) {
        result += text.slice(i + 6, j - 1)
        i = j
        continue
      }
    }

    // \( ... \) — convert to $...$ with escaped backslashes
    if (text.startsWith("\\(", i)) {
      const end = text.indexOf("\\)", i + 2)
      if (end !== -1) {
        let k = i + 2
        while (k < end) {
          // \n inside \(...\) → text newline
          if (text[k] === "\\" && k + 1 < end && text[k + 1] === "n") {
            result += "\n"
            k += 2
            continue
          }
          // \text{} inside math → plain text
          if (text.startsWith("\\text{", k)) {
            let depth = 1
            let j = k + 6
            while (j < end && depth > 0) {
              if (text[j] === "{") depth++
              else if (text[j] === "}") depth--
              j++
            }
            if (depth === 0) {
              result += text.slice(k + 6, j - 1)
              k = j
              continue
            }
          }
          // raw math between \text{} blocks → wrap in $...$
          let mathContent = ""
          while (
            k < end &&
            !text.startsWith("\\text{", k) &&
            !(text[k] === "\\" && k + 1 < end && text[k + 1] === "n")
          ) {
            mathContent += text[k]
            k++
          }
          if (mathContent.trim()) result += `$${mathContent.trim()}$`
        }
        i = end + 2
        continue
      }
    }

    // \[ ... \] — convert to $$...$$ with escaped backslashes
    if (text.startsWith("\\[", i)) {
      const end = text.indexOf("\\]", i + 2)
      if (end !== -1) {
        let k = i + 2
        while (k < end) {
          // \n inside \[...\] → text newline
          if (text[k] === "\\" && k + 1 < end && text[k + 1] === "n") {
            result += "\n"
            k += 2
            continue
          }
          // \text{} inside math → plain text
          if (text.startsWith("\\text{", k)) {
            let depth = 1
            let j = k + 6
            while (j < end && depth > 0) {
              if (text[j] === "{") depth++
              else if (text[j] === "}") depth--
              j++
            }
            if (depth === 0) {
              result += text.slice(k + 6, j - 1)
              k = j
              continue
            }
          }
          // raw math between \text{} blocks → wrap in $$...$$
          let mathContent = ""
          while (
            k < end &&
            !text.startsWith("\\text{", k) &&
            !(text[k] === "\\" && k + 1 < end && text[k + 1] === "n")
          ) {
            mathContent += text[k]
            k++
          }
          if (mathContent.trim()) result += `$$${mathContent.trim()}$$`
        }
        i = end + 2
        continue
      }
    }

    // \n (literal backslash + n) — convert to real newline
    if (text[i] === "\\" && i + 1 < text.length && text[i + 1] === "n") {
      result += "\n"
      i += 2
      continue
    }

    // \textbf{...} in plain text — wrap in $...$ so onlyEquations mode picks it up
    if (text.startsWith("\\textbf{", i)) {
      let depth = 1
      let j = i + 8  // length of "\textbf{"
      while (j < text.length && depth > 0) {
        if (text[j] === "{") depth++
        else if (text[j] === "}") depth--
        j++
      }
      if (depth === 0) {
        const inner = text.slice(i + 8, j - 1)
        result += `$\\textbf{${inner}}$`
        i = j
        continue
      }
    }

    result += text[i]
    i++
  }

  const normalized = result.replace(/\\n/g, "\n")
  const withBackslashes = normalized.replace(/\\/g, "\\\\")
  const withNewlines = withBackslashes.replace(/\n/g, "\\n")
  const escaped = withNewlines.replace(/"/g, '\\"')
  return `LaTeX("${escaped}").parsingMode(.onlyEquations)`
}

const HEADERS = [
  "Exam",
  "Subject",
  "Month",
  "Year",
  "Paper",
  "Number",
  "Question",
  "Rendered LaTeX — Question",
  ...ANSWER_LETTERS.flatMap((letter) => [
    `Answer ${letter}`,
    `Rendered LaTeX — Answer ${letter}`,
  ]),
  "Diagram Present",
  "Status",
  "Recheck Note",
] as const

export function ExportButton({
  questions,
  getStatus,
  getNote,
  filename,
}: ExportButtonProps) {
  const [busy, setBusy] = useState(false)

  const handleExport = async () => {
    if (busy) return
    setBusy(true)
    try {
      const wb = new ExcelJS.Workbook()
      wb.creator = "Fail Better — Question Viewer"
      wb.created = new Date()

      const ws = wb.addWorksheet("Questions", {
        views: [{ state: "frozen", ySplit: 1 }],
      })

      ws.columns = HEADERS.map((h) => ({
        header: h,
        key: h,
        width: h.startsWith("Rendered LaTeX") || h === "Question" || h === "Recheck Note"
          ? 60
          : 18,
      }))

      const headerRow = ws.getRow(1)
      headerRow.font = { bold: true }
      headerRow.alignment = { vertical: "middle", wrapText: true }
      headerRow.eachCell((cell) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFE5E7EB" },
        }
        cell.border = {
          bottom: { style: "thin", color: { argb: "FF9CA3AF" } },
        }
      })

      for (const q of questions) {
        const data: Record<string, string> = {
          Exam: q.exam,
          Subject: q.subject,
          Month: q.month,
          Year: q.year,
          Paper: q.paper,
          Number: q.number,
          Question: stripLatex(q.question),
          "Rendered LaTeX — Question": toRenderedLatex(q.question),
          "Diagram Present": q.diagramPresent ? "TRUE" : "FALSE",
          Status: statusText[getStatus(q.id)],
          "Recheck Note": getNote(q.id) ?? "",
        }
        for (let i = 0; i < ANSWER_LETTERS.length; i++) {
          const letter = ANSWER_LETTERS[i]
          const ans = q.answers[i]?.value
          data[`Answer ${letter}`] = ans ? stripLatex(ans) : ""
          data[`Rendered LaTeX — Answer ${letter}`] = ans
            ? toRenderedLatex(ans)
            : ""
        }
        const row = ws.addRow(data)
        row.alignment = { wrapText: true, vertical: "top" }

        const statusCell = row.getCell("Status")
        const status = getStatus(q.id)
        if (status === "correct") {
          statusCell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFD1FAE5" },
          }
        } else if (status === "needs_recheck") {
          statusCell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFFEF3C7" },
          }
        }
      }

      const buffer = await wb.xlsx.writeBuffer()
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download =
        filename ??
        `questions-${new Date().toISOString().slice(0, 10)}.xlsx`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleExport}
      disabled={questions.length === 0 || busy}
    >
      {busy ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Download className="h-4 w-4" />
      )}
      Export Excel
    </Button>
  )
}

/**
 * Strips LaTeX delimiters so the export contains plain text instead of
 * `\(...\)` blobs. Math content is kept but delimiters are removed.
 * \text{...} is preserved as-is.
 */
function stripLatex(s: string): string {
  return s
    .replace(/\\\(([\s\S]*?)\\\)/g, "$1")
    .replace(/\\\[([\s\S]*?)\\\]/g, "$1")
    .replace(/\$\$([\s\S]*?)\$\$/g, "$1")
    .replace(/\$([^$]+)\$/g, "$1")
    .replace(/\\n/g, "\n")
}
