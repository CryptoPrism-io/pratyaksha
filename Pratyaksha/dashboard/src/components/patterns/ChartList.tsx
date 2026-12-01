import { Suspense, useState } from "react"
import { Link } from "react-router-dom"
import * as Dialog from "@radix-ui/react-dialog"
import { ChevronRight } from "lucide-react"
import { useBackToClose } from "../../hooks/useBackToClose"
import { Skeleton } from "../ui/skeleton"
import { primaryAction } from "./journal"
import type { ChartDef } from "./charts"

function ChartSheet({ chart, caption, onClose }: { chart: ChartDef | null; caption: string; onClose: () => void }) {
  useBackToClose(chart !== null, onClose)
  return (
    <Dialog.Root open={chart !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Content className="fixed inset-0 z-50 flex flex-col bg-background pt-[env(safe-area-inset-top)]">
          {chart && (
            <>
              <div className="px-4 pb-2 pt-4">
                <Dialog.Title className="text-lg font-semibold">{chart.name}</Dialog.Title>
                <Dialog.Description className="text-base">{chart.howToRead}</Dialog.Description>
                <p className="mt-1 text-sm text-muted-foreground">{caption}</p>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4">
                <div className="h-[min(60vh,420px)]">
                  <Suspense fallback={<Skeleton className="h-full w-full" />}>
                    <chart.Chart />
                  </Suspense>
                </div>
              </div>
              <div className="border-t px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-2">
                <Dialog.Close className={`${primaryAction} w-full`}>Close</Dialog.Close>
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

const row = "flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left"

/** Charts by name; each row opens that chart full-screen. `showAll` adds a row to the full list on Patterns. */
export function ChartList({ charts, caption, showAll = false }: { charts: ChartDef[]; caption: string; showAll?: boolean }) {
  const [open, setOpen] = useState<ChartDef | null>(null)
  return (
    <section aria-labelledby="chart-list-title">
      <h2 id="chart-list-title" className="mb-2 text-sm font-medium text-muted-foreground">
        Charts
      </h2>
      <ul className="divide-y rounded-lg border">
        {charts.map((chart) => (
          <li key={chart.id}>
            <button type="button" onClick={() => setOpen(chart)} className={row}>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{chart.name}</span>
                <span className="block truncate text-sm text-muted-foreground">{chart.description}</span>
              </span>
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
      <ChartSheet chart={open} caption={caption} onClose={() => setOpen(null)} />
    </section>
  )
}
