import { useRef, useState, type TouchEvent } from "react"
import { Pencil, Star } from "lucide-react"
import type { Entry } from "../../lib/airtable"
import { cn } from "../../lib/utils"
import { TONE_DOT, TONE_LABEL, isWaitingForAnalysis, statusLabel, titleOf, toneOf } from "./model"

const ACTION_WIDTH = 76
const OPEN_AT = ACTION_WIDTH / 2
/** Finger travel before a touch counts as a swipe rather than a tap. */
const SLOP = 8

interface JournalCardProps {
  entry: Entry
  onOpen: () => void
  onToggleStar: () => void
  onEdit: () => void
}

/** One entry: mood first, then the AI's one-liner. Swipe left for Star and Edit. */
export function JournalCard({ entry, onOpen, onToggleStar, onEdit }: JournalCardProps) {
  const [offset, setOffset] = useState(0)
  const [dragging, setDragging] = useState(false)
  const start = useRef<{ x: number; y: number; from: number } | null>(null)
  const moved = useRef(false)
  const waiting = isWaitingForAnalysis(entry)
  const maxOffset = ACTION_WIDTH * 2

  const onTouchStart = (e: TouchEvent) => {
    const t = e.touches[0]
    start.current = { x: t.clientX, y: t.clientY, from: offset }
    moved.current = false
  }
  const onTouchMove = (e: TouchEvent) => {
    const s = start.current
    if (!s) return
    const dx = e.touches[0].clientX - s.x
    const dy = e.touches[0].clientY - s.y
    if (!moved.current && Math.abs(dx) < SLOP) return
    if (!moved.current && Math.abs(dy) > Math.abs(dx)) {
      start.current = null
      return
    }
    moved.current = true
    setDragging(true)
    setOffset(Math.max(-maxOffset, Math.min(0, s.from + dx)))
  }
  const onTouchEnd = () => {
    start.current = null
    setDragging(false)
    if (moved.current) setOffset((o) => (o < -OPEN_AT ? -maxOffset : 0))
  }
  const onClick = () => {
    if (moved.current) return
    if (offset !== 0) setOffset(0)
    else onOpen()
  }
  const act = (fn: () => void) => () => {
    setOffset(0)
    fn()
  }

  return (
    <div className="relative overflow-hidden bg-background">
      {offset !== 0 && (
        <div className="absolute inset-y-0 right-0 flex" style={{ width: maxOffset }}>
          <button
            type="button"
            onClick={act(onToggleStar)}
            className="flex w-1/2 flex-col items-center justify-center gap-1 border-l bg-muted text-xs font-medium text-foreground"
          >
            <Star className="h-4 w-4" aria-hidden />
            {entry.isBookmarked ? "Unstar" : "Star"}
          </button>
          <button
            type="button"
            onClick={act(onEdit)}
            className="flex w-1/2 flex-col items-center justify-center gap-1 bg-primary text-xs font-medium text-primary-foreground"
          >
            <Pencil className="h-4 w-4" aria-hidden />
            Edit
          </button>
        </div>
      )}
      <div
        role="button"
        tabIndex={0}
        onClick={onClick}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault()
            onOpen()
          }
        }}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        style={{ transform: `translateX(${offset}px)`, touchAction: "pan-y" }}
        className={cn("relative min-h-11 bg-background px-1 py-3.5 active:bg-muted/50", !dragging && "transition-transform duration-200")}
      >
        <div className="flex items-center gap-2 text-sm">
          {waiting ? (
            <span className="text-muted-foreground">{statusLabel(entry)}</span>
          ) : (
            <>
              <span
                role="img"
                aria-label={TONE_LABEL[toneOf(entry)]}
                className={cn("h-2 w-2 shrink-0 rounded-full", TONE_DOT[toneOf(entry)])}
              />
              <span className="font-medium">{entry.inferredMode || "No mood yet"}</span>
              <span className="text-muted-foreground">· {entry.type || "Entry"}</span>
            </>
          )}
          {entry.isBookmarked && (
            <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
              <Star className="h-3.5 w-3.5 fill-current text-primary" aria-hidden />
              Starred
            </span>
          )}
        </div>
        <p className="mt-1.5 line-clamp-3 text-base leading-snug">{titleOf(entry)}</p>
      </div>
    </div>
  )
}
