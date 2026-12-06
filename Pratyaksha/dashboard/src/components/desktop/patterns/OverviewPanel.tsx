import { useMemo, useState } from "react"
import { CHARTS } from "../../patterns/charts"
import { useJournal } from "../../patterns/journal"
import { usePeriod } from "../../patterns/period"
import { ScoreCard } from "../../patterns/ScoreCard"
import { northStar, periodScores } from "../../patterns/scores"
import { DayPicture } from "../../patterns/DayPicture"
import { PeriodHero } from "../../patterns/PeriodHero"
import { dayPicture, scoreFindings } from "../../patterns/reading"
import { LoadFailed } from "../../patterns/states"
import { entriesIn, periodCaption, periodName, periodWindow } from "../../today/periodSentences"
import { ChartCard, type ChartSummary } from "./ChartCard"
import { ChartDialog } from "./ChartDialog"
import { headlineFor, useVisionFacts } from "./headlines"
import { Loading } from "./Loading"
import { chartReading } from "./readings"
import { WeekGarden } from "./WeekGarden"

/**
 * Where each chart sits in the six-column grid: halves and thirds, rows always full. The energy chart
 * draws three side-by-side panels and needs the whole width to stay legible.
 */
const LAYOUT: { id: string; span: string }[] = [
  { id: "mood", span: "col-span-3" },
  { id: "conflicts", span: "col-span-3" },
  { id: "rhythm", span: "col-span-2" },
  { id: "modes", span: "col-span-2" },
  { id: "energy-mode", span: "col-span-2" },
  { id: "energy", span: "col-span-6" },
  { id: "flow", span: "col-span-3" },
  { id: "themes", span: "col-span-3" },
  { id: "vision", span: "col-span-3" },
  { id: "streak", span: "col-span-3" },
]

/** The period's flower and a reading of it, the period day by day beside its score, then every chart. */
export function OverviewPanel() {
  const { entries, isLoading, isError, refetch, now } = useJournal()
  const period = usePeriod()
  const periodSpan = useMemo(() => periodWindow(period.rangeRef, now), [period.rangeRef, now])
  const inPeriod = useMemo(() => entriesIn(entries, periodSpan), [entries, periodSpan])
  const scores = useMemo(() => periodScores(inPeriod, periodSpan, now), [inPeriod, periodSpan, now])
  const findings = useMemo(() => scoreFindings(inPeriod, period.rangeRef, now), [inPeriod, period.rangeRef, now])
  const picture = useMemo(() => dayPicture(inPeriod, period.rangeRef, now), [inPeriod, period.rangeRef, now])
  const vision = useVisionFacts(entries)
  const summaries = useMemo<ChartSummary[]>(
    () =>
      LAYOUT.map(({ id }) => CHARTS.find((c) => c.id === id)!).map((chart) => ({
        chart,
        headline: headlineFor(chart.id, northStar(chart.id, inPeriod, entries, periodSpan, now), vision),
        reading: chartReading(chart.id, { inPeriod, all: entries, vision, now }),
      })),
    [inPeriod, entries, periodSpan, now, vision],
  )
  const [openId, setOpenId] = useState<string | null>(null)

  if (isLoading) return <Loading onRetry={() => refetch()} />
  if (isError) return <LoadFailed onRetry={() => refetch()} />

  const caption = periodCaption(entries, period.rangeRef, now)
  const garden = entries.length > 0 && <WeekGarden entries={entries} now={now} period={period} />
  const dialog = (
    <ChartDialog summary={summaries.find((s) => s.chart.id === openId) ?? null} caption={caption} onClose={() => setOpenId(null)} />
  )

  const hero = (
    <PeriodHero
      entries={entries}
      inPeriod={inPeriod}
      period={period.rangeRef}
      now={now}
      caption={caption}
      wide
      alternative={entries.length > 0 && period.range !== "all" ? { label: "Show all time", onClick: () => period.chooseRange("all") } : undefined}
    />
  )

  if (inPeriod.length === 0) {
    return (
      <div className="space-y-10">
        {hero}
        {garden}
        {dialog}
      </div>
    )
  }

  return (
    <div className="space-y-10">
      {hero}
      <div className="grid grid-cols-1 items-start gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-10">
          {picture && (
            <DayPicture
              picture={picture}
              title={`${periodName(period.rangeRef, now).title}, ${picture.unit} by ${picture.unit}`}
              linkDays={period.rangeRef.kind === "week"}
              className="border-t border-border pt-3"
            />
          )}
          {garden}
        </div>
        <ScoreCard scores={scores} findings={findings} />
      </div>
      <section aria-labelledby="charts-title">
        <h2 id="charts-title" className="mb-4 font-sans text-xs font-normal text-muted-foreground">
          Charts
        </h2>
        <div className="grid grid-cols-6 gap-x-10 gap-y-12">
          {summaries.map((summary, i) => (
            <ChartCard key={summary.chart.id} summary={summary} className={LAYOUT[i].span} onOpen={() => setOpenId(summary.chart.id)} />
          ))}
        </div>
      </section>
      {dialog}
    </div>
  )
}
