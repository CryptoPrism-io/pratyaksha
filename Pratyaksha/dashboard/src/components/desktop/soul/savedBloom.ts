import type { Entry } from "../../../lib/airtable"
import type { EntryAnalysis } from "../../../lib/entryResult"
import { petalsFor, type Petal } from "../../soul/bloomModel"
import { entriesIn, periodWindow } from "../../today/periodSentences"

/** This week's flower with the petal of the entry that was just saved. */
export interface SavedBloom {
  petals: Petal[]
  freshKey: string
}

const THIS_WEEK = { kind: "week", offset: 0 } as const

export function entriesThisWeek(entries: readonly Entry[], now: Date): Entry[] {
  return entriesIn(entries, periodWindow(THIS_WEEK, now))
}

/**
 * Built when the save lands, from the entries known before it, so the new petal is there at once and
 * does not jump when the journal reloads. Without an analysis yet, the petal is neutral and mid-length.
 */
export function bloomAfterSave(entriesBefore: readonly Entry[], analysis: EntryAnalysis | null, now: Date): SavedBloom {
  const freshKey = analysis?.entryId || "just-saved"
  const pad = (n: number) => String(n).padStart(2, "0")
  // petalsFor reads only these fields of an entry.
  const saved = {
    id: freshKey,
    date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    timestamp: now.toISOString(),
    sentimentAI: analysis?.sentiment ?? "",
    inferredEnergy: analysis?.energy ?? "",
  } as Entry
  const week = entriesThisWeek(entriesBefore, now).filter((e) => e.id !== freshKey)
  return { petals: petalsFor([...week, saved], "entry"), freshKey }
}
