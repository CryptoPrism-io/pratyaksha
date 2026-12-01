import { lazy, type ComponentType, type LazyExoticComponent } from "react"

/** A chart the thumb UI can open full-screen. Every one reads the shared date filter itself. */
export interface ChartDef {
  id: string
  name: string
  description: string
  /** One sentence on how to read it, shown above the chart. */
  howToRead: string
  Chart: LazyExoticComponent<ComponentType>
}

function load<M>(importer: () => Promise<M>, pick: (m: M) => ComponentType) {
  return lazy(() => importer().then((m) => ({ default: pick(m) })))
}

/**
 * Only charts that read correctly at 390px wide. Energy, Modes, Energy and mode,
 * Conflict flow, Themes and Vision alignment were built for desktop and stay
 * out until they are redrawn for a phone.
 */
export const CHARTS: ChartDef[] = [
  {
    id: "mood",
    name: "Mood over time",
    description: "How positive or negative each entry felt",
    howToRead: "Each dot is one entry: high when it felt positive, low when it felt negative.",
    Chart: load(() => import("../charts/EmotionalTimeline"), (m) => m.EmotionalTimeline),
  },
  {
    id: "conflicts",
    name: "Conflicts",
    description: "Inner tensions that keep coming back",
    howToRead: "Each bar counts the entries that named that tension. The longest came up most.",
    Chart: load(() => import("../charts/ContradictionTracker"), (m) => m.ContradictionTracker),
  },
  {
    id: "rhythm",
    name: "Writing days",
    description: "Which days of the week you write",
    howToRead: "Each bar counts your entries on that day of the week.",
    Chart: load(() => import("../charts/DailyRhythm"), (m) => m.DailyRhythm),
  },
]
