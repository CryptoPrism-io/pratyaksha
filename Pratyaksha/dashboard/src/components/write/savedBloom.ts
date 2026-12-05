import type { Entry } from "../../lib/airtable"
import { MAX_PETALS, petalsFor, type Petal } from "../soul/bloomModel"
import { dayKey, entriesIn, periodWindow } from "../today/periodSentences"
import type { SaveOutcome } from "./saveOutcome"

/** This week's flower as it stands right after a save, and which petal is the new one. */
export interface SavedBloom {
  petals: Petal[]
  freshKey: string
}

const FRESH_KEY = "just-saved"

/**
 * The week's petals plus one for the entry just saved. The journal may or may not have refetched yet,
 * so the new entry is left out of the week and added by hand: it is never missing and never drawn twice.
 * Until the analysis arrives the new petal is neutral and of middling length.
 */
export function bloomAfterSave(entries: readonly Entry[], outcome: SaveOutcome, now: Date): SavedBloom {
  const analysis = outcome.kind === "analysed" ? outcome.analysis : undefined
  const week = entriesIn(entries, periodWindow({ kind: "week", offset: 0 }, now)).filter((e) => e.id !== analysis?.entryId)
  // petalsFor reads only these fields of an entry.
  const saved = {
    id: FRESH_KEY,
    date: dayKey(now),
    timestamp: now.toISOString(),
    sentimentAI: analysis?.sentiment ?? "",
    inferredEnergy: analysis?.energy ?? "",
  } as Entry
  const petals = [...petalsFor(week, "entry"), ...petalsFor([saved], "entry")].slice(-MAX_PETALS)
  return { petals, freshKey: FRESH_KEY }
}
