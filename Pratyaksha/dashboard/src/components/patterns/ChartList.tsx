import { Suspense, useState } from "react"
import * as Dialog from "@radix-ui/react-dialog"
import { ChevronRight } from "lucide-react"
import { PeriodControl } from "../shared/PeriodControl"
import { Skeleton } from "../ui/skeleton"
import { CHARTS, type ChartDef } from "./charts"

function ChartSheet({ chart, onClose }: { chart: ChartDef | null; onClose: () => void }) {
  return (
    <Dialog.Root open={chart !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Content className="fixed inset-0 z-50 flex flex-col bg-background pt-[env(safe-area-inset-top)]">
          {chart && (
            <>
              <div className="px-4 pb-2 pt-4">
                <Dialog.Title className="text-lg font-semibold">{chart.name}</Dialog.Title>
                <Dialog.Description className="text-sm text-muted-foreground">{chart.description}</Dialog.Description>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4">
                <div className="h-[min(60vh,420px)]">
                  <Suspense fallback={<Skeleton className="h-full w-full" />}>
                    <chart.Chart />
                  </Suspense>
                </div>
              </div>
              <div className="space-y-2 border-t px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-2">
                <PeriodControl docked={false} />
                <Dialog.Close className="min-h-11 w-full rounded-lg bg-primary text-sm font-medium text-primary-foreground">
                  Close
                </Dialog.Close>
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Every chart by name; each row opens that chart full-screen. */
export function ChartList() {
  const [open, setOpen] = useState<ChartDef | null>(null)
  return (
    <section aria-labelledby="chart-list-title">
      <h2 id="chart-list-title" className="mb-2 text-sm font-medium text-muted-foreground">
        Charts
      </h2>
      <ul className="divide-y rounded-lg border">
        {CHARTS.map((chart) => (
          <li key={chart.id}>
            <button
              type="button"
              onClick={() => setOpen(chart)}
              className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{chart.name}</span>
                <span className="block truncate text-sm text-muted-foreground">{chart.description}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <ChartSheet chart={open} onClose={() => setOpen(null)} />
    </section>
  )
}
