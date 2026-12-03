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
  type CompareRow,
  type Comparison,
  type Granularity,
  type JournalEntry,
} from "../today/periodSentences"
import { SCORE_PARTS, periodScores, type ScoreEntry, type Scores } from "./scores"
import { usePeriod } from "./period"
import { EmptyPeriod, LoadFailed, LoadingLines, PickAUnit } from "./states"
import { primaryAction, useJournal } from "./journal"
import { useTimeSwipe } from "./useTimeSwipe"

/** Rows where a rise is good news show up in the gain colour and down in the loss colour. */
const UP_IS_GOOD = new Set(["Entries", "Share positive", "Score", ...SCORE_PARTS.map((p) => p.label)])

export const PICK_TO_COMPARE = "Pick a day, week or month to compare."

/** Numbers set in mono; words (a mood, a list of themes) stay in the text face. */
export const numberFace = (value: string) => (/^[\d—]/.test(value) ? "font-mono tabular-nums" : "")

/** Score rows for the comparison: the overall score, then each part, before and after. */
function scoreRows(before: Scores, after: Scores): CompareRow[] {
  const row = (label: string, a: number | null, b: number | null): CompareRow => ({
    label,
    before: a === null ? null : String(a),
    after: b === null ? "—" : String(b),
    direction: a === null || b === null ? null : b > a ? "up" : b < a ? "down" : "same",
  })
  return [row("Score", before.overall, after.overall), ...SCORE_PARTS.map((p) => row(p.label, before[p.key], after[p.key]))]
}

/** One day, week or month against the one before: the sentence, then score rows and the other measures. */
export interface PeriodComparison extends Comparison {
  ref: { kind: Granularity; offset: number }
  allRows: CompareRow[]
}

export function compareWithBefore(
  entries: readonly (JournalEntry & ScoreEntry)[],
  ref: { kind: Granularity; offset: number },
  now: Date,
): PeriodComparison {
  const scoresOf = (r: typeof ref) => {
    const window = periodWindow(r, now)
    return periodScores(entriesIn(entries, window), window, now)
  }
  const before = scoresOf({ kind: ref.kind, offset: ref.offset - 1 })
  const after = scoresOf(ref)
  const comparison = comparePeriods(entries, ref, now, { before, after })
  return { ...comparison, ref, allRows: [...scoreRows(before, after), ...comparison.rows] }
}

/** Both periods empty: say so, and offer to jump to the newest entries when they are further back. */
export function NothingToCompare({ comparison, entries, now }: { comparison: PeriodComparison; entries: readonly JournalEntry[]; now: Date }) {
  const { moveTo } = usePeriod()
  const latest = latestEntryDay(entries)
  const start = periodWindow(comparison.ref, now)!.start
  return (
    <EmptyPeriod
      message={comparison.sentence}
      alternative={
        latest && latest < start ? { label: "Go to latest entries", onClick: () => moveTo(offsetOf(comparison.ref.kind, latest, now)) } : undefined
      }
    />
  )
}

export function Trend({ row }: { row: CompareRow }) {
  if (!row.direction) return null
  const good = UP_IS_GOOD.has(row.label)
  const { Icon, text, tone } =
    row.direction === "up"
      ? { Icon: ArrowUp, text: "up", tone: good ? "text-positive" : "" }
      : row.direction === "down"
        ? { Icon: ArrowDown, text: "down", tone: good ? "text-negative" : "" }
        : row.direction === "same"
          ? { Icon: Minus, text: "no change", tone: "text-muted-foreground" }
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
  const { rangeRef } = usePeriod()
  const swipe = useTimeSwipe()
  const comparison = useMemo(
    () => (rangeRef.kind === "all" ? null : compareWithBefore(entries, rangeRef, now)),
    [entries, rangeRef, now],
  )

  if (!comparison) {
    return (
      <section aria-labelledby="compare-title">
        <h2 id="compare-title" className="mb-4 !text-2xl">
          All time
        </h2>
        <PickAUnit message={PICK_TO_COMPARE} />
      </section>
    )
  }

  let body
  if (isLoading) body = <LoadingLines />
  else if (isError) body = <LoadFailed onRetry={() => refetch()} />
  else if (comparison.currentCount === 0 && comparison.previousCount === 0)
    body = <NothingToCompare comparison={comparison} entries={entries} now={now} />
  else
    body = (
      <div className="space-y-4">
        <p className="border-t-2 border-foreground pt-4 font-serif !text-xl leading-snug" data-testid="compare-sentence">
          {comparison.sentence}
        </p>
        <dl className="divide-y border-y">
          {comparison.allRows.map((row) => (
            <div key={row.label} className="flex min-h-12 items-center gap-3 py-2">
              <dt className="w-28 shrink-0 text-sm">{row.label}</dt>
              <dd className="min-w-0 flex-1 break-words text-right">
                {row.before !== null && (
                  <>
                    <span className={cn("text-muted-foreground", numberFace(row.before))}>{row.before}</span>
                    <span aria-label="then" className="text-muted-foreground"> → </span>
                  </>
                )}
                <span className={numberFace(row.after)}>{row.after}</span>
              </dd>
              <Trend row={row} />
            </div>
          ))}
        </dl>
        <p className="text-xs text-muted-foreground">From your journal entries in both periods.</p>
        {comparison.currentCount === 0 && (
          <Link to="/write" className={primaryAction}>
            Write an entry
          </Link>
        )}
      </div>
    )

  return (
    <section aria-labelledby="compare-title" className="touch-pan-y" {...swipe}>
      <h2 id="compare-title" className="mb-4 !text-2xl">
        {comparison.title}
      </h2>
      {body}
      <div className="mt-6">
        <StepNav />
      </div>
    </section>
  )
}
