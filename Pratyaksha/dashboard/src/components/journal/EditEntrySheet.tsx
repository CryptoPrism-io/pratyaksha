import { useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import type { Entry } from "../../lib/airtable"
import { useUpdateEntry } from "../../hooks/useEntries"
import { Button } from "../ui/button"
import { BottomSheet } from "./BottomSheet"
import { DayLabel } from "./DayLabel"
import { HAIRLINE_BUTTON } from "./folio"
import { cn } from "../../lib/utils"

interface EditEntrySheetProps {
  entry: Entry | null
  onClose: () => void
}

/** Edit the words of an entry. Saving re-runs the analysis, as the classic editor does. */
export function EditEntrySheet({ entry, onClose }: EditEntrySheetProps) {
  const [text, setText] = useState("")
  const updateEntry = useUpdateEntry()
  const saving = updateEntry.isPending

  useEffect(() => {
    if (entry) setText(entry.text)
  }, [entry])

  const save = async () => {
    if (!entry || !text.trim()) return
    try {
      const result = await updateEntry.mutateAsync({ recordId: entry.id, text: text.trim() })
      if (result.success) {
        toast.success("Entry updated", { description: "It will be analysed again." })
        onClose()
      } else {
        toast.error("Update failed", { description: result.error || "Please try again." })
      }
    } catch (error) {
      toast.error("Update failed", { description: error instanceof Error ? error.message : "Please try again." })
    }
  }

  if (!entry) return null
  return (
    <BottomSheet
      open
      onOpenChange={(open) => !open && !saving && onClose()}
      title="Edit entry"
      description={
        <>
          Written <DayLabel date={entry.date} />
        </>
      }
      footer={
        <div className="flex items-center justify-between gap-3">
          <Button variant="outline" className={cn(HAIRLINE_BUTTON, "min-h-11 px-4")} onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button className="min-h-11 min-w-28 gap-2 px-5 shadow-none" onClick={save} disabled={saving || !text.trim() || text === entry.text}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {saving ? "Saving" : "Save"}
          </Button>
        </div>
      }
    >
      <label htmlFor="edit-entry-text" className="sr-only">
        Your words
      </label>
      <textarea
        id="edit-entry-text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={saving}
        maxLength={5000}
        className="h-[40dvh] w-full resize-none rounded border border-border bg-background p-3 text-base leading-relaxed disabled:opacity-60"
        placeholder="Edit your journal entry"
      />
      <p className="mt-2 text-xs text-muted-foreground">
        <span className="font-mono tabular-nums">{text.trim().split(/\s+/).filter(Boolean).length}</span> words. Saving analyses the entry again.
      </p>
    </BottomSheet>
  )
}
