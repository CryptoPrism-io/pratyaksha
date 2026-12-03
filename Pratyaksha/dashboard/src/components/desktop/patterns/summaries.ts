import { useEffect, useState } from "react"
import { useAuth } from "../../../contexts/AuthContext"
import { useDailySummary } from "../../../hooks/useDailySummary"
import { useMonthlySummary } from "../../../hooks/useMonthlySummary"
import { useWeeklySummary } from "../../../hooks/useWeeklySummary"
import { getMonthId } from "../../../lib/monthUtils"
import { getWeekId } from "../../../lib/weekUtils"
import { dayKey, type DateWindow, type Granularity } from "../../today/periodSentences"

export type SummaryState =
  | { status: "no-entries" }
  | { status: "loading" }
  | { status: "slow" }
  | { status: "sign-in" }
  | { status: "failed" }
  | { status: "unavailable" }
  | { status: "ready"; narrative: string; nextStep: string | null }

/** One span to summarise: the day, week or month, and whether anyone wrote in it. */
export interface SummarySpan {
  granularity: Granularity
  window: DateWindow
  hasEntries: boolean
}

const PATIENCE_MS = 10_000

/** The server answers 401 with "Sign in to continue." or "Your sign-in has expired."; the fetchers keep only that text. */
const needsSignIn = (error: string | undefined) => !!error && /sign in|sign-in|401/i.test(error)

function useSlow(pending: boolean, key: string): boolean {
  const [slowKey, setSlowKey] = useState<string | null>(null)
  useEffect(() => {
    if (!pending) return
    const timer = setTimeout(() => setSlowKey(key), PATIENCE_MS)
    return () => clearTimeout(timer)
  }, [pending, key])
  return pending && slowKey === key
}

interface SummaryQuery {
  isPending: boolean
  isError: boolean
  data?: { success: boolean; error?: string }
}

function stateOf(ask: boolean, hasEntries: boolean, query: SummaryQuery, slow: boolean, narrative: string | null | undefined, nextStep: string | null): SummaryState {
  if (!hasEntries) return { status: "no-entries" }
  if (!ask) return { status: "sign-in" }
  if (query.isPending) return { status: slow ? "slow" : "loading" }
  if (query.data?.success === false && needsSignIn(query.data.error)) return { status: "sign-in" }
  if (query.isError || query.data?.success === false) return { status: "failed" }
  if (!narrative) return { status: "unavailable" }
  return { status: "ready", narrative, nextStep }
}

/** The AI summaries for a day, a week and a month. Signed out, none is asked for: each says to sign in. */
export function useSummaries(day: SummarySpan, week: SummarySpan, month: SummarySpan): [SummaryState, SummaryState, SummaryState] {
  const { user } = useAuth()
  const ask = user !== null
  const daily = useDailySummary(ask && day.hasEntries ? dayKey(day.window.start) : "")
  const weekly = useWeeklySummary(ask && week.hasEntries ? getWeekId(week.window.start) : "")
  const monthly = useMonthlySummary(ask && month.hasEntries ? getMonthId(month.window.start) : "")
  const dailySlow = useSlow(ask && day.hasEntries && daily.isPending, dayKey(day.window.start))
  const weeklySlow = useSlow(ask && week.hasEntries && weekly.isPending, dayKey(week.window.start))
  const monthlySlow = useSlow(ask && month.hasEntries && monthly.isPending, dayKey(month.window.start))
  const w = weekly.data?.summary
  const m = monthly.data?.summary
  return [
    stateOf(ask, day.hasEntries, daily, dailySlow, daily.data?.summary?.narrative, daily.data?.summary?.keyTakeaway ?? null),
    stateOf(ask, week.hasEntries, weekly, weeklySlow, w?.narrative, w?.nextWeekFocus ?? w?.recommendations[0] ?? null),
    stateOf(ask, month.hasEntries, monthly, monthlySlow, m?.narrative, m?.nextMonthFocus ?? m?.recommendations[0] ?? null),
  ]
}
