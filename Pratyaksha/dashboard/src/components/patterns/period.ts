import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react"
import { useDateFilter } from "../../contexts/DateFilterContext"
import { useLayout } from "../../lib/layoutMode"
import { periodWindow, type DateWindow, type Granularity, type PeriodRef } from "../today/periodSentences"

/**
 * The one period every view follows: a unit (day, week, month or all time) and, for the first three,
 * how many of them back from now (0 is the current one). Today, Overview, Summaries, Compare and every
 * chart read it, so stepping back a week anywhere moves all of them. A week runs Monday to Sunday.
 *
 * The unit is remembered on the device; the offset only for this visit, so "Last week" never turns
 * into a week from long ago on the next visit.
 */
export type Unit = Granularity | "all"

export const UNITS: { value: Unit; label: string }[] = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "all", label: "All time" },
]

const UNIT_KEY = "becoming.period-unit"
const OFFSET_KEY = "becoming.period-offset"
/** Before the period had a unit, the person's choice was saved as a date filter preset. */
const LEGACY_PRESET_KEY = "pratyaksha-date-filter"
const LEGACY_UNIT: Record<string, Unit> = {
  today: "day",
  yesterday: "day",
  thisWeek: "week",
  lastWeek: "week",
  thisMonth: "month",
  lastMonth: "month",
  all: "all",
}

function isUnit(value: unknown): value is Unit {
  return UNITS.some((u) => u.value === value)
}

function readChoice(): { unit: Unit | null; offset: number } {
  let unit: Unit | null = null
  let offset = 0
  try {
    const saved = localStorage.getItem(UNIT_KEY)
    unit = isUnit(saved) ? saved : (LEGACY_UNIT[localStorage.getItem(LEGACY_PRESET_KEY) ?? ""] ?? null)
    const savedOffset = Number(sessionStorage.getItem(OFFSET_KEY))
    if (Number.isInteger(savedOffset) && savedOffset <= 0) offset = savedOffset
  } catch {
    // Storage blocked: start from the default period.
  }
  return { unit, offset }
}

/** `unit` is null until the person picks one, so each layout can open on its own default. */
let choice = readChoice()
const listeners = new Set<() => void>()

function setChoice(unit: Unit, offset: number) {
  choice = { unit, offset: unit === "all" ? 0 : Math.min(0, offset) }
  try {
    localStorage.setItem(UNIT_KEY, unit)
    sessionStorage.setItem(OFFSET_KEY, String(choice.offset))
  } catch {
    // The period still holds for this visit without storage.
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The desktop plan opens on this week; the phone keeps its all-time start. */
const DEFAULT_UNIT = { desktop: "week", phone: "all", classic: "all" } as const

/** What the charts filter by: the period's days up to the end of today, or null for all time. */
export function chartWindow(ref: PeriodRef, now: Date): DateWindow | null {
  const window = periodWindow(ref, now)
  if (!window) return null
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, -1)
  return { start: window.start, end: window.end < endOfToday ? window.end : endOfToday }
}

/**
 * The chosen period and the two ways to change it. Calling this also points the app-wide date filter
 * (which the chart components read) at the same days, so the charts never disagree with the sentences.
 * Do not call it inside a `ScopedPeriod`: there the filter belongs to that scope.
 */
export function usePeriod() {
  const layout = useLayout()
  const current = useSyncExternalStore(subscribe, () => choice)
  const range: Unit = current.unit ?? DEFAULT_UNIT[layout]

  const rangeRef = useMemo<PeriodRef>(
    () => (range === "all" ? { kind: "all" } : { kind: range, offset: current.offset }),
    [range, current.offset],
  )

  const { preset, dateRange, showRange } = useDateFilter()
  useEffect(() => {
    const want = chartWindow(rangeRef, new Date())
    const showing =
      want === null
        ? preset === "all"
        : preset === "custom" && dateRange?.start.getTime() === want.start.getTime() && dateRange.end.getTime() === want.end.getTime()
    if (!showing) showRange(want)
  }, [rangeRef, preset, dateRange, showRange])

  /** Switch unit and go back to the current one of it: "Week" means this week. */
  const chooseRange = useCallback((unit: Unit) => setChoice(unit, 0), [])
  /** Step within the unit; all time has nowhere to step to. */
  const moveTo = useCallback((offset: number) => setChoice(range, offset), [range])

  return { range, rangeRef, chooseRange, moveTo }
}
