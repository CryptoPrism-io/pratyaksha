import { useMemo } from "react"
import { Link } from "react-router-dom"
import { useJournal, primaryAction } from "../../patterns/journal"
import { usePeriod } from "../../patterns/period"
import { EmptyPeriod, LoadFailed, PickAUnit } from "../../patterns/states"
import { PICK_TO_SUMMARISE } from "../../patterns/SummariesView"
import { StepNav } from "../../shared/PeriodControl"
import { Skeleton } from "../../ui/skeleton"
import {
  describePeriod,
  entriesIn,
  latestEntryDay,
  offsetOf,
  periodName,
  periodWindow,
  type Granularity,
  type JournalEntry,
  type PeriodRef,
} from "../../today/periodSentences"
import { Loading } from "./Loading"
import { useSummaries, type SummarySpan, type SummaryState } from "./summaries"

const RANGE_FORMAT = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })
const KIND_LABEL: Record<Granularity, string> = { day: "Daily summary", week: "Weekly summary", month: "Monthly summary" }

const NOTE: Record<"slow" | "failed" | "unavailable", string> = {
  slow: "This summary is taking longer than usual. Try again later; your entries are safe.",
  failed: "This summary could not be loaded right now. Your entries are safe; try again later.",
  unavailable: "There is no summary for this period yet.",
}

/**
 * The day the three summaries centre on: the newest day with an entry inside the chosen period,
 * or its last day so far when it has none.
 */
function anchorDay(entries: readonly JournalEntry[], end: Date, now: Date): Date {
  const latest = latestEntryDay(entries)
  if (latest) return latest
  return end < now ? end : now
}

interface Block {
  ref: PeriodRef
  span: SummarySpan
}

function SignInNotice() {
  return (
    <div className="border-t pt-4" data-testid="summaries-sign-in">
      <p className="font-serif text-xl">Sign in to see your summaries</p>
      <p className="mt-1 text-base text-muted-foreground">
        Written summaries of each day, week and month are made from your own entries, so they need you signed in.
      </p>
      <Link to="/login" className={`${primaryAction} mt-4 w-fit`}>
        Sign in
      </Link>
    </div>
  )
}

function SummaryBody({ state, emptyText }: { state: SummaryState; emptyText: string }) {
  switch (state.status) {
    case "ready":
      return (
        <>
          <p className="text-base leading-relaxed">{state.narrative}</p>
          {state.nextStep && (
            <p className="mt-4 border-l-2 border-primary pl-4 text-base">
              <span className="block text-xs text-muted-foreground">Next step</span>
              {state.nextStep}
            </p>
          )}
        </>
      )
    case "loading":
      return (
        <div className="space-y-2" aria-label="Loading the summary">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
        </div>
      )
    case "no-entries":
      return <p className="text-base text-muted-foreground">{emptyText}</p>
    case "sign-in":
      return null
    default:
      return <p className="text-sm text-muted-foreground">{NOTE[state.status]}</p>
  }
}

/** The chosen unit's summary first, then the other two around the same day. */
const ORDER: Record<Granularity, Granularity[]> = {
  day: ["day", "week", "month"],
  week: ["week", "day", "month"],
  month: ["month", "week", "day"],
}

/** Summaries for the chosen period; all time has none of its own, so it asks for a day, week or month. */
export function SummariesPanel() {
  const { rangeRef } = usePeriod()
  if (rangeRef.kind === "all") {
    return (
      <section aria-labelledby="summaries-title" className="mx-auto max-w-3xl">
        <h2 id="summaries-title" className="mb-6 text-2xl">
          All time
        </h2>
        <PickAUnit message={PICK_TO_SUMMARISE} />
      </section>
    )
  }
  return <PeriodSummaries period={rangeRef} />
}

/** Previous and Next move all three summaries with the period. */
function PeriodSummaries({ period: ref }: { period: { kind: Granularity; offset: number } }) {
  const { entries, isLoading, isError, refetch, now } = useJournal()
  const { moveTo } = usePeriod()
  const span = useMemo(() => periodWindow(ref, now)!, [ref, now])
  const inPeriod = useMemo(() => entriesIn(entries, span), [entries, span])

  const blocks = useMemo<Record<Granularity, Block>>(() => {
    const anchor = anchorDay(inPeriod, span.end, now)
    const block = (granularity: Granularity): Block => {
      const blockRef: PeriodRef = { kind: granularity, offset: offsetOf(granularity, anchor, now) }
      const window = periodWindow(blockRef, now)!
      return { ref: blockRef, span: { granularity, window, hasEntries: entriesIn(entries, window).length > 0 } }
    }
    return { day: block("day"), week: block("week"), month: block("month") }
  }, [entries, inPeriod, span, now])
  const [dayState, weekState, monthState] = useSummaries(blocks.day.span, blocks.week.span, blocks.month.span)
  const states: Record<Granularity, SummaryState> = { day: dayState, week: weekState, month: monthState }
  const signIn = dayState.status === "sign-in"

  let body
  if (isLoading) body = <Loading onRetry={() => refetch()} />
  else if (isError) body = <LoadFailed onRetry={() => refetch()} />
  else if (inPeriod.length === 0) {
    const latest = latestEntryDay(entries)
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
  } else
    body = (
      <div className="space-y-8">
        <p className="border-t-2 border-foreground pt-5 font-serif text-2xl leading-snug" data-testid="period-sentence">
          {describePeriod(entries, ref, now)}
        </p>
        {signIn ? (
          <SignInNotice />
        ) : (
          ORDER[ref.kind].map((kind) => (
            <section key={kind} aria-labelledby={`summary-${kind}`} className="border-t pt-4">
              <h3 id={`summary-${kind}`} className="text-xl">
                {KIND_LABEL[kind]}
                <span className="ml-2 font-sans text-sm text-muted-foreground">{periodName(blocks[kind].ref, now).title}</span>
              </h3>
              <div className="mt-2">
                <SummaryBody state={states[kind]} emptyText={describePeriod(entries, blocks[kind].ref, now)} />
              </div>
            </section>
          ))
        )}
        {!signIn && <p className="text-xs text-muted-foreground">Written by Becoming's AI from your journal entries.</p>}
      </div>
    )

  return (
    <section aria-labelledby="summaries-title" className="mx-auto max-w-3xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="summaries-title" className="text-2xl">
            {periodName(ref, now).title}
          </h2>
          <p className="font-mono text-sm tabular-nums text-muted-foreground">
            {ref.kind === "day" ? RANGE_FORMAT.format(span.start) : `${RANGE_FORMAT.format(span.start)} to ${RANGE_FORMAT.format(span.end)}`}
          </p>
        </div>
        <StepNav />
      </div>
      {body}
    </section>
  )
}
