import type { CSSProperties } from "react"

/**
 * The Folio chart palette, read from the theme tokens so light and dark both follow `index.css`.
 * One flat series colour for single-series marks; gain, loss and neutral only where a mark means
 * positive, negative or neutral. No gradients: the heaviest fill is a 10% tint.
 */
const token = (name: string, alpha?: number) => (alpha === undefined ? `hsl(var(${name}))` : `hsl(var(${name}) / ${alpha})`)

export const SERIES = token("--chart-1")
export const GAIN = token("--chart-2")
export const LOSS = token("--chart-3")
export const NEUTRAL = token("--chart-4")
/** A second categorical colour, for a chart with more than one kind of thing that is not good or bad. */
export const WARM = token("--chart-5")
export const GRID = token("--border")
export const AXIS = token("--muted-foreground")
export const INK = token("--foreground")

export type Tone = "positive" | "negative" | "neutral"

const TONE_TOKEN: Record<Tone, string> = { positive: "--chart-2", negative: "--chart-3", neutral: "--chart-4" }

export const TONE_COLOR: Record<Tone, string> = { positive: GAIN, negative: LOSS, neutral: NEUTRAL }

/** A 10% wash of a tone, the most a chart fills behind a mark. */
export const toneTint = (tone: Tone, alpha = 0.1) => token(TONE_TOKEN[tone], alpha)
export const seriesTint = (alpha = 0.1) => token("--chart-1", alpha)

/** Axis labels: 12px muted text, no tick marks or axis line. */
export const AXIS_TICK = { fill: AXIS, fontSize: 12 }
export const AXIS_PROPS = { stroke: AXIS, tick: AXIS_TICK, tickLine: false, axisLine: false } as const

export const GRID_PROPS = { stroke: GRID, strokeDasharray: undefined, vertical: false } as const

/** Recharts' default tooltip box, on the solid popover surface with a 1px hairline. */
export const TOOLTIP_STYLE: CSSProperties = {
  backgroundColor: "hsl(var(--popover))",
  color: "hsl(var(--popover-foreground))",
  border: "1px solid hsl(var(--border))",
  borderRadius: 6,
  boxShadow: "none",
  fontSize: 12,
}
export const TOOLTIP_LABEL_STYLE: CSSProperties = { color: "hsl(var(--popover-foreground))", fontWeight: 500 }
export const TOOLTIP_CURSOR = { fill: "hsl(var(--muted) / 0.5)" }

/** Class for a custom tooltip box, matching `TOOLTIP_STYLE`. */
export const TOOLTIP_CLASS = "pointer-events-none rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground"
