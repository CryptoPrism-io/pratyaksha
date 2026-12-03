import { Suspense } from "react"
import { Link } from "react-router-dom"
import { ArrowRight } from "lucide-react"
import { Skeleton } from "../../ui/skeleton"
import type { ChartPreview } from "./useTodayData"

interface ChartPreviewsProps {
  previews: ChartPreview[]
  caption: string
  /** Entries in the period, for the source note. */
  count: number
}

/** Two charts with their headline numbers, side by side under one rule, and the way to the rest. */
export function ChartPreviews({ previews, caption, count }: ChartPreviewsProps) {
  return (
    <section aria-labelledby="previews-title" className="border-t border-border pt-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 id="previews-title" className="font-sans text-xs font-normal tracking-normal text-muted-foreground">
          Patterns · {caption}
        </h2>
        <Link
          to="/patterns"
          className="inline-flex min-h-8 items-center gap-1 rounded px-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          All patterns
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-10">
        {previews.map(({ chart, star }) => (
          <article key={chart.id} className="min-w-0 border-t border-border pt-3">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-serif text-lg font-medium">{chart.name}</h3>
              {star && (
                <p className="flex items-baseline gap-1.5" data-testid="north-star">
                  <span className="font-mono text-2xl font-medium tabular-nums">{star.value}</span>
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
      <p className="mt-3 text-xs text-muted-foreground">
        From your <span className="font-mono tabular-nums">{count}</span> journal {count === 1 ? "entry" : "entries"} in
        this period. Analysis by Becoming's AI.
      </p>
    </section>
  )
}
