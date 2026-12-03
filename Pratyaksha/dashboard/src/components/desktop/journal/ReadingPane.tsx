import { useState } from "react"
import { Loader2, Pencil, Star, Trash2 } from "lucide-react"
import { toast } from "sonner"
import type { Entry } from "../../../lib/airtable"
import { cn } from "../../../lib/utils"
import { useUpdateEntry } from "../../../hooks/useEntries"
import { Button } from "../../ui/button"
import { GlossaryTerm } from "../../glossary/GlossaryTerm"
import { TONE_DOT, TONE_LABEL, formatDay, isWaitingForAnalysis, statusLabel, titleOf, toneOf } from "../../journal/model"

interface ReadingPaneProps {
  entry: Entry
  editing: boolean
  deleting: boolean
  onEditingChange: (on: boolean) => void
  onToggleStar: () => void
  /** Resolves true when the entry is gone. */
  onDelete: () => Promise<boolean>
}

function Field({ label, children }: { label: string; children: string }) {
  if (!children.trim()) return null
  return (
    <section>
      <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</h3>
      <p className="mt-1 whitespace-pre-wrap text-base leading-relaxed">{children}</p>
    </section>
  )
}

function EditForm({ entry, onDone }: { entry: Entry; onDone: () => void }) {
  const [text, setText] = useState(entry.text ?? "")
  const update = useUpdateEntry()
  const saving = update.isPending
  const save = async () => {
    if (!text.trim()) return
    try {
      const result = await update.mutateAsync({ recordId: entry.id, text: text.trim() })
      if (result.success) {
        toast.success("Entry updated", { description: "It will be analysed again." })
        onDone()
      } else {
        toast.error("Update failed", { description: result.error || "Please try again." })
      }
    } catch (error) {
      toast.error("Update failed", { description: error instanceof Error ? error.message : "Please try again." })
    }
  }
  return (
    <div>
      <label htmlFor="desktop-edit-text" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Your words
      </label>
      <textarea
        id="desktop-edit-text"
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={saving}
        maxLength={5000}
        className="mt-1 h-64 w-full resize-y rounded-lg border bg-background p-3 text-base leading-relaxed focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
      />
      <p className="mt-2 text-xs text-muted-foreground">
        {text.trim().split(/\s+/).filter(Boolean).length} words. Saving analyses the entry again.
      </p>
      <div className="mt-3 flex gap-2">
        <Button className="min-h-8 gap-2" onClick={save} disabled={saving || !text.trim() || text === entry.text}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {saving ? "Saving" : "Save"}
        </Button>
        <Button variant="ghost" className="min-h-8" onClick={onDone} disabled={saving}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

function DeleteConfirm({ deleting, onConfirm, onCancel }: { deleting: boolean; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div role="alertdialog" aria-label="Delete this entry?" className="rounded-lg border border-destructive/50 p-3">
      <p className="text-sm font-medium">Delete this entry?</p>
      <p className="mt-0.5 text-sm text-muted-foreground">This removes the entry and its analysis. It cannot be undone.</p>
      <div className="mt-3 flex gap-2">
        <Button variant="outline" className="min-h-8 gap-1.5 border-destructive/50 text-destructive" disabled={deleting} onClick={onConfirm}>
          <Trash2 className="h-4 w-4" aria-hidden />
          {deleting ? "Deleting" : "Yes, delete this entry"}
        </Button>
        <Button className="min-h-8" disabled={deleting} onClick={onCancel} autoFocus>
          Keep it
        </Button>
      </div>
    </div>
  )
}

/** The selected entry in full, with Star, Edit and Delete as labelled buttons. */
export function ReadingPane({ entry, editing, deleting, onEditingChange, onToggleStar, onDelete }: ReadingPaneProps) {
  const [confirming, setConfirming] = useState(false)
  const waiting = isWaitingForAnalysis(entry)
  const tone = toneOf(entry)
  const title = titleOf(entry)
  const summary = entry.summaryAI || entry.snapshot || ""
  const tags = entry.themeTagsAI ?? []

  return (
    <article aria-label="Selected entry" className="space-y-5">
      <header>
        <h2 className="text-lg font-semibold leading-snug">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{formatDay(entry.date)}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 text-sm">
          {waiting ? (
            <span className="text-muted-foreground">{statusLabel(entry)}</span>
          ) : (
            <>
              <span className={cn("h-2.5 w-2.5 rounded-full", TONE_DOT[tone])} aria-hidden />
              <span className="text-muted-foreground">{TONE_LABEL[tone]}</span>
              <span className="text-muted-foreground">·</span>
              {entry.inferredMode ? <GlossaryTerm kind="mode" term={entry.inferredMode} /> : <span>No mood yet</span>}
              <span className="text-muted-foreground">·</span>
              {entry.type ? <GlossaryTerm kind="type" term={entry.type} /> : <span>Entry</span>}
              {entry.energyShape && (
                <>
                  <span className="text-muted-foreground">·</span>
                  <GlossaryTerm kind="energyShape" term={entry.energyShape} />
                </>
              )}
            </>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="outline" className="min-h-8 gap-1.5" onClick={onToggleStar}>
            <Star className={cn("h-4 w-4", entry.isBookmarked && "fill-current")} aria-hidden />
            {entry.isBookmarked ? "Unstar" : "Star"}
          </Button>
          <Button variant="outline" className="min-h-8 gap-1.5" onClick={() => onEditingChange(true)} disabled={editing}>
            <Pencil className="h-4 w-4" aria-hidden />
            Edit
          </Button>
          <Button variant="outline" className="min-h-8 gap-1.5" onClick={() => setConfirming(true)} disabled={confirming}>
            <Trash2 className="h-4 w-4" aria-hidden />
            Delete
          </Button>
        </div>
      </header>

      {confirming && (
        <DeleteConfirm
          deleting={deleting}
          onCancel={() => setConfirming(false)}
          onConfirm={async () => {
            if (!(await onDelete())) setConfirming(false)
          }}
        />
      )}

      {editing ? (
        <EditForm entry={entry} onDone={() => onEditingChange(false)} />
      ) : (
        <Field label="Your words">{entry.text ?? ""}</Field>
      )}

      {waiting ? (
        <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
          {entry.processingStatus === "failed" ? "The analysis did not finish. Your words are saved." : statusLabel(entry)}
        </p>
      ) : (
        <>
          <Field label="Summary">{summary === title ? "" : summary}</Field>
          <Field label="Insight">{entry.actionableInsightsAI ?? ""}</Field>
          <Field label="Next step">{entry.nextAction ?? ""}</Field>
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
    </article>
  )
}
