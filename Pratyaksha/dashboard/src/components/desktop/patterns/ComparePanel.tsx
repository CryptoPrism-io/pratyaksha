import { useMemo } from "react"
import { Link } from "react-router-dom"
import { CHARTS } from "../../patterns/charts"
import { compareWithBefore, NothingToCompare, numberFace, PICK_TO_COMPARE, Trend } from "../../patterns/CompareView"
import { primaryAction, useJournal } from "../../patterns/journal"
import { chartWindow, usePeriod } from "../../patterns/period"
import { LoadFailed, PickAUnit } from "../../patterns/states"
import { StepNav } from "../../shared/PeriodControl"
import { entriesIn, periodCaption, periodWindow, type JournalEntry, type PeriodRef } from "../../today/periodSentences"
import { ChartBody } from "./ChartBody"
import { Loading } from "./Loading"
import { ScopedPeriod } from "./ScopedPeriod"

/** The two charts drawn for each period: how it felt, and the states of mind it was written from. */
const SIDE_CHARTS = CHARTS.filter((c) => c.id === "mood" || c.id === "modes")

function PeriodColumn({ entries, refOf, now, label }: { entries: readonly JournalEntry[]; refOf: PeriodRef; now: Date; label: string }) {
  const count = entriesIn(entries, periodWindow(refOf, now)).length
  return (
    <section aria-label={label} className="min-w-0 border-t pt-3" data-testid="compare-column">
      <p className="text-xs text-muted-foreground">{label}</p>
      <h3 className="mt-1 text-lg">{periodCaption(entries, refOf, now)}</h3>
      {count === 0 ? (
        <p className="mt-3 text-base text-muted-foreground">Nothing to draw: no entries in this period.</p>
      ) : (
        <ScopedPeriod window={chartWindow(refOf, now)!}>
          <div className="mt-3 space-y-6">
            {SIDE_CHARTS.map((chart) => (
              <div key={chart.id}>
                <h4 className="mb-2 font-sans text-xs font-normal text-muted-foreground">{chart.name}</h4>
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
  const { rangeRef } = usePeriod()
  const comparison = useMemo(
    () => (rangeRef.kind === "all" ? null : compareWithBefore(entries, rangeRef, now)),
    [entries, rangeRef, now],
  )

  if (!comparison) {
    return (
      <section aria-labelledby="compare-title" className="mx-auto max-w-3xl">
        <h2 id="compare-title" className="mb-6 text-2xl">
          All time
        </h2>
        <PickAUnit message={PICK_TO_COMPARE} />
      </section>
    )
  }
  const current = comparison.ref
  const before: PeriodRef = { kind: current.kind, offset: current.offset - 1 }

  let body
  if (isLoading) body = <Loading onRetry={() => refetch()} />
  else if (isError) body = <LoadFailed onRetry={() => refetch()} />
  else if (comparison.currentCount === 0 && comparison.previousCount === 0)
    body = <NothingToCompare comparison={comparison} entries={entries} now={now} />
  else
    body = (
      <div className="space-y-10">
        <p className="border-t-2 border-foreground pt-5 font-serif text-2xl leading-snug" data-testid="compare-sentence">
          {comparison.sentence}
        </p>
        <table className="w-full table-fixed border-collapse text-left">
          <caption className="sr-only">Each measure before and after</caption>
          <thead>
            <tr className="border-b text-xs text-muted-foreground">
              <th scope="col" className="w-1/3 py-2 font-normal">Measure</th>
              <th scope="col" className="py-2 pr-6 text-right font-normal">Before → after</th>
              <th scope="col" className="w-32 py-2 font-normal">Change</th>
            </tr>
          </thead>
          <tbody>
            {comparison.allRows.map((row) => (
              <tr key={row.label} className="border-b" data-testid="compare-row">
                <th scope="row" className="py-3 pr-4 text-sm font-normal">
                  {row.label}
                </th>
                <td className="break-words py-3 pr-6 text-right">
                  {row.before !== null && (
                    <>
                      <span className={`text-muted-foreground ${numberFace(row.before)}`}>{row.before}</span>
                      <span aria-label="then" className="text-muted-foreground"> → </span>
                    </>
                  )}
                  <span className={numberFace(row.after)}>{row.after}</span>
                </td>
                <td className="py-3">
                  <Trend row={row} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs text-muted-foreground">From your journal entries in both periods.</p>
        {comparison.currentCount === 0 && (
          <Link to="/write" className={`${primaryAction} w-fit`}>
            Write an entry
          </Link>
        )}
        <section aria-labelledby="side-by-side-title">
          <h3 id="side-by-side-title" className="mb-3 font-sans text-xs font-normal text-muted-foreground">
            Side by side
          </h3>
          <div className="grid grid-cols-2 gap-10">
            <PeriodColumn entries={entries} refOf={before} now={now} label="Before" />
            <PeriodColumn entries={entries} refOf={current} now={now} label="After" />
          </div>
        </section>
      </div>
    )

  return (
    <section aria-labelledby="compare-title">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <h2 id="compare-title" className="text-2xl">
          {comparison.title}
        </h2>
        <StepNav />
      </div>
      {body}
    </section>
  )
}
