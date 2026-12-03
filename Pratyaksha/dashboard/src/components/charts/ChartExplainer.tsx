// ChartExplainer - AI-powered chart explanations with popover UI
import { useState } from "react"
import { Link } from "react-router-dom"
import { Loader2, LogIn, RefreshCw, Sparkles, X } from "lucide-react"
import { cn } from "../../lib/utils"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../ui/popover"
import { useChartExplainer, type ChartType } from "../../hooks/useChartExplainer"
import { useIsMobile } from "../../hooks/useMediaQuery"

interface ChartExplainerProps {
  chartType: ChartType
  chartData: Record<string, unknown>
  summary?: {
    totalEntries: number
    dateRange: string
    topItems?: string[]
  }
  userContext?: {
    recentModes?: string[]
    dominantEnergy?: string
    streakDays?: number
  }
  className?: string
}

/** The brand teal, readable on both themes. */
const TEAL_TEXT = "text-[hsl(168_70%_30%)] dark:text-[hsl(168_70%_60%)]"

/** Phones get a 44px target; wider screens 32px. */
const TARGET = "min-h-11 min-w-11 sm:min-h-8 sm:min-w-8"

const ACTION = cn(
  "inline-flex items-center justify-center gap-2 rounded-md border px-3 text-sm font-medium",
  "hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
  TARGET,
)

/** Turns **bold** in the explanation into bold text. */
function formatExplanation(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i} className="font-semibold text-foreground">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    ),
  )
}

/** A labelled "Explain" button that opens a plain-language reading of the chart. */
export function ChartExplainer({ chartType, chartData, summary, userContext, className }: ChartExplainerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const isMobile = useIsMobile()
  const { explanation, isLoading, error, needsSignIn, isFromCache, fetchExplanation, clearCache } = useChartExplainer({
    chartType,
    chartData,
    summary,
    userContext,
  })

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open)
    if (open && !explanation && !isLoading) fetchExplanation()
  }

  const handleRefresh = () => {
    clearCache()
    fetchExplanation()
  }

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-chart-explainer
          className={cn(
            "inline-flex items-center justify-center gap-1.5 rounded-md border border-teal-600/30 bg-background px-3 text-sm font-medium",
            "hover:bg-teal-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            "transition-colors duration-200",
            TARGET,
            TEAL_TEXT,
            className,
          )}
        >
          <Sparkles className="h-4 w-4" aria-hidden />
          Explain
        </button>
      </PopoverTrigger>
      <PopoverContent
        side={isMobile ? "bottom" : "right"}
        align={isMobile ? "center" : "start"}
        className="w-[calc(100vw-2rem)] sm:w-96 max-h-[70vh] overflow-y-auto p-0 shadow-sm"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b bg-background p-3">
          <div className="flex items-center gap-2">
            <Sparkles className={cn("h-4 w-4", TEAL_TEXT)} aria-hidden />
            <span className="text-sm font-medium">What this chart says</span>
            {isFromCache && <span className="text-xs text-muted-foreground">saved</span>}
          </div>
          <div className="flex items-center gap-1">
            {explanation && !isLoading && (
              <button type="button" onClick={handleRefresh} className={cn(ACTION, "border-0")}>
                <RefreshCw className="h-4 w-4" aria-hidden />
                Refresh
              </button>
            )}
            <button type="button" onClick={() => setIsOpen(false)} className={cn(ACTION, "border-0")}>
              <X className="h-4 w-4" aria-hidden />
              Close
            </button>
          </div>
        </div>

        <div className="p-4">
          {isLoading && (
            <div className="flex flex-col items-center justify-center gap-3 py-8">
              <Loader2 className={cn("h-8 w-8 animate-spin", TEAL_TEXT)} aria-hidden />
              <p className="text-sm text-muted-foreground">Reading your patterns…</p>
            </div>
          )}

          {error && !isLoading && (
            <div role="alert" className="flex flex-col items-center justify-center gap-3 py-6 text-center">
              <p className="text-sm text-muted-foreground">{error}</p>
              {needsSignIn ? (
                <Link to="/login" className={cn(ACTION, "border-transparent bg-primary text-primary-foreground hover:bg-primary/90")}>
                  <LogIn className="h-4 w-4" aria-hidden />
                  Sign in
                </Link>
              ) : (
                <button type="button" onClick={fetchExplanation} className={ACTION}>
                  <RefreshCw className="h-4 w-4" aria-hidden />
                  Try again
                </button>
              )}
            </div>
          )}

          {explanation && !isLoading && (
            <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
              {explanation.split("\n\n").map((paragraph, i) => (
                <p key={i}>{formatExplanation(paragraph)}</p>
              ))}
              <p className="border-t pt-3 text-xs">Written by AI from your journal patterns.</p>
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
