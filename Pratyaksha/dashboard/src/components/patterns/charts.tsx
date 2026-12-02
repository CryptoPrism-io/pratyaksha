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
 * Every chart of the classic dashboard, so a phone shows the same set as a
 * desktop. The first two are the ones Today previews.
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
  {
    id: "modes",
    name: "Modes",
    description: "The states of mind you write from",
    howToRead: "Each slice is one state of mind. A bigger slice means more entries were written in it.",
    Chart: load(() => import("../charts/ModeDistribution"), (m) => m.ModeDistribution),
  },
  {
    id: "energy",
    name: "Energy",
    description: "The shape of your energy across entries",
    howToRead: "Each point is one energy shape. The further out it reaches, the more entries had it.",
    Chart: load(() => import("../charts/EnergyRadarGroup"), (m) => m.EnergyRadarGroup),
  },
  {
    id: "energy-mode",
    name: "Energy and mode",
    description: "Which energy goes with which state of mind",
    howToRead: "Each group is one state of mind. Its bars count the entries at each energy level.",
    Chart: load(() => import("../charts/EnergyModeGroupedBar"), (m) => m.EnergyModeGroupedBar),
  },
  {
    id: "flow",
    name: "Conflict flow",
    description: "How entry types lead to tensions and moods",
    howToRead: "Each band joins an entry type to a tension and then a mood. A thicker band means more entries.",
    Chart: load(() => import("../charts/ContradictionFlow"), (m) => m.ContradictionFlow),
  },
  {
    id: "themes",
    name: "Themes",
    description: "Topics that come up most",
    howToRead: "Each word is a topic from your entries. A bigger word came up more often.",
    Chart: load(() => import("../charts/ThemeCloud"), (m) => m.ThemeCloud),
  },
  {
    id: "vision",
    name: "Vision alignment",
    description: "How your writing lines up with your goals",
    howToRead: "The score compares what you wrote about with the goals in your life blueprint.",
    Chart: load(() => import("../insights/VisionAlignmentCard"), (m) => m.VisionAlignmentCard),
  },
  {
    id: "streak",
    name: "Streak",
    description: "How many days in a row you have written",
    howToRead: "The count is the days in a row with at least one entry.",
    Chart: load(() => import("../streak/StreakWidget"), (m) => m.StreakWidget),
  },
]
