import { useRef, useState } from "react"
import {
  FileJson,
  ClipboardPaste,
  Library,
  Loader2,
  Trash2,
  Sparkles,
} from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { dbActions } from "@/lib/dbActions"
import { extractQuestionsFromPDF } from "@/lib/ai"
import type { DatabaseAPI } from "@/hooks/useDatabase"

interface ImportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  db: DatabaseAPI
}

type ImportMode = "upload" | "paste" | "sample" | "ai"

export function ImportDialog({ open, onOpenChange, db }: ImportDialogProps) {
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [mode, setMode] = useState<ImportMode>("upload")
  const [pasteText, setPasteText] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [merge, setMerge] = useState(false)
  const [pickedFile, setPickedFile] = useState<File | null>(null)
  const [aiPdfFile, setAiPdfFile] = useState<File | null>(null)
  const [geminiKey, setGeminiKey] = useState(import.meta.env.VITE_GEMINI_API_KEY ?? "")
  const [cerebrasKey, setCerebrasKey] = useState(import.meta.env.VITE_CEREBRAS_API_KEY ?? "")
  const [groqKey, setGroqKey] = useState(import.meta.env.VITE_GROQ_API_KEY ?? "")
  const [grokKey, setGrokKey] = useState(import.meta.env.VITE_GROK_API_KEY ?? "")
  const [aiStatus, setAiStatus] = useState<string | null>(null)
  const [aiPreview, setAiPreview] = useState<string | null>(null)
  const pdfRef = useRef<HTMLInputElement | null>(null)

  const close = () => {
    if (busy) return
    setError(null)
    setPasteText("")
    setPickedFile(null)
    setAiPdfFile(null)
    setGeminiKey(import.meta.env.VITE_GEMINI_API_KEY ?? "")
    setCerebrasKey(import.meta.env.VITE_CEREBRAS_API_KEY ?? "")
    setGroqKey(import.meta.env.VITE_GROQ_API_KEY ?? "")
    setGrokKey(import.meta.env.VITE_GROK_API_KEY ?? "")
    setAiStatus(null)
    setAiPreview(null)
    onOpenChange(false)
  }

  const handleUpload = async () => {
    if (!pickedFile) {
      setError("Please choose a .json file first")
      return
    }
    setBusy(true)
    setError(null)
    try {
      await dbActions.importFromFile(db, pickedFile)
      close()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const handlePaste = async () => {
    const text = pasteText.trim()
    if (!text) {
      setError("Paste some JSON first")
      return
    }
    setBusy(true)
    setError(null)
    try {
      dbActions.importFromText(db, text)
      close()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const handleSample = () => {
    setBusy(true)
    setError(null)
    try {
      dbActions.loadSample(db)
      close()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const handleAIExtract = async () => {
    if (!aiPdfFile) {
      setError("Select a PDF file first")
      return
    }
    if (!geminiKey && !cerebrasKey && !groqKey && !grokKey) {
      setError("Enter at least one API key")
      return
    }
    setBusy(true)
    setError(null)
    setAiStatus("Sending PDF to AI for extraction...")
    setAiPreview(null)
    try {
      const result = await extractQuestionsFromPDF(aiPdfFile, {
        gemini: geminiKey,
        cerebras: cerebrasKey,
        groq: groqKey,
        grok: grokKey,
      })
      setAiStatus(
        `Extracted ${result.questions.length} questions via ${result.provider}`
      )
      setAiPreview(JSON.stringify(result.questions, null, 2))
    } catch (err) {
      setError((err as Error).message)
      setAiStatus(null)
    } finally {
      setBusy(false)
    }
  }

  const handleAIImport = () => {
    if (!aiPreview) return
    setBusy(true)
    setError(null)
    try {
      dbActions.importFromText(db, aiPreview)
      close()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const handleClear = () => {
    if (
      !confirm(
        "This will delete all loaded questions and their review status. Continue?"
      )
    )
      return
    db.clearQuestions()
    close()
  }

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import questions</DialogTitle>
          <DialogDescription>
            Load a question JSON into the local SQLite database. All data
            stays on this device.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2">
          <Label className="text-sm">On import</Label>
          <Select
            value={merge ? "merge" : "replace"}
            onValueChange={(v) => setMerge(v === "merge")}
          >
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="replace">Replace existing</SelectItem>
              <SelectItem value="merge">Merge (keep existing)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Tabs value={mode} onValueChange={(v) => setMode(v as ImportMode)}>
          <TabsList className="w-full">
            <TabsTrigger value="upload" className="flex-1">
              <FileJson className="h-4 w-4" /> Upload file
            </TabsTrigger>
            <TabsTrigger value="paste" className="flex-1">
              <ClipboardPaste className="h-4 w-4" /> Paste questions
            </TabsTrigger>
            <TabsTrigger value="sample" className="flex-1">
              <Library className="h-4 w-4" /> Sample
            </TabsTrigger>
            <TabsTrigger value="ai" className="flex-1">
              <Sparkles className="h-4 w-4" /> AI Import
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upload" className="space-y-3">
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                setPickedFile(f ?? null)
                setError(null)
              }}
            />
            <div className="rounded-md border border-dashed p-6 text-center bg-muted/30">
              <FileJson className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
              {pickedFile ? (
                <div className="text-sm">
                  <div className="font-medium">{pickedFile.name}</div>
                  <div className="text-muted-foreground">
                    {(pickedFile.size / 1024).toFixed(1)} KB
                  </div>
                </div>
              ) : (
                <div className="text-sm text-muted-foreground">
                  No file selected
                </div>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => fileRef.current?.click()}
              >
                Choose .json file
              </Button>
            </div>
            <Button
              onClick={handleUpload}
              disabled={busy || !pickedFile}
              className="w-full"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Import file
            </Button>
          </TabsContent>

          <TabsContent value="paste" className="space-y-3">
            <Textarea
              placeholder='Paste a JSON array, e.g. [{"Exam":"CAPE","Subject":"Pure Mathematics",...}], or lines of \text{...} text'
              value={pasteText}
              onChange={(e) => {
                setPasteText(e.target.value)
                setError(null)
              }}
              className="font-mono text-xs h-40 max-h-40 overflow-y-auto resize-none"
            />
            <Button
              onClick={handlePaste}
              disabled={busy || !pasteText.trim()}
              className="w-full"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Import pasted JSON
            </Button>
          </TabsContent>

          <TabsContent value="sample" className="space-y-3">
            <div className="rounded-md border p-4 bg-muted/30 text-sm">
              Loads a small bundled dataset (10 questions mixing CAPE and
              CSEC, all using the same JSON shape as the production import).
              Useful to explore the viewer without a real file.
            </div>
            <Button onClick={handleSample} disabled={busy} className="w-full">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Load bundled sample
            </Button>
          </TabsContent>

          <TabsContent value="ai" className="space-y-3">
            <div className="rounded-md border p-4 bg-muted/30 text-sm space-y-4">
              <p>
                Upload a PDF of exam questions. The AI will extract them into
                the JSON format and you can preview &amp; import.
              </p>

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">
                  Gemini API key
                </Label>
                <input
                  type="password"
                  placeholder="AIza..."
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  className="flex h-9 w-full rounded-md border bg-background px-3 py-1 text-xs font-mono shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">
                  Cerebras API key <span className="text-xs">(fallback)</span>
                </Label>
                <input
                  type="password"
                  placeholder="csk-..."
                  value={cerebrasKey}
                  onChange={(e) => setCerebrasKey(e.target.value)}
                  className="flex h-9 w-full rounded-md border bg-background px-3 py-1 text-xs font-mono shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">
                  Groq API key <span className="text-xs">(fallback)</span>
                </Label>
                <input
                  type="password"
                  placeholder="gsk-..."
                  value={groqKey}
                  onChange={(e) => setGroqKey(e.target.value)}
                  className="flex h-9 w-full rounded-md border bg-background px-3 py-1 text-xs font-mono shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">
                  Grok (xAI) API key <span className="text-xs">(fallback)</span>
                </Label>
                <input
                  type="password"
                  placeholder="xai-..."
                  value={grokKey}
                  onChange={(e) => setGrokKey(e.target.value)}
                  className="flex h-9 w-full rounded-md border bg-background px-3 py-1 text-xs font-mono shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>
            </div>

            <input
              ref={pdfRef}
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                setAiPdfFile(f ?? null)
                setAiPreview(null)
                setAiStatus(null)
                setError(null)
              }}
            />
            <div className="rounded-md border border-dashed p-4 text-center bg-muted/30">
              <Sparkles className="h-6 w-6 mx-auto mb-1 text-muted-foreground" />
              {aiPdfFile ? (
                <div className="text-sm">
                  <div className="font-medium">{aiPdfFile.name}</div>
                  <div className="text-muted-foreground">
                    {(aiPdfFile.size / 1024).toFixed(1)} KB
                  </div>
                </div>
              ) : (
                <div className="text-sm text-muted-foreground">
                  No PDF selected
                </div>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={() => pdfRef.current?.click()}
              >
                Choose PDF file
              </Button>
            </div>

            <Button
              onClick={handleAIExtract}
              disabled={busy || !aiPdfFile || (!geminiKey && !cerebrasKey && !groqKey && !grokKey)}
              className="w-full"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Extract questions with AI
            </Button>

            {aiStatus && (
              <div className="rounded-md border border-green-400/40 bg-green-50 dark:bg-green-950 text-green-700 dark:text-green-300 text-sm px-3 py-2">
                {aiStatus}
              </div>
            )}

            {aiPreview && (
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">
                  Preview — review then import
                </Label>
                <Textarea
                  value={aiPreview}
                  readOnly
                  className="font-mono text-xs h-40 max-h-60 overflow-y-auto resize-none"
                />
                <Button
                  onClick={handleAIImport}
                  disabled={busy}
                  className="w-full"
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : null}
                  Import extracted questions
                </Button>
              </div>
            )}
          </TabsContent>
        </Tabs>

        {error && (
          <div className="rounded-md border border-destructive/40 bg-destructive/10 text-destructive text-sm px-3 py-2">
            {error}
          </div>
        )}

        <DialogFooter className="flex flex-row justify-between sm:justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleClear}
            disabled={busy || db.questions.length === 0}
            className="text-destructive hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" />
            Clear all questions
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={close} disabled={busy}>
              Cancel
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
