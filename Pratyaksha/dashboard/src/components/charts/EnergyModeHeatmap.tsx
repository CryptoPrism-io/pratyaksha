import { useAnalysedEntries } from "../../hooks/useEntries"
import { cn } from "../../lib/utils"

// All actual modes from the data
const MODES = [
  "Hopeful",
  "Calm",
  "Grounded",
  "Curious",
  "Reflective",
  "Conflicted",
  "Agitated",
  "Overthinking",
  "Self-critical",
]

// All actual energy levels from the data (ordered low to high)
const ENERGY_LEVELS = [
  "Drained",
  "Low",
  "Scattered",
  "Moderate",
  "Balanced",
  "Elevated",
  "High",
]

// Color scale for heatmap (0 = empty, higher = more intense)
function getHeatColor(count: number, maxCount: number): string {
  if (count === 0) return "bg-muted/30"
  const intensity = count / maxCount
  if (intensity <= 0.25) return "bg-[hsl(var(--chart-1)/0.2)]"
  if (intensity <= 0.5) return "bg-[hsl(var(--chart-1)/0.4)]"
  if (intensity <= 0.75) return "bg-[hsl(var(--chart-1)/0.7)]"
  return "bg-[hsl(var(--chart-1))]"
}

function getTextColor(count: number, maxCount: number): string {
  if (count === 0) return "text-muted-foreground/50"
  const intensity = count / maxCount
  if (intensity <= 0.5) return "text-foreground"
  return "text-background"
}

export function EnergyModeHeatmap() {
  const { data: entries, isLoading, error } = useAnalysedEntries()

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
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground">
        No data available
      </div>
    )
  }

  // Build the matrix: mode -> energy -> count
  const matrix: Record<string, Record<string, number>> = {}
  MODES.forEach(mode => {
    matrix[mode] = {}
    ENERGY_LEVELS.forEach(energy => {
      matrix[mode][energy] = 0
    })
  })

  // Count entries
  let maxCount = 0
  entries.forEach((entry) => {
    const mode = entry.inferredMode
    const energy = entry.inferredEnergy
    if (mode && energy && matrix[mode] && matrix[mode][energy] !== undefined) {
      matrix[mode][energy]++
      maxCount = Math.max(maxCount, matrix[mode][energy])
    }
  })

  // Find the most common combination
  let topCombo = { mode: "", energy: "", count: 0 }
  MODES.forEach(mode => {
    ENERGY_LEVELS.forEach(energy => {
      if (matrix[mode][energy] > topCombo.count) {
        topCombo = { mode, energy, count: matrix[mode][energy] }
      }
    })
  })

  return (
    <div className="flex flex-col h-full gap-3">
      {/* Summary */}
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">
          <span className="font-mono tabular-nums">{entries.length}</span> entries mapped
        </span>
        {topCombo.count > 0 && (
          <span className="text-muted-foreground">
            Most common: <span className="font-medium text-foreground">{topCombo.mode}</span> + <span className="font-medium text-foreground">{topCombo.energy}</span> (<span className="font-mono tabular-nums">{topCombo.count}</span>)
          </span>
        )}
      </div>

      {/* Heatmap grid */}
      <div className="flex-1 overflow-auto">
        <div className="min-w-[500px]">
          {/* Header row - Energy levels */}
          <div className="flex">
            <div className="w-24 shrink-0" /> {/* Empty corner */}
            {ENERGY_LEVELS.map((energy) => (
              <div
                key={energy}
                className="flex-1 px-0.5 pb-1 text-center text-xs text-muted-foreground"
              >
                {energy}
              </div>
            ))}
          </div>

          {/* Data rows */}
          {MODES.map((mode) => (
            <div key={mode} className="flex">
              {/* Row label */}
              <div className="flex w-24 shrink-0 items-center justify-end py-1.5 pr-2 text-right text-xs">
                {mode}
              </div>
              {/* Cells */}
              {ENERGY_LEVELS.map((energy) => {
                const count = matrix[mode][energy]
                return (
                  <div
                    key={`${mode}-${energy}`}
                    className={cn(
                      "m-0.5 flex aspect-square flex-1 cursor-default items-center justify-center rounded-sm font-mono text-xs tabular-nums",
                      getHeatColor(count, maxCount),
                      getTextColor(count, maxCount)
                    )}
                    title={`${mode} + ${energy}: ${count} entries`}
                  >
                    {count > 0 ? count : ""}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-2 pt-1 text-xs text-muted-foreground">
        <span>Less</span>
        <div className="flex gap-0.5">
          <div className="h-3 w-3 rounded-sm bg-muted/30" />
          <div className="h-3 w-3 rounded-sm bg-[hsl(var(--chart-1)/0.2)]" />
          <div className="h-3 w-3 rounded-sm bg-[hsl(var(--chart-1)/0.4)]" />
          <div className="h-3 w-3 rounded-sm bg-[hsl(var(--chart-1)/0.7)]" />
          <div className="h-3 w-3 rounded-sm bg-[hsl(var(--chart-1))]" />
        </div>
        <span>More</span>
      </div>
    </div>
  )
}
