import { Suspense } from "react"
import { Link } from "react-router-dom"
import { ArrowRight } from "lucide-react"
import { Skeleton } from "../../ui/skeleton"
import type { ChartPreview } from "./useTodayData"

/** Two charts with their headline numbers, and the way to the rest. */
export function ChartPreviews({ previews, caption }: { previews: ChartPreview[]; caption: string }) {
  return (
    <section aria-labelledby="previews-title">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 id="previews-title" className="text-sm font-medium text-muted-foreground">
          Patterns <span className="font-normal">· {caption}</span>
        </h2>
        <Link
          to="/patterns"
          className="inline-flex min-h-8 items-center gap-1 rounded-md px-2 text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          All patterns
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-4">
        {previews.map(({ chart, star }) => (
          <article key={chart.id} className="min-w-0 rounded-lg border p-4">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-sm font-medium">{chart.name}</h3>
              {star && (
                <p className="flex items-baseline gap-1.5" data-testid="north-star">
                  <span className="text-xl font-semibold tabular-nums">{star.value}</span>
                  <span className="text-xs text-muted-foreground">{star.label}</span>
                </p>
              )}
            </div>
            <div className="mt-2 min-h-[180px]" data-preview>
              <Suspense fallback={<Skeleton className="h-[180px] w-full" />}>
                <chart.Chart />
              </Suspense>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
