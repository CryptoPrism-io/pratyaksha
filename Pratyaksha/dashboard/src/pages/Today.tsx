import { useMemo } from "react"
import { Link } from "react-router-dom"
import { useAuth } from "../contexts/AuthContext"
import { useDemoPersona } from "../contexts/DemoPersonaContext"
import { ChartList } from "../components/patterns/ChartList"
import { CHARTS } from "../components/patterns/charts"
import { usePeriod } from "../components/patterns/period"
import { ScoreCard } from "../components/patterns/ScoreCard"
import { northStar, periodScores } from "../components/patterns/scores"
import { EmptyPeriod, LoadFailed, LoadingLines } from "../components/patterns/states"
import { useJournal } from "../components/patterns/journal"
import { PeriodButton } from "../components/shared/PeriodControl"
import { WeekStrip } from "../components/today/WeekStrip"
import {
  describePeriod,
  entriesIn,
  periodCaption,
  periodWindow,
  suggestPrompts,
  thingToNotice,
} from "../components/today/periodSentences"

function greeting(now: Date): string {
  const h = now.getHours()
  return h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"
}

export function Today() {
  const { user } = useAuth()
  const { personaConfig } = useDemoPersona()
  const { entries, isLoading, isError, refetch, now } = useJournal()
  const period = usePeriod()

  const window = useMemo(() => periodWindow(period.rangeRef, now), [period.rangeRef, now])
  const inPeriod = useMemo(() => entriesIn(entries, window), [entries, window])
  const scores = useMemo(() => periodScores(inPeriod, window, now), [inPeriod, window, now])
  const preview = CHARTS.slice(0, 2)
  const stars = useMemo(
    () => Object.fromEntries(CHARTS.slice(0, 2).map((c) => [c.id, northStar(c.id, inPeriod, entries, window, now)])),
    [inPeriod, entries, window, now],
  )
  const name = user ? user.displayName?.split(" ")[0] : personaConfig.name
  const caption = periodCaption(entries, period.rangeRef, now)

  let body
  if (isLoading) {
    body = <LoadingLines />
  } else if (isError) {
    body = <LoadFailed onRetry={() => refetch()} />
  } else if (inPeriod.length === 0) {
    body = (
      <EmptyPeriod
        message={describePeriod(entries, period.rangeRef, now)}
        alternative={entries.length > 0 && period.range !== "all" ? { label: "Show all time", onClick: () => period.chooseRange("all") } : undefined}
      />
    )
  } else {
    const notice = thingToNotice(inPeriod)
    body = (
      <>
        <p className="text-xl leading-snug">{describePeriod(entries, period.rangeRef, now)}</p>
        {notice && (
          <p className="rounded-lg bg-muted px-4 py-3 text-base">
            <span className="font-medium">One thing to notice: </span>
            {notice}
          </p>
        )}
        <ScoreCard scores={scores} />
      </>
    )
  }

  return (
    <div className="mx-auto max-w-xl space-y-6 overflow-x-hidden px-4 pb-[calc(56px+2rem+env(safe-area-inset-bottom))] pt-4">
      <h1 className="text-2xl font-semibold">
        {greeting(now)}
        {name ? `, ${name}` : ""}
      </h1>
      <WeekStrip entries={entries} now={now} />
      <section aria-labelledby="period-title" className="space-y-4">
        <div className="flex items-center justify-between gap-2 border-t pt-4">
          <h2 id="period-title" className="text-sm font-medium text-muted-foreground">
            Your journal
          </h2>
          <PeriodButton variant="range" />
        </div>
        {body}
        {!isLoading && !isError && (
          <ChartList charts={preview} caption={caption} stars={stars} showAll listHidden={inPeriod.length === 0} />
        )}
      </section>
      {!isLoading && !isError && (
        <section aria-labelledby="prompts-title">
          <h2 id="prompts-title" className="mb-2 text-sm font-medium text-muted-foreground">
            Something to write about
          </h2>
          <ul className="space-y-2">
            {suggestPrompts(inPeriod.length > 0 ? inPeriod : entries).map((prompt) => (
              <li key={prompt}>
                <Link
                  to={`/write?prompt=${encodeURIComponent(prompt)}`}
                  className="flex min-h-11 items-center rounded-lg border px-4 py-2 text-base"
                >
                  {prompt}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
