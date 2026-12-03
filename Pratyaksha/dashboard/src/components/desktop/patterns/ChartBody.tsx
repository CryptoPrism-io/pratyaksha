import { lazy, Suspense } from "react"
import { Skeleton } from "../../ui/skeleton"
import type { ChartDef } from "../../patterns/charts"

const ModesWithLegend = lazy(() => import("./ModesWithLegend").then((m) => ({ default: m.ModesWithLegend })))

/** A registry chart as drawn on desktop; the modes chart swaps its long legend for a short one. */
export function ChartBody({ chart }: { chart: ChartDef }) {
  return (
    <Suspense fallback={<Skeleton className="h-full min-h-40 w-full" />}>
      {chart.id === "modes" ? <ModesWithLegend /> : <chart.Chart />}
    </Suspense>
  )
}
