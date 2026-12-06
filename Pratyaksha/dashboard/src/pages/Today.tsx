import { useMemo } from "react"
import { Link } from "react-router-dom"
import { ArrowRight } from "lucide-react"
import { greeting } from "../components/today/greeting"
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
import { JourneyNews } from "../components/unlocks/JourneyNews"
import { BadgeNews } from "../components/share/BadgeNews"
import { Bloom } from "../components/soul/Bloom"
import { describeBloom, petalsFor, petalUnit, toneMix } from "../components/soul/bloomModel"
import { Wash } from "../components/soul/Wash"
import { streakLine } from "../components/soul/words"
import { bloomCaption } from "../components/today/bloomCaption"
import { useStreak } from "../hooks/useStreak"
import {
  describePeriod,
  entriesIn,
  periodCaption,
  periodName,
  periodWindow,
  suggestPrompts,
  thingToNotice,
} from "../components/today/periodSentences"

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
  const { streak, loggedToday } = useStreak(entries)
  const unit = petalUnit(period.rangeRef.kind, inPeriod)
  const petals = useMemo(() => petalsFor(inPeriod, unit), [inPeriod, unit])
  const mix = useMemo(() => toneMix(inPeriod), [inPeriod])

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
        <p className="font-serif text-xl leading-snug">{describePeriod(entries, period.rangeRef, now)}</p>
        {notice && (
          <p className="text-base leading-relaxed">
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
      <header className="relative -mx-4 -mt-4 px-4 pt-6">
        <Wash mix={mix} soft className="[mask-image:linear-gradient(to_bottom,black_55%,transparent)]" />
        <div className="relative z-10">
          <h1 className="font-serif text-3xl font-medium italic">
            {greeting(now)}
            {name ? `, ${name}` : ""}
          </h1>
          {!isLoading && !isError && (
            <>
              <p className="mt-1 text-base">{streakLine(streak, loggedToday)}</p>
              <figure className="mt-2">
                <Bloom petals={petals} size={220} label={describeBloom(petals, unit)} animate className="mx-auto block" />
                <figcaption className="mt-1 text-center text-xs text-muted-foreground">
                  {bloomCaption(periodName(period.rangeRef, now).title, inPeriod.length, unit)}
                </figcaption>
              </figure>
            </>
          )}
        </div>
      </header>
      <JourneyNews />
      <BadgeNews />
      <WeekStrip entries={entries} now={now} />
      <section aria-labelledby="period-title" className="space-y-4">
        <div className="flex items-center justify-between gap-2 border-t-2 border-foreground pt-3">
          <h2 id="period-title" className="font-sans text-xs font-normal tracking-normal text-muted-foreground">
            Your journal
          </h2>
          <PeriodButton />
        </div>
        {body}
        {!isLoading && !isError && (
          <ChartList charts={preview} caption={caption} stars={stars} showAll listHidden={inPeriod.length === 0} />
        )}
      </section>
      {!isLoading && !isError && (
        <section aria-labelledby="prompts-title" className="border-t border-border pt-3">
          <h2 id="prompts-title" className="mb-1 font-sans text-xs font-normal tracking-normal text-muted-foreground">
            Something to write about
          </h2>
          <ul>
            {suggestPrompts(inPeriod.length > 0 ? inPeriod : entries).map((prompt) => (
              <li key={prompt} className="border-b border-border last:border-b-0">
                <Link
                  to={`/write?prompt=${encodeURIComponent(prompt)}`}
                  className="group flex min-h-11 items-center justify-between gap-3 py-2 text-base transition-colors hover:text-primary"
                >
                  {prompt}
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
