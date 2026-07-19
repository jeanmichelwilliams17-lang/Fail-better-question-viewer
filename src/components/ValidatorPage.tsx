import { useMemo, useState } from "react"
import { ArrowLeft, ClipboardCopy, FileText } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"

interface ValidatorPageProps {
  onBack: () => void
}

function escapeCtrl(ch: string): string {
  const code = ch.charCodeAt(0)
  if (code < 0x20) {
    switch (code) {
      case 0x08: return "\\b"
      case 0x09: return "\\t"
      case 0x0a: return "\\n"
      case 0x0c: return "\\f"
      case 0x0d: return "\\r"
      default: return "\\u" + code.toString(16).padStart(4, "0")
    }
  }
  return ch
}

function fixJson(str: string): string {
  let result = ""
  let inString = false
  for (let i = 0; i < str.length; i++) {
    const ch = str[i]
    if (inString) {
      if (ch === "\\") {
        if (i + 1 < str.length) {
          const next = str[i + 1]
          if (
            ['"', "\\", "/", "b", "f", "n", "r", "t"].includes(next) ||
            next === "u"
          ) {
            result += "\\" + next
            i++
          } else {
            result += "\\\\" + escapeCtrl(next)
            i++
          }
        } else {
          result += "\\\\"
        }
      } else if (ch === '"') {
        result += ch
        inString = false
      } else if (ch.charCodeAt(0) < 0x20) {
        result += escapeCtrl(ch)
      } else {
        result += ch
      }
    } else {
      if (ch === '"') {
        result += ch
        inString = true
      } else {
        result += ch
      }
    }
  }
  return result
}

function cleanText(text: string): string {
  if (!text) return ""
  let t = text
  t = t.replace(/\\text\{([\s\S]*?)\}/g, "$1")
  t = t.replace(
    /LaTeX\((""|")([\s\S]*?)\1\)\.parsingMode\(\.onlyEquations\)/g,
    "$2"
  )
  t = t.replace(/\\/g, "")
  return t.split(/\s+/).join(" ")
}

interface Mismatch {
  Index: string
  Field: string
  Raw: string
  Validated: string
}

function validate(
  jsonStr: string
): { mismatches: Mismatch[]; error?: string } {
  let data: any[]
  const fixed = fixJson(jsonStr)
  try {
    data = JSON.parse(fixed)
  } catch (e: any) {
    return { mismatches: [], error: `Invalid JSON: ${e.message}` }
  }
  if (!Array.isArray(data)) {
    return { mismatches: [], error: "JSON must be an array of items" }
  }

  const fieldsToCheck: Record<string, string> = {
    Question: "Validated Question Code",
    "Answer A": "Validated Answer A Code",
    "Answer B": "Validated Answer B Code",
    "Answer C": "Validated Answer C Code",
    "Answer D": "Validated Answer D Code",
  }

  const mismatches: Mismatch[] = []

  for (const item of data) {
    const itemIndex = item.Index ?? `Unknown (Position ${data.indexOf(item)})`
    for (const [rawKey, validKey] of Object.entries(fieldsToCheck)) {
      const rawVal = item[rawKey] ?? ""
      const validVal = item[validKey] ?? ""
      if (cleanText(rawVal) !== cleanText(validVal)) {
        mismatches.push({
          Index: String(itemIndex),
          Field: rawKey,
          Raw: rawVal,
          Validated: validVal,
        })
      }
    }
  }

  return { mismatches }
}

export function ValidatorPage({ onBack }: ValidatorPageProps) {
  const [input, setInput] = useState("")

  const result = useMemo(() => validate(input), [input])
  const hasInput = input.trim().length > 0

  const affectedIndices = useMemo(() => {
    const set = new Set<string>()
    for (const m of result.mismatches) {
      set.add(m.Index)
    }
    return [...set]
  }, [result.mismatches])

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const ta = document.createElement("textarea")
      ta.value = text
      ta.style.position = "fixed"
      ta.style.opacity = "0"
      document.body.appendChild(ta)
      ta.select()
      document.execCommand("copy")
      document.body.removeChild(ta)
    }
  }

  return (
    <div className="flex-1 max-w-5xl w-full mx-auto p-3 sm:p-4 flex flex-col gap-3">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-3">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={onBack}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            <div>
              <CardTitle className="text-lg">Validator</CardTitle>
              <CardDescription className="text-xs">
                Paste a JSON array of questions to find mismatches between raw
                fields and Validated Code fields.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Paste a JSON array here…\n\n[\n  {\n    "Index": "1",\n    "Question": "\\\\text{...}",\n    "Validated Question Code": "LaTeX(\\"\\"...\\"\\").parsingMode(.onlyEquations)",\n    ...\n  }\n]`}
            rows={10}
            className="font-mono text-xs h-52 max-h-80 overflow-y-auto resize-y"
          />
        </CardContent>
      </Card>

      {result.error && (
        <Card className="border-red-400">
          <CardContent className="text-red-600 py-4">{result.error}</CardContent>
        </Card>
      )}

      {hasInput && !result.error && result.mismatches.length === 0 && (
        <Card className="border-green-400">
          <CardContent className="text-green-700 py-4">
            All questions and answers match their Validated Codes.
          </CardContent>
        </Card>
      )}

      {hasInput && !result.error && result.mismatches.length > 0 && (
        <>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Affected indices ({affectedIndices.length})
                </CardTitle>
                <CardDescription className="text-xs">
                  {result.mismatches.length} mismatch
                  {result.mismatches.length === 1 ? "" : "es"} across{" "}
                  {affectedIndices.length} question
                  {affectedIndices.length === 1 ? "" : "s"}
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => copy(affectedIndices.join("\n"))}
              >
                <ClipboardCopy className="h-4 w-4" />
                Copy list
              </Button>
            </CardHeader>
            <CardContent>
              <pre className="rounded-md border bg-muted/30 p-3 text-sm whitespace-pre-wrap break-words font-mono">
                {affectedIndices.join("\n")}
              </pre>
            </CardContent>
          </Card>

          {result.mismatches.map((m, i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">
                  Index {m.Index} &mdash; {m.Field}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                <div>
                  <span className="font-semibold text-muted-foreground">
                    Raw:
                  </span>
                  <pre className="mt-1 rounded border bg-background p-2 whitespace-pre-wrap break-words font-mono">
                    {m.Raw}
                  </pre>
                </div>
                <div>
                  <span className="font-semibold text-muted-foreground">
                    Validated Code:
                  </span>
                  <pre className="mt-1 rounded border bg-background p-2 whitespace-pre-wrap break-words font-mono">
                    {m.Validated}
                  </pre>
                </div>
              </CardContent>
            </Card>
          ))}
        </>
      )}
    </div>
  )
}
