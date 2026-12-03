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
 * The preview is a picture of the chart: its own buttons and links work only once it is opened, so
 * the Explain button stays for the large view. The card grows to fit the whole preview.
 */
const inert = { inert: "" } as Record<string, string>
const HIDE_EXPLAINER = "[&_[data-chart-explainer]]:!hidden"
/**
 * The charts bring their own label sizes (8 to 32px). A preview is a picture, so its text is held to the
 * page's 12px; only theme-cloud words keep their size, because there size is the data.
 */
const PREVIEW_TEXT = "[&_*:not([data-cloud-word])]:!text-[12px]"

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
      <div aria-hidden {...inert} data-preview className={cn("pointer-events-none mt-3 flex-1", PREVIEW_TEXT, HIDE_EXPLAINER)}>
        <ChartBody chart={chart} />
      </div>
    </article>
  )
}
