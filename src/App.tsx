import { useEffect, useMemo, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { BookOpen, ChevronLeft, ChevronRight } from "lucide-react"
import { AppHeader } from "@/components/AppHeader"
import { FilterBar, type FilterState } from "@/components/FilterBar"
import { QuestionViewer } from "@/components/QuestionViewer"
import { QuestionSelector } from "@/components/QuestionSelector"
import { ExportButton } from "@/components/ExportButton"
import { StringChecker } from "@/components/StringChecker"
import { ValidatorPage } from "@/components/ValidatorPage"
import { LatexDecoder } from "@/components/LatexDecoder"
import { useDatabase } from "@/hooks/useDatabase"
import { dbActions } from "@/lib/dbActions"
import type {
  QuestionStatus,
  SortOption,
  Question,
} from "@/types"

const EMPTY_FILTER: FilterState = {
  search: "",
  status: "all",
  year: "all",
  subject: "all",
  diagram: "all",
  sort: "default",
}

const statusOrder: Record<QuestionStatus, number> = {
  needs_recheck: 0,
  unreviewed: 1,
  correct: 2,
}

function applySort(list: Question[], sort: SortOption): Question[] {
  const arr = [...list]
  switch (sort) {
    case "year_desc":
      return arr.sort((a, b) => Number(b.year) - Number(a.year))
    case "year_asc":
      return arr.sort((a, b) => Number(a.year) - Number(b.year))
    case "exam_asc":
      return arr.sort((a, b) => a.exam.localeCompare(b.exam))
    case "exam_desc":
      return arr.sort((a, b) => b.exam.localeCompare(a.exam))
    case "subject_asc":
      return arr.sort((a, b) => a.subject.localeCompare(b.subject))
    default:
      return arr
  }
}

type View = "review" | "checker" | "validator" | "decoder"

export default function App() {
  const db = useDatabase()
  const [view, setView] = useState<View>("review")
  const [filter, setFilter] = useState<FilterState>(EMPTY_FILTER)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  // Default the selection to the first loaded question
  useEffect(() => {
    if (!selectedId && db.questions.length > 0) {
      setSelectedId(db.questions[0].id)
    }
  }, [db.questions, selectedId])

  // Re-select if the currently selected question is filtered out / removed
  useEffect(() => {
    if (selectedId && !db.questions.some((q) => q.id === selectedId)) {
      setSelectedId(db.questions[0]?.id ?? null)
    }
  }, [db.questions, selectedId])

  const filteredQuestions = useMemo(() => {
    const term = filter.search.trim().toLowerCase()
    let result = db.questions.filter((q) => {
      if (filter.year !== "all" && q.year !== filter.year) return false
      if (filter.subject !== "all" && q.subject !== filter.subject) return false
      if (filter.diagram === "yes" && !q.diagramPresent) return false
      if (filter.diagram === "no" && q.diagramPresent) return false
      const status = db.getMeta(q.id).status
      if (filter.status !== "all" && status !== filter.status) return false
      if (term) {
        const hay = [
          q.question,
          q.exam,
          q.subject,
          q.year,
          ...q.answers.map((a) => a.value),
          db.getMeta(q.id).note,
        ]
          .join(" ")
          .toLowerCase()
        if (!hay.includes(term)) return false
      }
      return true
    })

    result = applySort(result, filter.sort)
    if (filter.sort === "status") {
      result.sort(
        (a, b) =>
          statusOrder[db.getMeta(a.id).status] -
          statusOrder[db.getMeta(b.id).status]
      )
    }
    return result
  }, [db.questions, db.metas, filter, db])

  const selectedIndex = filteredQuestions.findIndex((q) => q.id === selectedId)
  const selected = selectedIndex >= 0 ? filteredQuestions[selectedIndex] : null
  const selectedMeta = selected ? db.getMeta(selected.id) : null

  const goPrev = () => {
    if (selectedIndex > 0) setSelectedId(filteredQuestions[selectedIndex - 1].id)
  }
  const goNext = () => {
    if (selectedIndex < filteredQuestions.length - 1) {
      setSelectedId(filteredQuestions[selectedIndex + 1].id)
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <AppHeader db={db} view={view} onViewChange={setView} />

      <main className="flex-1 w-full flex flex-col">
        {view === "checker" ? (
          <StringChecker onBack={() => setView("review")} />
        ) : view === "validator" ? (
          <ValidatorPage onBack={() => setView("review")} />
        ) : view === "decoder" ? (
          <LatexDecoder onBack={() => setView("review")} />
        ) : db.questions.length === 0 ? (
          <div className="max-w-7xl w-full mx-auto p-3 sm:p-4">
            <EmptyState
              loading={!db.ready}
              onSample={() => dbActions.loadSample(db)}
            />
          </div>
        ) : (
          <div className="max-w-7xl w-full mx-auto p-3 sm:p-4 flex flex-col gap-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-3">
                <CardTitle className="text-lg">Filters & sorting</CardTitle>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">
                    {filteredQuestions.length} of {db.questions.length} question
                    {db.questions.length === 1 ? "" : "s"}
                  </span>
                  <ExportButton
                    questions={filteredQuestions}
                    getStatus={(id) => db.getMeta(id).status}
                    getNote={(id) => db.getMeta(id).note}
                  />
                </div>
              </CardHeader>
              <CardContent>
                <FilterBar
                  questions={db.questions}
                  state={filter}
                  onChange={setFilter}
                  onClear={() => setFilter(EMPTY_FILTER)}
                />
              </CardContent>
            </Card>

            <Card className="overflow-hidden flex flex-col">
              <CardContent className="p-3 sm:p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={goPrev}
                    disabled={selectedIndex <= 0}
                    aria-label="Previous question"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <div className="flex-1 min-w-0">
                    <QuestionSelector
                      questions={filteredQuestions}
                      selectedId={selectedId}
                      onSelect={setSelectedId}
                      getStatus={(id) => db.getMeta(id).status}
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={goNext}
                    disabled={selectedIndex >= filteredQuestions.length - 1}
                    aria-label="Next question"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>

                {!db.ready ? (
                  <div className="p-10 text-center text-muted-foreground">
                    Initialising local SQLite database...
                  </div>
                ) : selected && selectedMeta ? (
                  <div className="border rounded-lg overflow-hidden">
                    <QuestionViewer
                      question={selected}
                      index={selectedIndex}
                      total={filteredQuestions.length}
                      status={selectedMeta.status}
                      note={selectedMeta.note}
                      onStatus={(s) => db.setStatus(selected.id, s)}
                      onNote={(n) => db.setNote(selected.id, n)}
                      onPrev={goPrev}
                      onNext={goNext}
                      onClear={() => db.clearMeta(selected.id)}
                      onUpdateQuestion={(text) =>
                        db.updateQuestionText(selected.id, text)
                      }
                      onUpdateAnswer={(letter, text) =>
                        db.updateAnswerText(selected.id, letter, text)
                      }
                    />
                  </div>
                ) : (
                  <div className="p-10 text-center text-muted-foreground">
                    No question selected. Use the dropdown above to pick one.
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </main>

      <footer className="border-t py-3 text-center text-xs text-muted-foreground">
        All data stays on this device. Questions and review metadata live in a
        local SQLite database (sql.js) persisted to <code>localStorage</code>.
      </footer>
    </div>
  )
}

function EmptyState({
  loading,
  onSample,
}: {
  loading: boolean
  onSample: () => void
}) {
  return (
    <Card className="mt-6">
      <CardContent className="flex flex-col items-center justify-center gap-4 py-16 text-center">
        <BookOpen className="h-12 w-12 text-muted-foreground" />
        <div>
          <h2 className="text-2xl font-semibold mb-1">
            {loading ? "Loading database…" : "No questions loaded"}
          </h2>
          <p className="text-muted-foreground max-w-md mx-auto">
            Import a JSON file, paste one in, or load the bundled sample to
            explore the viewer.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 justify-center">
          <Button onClick={onSample} disabled={loading}>
            Load sample
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
