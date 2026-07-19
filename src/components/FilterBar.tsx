import { useMemo } from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { X } from "lucide-react"
import type {
  DiagramFilter,
  Question,
  SortOption,
  StatusFilter,
} from "@/types"

export interface FilterState {
  search: string
  status: StatusFilter
  year: string
  subject: string
  diagram: DiagramFilter
  sort: SortOption
}

interface FilterBarProps {
  questions: Question[]
  state: FilterState
  onChange: (next: FilterState) => void
  onClear: () => void
}

export function FilterBar({ questions, state, onChange, onClear }: FilterBarProps) {
  const years = useMemo(() => {
    const set = new Set<string>()
    for (const q of questions) if (q.year) set.add(q.year)
    return Array.from(set).sort((a, b) => Number(b) - Number(a))
  }, [questions])

  const subjects = useMemo(() => {
    const set = new Set<string>()
    for (const q of questions) if (q.subject) set.add(q.subject)
    return Array.from(set).sort()
  }, [questions])

  const update = <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
    onChange({ ...state, [key]: value })
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="lg:col-span-2">
          <Label className="mb-1.5 block">Search</Label>
          <Input
            placeholder="Search question or answer text..."
            value={state.search}
            onChange={(e) => update("search", e.target.value)}
          />
        </div>

        <div>
          <Label className="mb-1.5 block">Status</Label>
          <Select
            value={state.status}
            onValueChange={(v) => update("status", v as StatusFilter)}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="unreviewed">Unreviewed</SelectItem>
              <SelectItem value="correct">Correct</SelectItem>
              <SelectItem value="needs_recheck">Needs recheck</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label className="mb-1.5 block">Year</Label>
          <Select
            value={state.year}
            onValueChange={(v) => update("year", v)}
            disabled={years.length === 0}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="All years" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All years</SelectItem>
              {years.map((y) => (
                <SelectItem key={y} value={y}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label className="mb-1.5 block">Subject</Label>
          <Select
            value={state.subject}
            onValueChange={(v) => update("subject", v)}
            disabled={subjects.length === 0}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="All subjects" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All subjects</SelectItem>
              {subjects.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label className="mb-1.5 block">Diagram</Label>
          <Select
            value={state.diagram}
            onValueChange={(v) => update("diagram", v as DiagramFilter)}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="yes">Has diagram</SelectItem>
              <SelectItem value="no">No diagram</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="w-full sm:w-64">
          <Label className="mb-1.5 block">Sort by</Label>
          <Select
            value={state.sort}
            onValueChange={(v) => update("sort", v as SortOption)}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="default">Default order</SelectItem>
              <SelectItem value="year_desc">Year (newest first)</SelectItem>
              <SelectItem value="year_asc">Year (oldest first)</SelectItem>
              <SelectItem value="exam_asc">Exam (A → Z)</SelectItem>
              <SelectItem value="exam_desc">Exam (Z → A)</SelectItem>
              <SelectItem value="subject_asc">Subject (A → Z)</SelectItem>
              <SelectItem value="status">Status (recheck first)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Button variant="ghost" size="sm" onClick={onClear}>
          <X className="h-4 w-4" />
          Clear filters
        </Button>
      </div>
    </div>
  )
}
