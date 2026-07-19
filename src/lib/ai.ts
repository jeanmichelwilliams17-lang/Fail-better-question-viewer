import type { RawQuestion } from "@/types"

// ---------------------------------------------------------------------------
// Primary prompt: single-line record format
// ---------------------------------------------------------------------------
// Each question is ONE line. Fields are separated by ~~~ (3 tildes).
// The entire line is wrapped in ~~~~~ (5 tildes) at both ends.
// LaTeX is written raw — no quoting, no doubling of backslashes.
//
// Example output line:
// ~~~~~Exam: CAPE~~~Subject: Pure Mathematics~~~Month: May~~~Year: 2024~~~Paper: 1~~~Number: 1~~~Question: \text{Find } \frac{d}{dx}(\sqrt{7x^2+4}):~~~Answer A: \frac{14x}{\sqrt{7x^2+4}}~~~Answer B: \frac{7x}{\sqrt{7x^2+4}}~~~Answer C: 14x\sqrt{7x^2+4}~~~Answer D: \frac{x}{\sqrt{7x^2+4}}~~~Diagram Present: false~~~~~
// ~~~~~Exam: CSEC~~~Subject: Physics~~~Month: January~~~Year: 2023~~~Paper: 1~~~Number: 5~~~Question: \text{Which of the following represents a balanced equation for the reaction between aqueous silver nitrate and aqueous sodium chloride?}~~~Diagram Present: false~~~~~
// ---------------------------------------------------------------------------
const EXTRACT_PROMPT = `You are a precise exam-question extractor.

Extract every question from the supplied PDF. Output each question as a SINGLE LINE. One question per line, nothing else.

## Line format

~~~~~Exam: <value>~~~Subject: <value>~~~Month: <value>~~~Year: <value>~~~Paper: <value>~~~Number: <value>~~~Question: <value>~~~Answer A: <value>~~~Answer B: <value>~~~Answer C: <value>~~~Answer D: <value>~~~Diagram Present: <true or false>~~~~~

## Rules

1. Each line starts and ends with ~~~~~. Fields separated by ~~~ (three tildes), formatted as FieldName: value.
2. Omit answer lines that don't exist. NEVER put A., B., C., D. labels inside answer text.
3. Diagram Present is true only when the question references a figure or diagram; otherwise false.
4. Output ONLY the question lines — no prose, blank lines, markdown, or code fences.
5. Do NOT double-escape backslashes. Write \( not \\(, \frac not \\frac, \text not \\text.
6. Use \\text{} to wrap plain English text. When text is mixed with inline math, alternate \\text{} and \\( \\) delimiters.
7. For lists (I., II., (a), (b), 1., 2., etc.), put \\n before each item. Example: "Which statements are true?\\nI. It returns to its starting point.\\nII. It has zero acceleration."

## LaTeX rules

Write LaTeX as it naturally appears in the PDF. Use \\text{} for plain English and \\( ... \\) for math. Mix them freely:
- \\text{...} wraps plain English text
- \\( ... \\) or \\[ ... \\] for math expressions
- \\text{} INSIDE math delimiters for words within formulas (e.g. \\( 0.895\\,\\text{m} \\))
- Do NOT use dollar signs as math delimiters

Examples:
  Question: \text{Which of the following represents a balanced equation for the reaction between aqueous silver nitrate and aqueous sodium chloride?}
  Question: \text{A boat has a velocity of } -2\mathbf{j} \text{ km/h in still water. In a current of } 3\mathbf{i} \text{ km/h, what is its resultant velocity vector } \mathbf{v}?
  Question: \text{An object of mass } \( m \) \text{ weighs } \( w \) \text{ on Earth. On the moon:}
  Answer A: \text{Mass } \( m \) \text{; weight less than } \( w \)
  Answer A: \( 0.895\,\text{m} \)

## Full example output line

~~~~~Exam: CAPE~~~Subject: Pure Mathematics~~~Month: May~~~Year: 2024~~~Paper: 1~~~Number: 1~~~Question: \text{Find } \( \frac{d}{dx}(\sqrt{7x^2+4}) \):~~~Answer A: \( \frac{14x}{\sqrt{7x^2+4}} \)~~~Answer B: \( \frac{7x}{\sqrt{7x^2+4}} \)~~~Answer C: \( 14x\sqrt{7x^2+4} \)~~~Answer D: \( \frac{x}{\sqrt{7x^2+4}} \)~~~Diagram Present: false~~~~~
~~~~~Exam: CSEC~~~Subject: Physics~~~Month: January~~~Year: 2023~~~Paper: 1~~~Number: 5~~~Question: \text{Under constant net force, which quantity remains unchanged?}~~~Answer A: \text{Acceleration}~~~Answer B: \text{Kinetic energy}~~~Answer C: \text{Velocity}~~~Answer D: \text{Displacement}~~~Diagram Present: false~~~~~`

// ---------------------------------------------------------------------------
// Normalize field values: collapse \\( → \(, \\frac → \frac, etc.
// Some AI models double-escape backslashes thinking they are in a string context.
// ---------------------------------------------------------------------------
function unescapeLatex(value: string): string {
  // Replace every \\ (two backslashes) with a single backslash.
  // This turns \\( → \(, \\frac → \frac, \\text → \text, etc.
  return value.replace(/\\\\/g, "\\")
}

// ---------------------------------------------------------------------------
// Parse the single-line ~~~~~ record format
// Each question is one line: ~~~~~Field: val~~~Field: val~~~~~
// ---------------------------------------------------------------------------
export function parseSingleLineBlocks(text: string): RawQuestion[] {
  const LETTERS = ["A", "B", "C", "D", "E", "F"] as const
  const results: RawQuestion[] = []

  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim()
    if (!line.startsWith("~~~~~") || !line.endsWith("~~~~~")) continue

    // Strip the ~~~~~ sentinels and split fields by ~~~
    const inner = line.slice(5, -5)
    const parts = inner.split("~~~")

    const q: Record<string, string> = {}
    for (const part of parts) {
      const ci = part.indexOf(": ")
      if (ci === -1) continue
      const key = part.slice(0, ci).trim()
      const value = unescapeLatex(part.slice(ci + 2).trim())
      if (key) q[key] = value
    }

    if (!q["Question"]) continue

    const raw: RawQuestion = {
      Exam: q["Exam"] ?? "Imported",
      Subject: q["Subject"] ?? "",
      Month: q["Month"] ?? "",
      Year: q["Year"] ?? "",
      Paper: q["Paper"] ?? "1",
      Number: q["Number"] ?? String(results.length + 1),
      Question: q["Question"],
      "Diagram Present":
        q["Diagram Present"]?.toLowerCase() === "true" ? "TRUE" : "FALSE",
    }

    for (const letter of LETTERS) {
      const val = q[`Answer ${letter}`]
      if (val) raw[`Answer ${letter}`] = val
    }

    results.push(raw)
  }

  return results
}

// ---------------------------------------------------------------------------
// Keep the multi-line block format as a fallback parser
// (used by dbActions for backward-compatible paste handling)
// ---------------------------------------------------------------------------
export function parseBlockFormat(text: string): RawQuestion[] {
  const LETTERS = ["A", "B", "C", "D", "E", "F"] as const
  const blocks = text.split(/(?:^|\n)\s*~~~\s*(?:\n|$)/)
  const results: RawQuestion[] = []

  for (const block of blocks) {
    const trimmed = block.trim()
    if (!trimmed) continue

    const q: Record<string, string> = {}
    for (const line of trimmed.split("\n")) {
      const ci = line.indexOf(": ")
      if (ci === -1) continue
      const key = line.slice(0, ci).trim()
      const value = unescapeLatex(line.slice(ci + 2).trim())
      if (key) q[key] = value
    }

    if (!q["Question"]) continue

    const raw: RawQuestion = {
      Exam: q["Exam"] ?? "Imported",
      Subject: q["Subject"] ?? "",
      Month: q["Month"] ?? "",
      Year: q["Year"] ?? "",
      Paper: q["Paper"] ?? "1",
      Number: q["Number"] ?? String(results.length + 1),
      Question: q["Question"],
      "Diagram Present":
        q["Diagram Present"]?.toLowerCase() === "true" ? "TRUE" : "FALSE",
    }

    for (const letter of LETTERS) {
      const val = q[`Answer ${letter}`]
      if (val) raw[`Answer ${letter}`] = val
    }

    results.push(raw)
  }

  return results
}

// ---------------------------------------------------------------------------
// Parse the simple 2-column Q/A pair format (tab or ~~~ separated)
// Used when the paste contains no field labels at all.
// ---------------------------------------------------------------------------
export function parseQALines(text: string): RawQuestion[] {
  const results: RawQuestion[] = []

  for (const rawLine of text.split("\n")) {
    const sepMatch = rawLine.match(/~~~|\t/)
    if (!sepMatch) continue

    const sepIdx = rawLine.indexOf(sepMatch[0])
    const question = rawLine.slice(0, sepIdx).trim()
    const answer = rawLine.slice(sepIdx + sepMatch[0].length).trim()

    if (!question) continue

    const raw: RawQuestion = {
      Exam: "Imported",
      Subject: "",
      Month: "",
      Year: "",
      Paper: "1",
      Number: String(results.length + 1),
      Question: question,
    }
    if (answer) raw["Answer A"] = answer
    results.push(raw)
  }

  return results
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result as string
      resolve(result.split(",")[1])
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

// ---------------------------------------------------------------------------
// AI call wrappers
// ---------------------------------------------------------------------------
async function callGemini(pdfBase64: string, apiKey: string): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: EXTRACT_PROMPT },
            {
              inlineData: {
                mimeType: "application/pdf",
                data: pdfBase64,
              },
            },
          ],
        },
      ],
    }),
  })
  if (!res.ok) {
    const err = await res.text()
    throw new Error(`Gemini (${res.status}): ${err}`)
  }
  const data = await res.json()
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text
  if (!text) throw new Error("Gemini returned an empty response")
  return text
}

async function callOpenAICompatible(
  pdfBase64: string,
  apiKey: string,
  endpoint: string,
  model: string,
  provider: string
): Promise<string> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: EXTRACT_PROMPT },
            {
              type: "image_url",
              image_url: {
                url: `data:application/pdf;base64,${pdfBase64}`,
              },
            },
          ],
        },
      ],
      max_tokens: 16384,
    }),
  })
  if (!res.ok) {
    const err = await res.text()
    throw new Error(`${provider} (${res.status}): ${err}`)
  }
  const data = await res.json()
  const text = data?.choices?.[0]?.message?.content
  if (!text) throw new Error(`${provider} returned an empty response`)
  return text
}

// ---------------------------------------------------------------------------
// Provider list
// ---------------------------------------------------------------------------
const PROVIDERS = [
  {
    name: "Gemini",
    keyName: "gemini" as const,
    call: (pdfBase64: string, key: string) => callGemini(pdfBase64, key),
  },
  {
    name: "Cerebras",
    keyName: "cerebras" as const,
    call: (pdfBase64: string, key: string) =>
      callOpenAICompatible(
        pdfBase64,
        key,
        "https://api.cerebras.ai/v1/chat/completions",
        "llama3.1-8b",
        "Cerebras"
      ),
  },
  {
    name: "Groq",
    keyName: "groq" as const,
    call: (pdfBase64: string, key: string) =>
      callOpenAICompatible(
        pdfBase64,
        key,
        "https://api.groq.com/openai/v1/chat/completions",
        "llama-3.3-70b-versatile",
        "Groq"
      ),
  },
  {
    name: "Grok",
    keyName: "grok" as const,
    call: (pdfBase64: string, key: string) =>
      callOpenAICompatible(
        pdfBase64,
        key,
        "https://api.x.ai/v1/chat/completions",
        "grok-2-latest",
        "Grok"
      ),
  },
]

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------
export interface ExtractionResult {
  questions: RawQuestion[]
  provider: string
}

export async function extractQuestionsFromPDF(
  file: File,
  apiKeys: Record<string, string>
): Promise<ExtractionResult> {
  const pdfBase64 = await readFileAsBase64(file)

  for (const provider of PROVIDERS) {
    const key = apiKeys[provider.keyName]
    if (!key) continue
    try {
      const text = await provider.call(pdfBase64, key)
      const questions = parseSingleLineBlocks(text)
      if (questions.length === 0) throw new Error("No questions extracted")
      return { questions, provider: provider.name }
    } catch (err) {
      console.warn(`${provider.name} failed:`, err)
    }
  }

  throw new Error(
    "All AI providers failed. Check your API keys and try again."
  )
}
