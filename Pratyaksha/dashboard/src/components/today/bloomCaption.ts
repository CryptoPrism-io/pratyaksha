import type { PetalUnit } from "../soul/bloomModel"

const PETAL_MEANS: Record<PetalUnit, string> = {
  entry: "",
  day: ": a petal for each day you wrote",
  week: ": a petal for each week",
}

/** The plain words under a period's flower, such as "This week, drawn from your 15 entries." */
export function bloomCaption(periodTitle: string, entryCount: number, unit: PetalUnit): string {
  if (entryCount === 0) return `${periodTitle}: a closed bud. It opens when you write.`
  const entries = entryCount === 1 ? "1 entry" : `${entryCount} entries`
  return `${periodTitle}, drawn from your ${entries}${PETAL_MEANS[unit]}.`
}
