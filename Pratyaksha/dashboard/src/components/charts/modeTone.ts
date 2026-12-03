import { useCallback, useMemo } from "react"
import { useAnalysedEntries } from "../../hooks/useEntries"
import type { Entry } from "../../lib/airtable"
import { toneOf, type Tone } from "../journal/model"

/** Brand meaning: teal is positive, rose is negative, amber is neutral. */
export const TONE_COLOR: Record<Tone, string> = {
  positive: "hsl(166, 76%, 40%)",
  negative: "hsl(350, 80%, 60%)",
  neutral: "hsl(38, 92%, 50%)",
}

const TIE_ORDER: Tone[] = ["neutral", "positive", "negative"]

/**
 * The tone of each mode is the tone most of its entries were written in (the journal's own
 * `toneOf`), so a mode is coloured by what it felt like, not by its place in a list. Ties read neutral.
 */
export function modeTones(entries: readonly Entry[]): Map<string, Tone> {
  const counts = new Map<string, Record<Tone, number>>()
  for (const entry of entries) {
    const mode = entry.inferredMode
    if (!mode) continue
    const c = counts.get(mode) ?? { positive: 0, negative: 0, neutral: 0 }
    c[toneOf(entry)] += 1
    counts.set(mode, c)
  }
  const tones = new Map<string, Tone>()
  for (const [mode, c] of counts) {
    const top = Math.max(c.positive, c.negative, c.neutral)
    const leaders = TIE_ORDER.filter((t) => c[t] === top)
    tones.set(mode, leaders.length === 1 ? leaders[0] : "neutral")
  }
  return tones
}

/** Colour for a mode, from the same entries the modes chart counts. */
export function useModeColor(): (mode: string) => string {
  const { data: entries } = useAnalysedEntries()
  const tones = useMemo(() => modeTones(entries ?? []), [entries])
  return useCallback((mode: string) => TONE_COLOR[tones.get(mode) ?? "neutral"], [tones])
}
