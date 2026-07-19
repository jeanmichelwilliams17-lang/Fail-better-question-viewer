import { useMemo, useState } from "react"
import {
  ArrowLeft,
  ClipboardCopy,
  Eraser,
  ArrowDownUp,
  Type,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { LaTeX } from "./LaTeX"

interface LatexDecoderProps {
  onBack: () => void
}

const PLACEHOLDER =
  'Paste one or more rendered LaTeX strings from the Excel export…\n\nEach line should be a full LaTeX("...").parsingMode(.onlyEquations) call.\n\nExample:\nLaTeX("The roots of $x^2 - 5x + 6 = 0$ are A. 1 and 6  B. 2 and 3").parsingMode(.onlyEquations)'

/**
 * Reverses the toRenderedLatex() conversion from ExportButton.tsx.
 * Takes a LaTeX("...").parsingMode(.onlyEquations) string and returns
 * text with \text{...} wrappers around prose and bare math expressions.
 *
 * Steps:
 * 1. Unwrap from LaTeX("...").parsingMode(...)
 * 2. Un-escape quotes and double-backslashes
 * 3. Split on $$...$$ and $...$ markers
 * 4. Reassemble: text → \text{...}, math → bare
 */
function fromRenderedLatex(input: string): string {
  let s = input.trim()

  // Strip the LaTeX("...").parsingMode(...) wrapper if present
  const match = s.match(/^LaTeX\("(.*)"\)\.parsingMode\([^)]+\)$/s)
  if (match) {
    s = match[1]
  }

  // Un-escape quotes
  s = s.replace(/\\"/g, '"')

  // Un-double backslashes (\\ → \)
  s = s.replace(/\\\\/g, "\x00BS\x00")
  s = s.replace(/\x00BS\x00/g, "\\")

  // Build a token list: alternating text and math segments
  const tokens: { kind: "text" | "math"; value: string }[] = []
  let cursor = 0

  while (cursor < s.length) {
    // Try $$...$$ first
    const ddMatch = s.slice(cursor).match(/^\$\$([\s\S]*?)\$\$/)
    if (ddMatch) {
      tokens.push({ kind: "math", value: ddMatch[1] })
      cursor += ddMatch[0].length
      continue
    }
    // Try $...$
    const dMatch = s.slice(cursor).match(/^\$([^$]+)\$/)
    if (dMatch) {
      tokens.push({ kind: "math", value: dMatch[1] })
      cursor += dMatch[0].length
      continue
    }
    // Otherwise consume until next $
    let next = s.indexOf("$", cursor)
    if (next === -1) next = s.length
    tokens.push({ kind: "text", value: s.slice(cursor, next) })
    cursor = next
  }

  // If no math was found, wrap the whole thing in \text{}
  if (!tokens.some((t) => t.kind === "math")) {
    return `\\text{${s}}`
  }

  // Reassemble: text → \text{...}, math → bare
  const result: string[] = []
  for (const token of tokens) {
    if (token.kind === "math") {
      if (token.value) result.push(token.value)
    } else {
      if (token.value) result.push(`\\text{${token.value}}`)
    }
  }

  return result.join(" ")
}

/**
 * Splits the rendered LaTeX string into segments for rendering.
 * For display we want to show the stored LaTeX form rendered via KaTeX.
 */
function decodeLine(input: string): string {
  return fromRenderedLatex(input)
}

export function LatexDecoder({ onBack }: LatexDecoderProps) {
  const [input, setInput] = useState("")

  const lines = useMemo(() => {
    if (!input.trim()) return []
    return input.split("\n").map((line) => line.trim()).filter(Boolean)
  }, [input])

  const decoded = useMemo(() => lines.map(decodeLine), [lines])

  const allDecoded = useMemo(() => decoded.join("\n"), [decoded])
  const hasInput = input.trim().length > 0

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
      try {
        document.execCommand("copy")
      } catch {
        /* ignore */
      }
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
              Back to review
            </Button>
            <div>
              <CardTitle className="text-lg">LaTeX decoder</CardTitle>
              <CardDescription className="text-xs">
                Paste rendered LaTeX strings from the Excel export to recover
                the original stored text (one per line).
              </CardDescription>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setInput("")}
            disabled={!hasInput}
          >
            <Eraser className="h-4 w-4" />
            Clear
          </Button>
        </CardHeader>
        <CardContent>
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={PLACEHOLDER}
            rows={6}
            className="font-mono text-xs h-40 max-h-60 overflow-y-auto resize-y"
          />
        </CardContent>
      </Card>

      {!hasInput ? (
        <Card>
          <CardContent className="text-center text-muted-foreground py-10">
            Paste one or more rendered LaTeX strings above to see the decoded
            original text.
          </CardContent>
        </Card>
      ) : (
        <>
          {lines.map((line, i) => (
            <Card key={i}>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <div className="flex items-center gap-2">
                  <ArrowDownUp className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <CardTitle className="text-sm">
                      Input {i + 1}
                    </CardTitle>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => copy(line)}
                >
                  <ClipboardCopy className="h-4 w-4" />
                  Copy
                </Button>
              </CardHeader>
              <CardContent>
                <pre className="rounded-md border bg-muted/30 p-3 text-xs whitespace-pre-wrap break-words font-mono">
                  {line}
                </pre>
              </CardContent>
            </Card>
          ))}

          {decoded.length > 0 && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Type className="h-4 w-4" />
                    Decoded output
                  </CardTitle>
                  <CardDescription className="text-xs">
                    The original stored LaTeX text. Each line is separated by a
                    blank line.
                  </CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => copy(allDecoded)}
                >
                  <ClipboardCopy className="h-4 w-4" />
                  Copy all
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                {decoded.map((d, i) => (
                  <div key={i}>
                    <div className="text-xs font-medium text-muted-foreground mb-1">
                      Line {i + 1} — rendered:
                    </div>
                    <div className="rounded-md border bg-background p-3 text-sm leading-relaxed mb-2">
                      <LaTeX text={d} />
                    </div>
                    <pre className="rounded-md border bg-muted/30 p-3 text-xs whitespace-pre-wrap break-words font-mono">
                      {d}
                    </pre>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  )
}
