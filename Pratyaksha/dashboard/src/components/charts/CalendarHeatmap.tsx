import { useCalendarData } from "../../hooks/useEntries"
import { useFilterAwareEmptyState } from "../../hooks/useFilterAwareEmptyState"
import { EmptyState } from "../ui/empty-state"
import { CalendarDays } from "lucide-react"

const SENTIMENT_COLORS = {
  positive: "bg-[hsl(var(--chart-2))]",
  negative: "bg-[hsl(var(--chart-3))]",
  neutral: "bg-[hsl(var(--chart-4))]",
  none: "bg-muted",
}

export function CalendarHeatmap() {
  const { data, isLoading, error } = useCalendarData()
  const { getEmptyStateProps } = useFilterAwareEmptyState()

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground">
        Failed to load data
      </div>
    )
  }

  if (data.length === 0) {
    const emptyProps = getEmptyStateProps({
      noDataTitle: "No activity yet",
      noDataDescription: "Your journaling heatmap will appear as you log entries",
      filteredTitle: "No activity in selected range",
      filteredDescription: "Try a different date range or log a new entry",
    })
    return <EmptyState icon={CalendarDays} height="h-full" {...emptyProps} />
  }

  // Group by month for display
  const sortedData = [...data].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  )

  // Get last 90 days
  const recentData = sortedData.slice(-90)

  return (
    <div className="flex flex-col gap-4">
      {/* Legend */}
      <div className="flex items-center justify-end gap-4 text-xs">
        <div className="flex items-center gap-1">
          <div className={`h-2 w-2 rounded-full ${SENTIMENT_COLORS.positive}`} />
          <span>Positive</span>
        </div>
        <div className="flex items-center gap-1">
          <div className={`h-2 w-2 rounded-full ${SENTIMENT_COLORS.neutral}`} />
          <span>Neutral</span>
        </div>
        <div className="flex items-center gap-1">
          <div className={`h-2 w-2 rounded-full ${SENTIMENT_COLORS.negative}`} />
          <span>Negative</span>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="flex flex-wrap gap-1 overflow-x-auto pb-2">
        {recentData.map((day) => (
          <div
            key={day.date}
            className={`h-4 w-4 rounded-sm ${SENTIMENT_COLORS[day.sentiment]}`}
            title={`${new Date(day.date).toLocaleDateString()}: ${day.count} entries (${day.sentiment})`}
          />
        ))}
      </div>

      {/* Summary */}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>Last 90 days</span>
        <span><span className="font-mono tabular-nums">{recentData.length}</span> active days</span>
      </div>
    </div>
  )
}
