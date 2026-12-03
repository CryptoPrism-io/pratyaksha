import { useSearchParams } from "react-router-dom"
import { PageHeader } from "../../components/desktop/PageHeader"
import { ComparePanel } from "../../components/desktop/patterns/ComparePanel"
import { OverviewPanel } from "../../components/desktop/patterns/OverviewPanel"
import { SummariesPanel } from "../../components/desktop/patterns/SummariesPanel"
import { parseView, ViewSwitch } from "../../components/desktop/patterns/ViewSwitch"
import { PeriodButton } from "../../components/shared/PeriodControl"

const SUBTITLE = {
  overview: "Your period in one sentence, its score, and every chart.",
  summaries: "Written summaries of the day, week and month.",
  compare: "This period against the one before it.",
} as const

/** Overview, Summaries and Compare in one place, all following the one period control in the header. */
export function DesktopPatterns() {
  const [params, setParams] = useSearchParams()
  const view = parseView(params.get("view"))
  return (
    <>
      <PageHeader
        title="Patterns"
        subtitle={SUBTITLE[view]}
        actions={
          <>
            <ViewSwitch value={view} onChange={(next) => setParams((prev) => { const p = new URLSearchParams(prev); p.set("view", next); return p }, { replace: true })} />
            <PeriodButton variant={view === "overview" ? "range" : "step"} />
          </>
        }
      />
      {view === "overview" ? <OverviewPanel /> : view === "summaries" ? <SummariesPanel /> : <ComparePanel />}
    </>
  )
}
