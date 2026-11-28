import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "../../lib/utils"
import { DOCK_ABOVE_TAB_BAR } from "../../lib/thumbLayout"
import { GRANULARITIES, RANGES, usePeriod } from "../patterns/period"

export interface Segment<T extends string> {
  value: T
  label: string
}

export function Segments<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: Segment<T>[]
  value: T | null
  onChange: (value: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-1 gap-1 rounded-lg bg-muted p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "min-h-11 flex-1 rounded-md px-2 text-sm font-medium transition-colors",
            o.value === value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

const stepButton =
  "flex min-h-11 min-w-11 items-center justify-center gap-0.5 rounded-lg px-2 text-sm font-medium disabled:opacity-40"

/**
 * The one period switch for the thumb UI. "range" (Week / Month / All time)
 * filters Today and Overview; "step" (Day / Week / Month with Previous and
 * Next) walks Summaries and Compare through time. Both edit the same period.
 */
export function PeriodControl({ variant = "range", docked = true }: { variant?: "range" | "step"; docked?: boolean }) {
  const period = usePeriod()

  const body =
    variant === "range" ? (
      <Segments label="Period" options={RANGES} value={period.range} onChange={period.chooseRange} />
    ) : (
      <div className="flex items-center gap-1">
        <button
          type="button"
          className={stepButton}
          onClick={() => period.moveTo(period.step.offset - 1)}
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
          Previous
        </button>
        <Segments label="Period length" options={GRANULARITIES} value={period.step.granularity} onChange={period.chooseGranularity} />
        <button
          type="button"
          className={stepButton}
          disabled={period.step.offset >= 0}
          onClick={() => period.moveTo(period.step.offset + 1)}
        >
          Next
          <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
    )

  if (!docked) return body
  return <div className={cn(DOCK_ABOVE_TAB_BAR, "z-30 border-t bg-background/95 px-4 py-2 backdrop-blur")}>{body}</div>
}
