import { useEffect, useRef, useState, useCallback } from "react"
import initSqlJs, { type Database, type SqlJsStatic } from "sql.js"
import sqlWasmUrl from "sql.js/dist/sql-wasm-browser.wasm?url"
import type { Question, QuestionStatus, RawQuestion } from "@/types"
import { normaliseQuestion } from "@/lib/parse"

const STORAGE_KEY = "fbqv.db.v1"
const SCHEMA_VERSION = 4

let sqlPromise: Promise<SqlJsStatic> | null = null

function getSql(): Promise<SqlJsStatic> {
  if (!sqlPromise) {
    sqlPromise = initSqlJs({
      locateFile: () => sqlWasmUrl,
    })
  }
  return sqlPromise
}

function loadDbBytes(): Uint8Array | null {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return null
  try {
    const binary = atob(raw)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return bytes
  } catch (err) {
    console.warn("Failed to decode stored DB, starting fresh", err)
    return null
  }
}

function persistDb(db: Database) {
  const data = db.export()
  let binary = ""
  for (let i = 0; i < data.length; i++) binary += String.fromCharCode(data[i])
  try {
    localStorage.setItem(STORAGE_KEY, btoa(binary))
  } catch (err) {
    console.warn("Failed to persist DB (quota?)", err)
  }
}

/** Returns the previously stored schema version, or 0 if absent. */
function readSchemaVersion(db: Database): number {
  const res = db.exec("SELECT value FROM schema_meta WHERE key = 'version'")
  if (!res[0] || res[0].values.length === 0) return 0
  const raw = res[0].values[0][0]
  const n = Number(raw)
  return Number.isFinite(n) ? n : 0
}

function createSchema(db: Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS imports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      imported_at INTEGER NOT NULL,
      source TEXT NOT NULL DEFAULT '',
      count INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      exam TEXT NOT NULL DEFAULT '',
      subject TEXT NOT NULL DEFAULT '',
      month TEXT NOT NULL DEFAULT '',
      year TEXT NOT NULL DEFAULT '',
      paper TEXT NOT NULL DEFAULT '',
      number TEXT NOT NULL DEFAULT '',
      question TEXT NOT NULL DEFAULT '',
      answers_json TEXT NOT NULL DEFAULT '[]',
      diagram_present INTEGER NOT NULL DEFAULT 0,
      raw_json TEXT NOT NULL DEFAULT '{}',
      created_at INTEGER NOT NULL,
      import_id INTEGER,
      FOREIGN KEY (import_id) REFERENCES imports(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_questions_exam ON questions(exam);
    CREATE INDEX IF NOT EXISTS idx_questions_year ON questions(year);
    CREATE INDEX IF NOT EXISTS idx_questions_subject ON questions(subject);

    CREATE TABLE IF NOT EXISTS question_meta (
      question_id TEXT PRIMARY KEY,
      status TEXT NOT NULL CHECK (status IN ('unreviewed','correct','needs_recheck')),
      note TEXT NOT NULL DEFAULT '',
      updated_at INTEGER NOT NULL,
      FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
    );
  `)
  db.run(
    "INSERT OR REPLACE INTO schema_meta (key, value) VALUES ('version', ?)",
    [String(SCHEMA_VERSION)]
  )
}

type MetaRow = {
  question_id: string
  status: QuestionStatus
  note: string
  updated_at: number
}

type QuestionRow = {
  id: string
  exam: string
  subject: string
  month: string
  year: string
  paper: string
  number: string
  question: string
  answers_json: string
  diagram_present: number
  raw_json: string
  created_at: number
  import_id: number | null
}

function rowToQuestion(row: QuestionRow): Question {
  let answers: { label: string; value: string }[] = []
  try {
    const parsed = JSON.parse(row.answers_json)
    if (Array.isArray(parsed)) answers = parsed
  } catch {
    answers = []
  }
  return {
    id: row.id,
    exam: row.exam,
    subject: row.subject,
    month: row.month,
    year: row.year,
    paper: row.paper,
    number: row.number,
    question: row.question,
    answers,
    diagramPresent: row.diagram_present === 1,
  }
}

export interface ImportResult {
  inserted: number
  replaced: boolean
  importId: number
}

export function useDatabase() {
  const dbRef = useRef<Database | null>(null)
  const [ready, setReady] = useState(false)
  const [questions, setQuestions] = useState<Question[]>([])
  const [metas, setMetas] = useState<Record<string, MetaRow>>({})

  const refresh = useCallback(() => {
    const db = dbRef.current
    if (!db) return
    const qRes = db.exec(
      `SELECT id, exam, subject, month, year, paper, number, question,
              answers_json, diagram_present, raw_json, created_at, import_id
         FROM questions
         ORDER BY exam, year, subject, paper, CAST(number AS INTEGER), number, created_at`
    )
    const qList: Question[] = []
    if (qRes[0]) {
      const { columns, values } = qRes[0]
      for (const row of values) {
        const rec: Record<string, unknown> = {}
        columns.forEach((c, i) => (rec[c] = row[i]))
        qList.push(rowToQuestion(rec as unknown as QuestionRow))
      }
    }

    const mRes = db.exec(
      "SELECT question_id, status, note, updated_at FROM question_meta"
    )
    const mMap: Record<string, MetaRow> = {}
    if (mRes[0]) {
      const { columns, values } = mRes[0]
      for (const row of values) {
        const rec: Record<string, unknown> = {}
        columns.forEach((c, i) => (rec[c] = row[i]))
        mMap[rec.question_id as string] = rec as unknown as MetaRow
      }
    }

    setQuestions(qList)
    setMetas(mMap)
  }, [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const SQL = await getSql()
      const existing = loadDbBytes()
      const db = existing ? new SQL.Database(existing) : new SQL.Database()
      const previousVersion = existing ? readSchemaVersion(db) : 0
      if (previousVersion < SCHEMA_VERSION) {
        if (previousVersion >= 3) {
          // v3 -> v4: drop the string_overrides table that the new
          // LaTeX-helper-based string checker no longer needs.
          db.exec("DROP TABLE IF EXISTS string_overrides")
        }
        createSchema(db)
      }
      if (!existing) persistDb(db)
      if (cancelled) return
      dbRef.current = db
      setReady(true)
      refresh()
    })()
    return () => {
      cancelled = true
    }
  }, [refresh])

  const getMeta = useCallback(
    (questionId: string): MetaRow => {
      return (
        metas[questionId] ?? {
          question_id: questionId,
          status: "unreviewed",
          note: "",
          updated_at: 0,
        }
      )
    },
    [metas]
  )

  const setStatus = useCallback(
    (questionId: string, status: QuestionStatus) => {
      const db = dbRef.current
      if (!db) return
      const existing = metas[questionId]
      const note = existing?.note ?? ""
      const now = Date.now()
      db.run(
        `INSERT INTO question_meta (question_id, status, note, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(question_id) DO UPDATE SET
           status = excluded.status,
           updated_at = excluded.updated_at`,
        [questionId, status, note, now]
      )
      persistDb(db)
      refresh()
    },
    [metas, refresh]
  )

  const setNote = useCallback(
    (questionId: string, note: string) => {
      const db = dbRef.current
      if (!db) return
      const existing = metas[questionId]
      const status = existing?.status ?? "unreviewed"
      const now = Date.now()
      db.run(
        `INSERT INTO question_meta (question_id, status, note, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(question_id) DO UPDATE SET
           note = excluded.note,
           updated_at = excluded.updated_at`,
        [questionId, status, note, now]
      )
      persistDb(db)
      refresh()
    },
    [metas, refresh]
  )

  const clearMeta = useCallback(
    (questionId: string) => {
      const db = dbRef.current
      if (!db) return
      db.run("DELETE FROM question_meta WHERE question_id = ?", [questionId])
      persistDb(db)
      refresh()
    },
    [refresh]
  )

  const importQuestions = useCallback(
    (
      raw: unknown,
      options: { source?: string; replace?: boolean } = {}
    ): ImportResult => {
      const db = dbRef.current
      if (!db) throw new Error("Database not ready")
      if (!Array.isArray(raw)) throw new Error("JSON must be an array")

      const replace = options.replace ?? true
      const source = options.source ?? "import"
      const now = Date.now()

      db.run("BEGIN")
      try {
        if (replace) {
          db.run("DELETE FROM questions")
        }
        const importRes = db.run(
          "INSERT INTO imports (imported_at, source, count) VALUES (?, ?, ?)",
          [now, source, 0]
        )
        const importId = Number(importRes)

        let inserted = 0
        for (let i = 0; i < raw.length; i++) {
          const item = raw[i] as RawQuestion
          if (!item || typeof item !== "object") continue
          const q = normaliseQuestion(item, i)
          const answersJson = JSON.stringify(q.answers)
          const rawJson = JSON.stringify(item)
          db.run(
            `INSERT OR REPLACE INTO questions
               (id, exam, subject, month, year, paper, number, question,
                answers_json, diagram_present, raw_json, created_at, import_id)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              q.id,
              q.exam,
              q.subject,
              q.month,
              q.year,
              q.paper,
              q.number,
              q.question,
              answersJson,
              q.diagramPresent ? 1 : 0,
              rawJson,
              now,
              importId,
            ]
          )
          inserted++
        }
        db.run("UPDATE imports SET count = ? WHERE id = ?", [inserted, importId])
        db.run("COMMIT")
      } catch (err) {
        db.run("ROLLBACK")
        throw err
      }
      persistDb(db)
      refresh()
      return { inserted: raw.length, replaced: replace, importId: 0 }
    },
    [refresh]
  )

  const clearQuestions = useCallback(() => {
    const db = dbRef.current
    if (!db) return
    db.run("DELETE FROM questions")
    persistDb(db)
    refresh()
  }, [refresh])

  /**
   * Updates the `question` text for a specific question row.
   */
  const updateQuestionText = useCallback(
    (questionId: string, newText: string) => {
      const db = dbRef.current
      if (!db) return
      db.run(
        "UPDATE questions SET question = ? WHERE id = ?",
        [newText, questionId]
      )
      persistDb(db)
      refresh()
    },
    [refresh]
  )

  /**
   * Updates a single answer (by its letter, A..F) on a specific question.
   */
  const updateAnswerText = useCallback(
    (questionId: string, letter: string, newText: string) => {
      const db = dbRef.current
      if (!db) return
      const res = db.exec(
        "SELECT answers_json FROM questions WHERE id = ?",
        [questionId]
      )
      if (!res[0]) return
      const current: { label: string; value: string }[] = JSON.parse(
        res[0].values[0][0] as string
      )
      const next = current.map((a) =>
        a.label === letter ? { ...a, value: newText } : a
      )
      db.run(
        "UPDATE questions SET answers_json = ? WHERE id = ?",
        [JSON.stringify(next), questionId]
      )
      persistDb(db)
      refresh()
    },
    [refresh]
  )

  return {
    ready,
    questions,
    metas,
    getMeta,
    setStatus,
    setNote,
    clearMeta,
    importQuestions,
    clearQuestions,
    updateQuestionText,
    updateAnswerText,
  }
}

export type DatabaseAPI = ReturnType<typeof useDatabase>
