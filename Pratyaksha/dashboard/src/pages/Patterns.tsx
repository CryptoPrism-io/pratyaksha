import { useMemo } from "react"
import { useSearchParams } from "react-router-dom"
import { ChartList } from "../components/patterns/ChartList"
import { CompareView } from "../components/patterns/CompareView"
import { usePeriod } from "../components/patterns/period"
import { EmptyPeriod, LoadFailed, LoadingLines } from "../components/patterns/states"
import { useJournal } from "../components/patterns/journal"
import { SummariesView } from "../components/patterns/SummariesView"
import { PeriodControl, Segments } from "../components/shared/PeriodControl"
import { describePeriod, entriesIn, periodWindow } from "../components/today/periodSentences"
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

function OverviewView() {
  const { entries, isLoading, isError, refetch, now } = useJournal()
  const period = usePeriod()
  const inPeriod = useMemo(() => entriesIn(entries, periodWindow(period.rangeRef, now)), [entries, period.rangeRef, now])

  if (isLoading) return <LoadingLines />
  if (isError) return <LoadFailed onRetry={() => refetch()} />
  if (inPeriod.length === 0) {
    return (
      <EmptyPeriod
        message={describePeriod(entries, period.rangeRef, now)}
        alternative={entries.length > 0 && period.range !== "all" ? { label: "Show all time", onClick: () => period.chooseRange("all") } : undefined}
      />
    )
  }
  return <ChartList />
}

/** Overview, Summaries and Compare: three views of one place, switched and timed from the bottom of the screen. */
export function Patterns() {
  const [params, setParams] = useSearchParams()
  const view = parseView(params.get("view"))

  return (
    <div className="mx-auto max-w-xl space-y-4 overflow-x-hidden px-4 pb-[calc(56px+9rem+env(safe-area-inset-bottom))] pt-4">
      <h1 className="text-sm font-medium text-muted-foreground">Patterns</h1>
      {view === "overview" ? <OverviewView /> : view === "summaries" ? <SummariesView /> : <CompareView />}
      <div className={cn(DOCK_ABOVE_TAB_BAR, "z-30 space-y-2 border-t bg-background/95 px-4 py-2 backdrop-blur")}>
        <Segments
          label="Patterns view"
          options={VIEWS}
          value={view}
          onChange={(next) => setParams({ view: next }, { replace: true })}
        />
        <PeriodControl docked={false} variant={view === "overview" ? "range" : "step"} />
      </div>
    </div>
  )
}
