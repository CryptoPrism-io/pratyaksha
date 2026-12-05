import { useEffect, useMemo, useState } from "react"
import type { Entry } from "../../../lib/airtable"
import type { usePeriod } from "../../patterns/period"
import { gardenWeeks } from "../../soul/bloomModel"
import { Garden } from "../../soul/Garden"

/** A wide page has room for two months of weeks; more would shrink the flowers into dots. */
const WEEKS = 8
/** Weeks from before the journal began are left out, down to this many, so a new journal is not a row of buds. */
const FEWEST = 4

interface WeekGardenProps {
  entries: readonly Entry[]
  now: Date
  period: Pick<ReturnType<typeof usePeriod>, "range" | "chooseRange" | "moveTo">
}

/** The last weeks, eight at most, as flowers. Picking one shows that week everywhere the period is used. */
export function WeekGarden({ entries, now, period }: WeekGardenProps) {
  const weeks = useMemo(() => {
    const all = gardenWeeks(entries, now, WEEKS)
    const firstWritten = all.findIndex((w) => w.petals.length > 0)
    return all.slice(firstWritten < 0 ? WEEKS - FEWEST : Math.min(firstWritten, WEEKS - FEWEST))
  }, [entries, now])
  // The period steps within its current unit, so from Day, Month or All time the unit changes first.
  const [wanted, setWanted] = useState<number | null>(null)
  const { range, chooseRange, moveTo } = period
  useEffect(() => {
    if (wanted === null || range !== "week") return
    moveTo(wanted)
    setWanted(null)
  }, [wanted, range, moveTo])

  const pick = (offset: number) => {
    if (range !== "week") chooseRange("week")
    setWanted(offset)
  }

  return (
    <section aria-labelledby="garden-title" data-testid="week-garden">
      <h2 id="garden-title" className="font-sans text-xs font-normal text-muted-foreground">
        Your last {weeks.length} weeks
      </h2>
      {/* The week labels take the page's caption size, so Overview stays within six type sizes. */}
      <div className="[&_span]:text-xs" style={{ maxWidth: weeks.length * 144 }}>
        <Garden weeks={weeks} onPick={pick} size={64} className="mt-2 grid gap-2 text-center" />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        One flower for each week, one petal for each entry. A week with nothing written is a bud. Pick a flower to see that week.
      </p>
    </section>
  )
}
