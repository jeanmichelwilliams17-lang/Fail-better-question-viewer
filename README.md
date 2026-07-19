# Fail Better — Question Viewer

A small React + TypeScript web viewer for reviewing exam multiple-choice
questions written in LaTeX. Designed to mirror the styling language of
the [6TSSREACT-Revamped](../6TSSREACT-Revamped) project (same shadcn/ui
components, Tailwind v4 theme, blue-600 header bar, etc.).

## Features

- **JSON import** — drop in the same shape of JSON described in the prompt
  (Exam, Subject, Month, Year, Paper, Number, Question, Answer A..F,
  Diagram Present). Import dialog has three modes:
  - **Upload file** — pick a `.json` from disk
  - **Paste JSON** — paste a raw array into a textarea
  - **Sample** — load the bundled dataset
  Merge-or-replace toggle on every import. Original raw JSON is preserved
  per-question so nothing is lost.
- **LaTeX rendering** — KaTeX is used under the hood. `\( ... \)`, `\[ ... \]`,
  `$...$` and `$$...$$` math segments are rendered automatically alongside
  plain text, just like `LaTeXSwiftUI` does on iOS.
- **Everything lives in SQLite** — both the imported question bank and the
  review metadata (status + note) are stored in a real SQLite database
  running in the browser via [sql.js](https://github.com/sql-js/sql.js)
  (SQLite compiled to WebAssembly). Every write is exported to
  `localStorage["fbqv.db.v1"]` as a base64-encoded SQLite file. Reload
  the page, close the tab, come back next week — the data is still there.
- **One-by-one navigation** — the main selector is a dropdown grouped by
  `Exam · Year · Subject`. The current question's exam, year, paper,
  number and a short preview are shown in the trigger, and the list shows
  the status badge for every option. `Prev` / `Next` chevron buttons (and
  `←` / `→` keys) cycle through the filtered set.
- **Inline edit** — the **Question** card and every **Answer** row in the
  main viewer have an `Edit` button that swaps the rendered LaTeX for a
  monospace textarea with a live KaTeX preview underneath. Saves go
  straight back into the `questions` table.
- **String Checker** — a dedicated full-page view (toolbar button) that
  walks every unique question / answer string in the database and shows
  three columns side-by-side: **Original** (as imported), **Converted**
  (auto-applied normalisation rules with the rules that fired shown as
  chips), and a **Live preview** of the *current* value. Each card has a
  checkbox to mark the string as `Checked`, an `Override` button to
  manually edit the value (with quick "use original" / "use converted" /
  "clear override" shortcuts), and a usage summary listing every question
  / answer slot that references the string. Overrides live in the
  `string_overrides` table and propagate to every question that uses the
  same text, and the Question cards display an "Edited" badge when an
  override is active.
- **Filtering** — by status, year, subject, diagram presence, and full-text
  search across the question, answers and recheck note.
- **Sorting** — default order, year (asc/desc), exam, subject, or
  recheck-first.
- **Excel export** — exports the **currently visible (filtered + sorted)**
  set of questions to `.xlsx` via ExcelJS. Columns include:
  - `Question` — plain text (LaTeX delimiters stripped)
  - **`LaTeX Source (LaTeXSwiftUI)`** — the original question text wrapped
    exactly as `LaTeX("...").parsingMode(.onlyEquations)` (with proper
    quote escaping) so the export round-trips straight into the SwiftUI
    app
  - `Answer A`..`Answer F`, `Diagram Present`, `Status`, `Recheck Note`
  Status cells are coloured green / amber for at-a-glance scanning.
- **Keyboard shortcuts** — `C` correct, `R` recheck, `U` unreviewed,
  `←/→` navigate.
- **Light + dark theme** — same theme provider used in the reference app.

## Project layout

```
src/
  App.tsx                   Top-level layout + view switching
  main.tsx                  React entry point
  index.css                 Tailwind v4 + theme tokens (matches reference)
  types.ts                  Shared types
  components/
    AppHeader.tsx           Blue top bar with import / theme / view toggle
    FilterBar.tsx           Search + status/year/subject/diagram filters
    QuestionSelector.tsx    Big dropdown selector (groups by exam/year/subject)
    QuestionViewer.tsx      Single-question view + status + note + inline edit
    StringChecker.tsx       Per-string original vs. converted + edit + check-off
    LaTeX.tsx               KaTeX-backed renderer that splits text + math
    ExportButton.tsx        ExcelJS export with the LaTeX-SwiftUI columns
    ImportDialog.tsx        Upload / paste / sample import dialog
    ThemeProvider.tsx       Light/dark theme context
    ThemeToggle.tsx
    ui/                     shadcn/ui primitives (button, card, table, ...)
  hooks/
    useDatabase.ts          sql.js wrapper — schema, queries, persistence
  lib/
    parse.ts                Raw JSON → internal `Question` normaliser
    convertLatex.ts         Normalisation rules ($$..$$ / $..$ / spacing)
    extractStrings.ts       Unique-string extraction + usage map
    applyOverrides.ts       Apply string_overrides to questions for display
    dbActions.ts            Convenience wrappers (import file, paste, sample)
    utils.ts                `cn` helper
  data/
    sample.json             10 sample questions (CAPE & CSEC)
```

## SQLite schema

```sql
CREATE TABLE imports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  imported_at INTEGER NOT NULL,
  source TEXT NOT NULL,
  count INTEGER NOT NULL
);

CREATE TABLE questions (
  id TEXT PRIMARY KEY,
  exam TEXT, subject TEXT, month TEXT, year TEXT, paper TEXT, number TEXT,
  question TEXT, answers_json TEXT, diagram_present INTEGER,
  raw_json TEXT, created_at INTEGER, import_id INTEGER,
  FOREIGN KEY (import_id) REFERENCES imports(id) ON DELETE SET NULL
);

CREATE TABLE question_meta (
  question_id TEXT PRIMARY KEY,
  status TEXT CHECK (status IN ('unreviewed','correct','needs_recheck')),
  note TEXT, updated_at INTEGER,
  FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
);

CREATE TABLE string_overrides (
  string_key TEXT PRIMARY KEY,
  checked INTEGER NOT NULL DEFAULT 0,
  override TEXT,
  updated_at INTEGER NOT NULL
);
```

Deleting from `questions` automatically removes the associated
`question_meta` rows (cascade), so the two tables stay consistent.

## Running

```bash
npm install
npm run dev      # http://localhost:5174
npm run build    # production build
npm run preview  # serve the build
```

No backend, no auth — open the dev server, click **Import** in the header
(then choose Upload / Paste / Sample) and start reviewing.

## JSON schema

```jsonc
[
  {
    "Exam": "CAPE",
    "Subject": "Pure Mathematics",
    "Month": "May",
    "Year": "2024",
    "Paper": "1",
    "Number": "1",
    "Question": "\\( \\frac{\\sqrt{x}-\\sqrt{y}}{\\sqrt{x}+\\sqrt{y}} \\) may be expressed as",
    "Answer A": "\\( \\frac{x+y-2\\sqrt{xy}}{x-y} \\)",
    "Answer B": "\\( \\frac{x-y+2\\sqrt{xy}}{x+y} \\)",
    "Answer C": "\\( \\frac{x+y}{x-y} \\)",
    "Answer D": "\\( \\frac{x-y}{x+y} \\)",
    "Diagram Present": "FALSE"
  }
]
```

`Answer E`/`Answer F` are also picked up automatically. `Diagram Present`
accepts `"TRUE"`/`"FALSE"` strings or booleans. Math can be inline (`\(...\)`)
or display (`\[...\]` / `$$...$$`).

## Where the data lives

| What                              | Where                                        |
| --------------------------------- | -------------------------------------------- |
| Question bank + review metadata   | `localStorage["fbqv.db.v1"]` (base64 SQLite) |
| Theme preference                  | `localStorage["fbqv.theme"]`                 |

To wipe everything, clear the site's storage in DevTools → Application →
Local Storage.

## Why sql.js?

`better-sqlite3` is Node-only, so it can't run in the browser. `sql.js` is
the official SQLite WebAssembly build, which means the same SQL surface —
including `CHECK` constraints, `ON CONFLICT` upserts and `FOREIGN KEY ...
ON DELETE CASCADE` — works inside the tab. The database is exported with
`db.export()` and saved to `localStorage` after every write. That gives
you a portable, queryable, real SQLite file even though everything is
local.
