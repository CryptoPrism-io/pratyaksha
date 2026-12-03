import { useMemo } from "react"
import { Link } from "react-router-dom"
import { CHARTS } from "../../patterns/charts"
import { scoreRows, Trend } from "../../patterns/CompareView"
import { primaryAction, useJournal } from "../../patterns/journal"
import { usePeriod } from "../../patterns/period"
import { periodScores } from "../../patterns/scores"
import { EmptyPeriod, LoadFailed } from "../../patterns/states"
import { StepNav } from "../../shared/PeriodControl"
import {
  comparePeriods,
  entriesIn,
  latestEntryDay,
  offsetOf,
  periodCaption,
  periodWindow,
  previousPeriod,
  type JournalEntry,
  type PeriodRef,
} from "../../today/periodSentences"
import { ChartBody } from "./ChartBody"
import { Loading } from "./Loading"
import { ScopedPeriod } from "./ScopedPeriod"

/** The two charts drawn for each period: how it felt, and the states of mind it was written from. */
const SIDE_CHARTS = CHARTS.filter((c) => c.id === "mood" || c.id === "modes")

function PeriodColumn({ entries, refOf, now, label }: { entries: readonly JournalEntry[]; refOf: PeriodRef; now: Date; label: string }) {
  const periodSpan = periodWindow(refOf, now)!
  const count = entriesIn(entries, periodSpan).length
  return (
    <section aria-label={label} className="min-w-0 rounded-lg border bg-card p-4" data-testid="compare-column">
      <h3 className="font-medium">{periodCaption(entries, refOf, now)}</h3>
      {count === 0 ? (
        <p className="mt-3 text-base text-muted-foreground">Nothing to draw: no entries in this period.</p>
      ) : (
        <ScopedPeriod window={periodSpan}>
          <div className="mt-3 space-y-6">
            {SIDE_CHARTS.map((chart) => (
              <div key={chart.id}>
                <h4 className="mb-2 text-sm text-muted-foreground">{chart.name}</h4>
                <ChartBody chart={chart} />
              </div>
            ))}
          </div>
        </ScopedPeriod>
      )}
    </section>
  )
}

/** A period against the one before it: one sentence, before and after rows, then both periods drawn side by side. */
export function ComparePanel() {
  const { entries, isLoading, isError, refetch, now } = useJournal()
  const period = usePeriod()
  const current = period.stepRef
  const before = useMemo(() => previousPeriod(current) ?? current, [current])
  const comparison = useMemo(() => comparePeriods(entries, current, now), [entries, current, now])
  const rows = useMemo(() => {
    const of = (ref: PeriodRef) => {
      const periodSpan = periodWindow(ref, now)
      return periodScores(entriesIn(entries, periodSpan), periodSpan, now)
    }
    return [...scoreRows(of(before), of(current)), ...comparison.rows]
  }, [entries, before, current, now, comparison.rows])

  let body
  if (isLoading) body = <Loading onRetry={() => refetch()} />
  else if (isError) body = <LoadFailed onRetry={() => refetch()} />
  else if (comparison.currentCount === 0 && comparison.previousCount === 0) {
    const latest = latestEntryDay(entries)
    const start = periodWindow(current, now)!.start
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
      <div className="space-y-8">
        <p className="text-xl leading-snug" data-testid="compare-sentence">
          {comparison.sentence}
        </p>
        <table className="w-full table-fixed border-collapse text-left">
          <caption className="sr-only">Each measure before and after</caption>
          <thead>
            <tr className="border-b text-sm text-muted-foreground">
              <th scope="col" className="w-1/4 py-2 font-normal">Measure</th>
              <th scope="col" className="py-2 font-normal">Before → after</th>
              <th scope="col" className="w-32 py-2 font-normal">Change</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-b" data-testid="compare-row">
                <th scope="row" className="py-3 pr-4 text-sm font-normal text-muted-foreground">
                  {row.label}
                </th>
                <td className="break-words py-3 pr-4">
                  {row.before !== null && (
                    <>
                      <span className="text-muted-foreground">{row.before}</span>
                      <span aria-label="then"> → </span>
                    </>
                  )}
                  <span className="font-medium">{row.after}</span>
                </td>
                <td className="py-3">
                  <Trend row={row} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {comparison.currentCount === 0 && (
          <Link to="/write" className={`${primaryAction} w-fit`}>
            Write an entry
          </Link>
        )}
        <section aria-labelledby="side-by-side-title">
          <h3 id="side-by-side-title" className="mb-3 text-sm font-medium text-muted-foreground">
            Side by side
          </h3>
          <div className="grid grid-cols-2 gap-4">
            <PeriodColumn entries={entries} refOf={before} now={now} label="Before" />
            <PeriodColumn entries={entries} refOf={current} now={now} label="After" />
          </div>
        </section>
      </div>
    )

  return (
    <section aria-labelledby="compare-title">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <h2 id="compare-title" className="text-xl font-semibold">
          {comparison.title}
        </h2>
        <div className="[&_button]:whitespace-nowrap">
          <StepNav />
        </div>
      </div>
      {body}
    </section>
  )
}
