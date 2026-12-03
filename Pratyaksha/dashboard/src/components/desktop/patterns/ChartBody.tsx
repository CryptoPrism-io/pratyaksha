import { lazy, Suspense } from "react"
import { Skeleton } from "../../ui/skeleton"
import type { ChartDef } from "../../patterns/charts"

const ModesWithLegend = lazy(() => import("./ModesWithLegend").then((m) => ({ default: m.ModesWithLegend })))

/**
 * The classic charts carry a violet, icon-only "AI explanation" button. The desktop has no purple and no
 * unlabelled controls, so it is hidden here; the chart components themselves are left as they are.
 */
const HIDE_EXPLAINER = "[&_button[aria-label^='Get_AI_explanation']]:!hidden"

/** A registry chart as drawn on desktop; the modes chart swaps its long legend for a short one. */
export function ChartBody({ chart }: { chart: ChartDef }) {
  return (
    <div className={HIDE_EXPLAINER}>
      <Suspense fallback={<Skeleton className="h-full min-h-40 w-full" />}>
        {chart.id === "modes" ? <ModesWithLegend /> : <chart.Chart />}
      </Suspense>
    </div>
  )
}
