import { useEffect, type ReactNode } from "react"
import { DateFilterProvider, useDateFilter } from "../../../contexts/DateFilterContext"
import type { DateWindow } from "../../today/periodSentences"
import { Skeleton } from "../../ui/skeleton"

function Apply({ window, children }: { window: DateWindow; children: ReactNode }) {
  const { dateRange, setCustomRange } = useDateFilter()
  const start = window.start.getTime()
  const end = window.end.getTime()
  useEffect(() => setCustomRange({ start: new Date(start), end: new Date(end) }), [start, end, setCustomRange])
  const applied = dateRange?.start.getTime() === start && dateRange.end.getTime() === end
  return applied ? children : <Skeleton className="h-64 w-full" />
}

/**
 * Charts read the app-wide date filter. Inside this, they read `window` instead, so two periods can
 * be drawn side by side. A custom range is never saved, so the page's own period is left alone.
 */
export function ScopedPeriod({ window, children }: { window: DateWindow; children: ReactNode }) {
  return (
    <DateFilterProvider>
      <Apply window={window}>{children}</Apply>
    </DateFilterProvider>
  )
}
