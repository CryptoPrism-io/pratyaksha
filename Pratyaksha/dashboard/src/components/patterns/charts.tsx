import { lazy, type ComponentType, type LazyExoticComponent } from "react"

/** A chart the thumb UI can open full-screen. Every one reads the shared date filter itself. */
export interface ChartDef {
  id: string
  name: string
  description: string
  Chart: LazyExoticComponent<ComponentType>
}

function load<M>(importer: () => Promise<M>, pick: (m: M) => ComponentType) {
  return lazy(() => importer().then((m) => ({ default: pick(m) })))
}

export const CHARTS: ChartDef[] = [
  {
    id: "mood",
    name: "Mood over time",
    description: "How positive or negative each entry felt",
    Chart: load(() => import("../charts/EmotionalTimeline"), (m) => m.EmotionalTimeline),
  },
  {
    id: "energy",
    name: "Energy",
    description: "Growth, stability and challenge in your energy",
    Chart: load(() => import("../charts/EnergyRadarGroup"), (m) => m.EnergyRadarGroup),
  },
  {
    id: "modes",
    name: "Modes",
    description: "Which states of mind you wrote from",
    Chart: load(() => import("../charts/ModeDistribution"), (m) => m.ModeDistribution),
  },
  {
    id: "conflicts",
    name: "Conflicts",
    description: "Inner tensions that keep coming back",
    Chart: load(() => import("../charts/ContradictionTracker"), (m) => m.ContradictionTracker),
  },
  {
    id: "themes",
    name: "Themes",
    description: "Topics you write about most",
    Chart: load(() => import("../charts/ThemeCloud"), (m) => m.ThemeCloud),
  },
  {
    id: "rhythm",
    name: "Daily rhythm",
    description: "What time of day you write",
    Chart: load(() => import("../charts/DailyRhythm"), (m) => m.DailyRhythm),
  },
  {
    id: "energy-mode",
    name: "Energy and mode",
    description: "How energy and state of mind go together",
    Chart: load(() => import("../charts/EnergyModeResponsive"), (m) => m.EnergyModeResponsive),
  },
  {
    id: "flow",
    name: "Conflict flow",
    description: "From entry type, through conflict, to mode",
    Chart: load(() => import("../charts/ContradictionFlow"), (m) => m.ContradictionFlow),
  },
  {
    id: "vision",
    name: "Vision alignment",
    description: "How your days line up with what you want",
    Chart: load(() => import("../insights/VisionAlignmentCard"), (m) => m.VisionAlignmentCard),
  },
]
