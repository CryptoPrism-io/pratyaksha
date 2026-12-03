import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { useAuth } from "../../contexts/AuthContext"
import { useDailySummary } from "../../hooks/useDailySummary"
import { useMonthlySummary } from "../../hooks/useMonthlySummary"
import { useWeeklySummary } from "../../hooks/useWeeklySummary"
import { getMonthId } from "../../lib/monthUtils"
import { getWeekId } from "../../lib/weekUtils"
import { Skeleton } from "../ui/skeleton"
import { StepNav } from "../shared/PeriodControl"
import {
  dayKey,
  describePeriod,
  entriesIn,
  latestEntryDay,
  latestNextStep,
  offsetOf,
  periodName,
  periodWindow,
  type DateWindow,
  type Granularity,
} from "../today/periodSentences"
import { usePeriod } from "./period"
import { EmptyPeriod, LoadFailed, LoadingLines, PickAUnit } from "./states"
import { primaryAction, useJournal } from "./journal"
import { useTimeSwipe } from "./useTimeSwipe"

const SUMMARY_PATIENCE_MS = 10_000
const RANGE_FORMAT = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })

type AiSummary =
  | { status: "signed-out" }
  | { status: "loading" }
  | { status: "slow" }
  | { status: "unavailable" }
  | { status: "failed" }
  | { status: "ready"; narrative: string; nextStep: string | null }

/** The AI summary for one day, week or month; only signed-in people have one. */
function useAiSummary(span: DateWindow, granularity: "day" | "week" | "month", wanted: boolean): AiSummary {
  const { user } = useAuth()
  const ask = wanted && user !== null
  const daily = useDailySummary(ask && granularity === "day" ? dayKey(span.start) : "")
  const weekly = useWeeklySummary(ask && granularity === "week" ? getWeekId(span.start) : "")
  const monthly = useMonthlySummary(ask && granularity === "month" ? getMonthId(span.start) : "")
  const query = granularity === "day" ? daily : granularity === "week" ? weekly : monthly

  const key = `${granularity}:${dayKey(span.start)}`
  const [slowKey, setSlowKey] = useState<string | null>(null)
  const pending = ask && query.isPending
  useEffect(() => {
    if (!pending) return
    const timer = setTimeout(() => setSlowKey(key), SUMMARY_PATIENCE_MS)
    return () => clearTimeout(timer)
  }, [pending, key])
  const slow = pending && slowKey === key

  if (!ask) return { status: "signed-out" }
  if (pending) return { status: slow ? "slow" : "loading" }
  if (query.isError || query.data?.success === false) return { status: "failed" }
  const narrative =
    granularity === "day" ? daily.data?.summary?.narrative : granularity === "week" ? weekly.data?.summary?.narrative : monthly.data?.summary?.narrative
  if (!narrative) return { status: "unavailable" }
  // A daily summary has no next step of its own; the entries' next action stands in.
  const nextStep =
    granularity === "week"
      ? weekly.data?.summary?.nextWeekFocus ?? weekly.data?.summary?.recommendations[0]
      : granularity === "month"
        ? monthly.data?.summary?.nextMonthFocus ?? monthly.data?.summary?.recommendations[0]
        : null
  return { status: "ready", narrative, nextStep: nextStep ?? null }
}

const AI_NOTE: Record<Exclude<AiSummary["status"], "ready" | "loading" | "signed-out">, string> = {
  slow: "The AI summary is taking longer than usual. Try again later; your entries are safe.",
  unavailable: "There is no AI summary for this period yet.",
  failed: "The AI summary could not be loaded right now. Your entries are safe; try again later.",
}

export const PICK_TO_SUMMARISE = "Summaries cover one day, week or month. Pick one to read."

/** One summary card for the chosen day, week or month. Swipe or use Previous and Next to move through time. */
export function SummariesView() {
  const { rangeRef } = usePeriod()
  if (rangeRef.kind === "all") {
    return (
      <section aria-labelledby="summary-title">
        <h2 id="summary-title" className="mb-4 !text-2xl">
          All time
        </h2>
        <PickAUnit message={PICK_TO_SUMMARISE} />
      </section>
    )
  }
  return <PeriodSummary period={rangeRef} />
}

function PeriodSummary({ period: ref }: { period: { kind: Granularity; offset: number } }) {
  const { entries, isLoading, isError, refetch, now } = useJournal()
  const { moveTo } = usePeriod()
  const swipe = useTimeSwipe()
  const span = useMemo(() => periodWindow(ref, now)!, [ref, now])
  const name = periodName(ref, now)
  const inPeriod = useMemo(() => entriesIn(entries, span), [entries, span])
  const ai = useAiSummary(span, ref.kind, inPeriod.length > 0)

  const latest = latestEntryDay(entries)

  let body
  if (isLoading) body = <LoadingLines />
  else if (isError) body = <LoadFailed onRetry={() => refetch()} />
  else if (inPeriod.length === 0)
    body = (
      <EmptyPeriod
        message={describePeriod(entries, ref, now)}
        alternative={
          latest && latest < span.start
            ? { label: "Go to latest entries", onClick: () => moveTo(offsetOf(ref.kind, latest, now)) }
            : undefined
        }
      />
    )
  else {
    const nextStep = ai.status === "ready" && ai.nextStep ? ai.nextStep : latestNextStep(inPeriod)
    body = (
      <div className="space-y-4">
        <p className="border-t-2 border-foreground pt-4 font-serif !text-xl leading-snug">{describePeriod(entries, ref, now)}</p>
        {ai.status === "ready" ? (
          <p className="!text-base leading-relaxed">{ai.narrative}</p>
        ) : ai.status === "loading" ? (
          <div className="space-y-2" aria-label="Loading the AI summary">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ) : ai.status === "signed-out" ? (
          <div className="border-t pt-4">
            <p className="text-base">Want a written summary of each day, week and month? Sign in to get one for your own entries.</p>
            <Link to="/login" className={`${primaryAction} mt-3`}>
              Sign in
            </Link>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{AI_NOTE[ai.status]}</p>
        )}
        {nextStep && (
          <p className="border-l-2 border-primary pl-4 text-base">
            <span className="block text-xs text-muted-foreground">Next step</span>
            {nextStep}
          </p>
        )}
      </div>
    )
  }

  return (
    <section aria-labelledby="summary-title" className="touch-pan-y" {...swipe}>
      <h2 id="summary-title" className="!text-2xl">
        {name.title}
      </h2>
      <p className="mb-4 text-sm text-muted-foreground">
        {ref.kind === "day"
          ? RANGE_FORMAT.format(span.start)
          : `${RANGE_FORMAT.format(span.start)} to ${RANGE_FORMAT.format(span.end)}`}
      </p>
      {body}
      <div className="mt-6">
        <StepNav />
      </div>
    </section>
  )
}
