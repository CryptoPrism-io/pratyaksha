import * as Dialog from "@radix-ui/react-dialog"
import { useBackToClose } from "../../../hooks/useBackToClose"
import { PeriodButton } from "../../shared/PeriodControl"
import { primaryAction } from "../../patterns/journal"
import { ChartBody } from "./ChartBody"
import type { ChartSummary } from "./ChartCard"

/** One chart, large, with the period control so it can be read for another period without closing. */
export function ChartDialog({ summary, caption, onClose }: { summary: ChartSummary | null; caption: string; onClose: () => void }) {
  useBackToClose(summary !== null, onClose)
  return (
    <Dialog.Root open={summary !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100vh-4rem)] w-[calc(100vw-4rem)] max-w-5xl -translate-x-1/2 -translate-y-1/2 flex-col rounded-lg border bg-background shadow-sm">
          {summary && (
            <>
              <div className="border-b px-6 py-4">
                <Dialog.Title className="text-xl font-semibold">{summary.chart.name}</Dialog.Title>
                <Dialog.Description className="text-sm text-muted-foreground">{summary.chart.howToRead}</Dialog.Description>
                <p className="mt-3 flex flex-wrap items-baseline gap-x-2" data-testid="dialog-headline">
                  <span className="text-2xl font-semibold tabular-nums leading-none">{summary.headline.value}</span>
                  <span className="text-sm text-muted-foreground">{summary.headline.label}</span>
                </p>
                <p className="mt-1 text-base">{summary.reading}</p>
                <p className="mt-1 text-sm text-muted-foreground">{caption}</p>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-6 py-4">
                <div className="min-h-[420px]">
                  <ChartBody chart={summary.chart} />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 border-t px-6 py-3">
                <PeriodButton variant="range" />
                <Dialog.Close className={`${primaryAction} min-w-24`}>Close</Dialog.Close>
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
