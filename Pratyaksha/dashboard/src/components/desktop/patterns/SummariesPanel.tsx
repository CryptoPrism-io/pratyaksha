import { useMemo } from "react"
import { Link } from "react-router-dom"
import { useJournal, primaryAction } from "../../patterns/journal"
import { usePeriod } from "../../patterns/period"
import { EmptyPeriod, LoadFailed } from "../../patterns/states"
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
    <div className="rounded-lg border p-6" data-testid="summaries-sign-in">
      <p className="text-xl font-semibold">Sign in to see your summaries</p>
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
            <p className="mt-3 rounded-lg bg-muted px-4 py-3 text-base">
              <span className="font-medium">Next step: </span>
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

/** Day, week and month summaries in one column; Previous and Next move all three with the period. */
export function SummariesPanel() {
  const { entries, isLoading, isError, refetch, now } = useJournal()
  const period = usePeriod()
  const ref = period.stepRef
  const span = useMemo(() => periodWindow(ref, now)!, [ref, now])
  const inPeriod = useMemo(() => entriesIn(entries, span), [entries, span])

  const blocks = useMemo<Block[]>(() => {
    const anchor = anchorDay(inPeriod, span.end, now)
    return (["day", "week", "month"] as const).map((granularity) => {
      const blockRef: PeriodRef = { kind: granularity, offset: offsetOf(granularity, anchor, now) }
      const window = periodWindow(blockRef, now)!
      return { ref: blockRef, span: { granularity, window, hasEntries: entriesIn(entries, window).length > 0 } }
    })
  }, [entries, inPeriod, span, now])
  const states = useSummaries(blocks[0].span, blocks[1].span, blocks[2].span)
  const signIn = states.some((s) => s.status === "sign-in")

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
            ? { label: "Go to latest entries", onClick: () => period.moveTo(offsetOf(period.step.granularity, latest, now)) }
            : undefined
        }
      />
    )
  } else
    body = (
      <div className="space-y-6">
        <p className="text-xl leading-snug" data-testid="period-sentence">
          {describePeriod(entries, ref, now)}
        </p>
        {signIn ? (
          <SignInNotice />
        ) : (
          blocks.map((block, i) => (
            <section key={block.span.granularity} aria-labelledby={`summary-${block.span.granularity}`} className="border-t pt-4">
              <h3 id={`summary-${block.span.granularity}`} className="font-medium">
                {KIND_LABEL[block.span.granularity]}
                <span className="ml-2 text-sm font-normal text-muted-foreground">{periodName(block.ref, now).title}</span>
              </h3>
              <div className="mt-2">
                <SummaryBody state={states[i]} emptyText={describePeriod(entries, block.ref, now)} />
              </div>
            </section>
          ))
        )}
      </div>
    )

  return (
    <section aria-labelledby="summaries-title" className="mx-auto max-w-3xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="summaries-title" className="text-xl font-semibold">
            {periodName(ref, now).title}
          </h2>
          <p className="text-sm text-muted-foreground">
            {ref.kind === "day" ? RANGE_FORMAT.format(span.start) : `${RANGE_FORMAT.format(span.start)} to ${RANGE_FORMAT.format(span.end)}`}
          </p>
        </div>
        <div className="[&_button]:whitespace-nowrap">
          <StepNav />
        </div>
      </div>
      {body}
    </section>
  )
}
