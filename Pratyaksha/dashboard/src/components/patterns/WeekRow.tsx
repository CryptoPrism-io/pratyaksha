import { Bloom } from "../soul/Bloom"
import { describeBloom, type GardenWeek } from "../soul/bloomModel"
import { cn } from "../../lib/utils"

const MONTH_DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" })

/** "3 weeks ago" wraps to two lines under a phone-sized flower; the week's Monday fits on one. */
function shortLabel(week: GardenWeek, now: Date): string {
  if (week.offset >= -1) return week.label
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + week.offset * 7)
  return MONTH_DAY.format(monday)
}

interface WeekRowProps {
  weeks: readonly GardenWeek[]
  /** The week the page is showing, when it is showing a week. */
  selected: number | null
  onPick: (offset: number) => void
  size: number
  /** Phone: older weeks are labelled by their Monday, which stays on one line. Needs the clock. */
  compactFrom?: Date
  className?: string
}

/**
 * Past weeks as a row of small flowers, each a button that shows that week. The week on show is
 * marked with a rule and stronger words, and said as pressed.
 */
export function WeekRow({ weeks, selected, onPick, size, compactFrom, className }: WeekRowProps) {
  return (
    <ul className={cn("grid text-center", className)} style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` }} data-soul="garden">
      {weeks.map((w) => {
        const on = w.offset === selected
        return (
          <li key={w.offset}>
            <button
              type="button"
              onClick={() => onPick(w.offset)}
              aria-pressed={on}
              className={cn("w-full rounded-md py-1 hover:text-primary", on ? "text-foreground" : "text-muted-foreground")}
            >
              <Bloom petals={w.petals} size={size} label={`${w.label}: ${describeBloom(w.petals, "entry")}`} className="mx-auto block" />
              <span
                className={cn(
                  "mx-auto mt-1 block w-fit whitespace-nowrap border-t-2 pt-0.5",
                  compactFrom ? "text-[11px]" : "text-xs",
                  on ? "border-foreground font-medium" : "border-transparent",
                )}
              >
                {compactFrom ? shortLabel(w, compactFrom) : w.label}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
