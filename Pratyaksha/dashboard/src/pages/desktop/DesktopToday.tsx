import { useMemo } from "react"
import { PageHeader } from "../../components/desktop/PageHeader"
import { PeriodBloom } from "../../components/desktop/soul/PeriodBloom"
import { ChartPreviews } from "../../components/desktop/today/ChartPreviews"
import { PromptList } from "../../components/desktop/today/PromptList"
import { useTodayData } from "../../components/desktop/today/useTodayData"
import { ScoreCard } from "../../components/patterns/ScoreCard"
import { EmptyPeriod, LoadFailed, LoadingLines } from "../../components/patterns/states"
import { PeriodButton } from "../../components/shared/PeriodControl"
import { toneMix } from "../../components/soul/bloomModel"
import { Wash } from "../../components/soul/Wash"
import { streakLine } from "../../components/soul/words"
import { greeting } from "../../components/today/greeting"
import { describePeriod, thingToNotice } from "../../components/today/periodSentences"
import { WeekStrip } from "../../components/today/WeekStrip"
import { JourneyNews } from "../../components/unlocks/JourneyNews"
import { BadgeNews } from "../../components/share/BadgeNews"
import { useAuth } from "../../contexts/AuthContext"
import { useDemoPersona } from "../../contexts/DemoPersonaContext"
import { useStreak } from "../../hooks/useStreak"

/** The wash thins out toward both sides, so it never ends in a hard edge on a wide page. */
const WASH_FADE = "[mask-image:linear-gradient(to_right,transparent,black_20%,black_72%,transparent)]"

export function DesktopToday() {
  const { user } = useAuth()
  const { personaConfig } = useDemoPersona()
  const { entries, inPeriod, scores, previews, caption, period, now, isLoading, isError, refetch } = useTodayData()
  const { streak, loggedToday } = useStreak(entries)
  const mix = useMemo(() => toneMix(inPeriod), [inPeriod])

  const name = user ? user.displayName?.split(" ")[0] : personaConfig.name
  const dateLine = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })
  const loaded = !isLoading && !isError

  let sentence
  if (isLoading) {
    sentence = <LoadingLines />
  } else if (isError) {
    sentence = <LoadFailed onRetry={() => refetch()} />
  } else if (inPeriod.length === 0) {
    sentence = (
      <EmptyPeriod
        message={describePeriod(entries, period.rangeRef, now)}
        alternative={entries.length > 0 && period.range !== "all" ? { label: "Show all time", onClick: () => period.chooseRange("all") } : undefined}
      />
    )
  } else {
    sentence = <p className="font-serif text-2xl leading-snug" data-testid="period-sentence">{describePeriod(entries, period.rangeRef, now)}</p>
  }
  const notice = loaded && inPeriod.length > 0 ? thingToNotice(inPeriod) : null

  return (
    <>
      <PageHeader title="Today" subtitle={dateLine} actions={<PeriodButton />} />
      <div className="space-y-6">
        <div className="grid grid-cols-[3fr_2fr] gap-10">
          <section aria-label="This period" className="min-w-0 space-y-4 border-t-2 border-foreground">
            <div className="relative pb-1 pt-4" data-testid="today-opening">
              {loaded && <Wash mix={mix} soft className={WASH_FADE} />}
              <div className="relative z-10 flex items-center gap-8">
                <div className="min-w-0 flex-1 space-y-4">
                  <div>
                    <p className="font-serif text-3xl italic leading-tight" data-testid="greeting">
                      {greeting(now)}
                      {name ? `, ${name}` : ""}.
                    </p>
                    {loaded && <p className="mt-1 text-sm text-muted-foreground">{streakLine(streak, loggedToday)}</p>}
                  </div>
                  {sentence}
                </div>
                {loaded && <PeriodBloom entries={inPeriod} period={period.rangeRef} now={now} size={176} animate className="shrink-0" />}
              </div>
            </div>
            {notice && (
              <p className="text-sm leading-relaxed">
                <span className="font-medium">One thing to notice: </span>
                {notice}
              </p>
            )}
            {loaded && inPeriod.length > 0 && <ScoreCard scores={scores} />}
          </section>
          <div className="min-w-0 space-y-6">
            <JourneyNews />
            <BadgeNews />
            <WeekStrip entries={entries} now={now} />
            {loaded && <PromptList entries={inPeriod.length > 0 ? inPeriod : entries} />}
          </div>
        </div>
        {loaded && inPeriod.length > 0 && <ChartPreviews previews={previews} caption={caption} count={inPeriod.length} />}
      </div>
    </>
  )
}
