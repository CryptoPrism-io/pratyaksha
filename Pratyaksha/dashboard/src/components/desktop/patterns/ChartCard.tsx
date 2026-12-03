import type { ChartDef } from "../../patterns/charts"
import { cn } from "../../../lib/utils"
import { ChartBody } from "./ChartBody"
import type { Headline } from "./headlines"

export interface ChartSummary {
  chart: ChartDef
  headline: Headline
  reading: string
}

/**
 * The preview is a picture of the chart: its own buttons and links work only once it is opened.
 * The modes chart draws at a fixed 400px, so its preview is shrunk to keep the ring and legend in view.
 */
const inert = { inert: "" } as Record<string, string>

/** One chart in the grid: name, headline number, one sentence, and a preview. Clicking opens it large. */
export function ChartCard({ summary, onOpen, className }: { summary: ChartSummary; onOpen: () => void; className?: string }) {
  const { chart, headline, reading } = summary
  const titleId = `chart-card-${chart.id}`
  return (
    <article
      aria-labelledby={titleId}
      data-chart-card={chart.id}
      onClick={onOpen}
      className={cn("flex min-w-0 cursor-pointer flex-col rounded-lg border bg-card p-4 transition-colors hover:border-foreground/30", className)}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 id={titleId} className="font-medium">
          {chart.name}
        </h3>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onOpen()
          }}
          aria-label={`Open ${chart.name}`}
          className="flex min-h-8 shrink-0 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted"
        >
          Open
        </button>
      </div>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-2" data-testid="headline">
        <span className="text-2xl font-semibold tabular-nums leading-none">{headline.value}</span>
        <span className="text-sm text-muted-foreground">{headline.label}</span>
      </p>
      <p className="mt-2 text-sm" data-testid="reading">
        {reading}
      </p>
      <div aria-hidden {...inert} className="pointer-events-none mt-3 h-72 overflow-hidden">
        <div className={cn(chart.id === "modes" && "origin-top scale-[0.6]")}>
          <ChartBody chart={chart} />
        </div>
      </div>
    </article>
  )
}
