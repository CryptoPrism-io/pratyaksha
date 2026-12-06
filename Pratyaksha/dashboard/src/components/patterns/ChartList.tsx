import { Suspense, useState } from "react"
import { Link } from "react-router-dom"
import * as Dialog from "@radix-ui/react-dialog"
import { ChevronRight } from "lucide-react"
import { useBackToClose } from "../../hooks/useBackToClose"
import { Skeleton } from "../ui/skeleton"
import { PeriodButton } from "../shared/PeriodControl"
import { primaryAction } from "./journal"
import type { ChartDef } from "./charts"
import type { NorthStar } from "./scores"

/** Headline number per chart id; a chart with none shows only its name. */
export type Stars = Record<string, NorthStar | null>

function ChartSheet({ chart, caption, star, onClose }: { chart: ChartDef | null; caption: string; star: NorthStar | null; onClose: () => void }) {
  useBackToClose(chart !== null, onClose)
  return (
    <Dialog.Root open={chart !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Content className="fixed inset-0 z-50 flex flex-col bg-popover text-popover-foreground pt-[env(safe-area-inset-top)]">
          {chart && (
            <>
              <div className="px-4 pb-2 pt-4">
                <Dialog.Title className="font-serif text-2xl font-medium">{chart.name}</Dialog.Title>
                <Dialog.Description className="text-base">{chart.howToRead}</Dialog.Description>
                {star && (
                  <p className="mt-3 flex items-baseline gap-2" data-testid="north-star">
                    <span className="font-mono text-4xl font-medium tabular-nums leading-none">{star.value}</span>
                    <span className="text-base text-muted-foreground">{star.label}</span>
                  </p>
                )}
                <p className="mt-1 text-sm text-muted-foreground">{caption}</p>
                <p className="text-xs text-muted-foreground">{SOURCE}</p>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4">
                <div className="h-[min(60vh,420px)]">
                  <Suspense fallback={<Skeleton className="h-full w-full" />}>
                    <chart.Chart />
                  </Suspense>
                </div>
              </div>
              <div className="flex gap-2 border-t px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-2">
                <PeriodButton />
                <Dialog.Close className={`${primaryAction} flex-1`}>Close</Dialog.Close>
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

const row = "flex min-h-14 w-full items-center gap-3 py-2 text-left hover:text-primary"

const SOURCE = "From your journal entries in this period."

/**
 * Charts by name; each row opens that chart full-screen. `showAll` adds a row to the full list on Patterns.
 * `listHidden` keeps an open chart on screen when the period picked inside it has no entries.
 */
export function ChartList({
  charts,
  caption,
  stars = {},
  findings = {},
  showAll = false,
  listHidden = false,
}: {
  charts: ChartDef[]
  caption: string
  stars?: Stars
  /** A sentence per chart id saying what it shows for this period; it takes the place of the chart's description. */
  findings?: Record<string, string>
  showAll?: boolean
  listHidden?: boolean
}) {
  const [open, setOpen] = useState<ChartDef | null>(null)
  const sheet = <ChartSheet chart={open} caption={caption} star={open ? (stars[open.id] ?? null) : null} onClose={() => setOpen(null)} />
  if (listHidden) return sheet
  return (
    <section aria-labelledby="chart-list-title">
      <h2 id="chart-list-title" className="mb-2 font-sans !text-xs font-normal text-muted-foreground">
        Charts
      </h2>
      <ul className="divide-y border-y">
        {charts.map((chart) => (
          <li key={chart.id}>
            <button type="button" onClick={() => setOpen(chart)} className={row}>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{chart.name}</span>
                {findings[chart.id] ? (
                  <span className="block font-serif text-base leading-snug" data-testid="chart-finding">
                    {findings[chart.id]}
                  </span>
                ) : (
                  <span className="block truncate text-sm text-muted-foreground">{chart.description}</span>
                )}
              </span>
              {stars[chart.id] && (
                <span className="shrink-0 text-right">
                  <span className="block font-mono font-medium tabular-nums">{stars[chart.id]!.value}</span>
                  <span className="block text-xs text-muted-foreground">{stars[chart.id]!.label}</span>
                </span>
              )}
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          </li>
        ))}
        {showAll && (
          <li>
            <Link to="/patterns?view=overview" className={row}>
              <span className="min-w-0 flex-1 font-medium">All charts</span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        )}
      </ul>
      {sheet}
    </section>
  )
}
