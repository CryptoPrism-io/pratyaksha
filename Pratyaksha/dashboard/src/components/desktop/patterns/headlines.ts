import { useMemo } from "react"
import type { Entry } from "../../../lib/airtable"
import { hasBlueprintForAI, loadLifeBlueprint } from "../../../lib/lifeBlueprintStorage"
import { calculateVisionAlignment } from "../../../lib/visionAlignment"
import type { NorthStar } from "../../patterns/scores"
import type { VisionFacts } from "./readings"

/** Every card shows a headline, even when the period gives the chart nothing to count. */
export type Headline = NorthStar

const NOTHING_TO_COUNT: Headline = { value: "None", label: "nothing to count in this period" }

/** Alignment over the last 30 days, the window the vision chart itself uses. Null without goals. */
export function useVisionFacts(entries: Entry[]): VisionFacts | null {
  return useMemo(() => {
    const blueprint = loadLifeBlueprint()
    if (!hasBlueprintForAI(blueprint)) return null
    const alignment = calculateVisionAlignment(entries, blueprint)
    return { overall: alignment.overall, entriesAnalysed: alignment.totalEntriesAnalyzed }
  }, [entries])
}

/** The registry's headline number, with the vision chart's score filled in. */
export function headlineFor(chartId: string, star: NorthStar | null, vision: VisionFacts | null): Headline {
  if (chartId === "vision") {
    if (!vision) return { value: "Not set", label: "add your goals" }
    if (vision.entriesAnalysed === 0) return NOTHING_TO_COUNT
    return { value: `${vision.overall}%`, label: "in line with your goals" }
  }
  return star ?? NOTHING_TO_COUNT
}
