import { useEffect, useMemo, useRef } from "react"
import { useSearchParams } from "react-router-dom"
import { ChartList } from "../components/patterns/ChartList"
import { CHARTS } from "../components/patterns/charts"
import { CompareView } from "../components/patterns/CompareView"
import { ScoreCard } from "../components/patterns/ScoreCard"
import { northStar, periodScores } from "../components/patterns/scores"
import { usePeriod } from "../components/patterns/period"
import { EmptyPeriod, LoadFailed, LoadingLines } from "../components/patterns/states"
import { useJournal } from "../components/patterns/journal"
import { SummariesView } from "../components/patterns/SummariesView"
import { PeriodButton } from "../components/shared/PeriodControl"
import { describePeriod, entriesIn, periodCaption, periodWindow } from "../components/today/periodSentences"
import { Garden } from "../components/soul/Garden"
import { gardenWeeks } from "../components/soul/bloomModel"
import { DOCK_ABOVE_TAB_BAR } from "../lib/thumbLayout"
import { cn } from "../lib/utils"

type View = "overview" | "summaries" | "compare"

const VIEWS: { value: View; label: string }[] = [
  { value: "overview", label: "Overview" },
  { value: "summaries", label: "Summaries" },
  { value: "compare", label: "Compare" },
]

function parseView(value: string | null): View {
  return value === "summaries" || value === "compare" ? value : "overview"
}

/** A phone row holds six small flowers before they stop reading as flowers. */
const GARDEN_WEEKS = 6

/** The last weeks as flowers. Tapping one shows that week everywhere, through the one period. */
function WeekGarden() {
  const { entries, now } = useJournal()
  const period = usePeriod()
  const weeks = useMemo(() => gardenWeeks(entries, now, GARDEN_WEEKS), [entries, now])
  const { range, chooseRange, moveTo } = period
  // moveTo steps within the unit in use, so from another unit the switch to weeks has to land first.
  const wanted = useRef<number | null>(null)
  useEffect(() => {
    if (wanted.current === null || range !== "week") return
    moveTo(wanted.current)
    wanted.current = null
  }, [range, moveTo])

  const showWeek = (offset: number) => {
    if (range === "week") return moveTo(offset)
    wanted.current = offset
    chooseRange("week")
  }
  return (
    <section aria-labelledby="garden-title" className="border-t border-border pt-3">
      <h2 id="garden-title" className="mb-1 font-sans text-xs font-normal tracking-normal text-muted-foreground">
        Your last {GARDEN_WEEKS} weeks
      </h2>
      <Garden weeks={weeks} onPick={showWeek} size={50} />
      <p className="mt-1 text-xs text-muted-foreground">One flower a week, a petal for each entry. A bud is a week with none. Tap a week to see it.</p>
    </section>
  )
}

function OverviewView() {
  const { entries, isLoading, isError, refetch, now } = useJournal()
  const period = usePeriod()
  const window = useMemo(() => periodWindow(period.rangeRef, now), [period.rangeRef, now])
  const inPeriod = useMemo(() => entriesIn(entries, window), [entries, window])
  const scores = useMemo(() => periodScores(inPeriod, window, now), [inPeriod, window, now])
  const stars = useMemo(
    () => Object.fromEntries(CHARTS.map((c) => [c.id, northStar(c.id, inPeriod, entries, window, now)])),
    [inPeriod, entries, window, now],
  )

  if (isLoading) return <LoadingLines />
  if (isError) return <LoadFailed onRetry={() => refetch()} />
  const empty = inPeriod.length === 0
  const caption = periodCaption(entries, period.rangeRef, now)
  return (
    <>
      {entries.length > 0 && <WeekGarden />}
      {empty ? (
        <EmptyPeriod
          message={describePeriod(entries, period.rangeRef, now)}
          alternative={entries.length > 0 && period.range !== "all" ? { label: "Show all time", onClick: () => period.chooseRange("all") } : undefined}
        />
      ) : (
        <>
          <div role="group" aria-label="This period" className="border-t-2 border-foreground pt-4">
            <p className="font-serif text-xl leading-snug" data-testid="period-sentence">
              {describePeriod(entries, period.rangeRef, now)}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">Showing {caption.charAt(0).toLowerCase() + caption.slice(1)}</p>
          </div>
          <ScoreCard scores={scores} />
        </>
      )}
      <ChartList charts={CHARTS} caption={caption} stars={stars} listHidden={empty} />
    </>
  )
}

function ViewTabs({ value, onChange }: { value: View; onChange: (view: View) => void }) {
  return (
    <div role="radiogroup" aria-label="Patterns view" className="flex min-w-0 flex-1">
      {VIEWS.map((v) => (
        <button
          key={v.value}
          type="button"
          role="radio"
          aria-checked={v.value === value}
          onClick={() => onChange(v.value)}
          className={cn(
            "relative min-h-11 flex-1 px-1 text-sm font-medium",
            v.value === value ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {v.value === value && <span aria-hidden className="absolute inset-x-2 top-0 h-0.5 bg-primary" />}
          {v.label}
        </button>
      ))}
    </div>
  )
}

/**
 * Overview, Summaries and Compare: three views of one place. One docked row holds the view
 * switch and the period button, so content keeps most of the screen.
 */
export function Patterns() {
  const [params, setParams] = useSearchParams()
  const view = parseView(params.get("view"))

  return (
    <div className="mx-auto max-w-xl space-y-4 overflow-x-hidden px-4 pb-[calc(56px+45px+1.5rem+env(safe-area-inset-bottom))] pt-4">
      <h1 className="text-3xl">Patterns</h1>
      {view === "overview" ? <OverviewView /> : view === "summaries" ? <SummariesView /> : <CompareView />}
      <div className={cn(DOCK_ABOVE_TAB_BAR, "z-30 flex items-center gap-2 border-t bg-background px-2")}>
        <ViewTabs value={view} onChange={(next) => setParams({ view: next }, { replace: true })} />
        <PeriodButton className="border-0 px-2" />
      </div>
    </div>
  )
}
