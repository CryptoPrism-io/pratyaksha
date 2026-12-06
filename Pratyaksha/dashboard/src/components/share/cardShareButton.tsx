import { useMemo, useState } from "react"
import { Share2 } from "lucide-react"
import { cn } from "../../lib/utils"
import { weekWin, type DatedEntry } from "../../lib/share/cardWins"
import type { ShareCard } from "../../lib/share/types"
import { ShareCardDialog } from "./ShareCardDialog"

interface ShareWinButtonProps {
  /** The win to share; with none there is nothing to show. */
  card: ShareCard | null
  label?: string
  className?: string
}

/** The small "Share" control on its own, for a screen that opens the card itself. */
export function ShareWinTrigger({ label = "Share", className, onClick }: { label?: string; className?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid="share-win"
      className={cn("inline-flex min-h-11 items-center gap-1.5 rounded text-sm text-muted-foreground transition-colors hover:text-primary", className)}
    >
      <Share2 className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
      {label}
    </button>
  )
}

/** A small "Share" control that opens the card for one win. */
export function ShareWinButton({ card, label = "Share", className }: ShareWinButtonProps) {
  const [open, setOpen] = useState(false)
  if (!card) return null
  return (
    <>
      <ShareWinTrigger label={label} className={className} onClick={() => setOpen(true)} />
      <ShareCardDialog card={open ? card : null} onClose={() => setOpen(false)} />
    </>
  )
}

const WEEK_LABEL = ["Share this week", "Share last week"]

/** Shares one week's flower: the week on show, or this week. Hidden for a week with nothing written. */
export function ShareWeekButton({ entries, now, offset }: { entries: readonly DatedEntry[]; now: Date; offset: number }) {
  const card = useMemo(() => weekWin(entries, now, offset), [entries, now, offset])
  return <ShareWinButton card={card} label={WEEK_LABEL[-offset] ?? "Share that week"} />
}
