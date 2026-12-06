import { useState } from "react"
import { Loader2, Pencil, Star, Trash2 } from "lucide-react"
import { toast } from "sonner"
import type { Entry } from "../../../lib/airtable"
import { cn } from "../../../lib/utils"
import { useUpdateEntry } from "../../../hooks/useEntries"
import { Button } from "../../ui/button"
import { AppReading, EntryWords, pageDate } from "../../journal/EntryPage"
import { Wash } from "../../soul/Wash"
import { HAIRLINE_BUTTON, LABEL } from "../../journal/folio"
import { isWaitingForAnalysis, statusLabel, titleOf, toneOf, type Tone } from "../../journal/model"
import type { ToneMix } from "../../soul/bloomModel"

interface ReadingPaneProps {
  entry: Entry
  editing: boolean
  deleting: boolean
  onEditingChange: (on: boolean) => void
  onToggleStar: () => void
  /** Resolves true when the entry is gone. */
  onDelete: () => Promise<boolean>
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
      <label htmlFor="desktop-edit-text" className={LABEL}>
        Your words
      </label>
      <textarea
        id="desktop-edit-text"
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={saving}
        maxLength={5000}
        className="mt-1.5 h-64 w-full resize-y rounded border border-border bg-card p-3 text-base leading-relaxed disabled:opacity-60"
      />
      <p className="mt-2 text-xs text-muted-foreground">
        <span className="font-mono tabular-nums">{text.trim().split(/\s+/).filter(Boolean).length}</span> words. Saving analyses the entry again.
      </p>
      <div className="mt-3 flex gap-2">
        <Button className="min-h-8 gap-2 shadow-none" onClick={save} disabled={saving || !text.trim() || text === entry.text}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {saving ? "Saving" : "Save"}
        </Button>
        <Button variant="outline" className={cn(HAIRLINE_BUTTON, "min-h-8")} onClick={onDone} disabled={saving}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

function DeleteConfirm({ deleting, onConfirm, onCancel }: { deleting: boolean; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div role="alertdialog" aria-label="Delete this entry?" className="border-t-2 border-destructive pt-3">
      <p className="text-sm font-medium text-destructive">Delete this entry?</p>
      <p className="mt-0.5 text-sm text-muted-foreground">This removes the entry and its analysis. It cannot be undone.</p>
      <div className="mt-3 flex gap-2">
        <Button variant="outline" className={cn(HAIRLINE_BUTTON, "min-h-8 border-destructive/60 text-destructive hover:border-destructive hover:text-destructive")} disabled={deleting} onClick={onConfirm}>
          <Trash2 className="h-4 w-4" aria-hidden />
          {deleting ? "Deleting" : "Yes, delete this entry"}
        </Button>
        <Button className="min-h-8 shadow-none" disabled={deleting} onClick={onCancel} autoFocus>
          Keep it
        </Button>
      </div>
    </div>
  )
}

/** An entry has one tone, so its wash is that one pigment with a trace of the other two. */
const TONE_MIX: Record<Tone, ToneMix> = {
  positive: { positive: 1, neutral: 0.15, negative: 0 },
  neutral: { positive: 0.1, neutral: 1, negative: 0.1 },
  negative: { positive: 0, neutral: 0.15, negative: 1 },
}
/** The wash sits behind the heading only and thins out toward the right and the bottom. */
const WASH_PLACE = "!-top-5 !bottom-auto h-44 [mask-image:radial-gradient(ellipse_at_30%_30%,black,transparent_72%)]"

/** The selected entry as a diary page: the day, the person's words, then the app's reading. Star, Edit and Delete are labelled buttons. */
export function ReadingPane({ entry, editing, deleting, onEditingChange, onToggleStar, onDelete }: ReadingPaneProps) {
  const [confirming, setConfirming] = useState(false)
  const waiting = isWaitingForAnalysis(entry)
  const tone = toneOf(entry)
  const title = titleOf(entry)

  return (
    <article aria-label="Selected entry" className="max-w-[40rem] space-y-7 pb-10">
      <header className="relative">
        {!waiting && <Wash key={entry.id} mix={TONE_MIX[tone]} soft className={WASH_PLACE} />}
        <div className="relative z-10">
        <p className="font-serif text-2xl font-medium leading-snug">{pageDate(entry.date)}</p>
        <h2 className="mt-0.5 font-sans text-sm font-normal text-muted-foreground">{title}</h2>
        {waiting && <p className="mt-2 text-sm text-muted-foreground">{statusLabel(entry)}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" className={cn(HAIRLINE_BUTTON, "min-h-8")} onClick={onToggleStar}>
            <Star className={cn("h-4 w-4", entry.isBookmarked && "fill-current text-primary")} aria-hidden />
            {entry.isBookmarked ? "Unstar" : "Star"}
          </Button>
          <Button variant="outline" className={cn(HAIRLINE_BUTTON, "min-h-8")} onClick={() => onEditingChange(true)} disabled={editing}>
            <Pencil className="h-4 w-4" aria-hidden />
            Edit
          </Button>
          <Button variant="outline" className={cn(HAIRLINE_BUTTON, "min-h-8")} onClick={() => setConfirming(true)} disabled={confirming}>
            <Trash2 className="h-4 w-4" aria-hidden />
            Delete
          </Button>
        </div>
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
        <EntryWords text={entry.text ?? ""} wide />
      )}

      <AppReading entry={entry} nextLabel="Next step" />
    </article>
  )
}
