import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react"
import { useDateFilter } from "../../contexts/DateFilterContext"
import type { DateRangePreset } from "../../lib/dateFilters"
import type { Granularity, PeriodRef } from "../today/periodSentences"

/**
 * The one period the thumb UI shows, seen two ways:
 * - a range (Week / Month / All time) that Today and Overview filter by. It is
 *   stored as the existing date filter preset, so every chart component follows it;
 * - a step (Day / Week / Month, plus how many of those back from now) that
 *   Summaries and Compare walk through.
 * Picking This week or This month also starts the step at that week or month,
 * so Summaries and Compare open on what Today was showing. Stepping never
 * changes the range: Today and Overview keep the period the person picked.
 * A week is always Monday to Sunday.
 */
export type Range = "week" | "month" | "all"

export interface Step {
  granularity: Granularity
  /** 0 is the current period, -1 the one before, and so on. Never positive. */
  offset: number
}

export const RANGES: { value: Range; label: string }[] = [
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "all", label: "All time" },
]

export const GRANULARITIES: { value: Granularity; label: string }[] = [
  { value: "day", label: "By day" },
  { value: "week", label: "By week" },
  { value: "month", label: "By month" },
]

const RANGE_PRESET: Record<Range, DateRangePreset> = { week: "thisWeek", month: "thisMonth", all: "all" }

function rangeOf(preset: DateRangePreset): Range | null {
  if (preset === "thisWeek") return "week"
  if (preset === "thisMonth") return "month"
  if (preset === "all") return "all"
  return null
}

const STEP_KEY = "becoming.period-step"

function readStep(): Step {
  try {
    const raw = JSON.parse(sessionStorage.getItem(STEP_KEY) ?? "null")
    if (GRANULARITIES.some((g) => g.value === raw?.granularity) && Number.isInteger(raw?.offset) && raw.offset <= 0) {
      return { granularity: raw.granularity, offset: raw.offset }
    }
  } catch {
    // Storage blocked or unreadable: start from the current week.
  }
  return { granularity: "week", offset: 0 }
}

let step: Step = readStep()
const listeners = new Set<() => void>()

function setStep(next: Step) {
  step = { granularity: next.granularity, offset: Math.min(0, next.offset) }
  try {
    sessionStorage.setItem(STEP_KEY, JSON.stringify(step))
  } catch {
    // The period still holds for this visit without storage.
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function usePeriod() {
  const { preset, setPreset } = useDateFilter()
  const current = useSyncExternalStore(subscribe, () => step)
  const range = rangeOf(preset)

  // A preset only the classic filter offers (say "Last 30 days") has no button
  // here; fall back to all time so the sentences and the charts agree.
  useEffect(() => {
    if (range === null) setPreset("all")
  }, [range, setPreset])

  const chooseRange = useCallback(
    (next: Range) => {
      setPreset(RANGE_PRESET[next])
      if (next !== "all") setStep({ granularity: next, offset: 0 })
    },
    [setPreset],
  )

  const chooseGranularity = useCallback((granularity: Granularity) => setStep({ granularity, offset: 0 }), [])

  const moveTo = useCallback((offset: number) => setStep({ granularity: step.granularity, offset }), [])

  const rangeRef = useMemo<PeriodRef>(
    () => (range === "week" || range === "month" ? { kind: range, offset: 0 } : { kind: "all" }),
    [range],
  )
  const stepRef = useMemo<PeriodRef>(() => ({ kind: current.granularity, offset: current.offset }), [current])

  return { range, step: current, rangeRef, stepRef, chooseRange, chooseGranularity, moveTo }
}
