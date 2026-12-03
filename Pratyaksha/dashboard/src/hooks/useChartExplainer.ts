// Chart Explainer Hook - AI explanations with server-side caching
// Server caches responses in prompt_cache table (PostgreSQL)
import { useState, useCallback } from "react"
import { apiFetch } from "@/lib/api"

export type ChartType =
  | "energyRadar"
  | "modeDistribution"
  | "emotionalTimeline"
  | "contradictionFlow"
  | "themeCloud"
  | "activityCalendar"
  | "dailyRhythm"

interface ChartDataSummary {
  totalEntries: number
  dateRange: string
  topItems?: string[]
}

interface UserContext {
  recentModes?: string[]
  dominantEnergy?: string
  streakDays?: number
}

/** What the reader sees when an explanation cannot be shown. Never the raw error. */
export const EXPLAIN_FAILED = "Could not explain this chart right now. Try again."
export const EXPLAIN_SIGN_IN = "Sign in to explain charts"
export const EXPLAIN_NO_KARMA = "You need more karma to explain this chart."

interface ExplainResult {
  success?: boolean
  explanation?: string
  error?: string
  tokensUsed?: number
}

interface UseChartExplainerOptions {
  chartType: ChartType
  chartData: Record<string, unknown>
  summary?: ChartDataSummary
  userContext?: UserContext
  canAffordKarma?: () => boolean
  spendKarma?: () => boolean
}

interface UseChartExplainerReturn {
  explanation: string | null
  isLoading: boolean
  /** A plain sentence for the reader, or null. */
  error: string | null
  /** The server asked for sign-in; offer a Sign in action. */
  needsSignIn: boolean
  isFromCache: boolean
  insufficientKarma: boolean
  fetchExplanation: () => Promise<void>
  clearCache: () => void
}

export function useChartExplainer({
  chartType,
  chartData,
  summary,
  userContext,
  canAffordKarma,
  spendKarma
}: UseChartExplainerOptions): UseChartExplainerReturn {
  const [explanation, setExplanation] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isFromCache, setIsFromCache] = useState(false)
  const [insufficientKarma, setInsufficientKarma] = useState(false)
  const [needsSignIn, setNeedsSignIn] = useState(false)

  const fetchExplanation = useCallback(async () => {
    // Check Karma if callback provided
    if (canAffordKarma && !canAffordKarma()) {
      setInsufficientKarma(true)
      setError(EXPLAIN_NO_KARMA)
      return
    }

    // Spend Karma before API call
    if (spendKarma) {
      spendKarma()
    }

    setIsLoading(true)
    setError(null)
    setIsFromCache(false)
    setInsufficientKarma(false)

    setNeedsSignIn(false)

    try {
      const response = await apiFetch("/api/explain", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          chartType,
          chartData,
          summary,
          userContext
        })
      })

      if (response.status === 401 || response.status === 403) {
        setNeedsSignIn(true)
        setError(EXPLAIN_SIGN_IN)
        return
      }

      // An empty or non-JSON body (a proxy error page, a cut connection) reads as a failure, never a crash.
      const result = (await response.json().catch(() => null)) as ExplainResult | null
      if (!response.ok || !result?.success || !result.explanation) {
        throw new Error(result?.error || `Explain failed with status ${response.status}`)
      }

      setExplanation(result.explanation)
      // Server uses prompt_cache — if tokens were 0, it was a cache hit
      setIsFromCache(result.tokensUsed === 0)

    } catch (e) {
      // The reader sees one plain sentence; the technical detail stays in the console.
      setError(EXPLAIN_FAILED)
      console.error("[ChartExplainer] Error:", e)
    } finally {
      setIsLoading(false)
    }
  }, [chartType, chartData, summary, userContext, canAffordKarma, spendKarma])

  const clearCache = useCallback(() => {
    setExplanation(null)
    setIsFromCache(false)
  }, [])

  return {
    explanation,
    isLoading,
    error,
    needsSignIn,
    isFromCache,
    insufficientKarma,
    fetchExplanation,
    clearCache
  }
}

// Utility to clear all explainer caches (now a no-op since server handles caching)
export function clearAllExplainerCaches(): void {
  // Server-side cache is managed via /api/cache/clean endpoint
  // Client-side clearing is no longer needed
}
