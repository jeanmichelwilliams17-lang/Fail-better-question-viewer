import type { DatabaseAPI } from "@/hooks/useDatabase"
import type { Question, RawQuestion } from "@/types"
import { normaliseQuestions } from "@/lib/parse"
import { parseBlockFormat, parseQALines, parseSingleLineBlocks } from "@/lib/ai"
import sampleData from "@/data/sample.json"

/**
 * Parses lines containing \text{...} into RawQuestion objects.
 * Each \text{...} on a line becomes one question (last-resort fallback).
 */
function parseLatexTextLines(text: string): RawQuestion[] {
  const regex = /\\text\{([^}]*)\}/g
  const results: RawQuestion[] = []
  let match: RegExpExecArray | null
  while ((match = regex.exec(text)) !== null) {
    const content = match[1].trim()
    if (!content) continue
    results.push({
      Exam: "Imported",
      Subject: "",
      Month: "",
      Year: "",
      Paper: "1",
      Number: String(results.length + 1),
      Question: content,
    })
  }
  return results
}

/**
 * Parses ~~~-delimited lines into RawQuestion objects.
 * Legacy 15-field format:
 *   Subject~~~Month~~~Year~~~Paper~~~Number~~~(skip×4)~~~Diagram~~~Question~~~Answer A-D
 */
function parseDelimitedLines(text: string): RawQuestion[] {
  const results: RawQuestion[] = []
  const lines = text.split("\n")

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line || !line.includes("~~~")) continue

    const parts = line.split("~~~")
    let offset = 0
    while (offset + 11 <= parts.length) {
      const chunk = parts.slice(offset, offset + 15)
      const raw: RawQuestion = {
        Exam: "Imported",
        Subject: chunk[0].trim(),
        Month: chunk[1].trim(),
        Year: chunk[2].trim(),
        Paper: chunk[3].trim(),
        Number: chunk[4].trim(),
        Question: chunk[10].trim(),
        "Diagram Present": chunk[9]?.trim().toLowerCase() === "yes" ? "TRUE" : "FALSE",
      }
      if (chunk.length > 11 && chunk[11].trim()) raw["Answer A"] = chunk[11].trim()
      if (chunk.length > 12 && chunk[12].trim()) raw["Answer B"] = chunk[12].trim()
      if (chunk.length > 13 && chunk[13].trim()) raw["Answer C"] = chunk[13].trim()
      if (chunk.length > 14 && chunk[14].trim()) raw["Answer D"] = chunk[14].trim()
      results.push(raw)
      offset += 15
    }
  }

  return results
}

/**
 * Thin convenience wrapper around the database API.
 */
export const dbActions = {
  parseAndImport(
    db: DatabaseAPI,
    raw: unknown,
    options: { source?: string; replace?: boolean } = {}
  ) {
    if (!Array.isArray(raw)) {
      throw new Error("JSON must be an array of questions")
    }
    const normalised: Question[] = normaliseQuestions(raw as RawQuestion[])
    return db.importQuestions(raw, {
      source: options.source ?? "import",
      replace: options.replace ?? true,
    })
  },

  async importFromFile(db: DatabaseAPI, file: File) {
    const text = await file.text()
    const parsed = JSON.parse(text)
    return this.parseAndImport(db, parsed, {
      source: `file:${file.name}`,
    })
  },

  importFromText(db: DatabaseAPI, text: string) {
    const trimmed = text.trim()
    let parsed: unknown

    // -----------------------------------------------------------------------
    // 1. Single-line ~~~~~ format (primary AI output + manual paste format)
    //    Each question is one line: ~~~~~Field: val~~~Field: val~~~~~
    // -----------------------------------------------------------------------
    if (!parsed && trimmed.includes("~~~~~")) {
      const records = parseSingleLineBlocks(trimmed)
      if (records.length > 0) parsed = records
    }

    // -----------------------------------------------------------------------
    // 2. Multi-line block format: "FieldName: value" lines separated by ~~~
    // -----------------------------------------------------------------------
    const looksLikeBlock =
      !parsed &&
      trimmed.includes("~~~") &&
      /^(Exam|Subject|Month|Year|Paper|Number|Question|Answer [A-F]|Diagram Present)\s*:/m.test(trimmed)

    if (!parsed && looksLikeBlock) {
      const blocks = parseBlockFormat(trimmed)
      if (blocks.length > 0) parsed = blocks
    }

    // -----------------------------------------------------------------------
    // 2. JSON (with common-error fixes)
    // -----------------------------------------------------------------------
    if (!parsed) {
      try {
        parsed = JSON.parse(trimmed)
      } catch {
        const fixed = trimmed.replace(/,(\s*[}\]])/g, "$1")
        try {
          parsed = JSON.parse(fixed)
        } catch {
          if (trimmed.startsWith("{")) {
            try { parsed = JSON.parse(`[${fixed}]`) } catch { /* fall through */ }
          }
        }
      }
      // Wrap bare object
      if (parsed && !Array.isArray(parsed)) parsed = [parsed]
    }

    // -----------------------------------------------------------------------
    // 3. ~~~-delimited or tab-delimited formats
    // -----------------------------------------------------------------------
    if (!parsed && (trimmed.includes("~~~") || trimmed.includes("\t"))) {
      // 3a. 2-column Q/A pair: QUESTION ~~~ ANSWER  or  QUESTION [tab] ANSWER
      const qaPairs = parseQALines(text)
      if (qaPairs.length > 0) {
        parsed = qaPairs
      } else if (trimmed.includes("~~~")) {
        // 3b. Legacy 15-field ~~~-delimited line format
        parsed = parseDelimitedLines(text)
      }
    }

    // -----------------------------------------------------------------------
    // 4. Last resort: \text{...} line scraping
    // -----------------------------------------------------------------------
    if (!parsed) {
      if (/^\s*[\[{]/.test(trimmed)) {
        throw new Error(
          "Input looks like JSON but could not be parsed. " +
          "Check for invisible characters, unescaped quotes, or trailing commas."
        )
      }
      parsed = parseLatexTextLines(text)
      if (!Array.isArray(parsed) || parsed.length === 0) {
        throw new Error(
          "Could not parse input. Expected one of:\n" +
          "• Key: value blocks separated by ~~~\n" +
          "• A JSON array\n" +
          "• QUESTION ~~~ ANSWER lines\n" +
          "• \\text{...} patterns"
        )
      }
    }

    return this.parseAndImport(db, parsed, {
      source: "paste",
    })
  },

  loadSample(db: DatabaseAPI) {
    return this.parseAndImport(db, sampleData, {
      source: "sample",
    })
  },
}
