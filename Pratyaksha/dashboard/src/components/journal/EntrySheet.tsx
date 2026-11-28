import { Pencil, Star, Trash2 } from "lucide-react"
import type { Entry } from "../../lib/airtable"
import { Button } from "../ui/button"
import { GlossaryTerm } from "../glossary/GlossaryTerm"
import { BottomSheet } from "./BottomSheet"
import { TONE_DOT, isWaitingForAnalysis, toneOf } from "./model"
import { cn } from "../../lib/utils"

interface EntrySheetProps {
  entry: Entry | null
  onClose: () => void
  onToggleStar: (entry: Entry) => void
  onEdit: (entry: Entry) => void
  onDelete: (entry: Entry) => void
}

function Field({ label, children }: { label: string; children: string }) {
  if (!children.trim()) return null
  return (
    <section>
      <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</h3>
      <p className="mt-1 text-base leading-relaxed">{children}</p>
    </section>
  )
}

/** The full entry, with Star, Edit and Delete pinned where the thumb rests. */
export function EntrySheet({ entry, onClose, onToggleStar, onEdit, onDelete }: EntrySheetProps) {
  if (!entry) return null
  const waiting = isWaitingForAnalysis(entry)
  const tags = entry.themeTagsAI ?? []
  return (
    <BottomSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={entry.name || "Journal entry"}
      description={entry.date}
      footer={
        <div className="grid grid-cols-3 gap-2">
          <Button variant="outline" className="min-h-11 gap-1.5" onClick={() => onToggleStar(entry)}>
            <Star className={cn("h-4 w-4", entry.isBookmarked && "fill-current")} aria-hidden />
            {entry.isBookmarked ? "Unstar" : "Star"}
          </Button>
          <Button variant="outline" className="min-h-11 gap-1.5" onClick={() => onEdit(entry)}>
            <Pencil className="h-4 w-4" aria-hidden />
            Edit
          </Button>
          <Button variant="outline" className="min-h-11 gap-1.5 text-destructive" onClick={() => onDelete(entry)}>
            <Trash2 className="h-4 w-4" aria-hidden />
            Delete
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-x-2 text-sm">
          <span className={cn("h-2.5 w-2.5 rounded-full", TONE_DOT[toneOf(entry)])} aria-hidden />
          {entry.inferredMode ? <GlossaryTerm kind="mode" term={entry.inferredMode} /> : <span>No mood yet</span>}
          <span className="text-muted-foreground">·</span>
          {entry.type ? <GlossaryTerm kind="type" term={entry.type} /> : <span>Entry</span>}
          {entry.energyShape && (
            <>
              <span className="text-muted-foreground">·</span>
              <GlossaryTerm kind="energyShape" term={entry.energyShape} />
            </>
          )}
        </div>
        <Field label="Your words">{entry.text ?? ""}</Field>
        {waiting ? (
          <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">Waiting for analysis</p>
        ) : (
          <>
            <Field label="Summary">{entry.summaryAI || entry.snapshot || ""}</Field>
            <Field label="Insight">{entry.actionableInsightsAI ?? ""}</Field>
            <Field label="Next action">{entry.nextAction ?? ""}</Field>
            {entry.contradiction && (
              <section>
                <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Tension</h3>
                <p className="mt-1 text-base">
                  <GlossaryTerm kind="contradiction" term={entry.contradiction} />
                </p>
              </section>
            )}
            {tags.length > 0 && (
              <section>
                <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Tags</h3>
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {tags.map((tag) => (
                    <li key={tag} className="rounded-full bg-muted px-2.5 py-1 text-sm">
                      {tag}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </BottomSheet>
  )
}
