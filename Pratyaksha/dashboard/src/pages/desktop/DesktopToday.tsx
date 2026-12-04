import { PageHeader } from "../../components/desktop/PageHeader"
import { ChartPreviews } from "../../components/desktop/today/ChartPreviews"
import { PromptList } from "../../components/desktop/today/PromptList"
import { useTodayData } from "../../components/desktop/today/useTodayData"
import { ScoreCard } from "../../components/patterns/ScoreCard"
import { EmptyPeriod, LoadFailed, LoadingLines } from "../../components/patterns/states"
import { PeriodButton } from "../../components/shared/PeriodControl"
import { greeting } from "../../components/today/greeting"
import { describePeriod, thingToNotice } from "../../components/today/periodSentences"
import { WeekStrip } from "../../components/today/WeekStrip"
import { JourneyNews } from "../../components/unlocks/JourneyNews"
import { useAuth } from "../../contexts/AuthContext"
import { useDemoPersona } from "../../contexts/DemoPersonaContext"
import { useStreak } from "../../hooks/useStreak"

export function DesktopToday() {
  const { user } = useAuth()
  const { personaConfig } = useDemoPersona()
  const { entries, inPeriod, scores, previews, caption, period, now, isLoading, isError, refetch } = useTodayData()
  const { streak } = useStreak(entries)

  const name = user ? user.displayName?.split(" ")[0] : personaConfig.name
  const hello = `${greeting(now)}${name ? `, ${name}` : ""}`
  const subtitle = streak > 0 ? `${hello} · ${streak}-day streak` : hello

  let summary
  if (isLoading) {
    summary = <LoadingLines />
  } else if (isError) {
    summary = <LoadFailed onRetry={() => refetch()} />
  } else if (inPeriod.length === 0) {
    summary = (
      <EmptyPeriod
        message={describePeriod(entries, period.rangeRef, now)}
        alternative={entries.length > 0 && period.range !== "all" ? { label: "Show all time", onClick: () => period.chooseRange("all") } : undefined}
      />
    )
  } else {
    const notice = thingToNotice(inPeriod)
    summary = (
      <>
        <p className="font-serif text-2xl leading-snug">{describePeriod(entries, period.rangeRef, now)}</p>
        {notice && (
          <p className="text-sm leading-relaxed">
            <span className="font-medium">One thing to notice: </span>
            {notice}
          </p>
        )}
        <ScoreCard scores={scores} />
      </>
    )
  }

  const loaded = !isLoading && !isError
  return (
    <>
      <PageHeader title="Today" subtitle={subtitle} actions={<PeriodButton />} />
      <div className="space-y-6">
        <div className="grid grid-cols-[3fr_2fr] gap-10">
          <section aria-label="This period" className="min-w-0 space-y-4 border-t-2 border-foreground pt-4">
            {summary}
          </section>
          <div className="min-w-0 space-y-6">
            <JourneyNews />
            <WeekStrip entries={entries} now={now} />
            {loaded && <PromptList entries={inPeriod.length > 0 ? inPeriod : entries} />}
          </div>
        </div>
        {loaded && inPeriod.length > 0 && <ChartPreviews previews={previews} caption={caption} count={inPeriod.length} />}
      </div>
    </>
  )
}
