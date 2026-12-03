import type { ChartDef } from "../../patterns/charts"
import { numberFace } from "../../patterns/CompareView"
import { cn } from "../../../lib/utils"
import { ChartBody } from "./ChartBody"
import type { Headline } from "./headlines"

export interface ChartSummary {
  chart: ChartDef
  headline: Headline
  reading: string
}

/** Where a chart's numbers come from, said once under it. */
export function sourceNote(chartId: string): string {
  return chartId === "vision"
    ? "From your journal entries in this period and your life blueprint."
    : "From your journal entries in this period."
}

/**
 * The preview is a picture of the chart: its own buttons and links work only once it is opened, so
 * the Explain button stays for the large view. The section grows to fit the whole preview.
 */
const inert = { inert: "" } as Record<string, string>
const HIDE_EXPLAINER = "[&_[data-chart-explainer]]:!hidden"
/**
 * The charts bring their own label sizes (8 to 32px). A preview is a picture, so its text is held to the
 * page's 12px; only theme-cloud words keep their size, because there size is the data.
 */
const PREVIEW_TEXT = "[&_*:not([data-cloud-word])]:!text-[12px]"

/**
 * One chart as a ruled section: its name, the finding in a sentence, the headline number, the chart and
 * where it comes from. Clicking anywhere opens it large.
 */
export function ChartCard({ summary, onOpen, className }: { summary: ChartSummary; onOpen: () => void; className?: string }) {
  const { chart, headline, reading } = summary
  const titleId = `chart-card-${chart.id}`
  return (
    <article
      aria-labelledby={titleId}
      data-chart-card={chart.id}
      onClick={onOpen}
      className={cn("group flex min-w-0 cursor-pointer flex-col border-t pt-3", className)}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 id={titleId} className="font-sans text-xs font-normal text-muted-foreground group-hover:text-foreground">
          {chart.name}
        </h3>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onOpen()
          }}
          aria-label={`Open ${chart.name}`}
          className="flex min-h-8 shrink-0 items-center rounded-md border px-3 text-sm font-medium hover:text-primary"
        >
          Open
        </button>
      </div>
      <p className="mt-2 font-serif text-xl leading-snug" data-testid="reading">
        {reading}
      </p>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-2" data-testid="headline">
        <span className={cn("text-2xl font-medium leading-none", numberFace(headline.value))}>{headline.value}</span>
        <span className="text-sm text-muted-foreground">{headline.label}</span>
      </p>
      <div aria-hidden {...inert} data-preview className={cn("pointer-events-none mt-4 flex-1", PREVIEW_TEXT, HIDE_EXPLAINER)}>
        <ChartBody chart={chart} />
      </div>
      <p className="mt-3 text-xs text-muted-foreground">{sourceNote(chart.id)}</p>
    </article>
  )
}
