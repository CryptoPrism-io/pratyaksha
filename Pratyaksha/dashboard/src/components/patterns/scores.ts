/**
 * Numbers for a stretch of journal entries: one score out of 100, the three
 * parts it is the average of, and one headline number per chart. Pure
 * functions over entries and a clock, so two periods compare number to number.
 */
import type { Entry } from "../../lib/airtable"
import { SHAPE_BENCHMARKS } from "../../lib/transforms"
import { dayKey, entryDay, type DateWindow } from "../today/periodSentences"

export type ScoreEntry = Pick<
  Entry,
  "date" | "sentimentAI" | "energyShape" | "inferredEnergy" | "inferredMode" | "contradiction" | "themeTagsAI"
>

/** Each part is 0 to 100, or null when the period has nothing to measure it with. */
export interface Scores {
  /** The average of the parts that could be measured. */
  overall: number | null
  /** Positive entries count in full, neutral ones count half. */
  mood: number | null
  /** Share of entries whose energy shape is a growth or steady one. */
  energy: number | null
  /** Share of the period's days that have at least one entry. */
  consistency: number | null
}

export const SCORE_PARTS: { key: Exclude<keyof Scores, "overall">; label: string; meaning: string }[] = [
  { key: "mood", label: "Mood", meaning: "How positive your entries felt" },
  { key: "energy", label: "Energy", meaning: "Entries with growing or steady energy" },
  { key: "consistency", label: "Consistency", meaning: "Days you wrote on" },
]

const DAY_MS = 86_400_000
const percent = (part: number, whole: number) => Math.round((part / whole) * 100)
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

function moodScore(entries: readonly ScoreEntry[]): number | null {
  if (entries.length === 0) return null
  let points = 0
  for (const e of entries) {
    const s = e.sentimentAI.toLowerCase()
    points += s.includes("positive") ? 1 : s.includes("negative") ? 0 : 0.5
  }
  return percent(points, entries.length)
}

function energyScore(entries: readonly ScoreEntry[]): number | null {
  const known = entries.map((e) => SHAPE_BENCHMARKS[e.energyShape.trim()]).filter(Boolean)
  if (known.length === 0) return null
  return percent(known.filter((b) => b.category !== "challenge").length, known.length)
}

/** Days in the window up to today. All time runs from the first entry. */
export function daysCovered(entries: readonly ScoreEntry[], window: DateWindow | null, now: Date): number {
  const today = startOfDay(now)
  const start = window ? startOfDay(window.start) : entries.reduce((min, e) => (entryDay(e.date) < min ? entryDay(e.date) : min), today)
  const end = window && startOfDay(window.end) < today ? startOfDay(window.end) : today
  return Math.max(1, Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1)
}

function consistencyScore(entries: readonly ScoreEntry[], window: DateWindow | null, now: Date): number | null {
  if (entries.length === 0) return null
  const written = new Set(entries.map((e) => dayKey(entryDay(e.date)))).size
  return Math.min(100, percent(written, daysCovered(entries, window, now)))
}

/** `entries` are the ones already inside `window`; `window` is null for all time. */
export function periodScores(entries: readonly ScoreEntry[], window: DateWindow | null, now: Date): Scores {
  const mood = moodScore(entries)
  const energy = energyScore(entries)
  const consistency = consistencyScore(entries, window, now)
  const parts = [mood, energy, consistency].filter((p): p is number => p !== null)
  return {
    overall: parts.length === 0 ? null : Math.round(parts.reduce((a, b) => a + b, 0) / parts.length),
    mood,
    energy,
    consistency,
  }
}

/** Days in a row with an entry, counting back from today, or from yesterday when today has none yet. */
export function currentStreak(entries: readonly Pick<Entry, "date">[], now: Date): number {
  const days = new Set(entries.map((e) => dayKey(entryDay(e.date))))
  const cursor = startOfDay(now)
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1)
  let streak = 0
  while (days.has(dayKey(cursor))) {
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

/** A chart's one headline number and the few words that say what it counts. */
export interface NorthStar {
  value: string
  label: string
}

const HIGH_ENERGY = new Set(["elevated", "high"])

function topShare(values: readonly string[]): { value: string; share: number } | null {
  const counts = new Map<string, number>()
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1)
  let best: [string, number] | null = null
  for (const pair of counts) if (!best || pair[1] > best[1]) best = pair
  return best ? { value: best[0], share: percent(best[1], values.length) } : null
}

const themesOf = (entries: readonly ScoreEntry[]) =>
  new Set(entries.flatMap((e) => e.themeTagsAI ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean))

/**
 * The headline number for each chart id in `charts.tsx`. `inPeriod` is what the
 * chart draws; `all` is every entry, which the streak needs. Null when the
 * period has nothing to count.
 */
export function northStar(
  chartId: string,
  inPeriod: readonly ScoreEntry[],
  all: readonly Pick<Entry, "date">[],
  window: DateWindow | null,
  now: Date,
): NorthStar | null {
  if (chartId === "streak") {
    const days = currentStreak(all, now)
    return { value: String(days), label: days === 1 ? "day in a row" : "days in a row" }
  }
  const count = inPeriod.length
  if (count === 0) return null
  switch (chartId) {
    case "mood": {
      const positive = inPeriod.filter((e) => e.sentimentAI.toLowerCase().includes("positive")).length
      return { value: `${percent(positive, count)}%`, label: "positive" }
    }
    case "conflicts": {
      const named = inPeriod.filter((e) => e.contradiction.trim()).length
      return { value: `${percent(named, count)}%`, label: "named a tension" }
    }
    case "rhythm": {
      const score = consistencyScore(inPeriod, window, now)
      return score === null ? null : { value: `${score}%`, label: "of days written" }
    }
    case "modes": {
      const top = topShare(inPeriod.map((e) => e.inferredMode.trim()).filter(Boolean))
      return top && { value: `${top.share}%`, label: top.value.toLowerCase() }
    }
    case "energy": {
      const score = energyScore(inPeriod)
      return score === null ? null : { value: `${score}%`, label: "growing or steady" }
    }
    case "energy-mode": {
      const known = inPeriod.map((e) => e.inferredEnergy.trim().toLowerCase()).filter(Boolean)
      if (known.length === 0) return null
      return { value: `${percent(known.filter((l) => HIGH_ENERGY.has(l)).length, known.length)}%`, label: "high energy" }
    }
    case "flow": {
      const tensions = new Set(inPeriod.map((e) => e.contradiction.trim()).filter(Boolean)).size
      return { value: String(tensions), label: tensions === 1 ? "tension" : "tensions" }
    }
    case "themes": {
      const themes = themesOf(inPeriod).size
      return { value: String(themes), label: themes === 1 ? "theme" : "themes" }
    }
    default:
      return null
  }
}
