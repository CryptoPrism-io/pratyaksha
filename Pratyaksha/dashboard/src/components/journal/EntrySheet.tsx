import { useState } from "react"
import { MoreHorizontal, Pencil, Star, Trash2 } from "lucide-react"
import type { Entry } from "../../lib/airtable"
import { Button } from "../ui/button"
import { GlossaryTerm } from "../glossary/GlossaryTerm"
import { BottomSheet } from "./BottomSheet"
import { DayLabel } from "./DayLabel"
import { HAIRLINE_BUTTON, LABEL } from "./folio"
import { PetalGlyph } from "../soul/glyphs"
import { Wash } from "../soul/Wash"
import type { ToneMix } from "../soul/bloomModel"
import { TONE_LABEL, statusLabel, isWaitingForAnalysis, titleOf, toneOf, type Tone } from "./model"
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

function Field({ label, children }: { label: string; children: string }) {
  if (!children.trim()) return null
  return (
    <section className="border-t pt-3">
      <h3 className={LABEL}>{label}</h3>
      <p className="mt-1.5 text-base leading-relaxed">{children}</p>
    </section>
  )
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

/** The full entry. Star and Edit stay in view; Delete is behind More. */
export function EntrySheet({ entry, onClose, onToggleStar, onEdit, onDelete, deleting }: EntrySheetProps) {
  const [moreOpen, setMoreOpen] = useState(false)
  if (!entry) return null
  const waiting = isWaitingForAnalysis(entry)
  const tags = entry.themeTagsAI ?? []
  const tone = toneOf(entry)
  const title = titleOf(entry)
  return (
    <>
      <BottomSheet
        open
        onOpenChange={(open) => !open && onClose()}
        title={title}
        description={<DayLabel date={entry.date} />}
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
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-x-2 text-sm">
            {!waiting && (
              <>
                <PetalGlyph tone={tone} className="-ml-0.5 shrink-0" />
                <span className="text-muted-foreground">{TONE_LABEL[tone]}</span>
                <span className="text-muted-foreground">·</span>
              </>
            )}
            {waiting ? (
              <span className="text-muted-foreground">{statusLabel(entry)}</span>
            ) : (
              <>
                {entry.inferredMode ? <GlossaryTerm kind="mode" term={entry.inferredMode} /> : <span>No mood yet</span>}
                <span className="text-muted-foreground">·</span>
                {entry.type ? <GlossaryTerm kind="type" term={entry.type} /> : <span>Entry</span>}
              </>
            )}
            {!waiting && entry.energyShape && (
              <>
                <span className="text-muted-foreground">·</span>
                <GlossaryTerm kind="energyShape" term={entry.energyShape} />
              </>
            )}
          </div>
          <Field label="Your words">{entry.text ?? ""}</Field>
          {waiting ? (
            <p className="border-t pt-3 text-sm text-muted-foreground">
              {entry.processingStatus === "failed" ? "The analysis did not finish. Your words are saved." : statusLabel(entry)}
            </p>
          ) : (
            <>
              <Field label="Summary">{(entry.summaryAI || entry.snapshot || "") === title ? "" : entry.summaryAI || entry.snapshot || ""}</Field>
              <Field label="Insight">{entry.actionableInsightsAI ?? ""}</Field>
              <Field label="Next action">{entry.nextAction ?? ""}</Field>
              {entry.contradiction && (
                <section className="border-t pt-3">
                  <h3 className={LABEL}>Tension</h3>
                  <p className="mt-1 text-base">
                    <GlossaryTerm kind="contradiction" term={entry.contradiction} />
                  </p>
                </section>
              )}
              {tags.length > 0 && (
                <section className="border-t pt-3">
                  <h3 className={LABEL}>Tags</h3>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {tags.map((tag) => (
                      <li key={tag} className="rounded border border-border px-2 py-0.5 text-sm">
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
      <MoreSheet entry={entry} open={moreOpen} onOpenChange={setMoreOpen} onDelete={onDelete} deleting={deleting} onGone={onClose} />
    </>
  )
}
