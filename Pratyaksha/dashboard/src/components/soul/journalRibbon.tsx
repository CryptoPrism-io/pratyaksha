import { cn } from "../../lib/utils"
import type { RibbonDay } from "../journal/voice"
import { Moon, PetalGlyph } from "./glyphs"

interface JournalRibbonProps {
  days: readonly RibbonDay[]
  /** The ribbon in words (see describeRibbon). */
  label: string
  /** Mark size in CSS pixels. */
  size?: number
  className?: string
}

/**
 * The recent days in a row, oldest on the left and today on the right. A day that was written is a
 * petal in the colour of how it felt; a day written but not read yet is its moon; an empty day is
 * the moon's dotted ring.
 */
export function JournalRibbon({ days, label, size = 12, className }: JournalRibbonProps) {
  return (
    <div role="img" aria-label={label} data-soul="ribbon" className={cn("flex items-center", className)}>
      {days.map((day) => (
        <span
          key={day.key}
          data-day={day.key}
          data-tone={day.tone ?? (day.count > 0 ? "unread" : "empty")}
          className="flex min-w-0 flex-1 justify-center"
        >
          {day.tone ? (
            <PetalGlyph tone={day.tone} size={size} className="block shrink-0" />
          ) : (
            <Moon lit={Math.min(1, day.count / 3)} size={size * 0.8} className={cn("block shrink-0", day.count === 0 && "opacity-70")} />
          )}
        </span>
      ))}
    </div>
  )
}
