import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts"
import { SafeResponsiveContainer } from "../ui/safe-responsive-container"
import { useEntries } from "../../hooks/useEntries"
import { useFilterAwareEmptyState } from "../../hooks/useFilterAwareEmptyState"
import { EmptyState } from "../ui/empty-state"
import { AXIS_PROPS, GRID, SERIES, TOOLTIP_CURSOR, TOOLTIP_LABEL_STYLE, TOOLTIP_STYLE } from "./chartTheme"
import { Calendar } from "lucide-react"

export function DailyRhythm() {
  const { data: entries, isLoading, error } = useEntries()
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

  if (!entries || entries.length === 0) {
    const emptyProps = getEmptyStateProps({
      noDataTitle: "No rhythm data yet",
      noDataDescription: "Log entries throughout the week to see your daily patterns",
      filteredTitle: "No entries in selected range",
      filteredDescription: "Try a different date range or log a new entry",
    })
    return <EmptyState icon={Calendar} height="h-full" {...emptyProps} />
  }

  // Group entries by day of week
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
  const dayCounts = dayNames.map((day) => ({ day, count: 0 }))

  entries.forEach((entry) => {
    const dayIndex = new Date(entry.date).getDay()
    dayCounts[dayIndex].count++
  })

  return (
    <SafeResponsiveContainer width="100%" height={250}>
      <BarChart data={dayCounts} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="day" {...AXIS_PROPS} />
        <YAxis {...AXIS_PROPS} allowDecimals={false} />
        <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} cursor={TOOLTIP_CURSOR} />
        <Bar dataKey="count" fill={SERIES} name="Entries" isAnimationActive={false} />
      </BarChart>
    </SafeResponsiveContainer>
  )
}
