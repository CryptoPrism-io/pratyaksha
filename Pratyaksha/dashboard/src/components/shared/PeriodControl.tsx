import { useState } from "react"
import * as Dialog from "@radix-ui/react-dialog"
import * as Popover from "@radix-ui/react-popover"
import { Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"
import { useBackToClose } from "../../hooks/useBackToClose"
import { useLayout } from "../../lib/layoutMode"
import { cn } from "../../lib/utils"
import { UNITS, usePeriod } from "../patterns/period"
import { secondaryAction } from "../patterns/journal"
import { periodName } from "../today/periodSentences"

const NOTE = "Every view and chart shows this period. A week runs Monday to Sunday."

/** Previous and Next within the chosen unit, named by it ("Previous week"). Nothing for all time. */
export function StepNav({ className }: { className?: string }) {
  const { rangeRef, moveTo } = usePeriod()
  if (rangeRef.kind === "all") return null
  return (
    <div className={cn("flex gap-2", className)}>
      <button type="button" className={cn(secondaryAction, "flex-1 gap-1 whitespace-nowrap")} onClick={() => moveTo(rangeRef.offset - 1)}>
        <ChevronLeft className="h-4 w-4" aria-hidden />
        Previous {rangeRef.kind}
      </button>
      <button
        type="button"
        className={cn(secondaryAction, "flex-1 gap-1 whitespace-nowrap disabled:opacity-40")}
        disabled={rangeRef.offset >= 0}
        onClick={() => moveTo(rangeRef.offset + 1)}
      >
        Next {rangeRef.kind}
        <ChevronRight className="h-4 w-4" aria-hidden />
      </button>
    </div>
  )
}

/** The unit choice, the period it lands on, and the steppers. */
function Picker() {
  const { range, rangeRef, chooseRange } = usePeriod()
  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Show by" className="grid grid-cols-4 rounded-md border p-0.5">
        {UNITS.map((u) => (
          <button
            key={u.value}
            type="button"
            role="radio"
            aria-checked={u.value === range}
            onClick={() => chooseRange(u.value)}
            className={cn(
              "flex min-h-10 items-center justify-center gap-1 rounded-sm px-2 text-sm font-medium",
              u.value === range ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {u.value === range && <Check className="h-3.5 w-3.5" aria-hidden />}
            {u.label}
          </button>
        ))}
      </div>
      <p className="font-serif text-lg" aria-live="polite" data-testid="period-picked">
        {periodName(rangeRef, new Date()).title}
      </p>
      {rangeRef.kind === "all" ? (
        <p className="text-sm text-muted-foreground">Pick Day, Week or Month to step back through time.</p>
      ) : (
        <StepNav />
      )}
    </div>
  )
}

/** A hairline button: transparent, 1px border, text changes colour on hover. */
const triggerClass =
  "flex min-h-11 shrink-0 items-center gap-1 rounded-md border bg-transparent px-3 text-sm font-medium hover:text-primary data-[state=open]:text-primary"

/**
 * The one period control: a button naming the period. On the desktop it opens a popover next to the
 * button; on the phone, a bottom sheet.
 */
export function PeriodButton({ className }: { className?: string }) {
  const { rangeRef } = usePeriod()
  const [open, setOpen] = useState(false)
  const desktop = useLayout() === "desktop"
  useBackToClose(open && !desktop, () => setOpen(false))

  const label = periodName(rangeRef, new Date()).title
  const trigger = (
    <>
      {label}
      <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden />
    </>
  )
  const ariaLabel = `Period: ${label}. Change`

  if (desktop) {
    return (
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger aria-label={ariaLabel} className={cn(triggerClass, "min-h-10", className)}>
          {trigger}
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="end"
            sideOffset={8}
            aria-label="Choose a period"
            data-testid="period-popover"
            className="z-50 w-[22rem] rounded-md border bg-popover p-4 text-popover-foreground outline-none"
          >
            <Picker />
            <p className="mt-3 text-sm text-muted-foreground">{NOTE}</p>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    )
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger aria-label={ariaLabel} className={cn(triggerClass, className)}>
        {trigger}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-xl rounded-t-lg border-t bg-popover px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4 text-popover-foreground">
          <Dialog.Title className="font-serif text-xl font-medium">Period</Dialog.Title>
          <Dialog.Description className="mb-3 text-sm text-muted-foreground">{NOTE}</Dialog.Description>
          <Picker />
          <Dialog.Close className={cn(secondaryAction, "mt-4 w-full")}>Done</Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
