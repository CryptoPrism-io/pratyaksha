import { useMemo } from "react"
import { Link } from "react-router-dom"
import { ArrowDown, ArrowRight, ArrowUp, Minus } from "lucide-react"
import { cn } from "../../lib/utils"
import { StepNav } from "../shared/PeriodControl"
import {
  comparePeriods,
  entriesIn,
  latestEntryDay,
  offsetOf,
  periodWindow,
  previousPeriod,
  type CompareRow,
} from "../today/periodSentences"
import { SCORE_PARTS, periodScores, type Scores } from "./scores"
import { usePeriod } from "./period"
import { EmptyPeriod, LoadFailed, LoadingLines } from "./states"
import { primaryAction, useJournal } from "./journal"
import { useTimeSwipe } from "./useTimeSwipe"

/** Rows where a rise is good news get teal for up and rose for down. */
const UP_IS_GOOD = new Set(["Entries", "Share positive", "Score", ...SCORE_PARTS.map((p) => p.label)])

/** Score rows for the comparison: the overall score, then each part, before and after. */
export function scoreRows(before: Scores, after: Scores): CompareRow[] {
  const row = (label: string, a: number | null, b: number | null): CompareRow => ({
    label,
    before: a === null ? null : String(a),
    after: b === null ? "No data" : String(b),
    direction: a === null || b === null ? null : b > a ? "up" : b < a ? "down" : "same",
  })
  return [row("Score", before.overall, after.overall), ...SCORE_PARTS.map((p) => row(p.label, before[p.key], after[p.key]))]
}

export function Trend({ row }: { row: CompareRow }) {
  if (!row.direction) return null
  const good = UP_IS_GOOD.has(row.label)
  const { Icon, text, tone } =
    row.direction === "up"
      ? { Icon: ArrowUp, text: "up", tone: good ? "text-teal-600 dark:text-teal-400" : "" }
      : row.direction === "down"
        ? { Icon: ArrowDown, text: "down", tone: good ? "text-rose-600 dark:text-rose-400" : "" }
        : row.direction === "same"
          ? { Icon: Minus, text: "no change", tone: "text-amber-600 dark:text-amber-400" }
          : { Icon: ArrowRight, text: "changed", tone: "text-muted-foreground" }
  return (
    <span className={cn("flex items-center gap-1 text-sm", tone)}>
      <Icon className="h-4 w-4" aria-hidden />
      {text}
    </span>
  )
}

/** A period against the one before it, in portrait: what changed, then one row per measure. */
export function CompareView() {
  const { entries, isLoading, isError, refetch, now } = useJournal()
  const period = usePeriod()
  const swipe = useTimeSwipe()
  const comparison = useMemo(() => comparePeriods(entries, period.stepRef, now), [entries, period.stepRef, now])
  const scores = useMemo(() => {
    const of = (ref: typeof period.stepRef) => {
      const window = periodWindow(ref, now)
      return periodScores(entriesIn(entries, window), window, now)
    }
    return scoreRows(of(previousPeriod(period.stepRef) ?? period.stepRef), of(period.stepRef))
  }, [entries, period.stepRef, now])

  let body
  if (isLoading) body = <LoadingLines />
  else if (isError) body = <LoadFailed onRetry={() => refetch()} />
  else if (comparison.currentCount === 0 && comparison.previousCount === 0) {
    const latest = latestEntryDay(entries)
    const start = periodWindow(period.stepRef, now)!.start
    body = (
      <EmptyPeriod
        message={comparison.sentence}
        alternative={
          latest && latest < start
            ? { label: "Go to latest entries", onClick: () => period.moveTo(offsetOf(period.step.granularity, latest, now)) }
            : undefined
        }
      />
    )
  } else
    body = (
      <div className="space-y-4">
        <p className="text-xl leading-snug">{comparison.sentence}</p>
        <dl className="divide-y rounded-lg border">
          {[...scores, ...comparison.rows].map((row) => (
            <div key={row.label} className="flex min-h-14 items-center gap-3 px-4 py-2">
              <dt className="w-28 shrink-0 text-sm text-muted-foreground">{row.label}</dt>
              <dd className="min-w-0 flex-1 break-words">
                {row.before !== null && (
                  <>
                    <span className="text-muted-foreground">{row.before}</span>
                    <span aria-label="then"> → </span>
                  </>
                )}
                <span className="font-medium">{row.after}</span>
              </dd>
              <Trend row={row} />
            </div>
          ))}
        </dl>
        {comparison.currentCount === 0 && (
          <Link to="/write" className={primaryAction}>
            Write an entry
          </Link>
        )}
      </div>
    )

  return (
    <section aria-labelledby="compare-title" className="touch-pan-y" {...swipe}>
      <h2 id="compare-title" className="mb-4 text-xl font-semibold">
        {comparison.title}
      </h2>
      {body}
      <div className="mt-6">
        <StepNav />
      </div>
    </section>
  )
}
