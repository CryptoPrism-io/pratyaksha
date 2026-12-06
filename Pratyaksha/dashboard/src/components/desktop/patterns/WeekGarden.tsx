import { useEffect, useMemo, useState } from "react"
import type { Entry } from "../../../lib/airtable"
import type { usePeriod } from "../../patterns/period"
import { gardenWeeks } from "../../soul/bloomModel"
import { WeekRow } from "../../patterns/WeekRow"
import { ShareWeekButton } from "../../share/cardShareButton"

/** A wide page has room for two months of weeks; more would shrink the flowers into dots. */
const WEEKS = 8
/** Weeks from before the journal began are left out, down to this many, so a new journal is not a row of buds. */
const FEWEST = 4

interface WeekGardenProps {
  entries: readonly Entry[]
  now: Date
  period: Pick<ReturnType<typeof usePeriod>, "range" | "rangeRef" | "chooseRange" | "moveTo">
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
  const { range, rangeRef, chooseRange, moveTo } = period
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
    <div>
    <section aria-labelledby="garden-title" data-testid="week-garden">
      <h2 id="garden-title" className="font-sans text-xs font-normal text-muted-foreground">
        Your last {weeks.length} weeks
      </h2>
      <div style={{ maxWidth: weeks.length * 120 }}>
        <WeekRow weeks={weeks} selected={rangeRef.kind === "week" ? rangeRef.offset : null} onPick={pick} size={52} className="mt-1 gap-2" />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        One flower for each week, one petal for each entry. A week with nothing written is a bud. Pick a flower to see that week.
      </p>
    </section>
      <ShareWeekButton entries={entries} now={now} offset={rangeRef.kind === "week" ? rangeRef.offset : 0} />
    </div>
  )
}
