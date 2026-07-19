import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import type { Question, QuestionStatus } from "@/types"

interface QuestionSelectorProps {
  questions: Question[]
  selectedId: string | null
  onSelect: (id: string) => void
  getStatus: (id: string) => QuestionStatus
  className?: string
}

function stripLatex(s: string, max = 70): string {
  const cleaned = s
    .replace(/\\\(|\\\)|\\\[|\\\]|\$\$?/g, "")
    .replace(/\s+/g, " ")
    .trim()
  return cleaned.length > max ? cleaned.slice(0, max) + "…" : cleaned
}

function statusBadgeClass(status: QuestionStatus) {
  switch (status) {
    case "correct":
      return "bg-emerald-500 text-white"
    case "needs_recheck":
      return "bg-amber-500 text-white"
    default:
      return "bg-muted text-muted-foreground"
  }
}

export function QuestionSelector({
  questions,
  selectedId,
  onSelect,
  getStatus,
  className,
}: QuestionSelectorProps) {
  const selectedIndex = questions.findIndex((q) => q.id === selectedId)
  const selected = selectedIndex >= 0 ? questions[selectedIndex] : null

  if (questions.length === 0) {
    return (
      <div
        className={cn(
          "rounded-md border bg-muted/30 px-3 py-2 text-sm text-muted-foreground",
          className
        )}
      >
        No questions loaded
      </div>
    )
  }

  // Group by exam -> year -> subject
  const groups: { label: string; items: Question[] }[] = []
  const groupMap = new Map<string, Question[]>()
  for (const q of questions) {
    const key = `${q.exam} · ${q.year} · ${q.subject}`
    if (!groupMap.has(key)) {
      groupMap.set(key, [])
      groups.push({ label: key, items: groupMap.get(key)! })
    }
    groupMap.get(key)!.push(q)
  }

  return (
    <Select
      value={selectedId ?? undefined}
      onValueChange={(v) => onSelect(v)}
    >
      <SelectTrigger className={cn("w-full", className)}>
        <SelectValue placeholder="Pick a question">
          {selected ? (
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-medium text-muted-foreground shrink-0">
                Q{selectedIndex + 1}/{questions.length}
              </span>
              <span className="text-xs text-muted-foreground shrink-0">
                {selected.exam} · {selected.year} · P{selected.paper} · #{selected.number}
              </span>
              <span className="truncate text-sm">
                {stripLatex(selected.question, 60)}
              </span>
              <Badge
                variant="secondary"
                className={cn(
                  "ml-auto shrink-0 text-[10px]",
                  statusBadgeClass(getStatus(selected.id))
                )}
              >
                {getStatus(selected.id) === "needs_recheck"
                  ? "Recheck"
                  : getStatus(selected.id) === "correct"
                    ? "Correct"
                    : "—"}
              </Badge>
            </div>
          ) : null}
        </SelectValue>
      </SelectTrigger>
      <SelectContent className="min-w-[var(--radix-select-trigger-width)] max-h-[70vh]">
        <SelectScrollUpButton />
        {groups.map((group, gi) => (
          <SelectGroup key={group.label}>
            <SelectLabel className="text-xs">
              {group.label}{" "}
              <span className="text-muted-foreground">
                ({group.items.length})
              </span>
            </SelectLabel>
            {group.items.map((q) => {
              const status = getStatus(q.id)
              const globalIndex = questions.findIndex((x) => x.id === q.id)
              return (
                <SelectItem key={q.id} value={q.id} className="py-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <span className="text-xs font-mono text-muted-foreground w-12 shrink-0 pt-0.5">
                      #{globalIndex + 1}
                    </span>
                    <span className="text-xs shrink-0 text-muted-foreground pt-0.5">
                      Q{q.number}
                    </span>
                    <span className="flex-1 text-sm leading-snug">
                      {stripLatex(q.question, 120)}
                    </span>
                    <Badge
                      variant="secondary"
                      className={cn(
                        "shrink-0 text-[10px] ml-2",
                        statusBadgeClass(status)
                      )}
                    >
                      {status === "needs_recheck"
                        ? "Recheck"
                        : status === "correct"
                          ? "Correct"
                          : "—"}
                    </Badge>
                  </div>
                </SelectItem>
              )
            })}
            {gi < groups.length - 1 ? <SelectSeparator /> : null}
          </SelectGroup>
        ))}
        <SelectScrollDownButton />
      </SelectContent>
    </Select>
  )
}
