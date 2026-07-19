import { useMemo } from "react"
import katex from "katex"

type Segment =
  | { type: "text"; value: string }
  | { type: "math"; value: string; display: boolean }

/**
 * Splits a string into text and math segments. Recognised delimiters:
 *   \( ... \)   inline math
 *   \[ ... \]   display math
 *   $ ... $     inline math
 *   $$ ... $$   display math
 */
function splitMath(input: string): Segment[] {
  const segments: Segment[] = []
  let i = 0
  let buffer = ""

  const flushText = () => {
    if (buffer.length > 0) {
      segments.push({ type: "text", value: buffer })
      buffer = ""
    }
  }

  while (i < input.length) {
    // Display math $$...$$
    if (input.startsWith("$$", i)) {
      const end = input.indexOf("$$", i + 2)
      if (end !== -1) {
        flushText()
        segments.push({ type: "math", value: input.slice(i + 2, end), display: true })
        i = end + 2
        continue
      }
    }
    // Display math \[...\]
    if (input.startsWith("\\[", i)) {
      const end = input.indexOf("\\]", i + 2)
      if (end !== -1) {
        const inner = input.slice(i + 2, end)
        const lines = inner.split("\n")
        for (let l = 0; l < lines.length; l++) {
          if (l > 0) {
            flushText()
            segments.push({ type: "text", value: "\n" })
          }
          const line = lines[l].trim()
          if (!line) continue
          const isOnlyText = /^\s*(\\text\{[^{}]*\}\s*)+$/.test(line)
          if (isOnlyText) {
            flushText()
            buffer += [...line.matchAll(/\\text\{([^{}]*)\}/g)]
              .map((m) => m[1])
              .join(" ")
          } else {
            flushText()
            segments.push({ type: "math", value: line, display: true })
          }
        }
        i = end + 2
        continue
      }
    }
    // Inline math \(...\)
    if (input.startsWith("\\(", i)) {
      const end = input.indexOf("\\)", i + 2)
      if (end !== -1) {
        const inner = input.slice(i + 2, end)
        const lines = inner.split("\n")
        for (let l = 0; l < lines.length; l++) {
          if (l > 0) {
            flushText()
            segments.push({ type: "text", value: "\n" })
          }
          const line = lines[l].trim()
          if (!line) continue
          const isOnlyText = /^\s*(\\text\{[^{}]*\}\s*)+$/.test(line)
          if (isOnlyText) {
            flushText()
            buffer += [...line.matchAll(/\\text\{([^{}]*)\}/g)]
              .map((m) => m[1])
              .join(" ")
          } else {
            flushText()
            segments.push({ type: "math", value: line, display: false })
          }
        }
        i = end + 2
        continue
      }
    }
    // \text{...} outside math delimiters — treat content as text
    if (input.startsWith("\\text{", i)) {
      let depth = 1
      let j = i + 6
      while (j < input.length && depth > 0) {
        if (input[j] === "{") depth++
        else if (input[j] === "}") depth--
        j++
      }
      if (depth === 0) {
        buffer += input.slice(i + 6, j - 1)
        i = j
        continue
      }
    }
    // Inline math $...$  (only when not preceded by a word char on left side
    // and not followed by a digit on the right - simple heuristic to avoid
    // matching prices). We only treat $ as a delimiter if the previous char
    // in the buffer isn't a letter/digit.
    if (input[i] === "$") {
      const prev = buffer.length > 0 ? buffer[buffer.length - 1] : " "
      if (!/[A-Za-z0-9]/.test(prev)) {
        const end = input.indexOf("$", i + 1)
        if (end !== -1 && end !== i + 1) {
          flushText()
          segments.push({ type: "math", value: input.slice(i + 1, end), display: false })
          i = end + 1
          continue
        }
      }
    }
    buffer += input[i]
    i++
  }
  flushText()
  return segments
}

function renderMath(value: string, display: boolean): string {
  const cleaned = value.replace(/\n/g, " ")
  try {
    return katex.renderToString(cleaned, {
      displayMode: false,
      throwOnError: false,
      output: "html",
      strict: "ignore",
    })
  } catch (err) {
    console.warn("KaTeX render failed", err)
    return `<code>${value}</code>`
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
}

function formatText(value: string): string {
  return escapeHtml(value)
    .replace(/\n/g, "<br/>")
}

export interface LaTeXProps {
  text: string
  className?: string
}

export function LaTeX({ text, className }: LaTeXProps) {
  const html = useMemo(() => {
    if (!text) return ""
    const cleaned = text.replace(/\\n/g, "\n")
    const segments = splitMath(cleaned)
    return segments
      .map((seg) => {
        if (seg.type === "math") return renderMath(seg.value, seg.display)
        return formatText(seg.value)
      })
      .join("")
  }, [text])

  return (
    <span
      className={className ?? "latex-inline"}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
