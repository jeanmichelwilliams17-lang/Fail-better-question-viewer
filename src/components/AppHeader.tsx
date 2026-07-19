import { useState } from "react"
import { BookOpen, FileText, Menu, X, Upload, Trash2, Wand2, ArrowDownUp } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "./ThemeToggle"
import { ImportDialog } from "./ImportDialog"
import type { DatabaseAPI } from "@/hooks/useDatabase"

export type AppView = "review" | "checker" | "validator" | "decoder"

interface AppHeaderProps {
  db: DatabaseAPI
  view: AppView
  onViewChange: (v: AppView) => void
}

export function AppHeader({ db, view, onViewChange }: AppHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)

  return (
    <header className="bg-blue-600 text-white shadow-md relative">
      <div className="max-w-7xl mx-auto flex justify-between items-center p-4">
        <div className="flex items-center gap-2 cursor-default select-none">
          <BookOpen className="w-7 h-7" />
          <p className="text-white text-2xl font-semibold">
            Fail Better — Questions
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant={view === "checker" ? "default" : "secondary"}
            size="sm"
            onClick={() => onViewChange(view === "checker" ? "review" : "checker")}
            className={
              view === "checker"
                ? ""
                : "bg-white/10 hover:bg-white/20 text-white border-white/20"
            }
          >
            <Wand2 className="h-4 w-4" />
            <span className="hidden sm:inline">
              {view === "checker" ? "Back to review" : "LaTeX helper"}
            </span>
          </Button>
          <Button
            variant={view === "validator" ? "default" : "secondary"}
            size="sm"
            onClick={() =>
              onViewChange(view === "validator" ? "review" : "validator")
            }
            className={
              view === "validator"
                ? ""
                : "bg-white/10 hover:bg-white/20 text-white border-white/20"
            }
          >
            <FileText className="h-4 w-4" />
            <span className="hidden sm:inline">
              {view === "validator" ? "Back to review" : "Validator"}
            </span>
          </Button>
          <Button
            variant={view === "decoder" ? "default" : "secondary"}
            size="sm"
            onClick={() =>
              onViewChange(view === "decoder" ? "review" : "decoder")
            }
            className={
              view === "decoder"
                ? ""
                : "bg-white/10 hover:bg-white/20 text-white border-white/20"
            }
          >
            <ArrowDownUp className="h-4 w-4" />
            <span className="hidden sm:inline">
              {view === "decoder" ? "Back to review" : "Decoder"}
            </span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setImportOpen(true)}
            className="bg-white/10 hover:bg-white/20 text-white border-white/20"
          >
            <Upload className="h-4 w-4" />
            <span className="hidden sm:inline">Import</span>
          </Button>
          <ThemeToggle />
          <button
            onClick={() => setMenuOpen((p) => !p)}
            className="text-white hover:text-blue-100 transition"
            aria-label="Toggle menu"
          >
            {menuOpen ? <X size={28} /> : <Menu size={28} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="absolute right-4 top-full mt-2 w-72 bg-blue-500 border border-blue-400 rounded-xl shadow-lg overflow-hidden z-50">
          <div className="p-3 space-y-2 text-sm">
            <div className="text-xs uppercase tracking-wide text-blue-100 px-2">
              Question bank
            </div>
            <div className="px-2">
              {db.questions.length > 0
                ? `${db.questions.length} question${db.questions.length === 1 ? "" : "s"} stored in SQLite`
                : "No questions loaded"}
            </div>
            <div className="border-t border-blue-400 my-2" />
            <div className="text-xs uppercase tracking-wide text-blue-100 px-2">
              Shortcuts
            </div>
            <ul className="px-2 space-y-1 text-white/90">
              <li>
                <kbd className="px-1 rounded bg-white/20">C</kbd> mark correct
              </li>
              <li>
                <kbd className="px-1 rounded bg-white/20">R</kbd> needs recheck
              </li>
              <li>
                <kbd className="px-1 rounded bg-white/20">U</kbd> unreviewed
              </li>
              <li>
                <kbd className="px-1 rounded bg-white/20">←</kbd>/
                <kbd className="px-1 rounded bg-white/20">→</kbd> navigate
              </li>
            </ul>
            <div className="border-t border-blue-400 my-2" />
            <Button
              variant="secondary"
              size="sm"
              className="w-full bg-white/10 hover:bg-white/20 text-white border-white/20"
              onClick={() => {
                setMenuOpen(false)
                onViewChange(view === "checker" ? "review" : "checker")
              }}
            >
              <Wand2 className="h-4 w-4" />
              {view === "checker" ? "Back to review" : "Open LaTeX helper"}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="w-full bg-white/10 hover:bg-white/20 text-white border-white/20"
              onClick={() => {
                setMenuOpen(false)
                onViewChange(view === "validator" ? "review" : "validator")
              }}
            >
              <FileText className="h-4 w-4" />
              {view === "validator"
                ? "Back to review"
                : "Open Validator"}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="w-full bg-white/10 hover:bg-white/20 text-white border-white/20"
              onClick={() => {
                setMenuOpen(false)
                onViewChange(view === "decoder" ? "review" : "decoder")
              }}
            >
              <ArrowDownUp className="h-4 w-4" />
              {view === "decoder"
                ? "Back to review"
                : "Open Decoder"}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="w-full bg-white/10 hover:bg-white/20 text-white border-white/20"
              onClick={() => {
                setMenuOpen(false)
                setImportOpen(true)
              }}
            >
              <Upload className="h-4 w-4" /> Open import dialog
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="w-full bg-red-500/80 hover:bg-red-500 text-white border-red-400"
              onClick={() => {
                if (
                  confirm(
                    "Delete all loaded questions and their review status?"
                  )
                ) {
                  db.clearQuestions()
                  setMenuOpen(false)
                }
              }}
              disabled={db.questions.length === 0}
            >
              <Trash2 className="h-4 w-4" /> Clear bank
            </Button>
          </div>
        </div>
      )}

      <ImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        db={db}
      />
    </header>
  )
}
