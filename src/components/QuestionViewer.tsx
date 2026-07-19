import { useEffect, useState } from "react"
import {
  Check,
  AlertTriangle,
  X as XIcon,
  Save,
  Edit3,
  CheckCircle2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { LaTeX } from "./LaTeX"
import { cn } from "@/lib/utils"
import type { Question, QuestionStatus } from "@/types"

interface QuestionViewerProps {
  question: Question
  index: number
  total: number
  status: QuestionStatus
  note: string
  onStatus: (status: QuestionStatus) => void
  onNote: (note: string) => void
  onPrev: () => void
  onNext: () => void
  onClear: () => void
  onUpdateQuestion?: (text: string) => void
  onUpdateAnswer?: (letter: string, text: string) => void
}

const statusStyles: Record<QuestionStatus, string> = {
  unreviewed: "bg-muted text-muted-foreground",
  correct:
    "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  needs_recheck:
    "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
}

const statusLabel: Record<QuestionStatus, string> = {
  unreviewed: "Unreviewed",
  correct: "Marked correct",
  needs_recheck: "Needs recheck",
}

export function QuestionViewer({
  question,
  index,
  total,
  status,
  note,
  onStatus,
  onNote,
  onPrev,
  onNext,
  onClear,
  onUpdateQuestion,
  onUpdateAnswer,
}: QuestionViewerProps) {
  const [draftNote, setDraftNote] = useState(note)
  const [editingQuestion, setEditingQuestion] = useState(false)
  const [editingAnswer, setEditingAnswer] = useState<string | null>(null)
  const [questionDraft, setQuestionDraft] = useState(question.question)
  const [answerDraft, setAnswerDraft] = useState("")

  useEffect(() => {
    setDraftNote(note)
  }, [note, question.id])

  useEffect(() => {
    setQuestionDraft(question.question)
  }, [question.question, question.id])

  useEffect(() => {
    if (editingAnswer) {
      const a = question.answers.find((x) => x.label === editingAnswer)
      setAnswerDraft(a?.value ?? "")
    }
  }, [editingAnswer, question.answers, question.id])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === "TEXTAREA" || target.tagName === "INPUT")
      ) {
        return
      }
      if (e.key === "c" || e.key === "C") { onStatus("correct"); onNext() }
      if (e.key === "r" || e.key === "R") { onStatus("needs_recheck"); onNext() }
      if (e.key === "u" || e.key === "U") onStatus("unreviewed")
      if (e.key === "ArrowLeft") onPrev()
      if (e.key === "ArrowRight") onNext()
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [onStatus, onPrev, onNext])

  const noteDirty = draftNote !== note
  const questionDirty = questionDraft !== question.question

  const saveQuestion = () => {
    onUpdateQuestion?.(questionDraft)
    setEditingQuestion(false)
  }
  const cancelQuestion = () => {
    setQuestionDraft(question.question)
    setEditingQuestion(false)
  }

  const saveAnswer = () => {
    if (editingAnswer) {
      onUpdateAnswer?.(editingAnswer, answerDraft)
      setEditingAnswer(null)
    }
  }
  const cancelAnswer = () => {
    setEditingAnswer(null)
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b bg-muted/30">
        <div className="text-sm text-muted-foreground">
          Question {index + 1} of {total}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant="outline">{question.exam}</Badge>
          <Badge variant="outline">{question.subject}</Badge>
          <Badge variant="outline">
            {question.month} {question.year}
          </Badge>
          <Badge variant="outline">Paper {question.paper}</Badge>
          <Badge variant="outline">Q{question.number}</Badge>
          {question.diagramPresent && <Badge variant="secondary">Diagram</Badge>}
          <Badge
            variant="outline"
            className={cn("border", statusStyles[status])}
          >
            {statusLabel[status]}
          </Badge>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-base">Question</CardTitle>
            {onUpdateQuestion &&
              (editingQuestion ? (
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="ghost" onClick={cancelQuestion}>
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={saveQuestion}
                    disabled={!questionDirty}
                  >
                    <Save className="h-4 w-4" /> Save
                  </Button>
                </div>
              ) : (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setEditingQuestion(true)}
                  title="Edit the question text (per-question edit, saved to DB)"
                >
                  <Edit3 className="h-4 w-4" /> Edit
                </Button>
              ))}
          </CardHeader>
          <CardContent>
            {editingQuestion ? (
              <div className="space-y-2">
                <Textarea
                  value={questionDraft}
                  onChange={(e) => setQuestionDraft(e.target.value)}
                  className="font-mono text-xs h-32 max-h-48 overflow-y-auto resize-none"
                  rows={5}
                />
                <div className="rounded-md border bg-muted/30 p-3 text-sm">
                  <div className="text-xs text-muted-foreground mb-1">
                    Live preview
                  </div>
                  <LaTeX text={questionDraft} />
                </div>
              </div>
            ) : (
              <div className="text-base leading-relaxed">
                <LaTeX text={question.question} />
              </div>
            )}
          </CardContent>
        </Card>

        {question.answers.length > 0 && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <CardTitle className="text-base">Answers</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {question.answers.map((a) => {
                  const isEditing = editingAnswer === a.label
                  return (
                    <li
                      key={a.label}
                      className="rounded-md border bg-muted/30"
                    >
                      {isEditing ? (
                        <div className="p-3 space-y-2">
                          <div className="flex items-center gap-2">
                            <div className="font-semibold text-primary w-6 shrink-0">
                              {a.label}.
                            </div>
                            <span className="text-xs text-muted-foreground">
                              Editing answer
                            </span>
                            <div className="ml-auto flex items-center gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={cancelAnswer}
                              >
                                Cancel
                              </Button>
                              <Button size="sm" onClick={saveAnswer}>
                                <Save className="h-4 w-4" /> Save
                              </Button>
                            </div>
                          </div>
                          <Textarea
                            value={answerDraft}
                            onChange={(e) => setAnswerDraft(e.target.value)}
                            className="font-mono text-xs h-24 max-h-40 overflow-y-auto resize-none"
                            rows={3}
                          />
                          <div className="rounded-md border bg-background p-2 text-sm">
                            <div className="text-xs text-muted-foreground mb-1">
                              Live preview
                            </div>
                            <LaTeX text={answerDraft} />
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start gap-3 px-3 py-2">
                          <div className="font-semibold text-primary w-6 shrink-0">
                            {a.label}.
                          </div>
                          <div className="flex-1">
                            <LaTeX text={a.value} />
                          </div>
                          {onUpdateAnswer && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setEditingAnswer(a.label)}
                            >
                              <Edit3 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Review</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button
                variant={status === "correct" ? "default" : "outline"}
                className={cn(
                  status === "correct" &&
                    "bg-emerald-600 hover:bg-emerald-700 text-white"
                )}
                onClick={() => onStatus("correct")}
              >
                <Check className="h-4 w-4" /> Correct
              </Button>
              <Button
                variant={status === "needs_recheck" ? "default" : "outline"}
                className={cn(
                  status === "needs_recheck" &&
                    "bg-amber-500 hover:bg-amber-600 text-white"
                )}
                onClick={() => onStatus("needs_recheck")}
              >
                <AlertTriangle className="h-4 w-4" /> Needs recheck
              </Button>
              <Button variant="ghost" onClick={onClear}>
                <XIcon className="h-4 w-4" /> Clear status
              </Button>
            </div>

            <Separator />

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="recheck-note">Recheck note</Label>
                <span className="text-xs text-muted-foreground">
                  {noteDirty ? "unsaved changes" : "up to date"}
                </span>
              </div>
              <Textarea
                id="recheck-note"
                placeholder="Why does this need to be rechecked? (e.g. ambiguous wording, suspected typo, verify with source paper)"
                value={draftNote}
                onChange={(e) => setDraftNote(e.target.value)}
                rows={3}
              />
              <div className="flex justify-end">
                <Button
                  size="sm"
                  onClick={() => onNote(draftNote)}
                  disabled={!noteDirty}
                >
                  <Save className="h-4 w-4" /> Save note
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center justify-between gap-2 p-3 border-t bg-muted/30">
        <Button variant="outline" onClick={onPrev} disabled={index <= 0}>
          Previous
        </Button>
        <div className="text-xs text-muted-foreground">
          Shortcuts: <kbd className="px-1 rounded bg-muted">C</kbd> correct ·{" "}
          <kbd className="px-1 rounded bg-muted">R</kbd> recheck ·{" "}
          <kbd className="px-1 rounded bg-muted">U</kbd> unreviewed ·{" "}
          <kbd className="px-1 rounded bg-muted">←</kbd>/
          <kbd className="px-1 rounded bg-muted">→</kbd> navigate
        </div>
        <Button onClick={onNext} disabled={index >= total - 1}>
          Next
        </Button>
      </div>
    </div>
  )
}
