import { Link } from "react-router-dom"
import type { Tone } from "../journal/model"
import { cn } from "../../lib/utils"
import type { DayColumn, DayPicture as Picture } from "./reading"

const TONE_CLASS: Record<Tone, string> = { positive: "patterns-mark-positive", neutral: "patterns-mark-neutral", negative: "patterns-mark-hard" }
const KEY: { tone: Tone; word: string }[] = [
  { tone: "positive", word: "Positive" },
  { tone: "neutral", word: "Neutral" },
  { tone: "negative", word: "Hard" },
]
/** Up to this many entries in the tallest column, each entry is its own block; above it, columns are bars. */
const BLOCKS_UP_TO = 6
/** The tallest column is this high, in CSS pixels; a block is never taller than MAX_BLOCK. */
const TALLEST = 64
const MAX_BLOCK = 16
/** The bars group their tones so three colours never turn into stripes. */
const STACK: Tone[] = ["positive", "neutral", "negative"]

function Marks({ column, most }: { column: DayColumn; most: number }) {
  if (column.tones.length === 0) {
    return <span className={cn("h-0.5 w-2 rounded-full", column.future ? "bg-border" : "bg-muted-foreground/50")} />
  }
  if (most <= BLOCKS_UP_TO) {
    return (
      <>
        {column.tones.map((tone, i) => (
          <span key={i} className={cn("patterns-mark w-full max-w-7 rounded-[2px]", TONE_CLASS[tone])} style={{ height: Math.min(MAX_BLOCK, TALLEST / most - 2) }} />
        ))}
      </>
    )
  }
  const share = (tone: Tone) => column.tones.filter((t) => t === tone).length / most
  return (
    <>
      {STACK.filter((tone) => share(tone) > 0).map((tone) => (
        <span key={tone} className={cn("patterns-mark w-full max-w-7 first:rounded-b-[2px] last:rounded-t-[2px]", TONE_CLASS[tone])} style={{ height: Math.max(3, share(tone) * TALLEST) }} />
      ))}
    </>
  )
}

function entriesWord(n: number) {
  return n === 0 ? "no entry" : n === 1 ? "1 entry" : `${n} entries`
}

interface DayPictureProps {
  picture: Picture
  title: string
  /** Days with entries open in the Journal. Only where each column is wide enough to press. */
  linkDays?: boolean
  className?: string
}

/** The period drawn day by day: a column per day, a mark per entry in the colour of how it felt. */
export function DayPicture({ picture, title, linkDays = false, className }: DayPictureProps) {
  const { columns, most } = picture
  const blocks = most <= BLOCKS_UP_TO
  const stack = cn("flex w-full flex-col-reverse items-center", blocks && "gap-0.5")
  const narrow = columns.length > 14
  return (
    <figure className={className} data-testid="day-picture" data-columns={columns.length}>
      <h2 className="font-sans text-xs font-normal tracking-normal text-muted-foreground">{title}</h2>
      <ol
        {...(linkDays ? { "aria-label": title } : { role: "img", "aria-label": picture.label })}
        className={cn("mt-2 grid items-end border-b border-border", narrow ? "gap-px" : "gap-1")}
        style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}
      >
        {columns.map((column) => {
          const body = (
            <>
              {!narrow && column.tones.length > 0 && (
                <span aria-hidden className="font-mono text-xs tabular-nums text-muted-foreground">
                  {column.tones.length}
                </span>
              )}
              <span aria-hidden className={stack}>
                <Marks column={column} most={most} />
              </span>
            </>
          )
          const cell = "flex h-24 flex-col items-center justify-end gap-1 pb-1"
          return (
            <li key={column.key} data-day={column.key} data-count={column.tones.length} className={column.future ? "opacity-50" : undefined}>
              {linkDays && column.tones.length > 0 ? (
                <Link to={`/journal?date=${column.key}`} aria-label={`${column.name}: ${entriesWord(column.tones.length)}. Open in Journal`} className={cn(cell, "rounded-md hover:text-primary")}>
                  {body}
                </Link>
              ) : (
                <span {...(linkDays ? { role: "img", "aria-label": `${column.name}: ${column.future ? "still to come" : entriesWord(column.tones.length)}` } : {})} className={cell}>
                  {body}
                </span>
              )}
            </li>
          )
        })}
      </ol>
      <div aria-hidden className="mt-1 grid" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}>
        {columns.map((column) => (
          <span key={column.key} className={cn("h-4 text-xs text-muted-foreground", narrow ? "whitespace-nowrap text-left" : "text-center")}>
            {column.tick}
          </span>
        ))}
      </div>
      <figcaption className="mt-2 space-y-1">
        <p className="text-xs text-muted-foreground">
          {picture.caption}
          {linkDays ? " Pick a day to read it." : ""}
        </p>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {KEY.map((k) => (
            <span key={k.tone} className="flex items-center gap-1.5">
              <span aria-hidden className={cn("patterns-mark h-2.5 w-2.5 rounded-[2px]", TONE_CLASS[k.tone])} />
              {k.word}
            </span>
          ))}
        </p>
      </figcaption>
    </figure>
  )
}
