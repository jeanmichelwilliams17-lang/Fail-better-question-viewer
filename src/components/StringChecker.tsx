import { useMemo, useState } from "react"
import { ArrowLeft, ClipboardCopy, Eraser, FileType2, Type } from "lucide-react"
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

interface StringCheckerProps {
  onBack: () => void
}

const PLACEHOLDER =
  "Paste a question, answer, or any LaTeX-bearing string here…\n\nExample:\n  The roots of \\(x^2 - 5x + 6 = 0\\) are A. 1 and 6  B. 2 and 3  C. -1 and -6  D. -2 and -3"

/**
 * Wraps the input in the exact LaTeXSwiftUI source form:
 *   LaTeX("...").parsingMode(.onlyEquations)
 * Backslashes and double-quotes are escaped for valid Swift string syntax.
 */
function toLatexSource(text: string): string {
  const escaped = text.replace(/\\/g, "\\\\").replace(/"/g, '\\"')
  return `LaTeX("${escaped}").parsingMode(.onlyEquations)`
}

/**
 * Strips LaTeX delimiters so the output reads as plain prose with the
 * math inline. Mirrors the "Question" column in the Excel export.
 */
function toNormalString(s: string): string {
  return s
    .replace(/\\\(([\s\S]*?)\\\)/g, "$1")
    .replace(/\\\[([s\S]*?)\\\]/g, "$1")
    .replace(/\$\$([\s\S]*?)\$\$/g, "$1")
    .replace(/\$([^$]+)\$/g, "$1")
    .replace(/\\n/g, "\n")
}

export function StringChecker({ onBack }: StringCheckerProps) {
  const [input, setInput] = useState("")

  const displayText = input
  const latexSource = useMemo(() => toLatexSource(displayText), [displayText])
  const normalString = useMemo(() => toNormalString(displayText), [displayText])
  const hasInput = displayText.trim().length > 0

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
              <CardTitle className="text-lg">LaTeX helper</CardTitle>
              <CardDescription className="text-xs">
                Paste any string to preview it and copy the rendered text or
                the LaTeXSwiftUI source form.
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
            Paste a string above to see the display, LaTeX source, and normal
            string outputs.
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Display</CardTitle>
              <CardDescription className="text-xs">
                How the string looks once rendered.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border bg-background p-4 text-sm leading-relaxed min-h-12">
                <LaTeX text={displayText} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <FileType2 className="h-4 w-4" />
                  LaTeX source
                </CardTitle>
                <CardDescription className="text-xs">
                  Ready to paste into a <code>LaTeX(...)</code> call in Swift
                  (LaTeXSwiftUI).
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => copy(latexSource)}
              >
                <ClipboardCopy className="h-4 w-4" />
                Copy
              </Button>
            </CardHeader>
            <CardContent>
              <pre className="rounded-md border bg-muted/30 p-3 text-xs whitespace-pre-wrap break-words font-mono">
                {latexSource}
              </pre>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Type className="h-4 w-4" />
                  Normal string
                </CardTitle>
                <CardDescription className="text-xs">
                  Plain text with the LaTeX delimiters stripped.
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => copy(normalString)}
              >
                <ClipboardCopy className="h-4 w-4" />
                Copy
              </Button>
            </CardHeader>
            <CardContent>
              <pre className="rounded-md border bg-muted/30 p-3 text-sm whitespace-pre-wrap break-words font-sans">
                {normalString}
              </pre>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
