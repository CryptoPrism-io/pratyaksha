import { useState } from "react"
import * as Dialog from "@radix-ui/react-dialog"
import { Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"
import { useBackToClose } from "../../hooks/useBackToClose"
import { cn } from "../../lib/utils"
import { GRANULARITIES, RANGES, usePeriod } from "../patterns/period"
import { secondaryAction } from "../patterns/journal"

/**
 * "range" picks what Today and Overview count (This week, This month, All time).
 * "step" picks the unit Summaries and Compare walk through (By day, By week, By month).
 */
type Variant = "range" | "step"

const SHEET_COPY: Record<Variant, { group: string; note: string }> = {
  range: { group: "Period", note: "What Today and Overview count. A week runs Monday to Sunday." },
  step: {
    group: "Period length",
    note: "Summaries and Compare look at one day, week or month at a time. A week runs Monday to Sunday.",
  },
}

/** A compact button naming the current period; it opens a bottom sheet to change it. */
export function PeriodButton({ variant, className }: { variant: Variant; className?: string }) {
  const period = usePeriod()
  const [open, setOpen] = useState(false)
  useBackToClose(open, () => setOpen(false))

  const options: { value: string; label: string }[] = variant === "range" ? RANGES : GRANULARITIES
  const current = variant === "range" ? (period.range ?? "all") : period.step.granularity
  const label = options.find((o) => o.value === current)?.label ?? "All time"
  const choose = (value: string) => {
    if (variant === "range") period.chooseRange(value as (typeof RANGES)[number]["value"])
    else period.chooseGranularity(value as (typeof GRANULARITIES)[number]["value"])
    setOpen(false)
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        aria-label={`Period: ${label}. Change`}
        className={cn(
          "flex min-h-11 shrink-0 items-center gap-1 rounded-lg border px-3 text-sm font-medium",
          className,
        )}
      >
        {label}
        <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-xl rounded-t-2xl border-t bg-background px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4">
          <Dialog.Title className="text-lg font-semibold">Show</Dialog.Title>
          <Dialog.Description className="mb-3 text-sm text-muted-foreground">{SHEET_COPY[variant].note}</Dialog.Description>
          <div role="radiogroup" aria-label={SHEET_COPY[variant].group} className="divide-y rounded-lg border">
            {options.map((o) => (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={o.value === current}
                onClick={() => choose(o.value)}
                className="flex min-h-12 w-full items-center justify-between px-4 text-left text-base"
              >
                {o.label}
                {o.value === current && <Check className="h-4 w-4 text-primary" aria-hidden />}
              </button>
            ))}
          </div>
          <Dialog.Close className={cn(secondaryAction, "mt-3 w-full")}>Close</Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Previous and Next for Summaries and Compare, named by the unit they move ("Previous week"). */
export function StepNav() {
  const { step, moveTo } = usePeriod()
  return (
    <div className="flex gap-2">
      <button type="button" className={cn(secondaryAction, "flex-1 gap-1")} onClick={() => moveTo(step.offset - 1)}>
        <ChevronLeft className="h-4 w-4" aria-hidden />
        Previous {step.granularity}
      </button>
      <button
        type="button"
        className={cn(secondaryAction, "flex-1 gap-1 disabled:opacity-40")}
        disabled={step.offset >= 0}
        onClick={() => moveTo(step.offset + 1)}
      >
        Next {step.granularity}
        <ChevronRight className="h-4 w-4" aria-hidden />
      </button>
    </div>
  )
}
