import { useMemo } from "react"
import { CHARTS, type ChartDef } from "../../patterns/charts"
import { useJournal } from "../../patterns/journal"
import { usePeriod } from "../../patterns/period"
import { northStar, periodScores, type NorthStar } from "../../patterns/scores"
import { entriesIn, periodCaption, periodWindow } from "../../today/periodSentences"

export interface ChartPreview {
  chart: ChartDef
  star: NorthStar | null
}

/** What Today counts for the chosen period; the same calls the phone's Today makes. */
export function useTodayData() {
  const { entries, isLoading, isError, refetch, now } = useJournal()
  const period = usePeriod()
  const window = useMemo(() => periodWindow(period.rangeRef, now), [period.rangeRef, now])
  const inPeriod = useMemo(() => entriesIn(entries, window), [entries, window])
  const scores = useMemo(() => periodScores(inPeriod, window, now), [inPeriod, window, now])
  const previews = useMemo<ChartPreview[]>(
    () => CHARTS.slice(0, 2).map((chart) => ({ chart, star: northStar(chart.id, inPeriod, entries, window, now) })),
    [inPeriod, entries, window, now],
  )
  const caption = periodCaption(entries, period.rangeRef, now)
  return { entries, inPeriod, scores, previews, caption, period, now, isLoading, isError, refetch }
}
