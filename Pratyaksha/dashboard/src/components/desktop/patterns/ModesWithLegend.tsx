import { useModeDistribution } from "../../../hooks/useEntries"
import { COLORS, ModeDistribution } from "../../charts/ModeDistribution"

/** No legend on the page lists more than this many items. */
export const LEGEND_LIMIT = 8

export interface LegendItem {
  label: string
  count: number
  color: string
}

/** The biggest items, and when there are more than the limit, the rest folded into "Others". */
export function shortLegend(items: readonly LegendItem[], limit = LEGEND_LIMIT): LegendItem[] {
  if (items.length <= limit) return [...items]
  const kept = items.slice(0, limit - 1)
  const rest = items.slice(limit - 1).reduce((sum, item) => sum + item.count, 0)
  return [...kept, { label: "Others", count: rest, color: "hsl(var(--muted-foreground))" }]
}

/**
 * The modes chart lists every state of mind in its own legend (26 for a busy month). That legend is
 * hidden here and replaced by one that keeps the biggest seven and folds the rest into "Others".
 */
export function ModesWithLegend() {
  const { data } = useModeDistribution()
  const items = shortLegend(data.map((d, i) => ({ label: d.mode, count: d.count, color: COLORS[i % COLORS.length] })))
  return (
    <div>
      <div className="[&_.recharts-legend-wrapper]:!hidden">
        <ModeDistribution />
      </div>
      {items.length > 0 && (
        <ul aria-label="Modes legend" data-legend className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm">
          {items.map((item) => (
            <li key={item.label} data-legend-item className="flex items-center gap-1.5">
              <span aria-hidden className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
              {item.label}
              <span className="tabular-nums text-muted-foreground">{item.count}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
