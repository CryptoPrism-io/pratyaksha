import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  ZAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts"
import { useNavigate } from "react-router-dom"
import { useAnalysedEntries } from "../../hooks/useEntries"
import { AXIS_PROPS, GRID, SERIES, TONE_COLOR, TOOLTIP_CLASS, type Tone } from "./chartTheme"
import { useIsMobile } from "../../hooks/useMediaQuery"

// All actual modes from the data (ordered by positivity)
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

/** Each mode takes the colour of how it usually feels: settled modes gain, exploring ones neutral, stressed ones loss. */
const MODE_TONE: Record<string, Tone> = {
  "Hopeful": "positive",
  "Calm": "positive",
  "Grounded": "positive",
  "Curious": "neutral",
  "Reflective": "neutral",
  "Conflicted": "neutral",
  "Agitated": "negative",
  "Overthinking": "negative",
  "Self-critical": "negative",
}

const TONE_LEGEND: { tone: Tone; label: string }[] = [
  { tone: "positive", label: "Settled" },
  { tone: "neutral", label: "Exploring" },
  { tone: "negative", label: "Stressed" },
]

export function EnergyModeBubble() {
  const navigate = useNavigate()
  const { data: entries, isLoading, error } = useAnalysedEntries()
  const isMobile = useIsMobile()

  // Handle bubble click - navigate to logs with filters
  const handleBubbleClick = (data: { mode: string; energy: string; z: number }) => {
    const params = new URLSearchParams()
    params.set("mode", data.mode)
    params.set("energy", data.energy)
    navigate(`/logs?${params.toString()}`)
  }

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

  // Aggregate: count entries per mode+energy combination
  const countMap: Record<string, { mode: string; energy: string; count: number }> = {}

  entries.forEach((entry) => {
    const mode = entry.inferredMode
    const energy = entry.inferredEnergy
    if (mode && energy && MODES.includes(mode) && ENERGY_LEVELS.includes(energy)) {
      const key = `${mode}-${energy}`
      if (!countMap[key]) {
        countMap[key] = { mode, energy, count: 0 }
      }
      countMap[key].count++
    }
  })

  // Convert to scatter data with x/y coordinates
  const scatterData = Object.values(countMap).map((item) => ({
    x: MODES.indexOf(item.mode) + 1,
    y: ENERGY_LEVELS.indexOf(item.energy) + 1,
    z: item.count,
    mode: item.mode,
    energy: item.energy,
    color: MODE_TONE[item.mode] ? TONE_COLOR[MODE_TONE[item.mode]] : SERIES,
  }))

  return (
    <div className="flex flex-col h-full min-h-[400px]">
      <ResponsiveContainer width="100%" height={350}>
        <ScatterChart margin={{ top: 20, right: 30, bottom: 20, left: 80 }}>
          <CartesianGrid stroke={GRID} />
          <XAxis
            type="number"
            dataKey="x"
            name="Mode"
            domain={[0.5, MODES.length + 0.5]}
            ticks={MODES.map((_, i) => i + 1)}
            tickFormatter={(v) => MODES[v - 1] || ""}
            {...AXIS_PROPS}
            angle={-45}
            textAnchor="end"
            height={isMobile ? 50 : 60}
            interval={isMobile ? 1 : 0}
          />
          <YAxis
            type="number"
            dataKey="y"
            name="Energy"
            domain={[0.5, ENERGY_LEVELS.length + 0.5]}
            ticks={ENERGY_LEVELS.map((_, i) => i + 1)}
            tickFormatter={(v) => ENERGY_LEVELS[v - 1] || ""}
            {...AXIS_PROPS}
            width={isMobile ? 64 : 76}
            interval={isMobile ? 1 : 0}
          />
          <ZAxis
            type="number"
            dataKey="z"
            range={[100, 1000]}
            name="Count"
          />
          <Tooltip
            cursor={{ stroke: GRID }}
            content={({ active, payload }) => {
              if (active && payload && payload.length) {
                const data = payload[0].payload
                return (
                  <div className={TOOLTIP_CLASS}>
                    <p className="font-medium">{data.mode}</p>
                    <p className="text-muted-foreground">Energy: {data.energy}</p>
                    <p><span className="font-mono tabular-nums">{data.z}</span> {data.z === 1 ? "entry" : "entries"}</p>
                    <p className="text-xs text-muted-foreground mt-1">Click to view in logs</p>
                  </div>
                )
              }
              return null
            }}
          />
          <Scatter
            name="Entries"
            data={scatterData}
            onClick={(data) => {
              if (data && data.payload) {
                handleBubbleClick(data.payload)
              }
            }}
            cursor="pointer"
            isAnimationActive={false}
          >
            {scatterData.map((entry, index) => (
              <Cell
                key={`cell-${index}`}
                fill={entry.color}
                fillOpacity={0.1}
                stroke={entry.color}
                strokeWidth={1.5}
              />
            ))}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>

      {/* Summary stats */}
      <div className="flex flex-wrap justify-center gap-3 pt-2 text-xs">
        {TONE_LEGEND.map(({ tone, label }) => (
          <div key={tone} className="flex items-center gap-1.5">
            <span aria-hidden className="h-2 w-2 rounded-full" style={{ backgroundColor: TONE_COLOR[tone] }} />
            <span className="text-muted-foreground">{label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
