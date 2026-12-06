import { useState } from "react"
import { MoreHorizontal, Pencil, Star, Trash2 } from "lucide-react"
import type { Entry } from "../../lib/airtable"
import { Button } from "../ui/button"
import { BottomSheet } from "./BottomSheet"
import { AppReading, EntryWords, pageDate } from "./EntryPage"
import { HAIRLINE_BUTTON } from "./folio"
import { Wash } from "../soul/Wash"
import type { ToneMix } from "../soul/bloomModel"
import { statusLabel, isWaitingForAnalysis, titleOf, toneOf, type Tone } from "./model"
import { cn } from "../../lib/utils"

interface EntrySheetProps {
  entry: Entry | null
  onClose: () => void
  onToggleStar: (entry: Entry) => void
  onEdit: (entry: Entry) => void
  /** Resolves true when the entry is gone. */
  onDelete: (entry: Entry) => Promise<boolean>
  deleting: boolean
}

/** Delete lives here, off the main row: first a menu, then a confirmation with the safe choice in the thumb's usual slot. */
function MoreSheet({ entry, open, onOpenChange, onDelete, deleting, onGone }: {
  entry: Entry
  onGone: () => void
  open: boolean
  onOpenChange: (open: boolean) => void
  onDelete: (entry: Entry) => Promise<boolean>
  deleting: boolean
}) {
  const [confirming, setConfirming] = useState(false)
  const close = (next: boolean) => {
    if (deleting) return
    if (!next) setConfirming(false)
    onOpenChange(next)
  }
  return (
    <BottomSheet
      open={open}
      onOpenChange={close}
      title={confirming ? "Delete this entry?" : "More"}
      description={confirming ? "This removes the entry and its analysis. It cannot be undone." : "Other things you can do with this entry"}
    >
      {confirming ? (
        <div className="flex flex-col gap-2 pb-2">
          <Button
            variant="outline"
            className={cn(HAIRLINE_BUTTON, "min-h-12 w-full justify-start gap-2 border-destructive/60 text-destructive hover:border-destructive hover:text-destructive")}
            disabled={deleting}
            onClick={async () => {
              if (await onDelete(entry)) {
                close(false)
                // Close the entry after the confirmation has finished closing, so each undoes its own history step.
                setTimeout(onGone, 300)
              }
            }}
          >
            <Trash2 className="h-4 w-4" aria-hidden />
            {deleting ? "Deleting" : "Yes, delete this entry"}
          </Button>
          <Button className="min-h-12 w-full shadow-none" disabled={deleting} onClick={() => close(false)}>
            Keep it
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="flex min-h-12 w-full items-center gap-2 border-y text-left text-base text-destructive"
        >
          <Trash2 className="h-4 w-4" aria-hidden />
          Delete entry
        </button>
      )}
    </BottomSheet>
  )
}

/** One entry is all one tone, so its wash is that pigment alone. */
const TONE_WASH: Record<Tone, ToneMix> = {
  positive: { positive: 1, neutral: 0, negative: 0 },
  neutral: { positive: 0, neutral: 1, negative: 0 },
  negative: { positive: 0, neutral: 0, negative: 1 },
}

/** The full entry as a diary page: the day, the person's words, then the app's reading. Star and Edit stay in view; Delete is behind More. */
export function EntrySheet({ entry, onClose, onToggleStar, onEdit, onDelete, deleting }: EntrySheetProps) {
  const [moreOpen, setMoreOpen] = useState(false)
  if (!entry) return null
  const waiting = isWaitingForAnalysis(entry)
  const tone = toneOf(entry)
  const title = titleOf(entry)
  return (
    <>
      <BottomSheet
        open
        onOpenChange={(open) => !open && onClose()}
        title={title}
        description={pageDate(entry.date)}
        diary
        backdrop={waiting ? undefined : <Wash mix={TONE_WASH[tone]} />}
        footer={
          <div className="grid grid-cols-3 gap-2">
            <Button variant="outline" className={cn(HAIRLINE_BUTTON, "min-h-11")} onClick={() => onToggleStar(entry)}>
              <Star className={cn("h-4 w-4", entry.isBookmarked && "fill-current text-primary")} aria-hidden />
              {entry.isBookmarked ? "Unstar" : "Star"}
            </Button>
            <Button variant="outline" className={cn(HAIRLINE_BUTTON, "min-h-11")} onClick={() => onEdit(entry)}>
              <Pencil className="h-4 w-4" aria-hidden />
              Edit
            </Button>
            <Button variant="outline" className={cn(HAIRLINE_BUTTON, "min-h-11")} onClick={() => setMoreOpen(true)}>
              <MoreHorizontal className="h-4 w-4" aria-hidden />
              More
            </Button>
          </div>
        }
      >
        <div className="space-y-6 pb-2">
          {waiting && <p className="text-sm text-muted-foreground">{statusLabel(entry)}</p>}
          <EntryWords text={entry.text ?? ""} />
          <AppReading entry={entry} nextLabel="Next action" />
        </div>
      </BottomSheet>
      <MoreSheet entry={entry} open={moreOpen} onOpenChange={setMoreOpen} onDelete={onDelete} deleting={deleting} onGone={onClose} />
    </>
  )
}
