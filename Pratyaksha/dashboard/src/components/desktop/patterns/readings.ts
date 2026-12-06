/**
 * One plain sentence per chart, saying what it shows for the period. Pure functions over
 * the same entries the headline numbers in `patterns/scores.ts` count, so number and words agree.
 */
import type { Entry } from "../../../lib/airtable"
import { currentStreak } from "../../patterns/scores"
import { dayKey, entryDay } from "../../today/periodSentences"

export type ReadingEntry = Pick<
  Entry,
  "date" | "type" | "sentimentAI" | "contradiction" | "inferredMode" | "energyShape" | "inferredEnergy" | "themeTagsAI"
>

/** How the writing lines up with the person's goals; null when no goals are set. */
export interface VisionFacts {
  overall: number
  entriesAnalysed: number
}

export interface ReadingInput {
  /** Entries inside the period the charts draw. */
  inPeriod: readonly ReadingEntry[]
  /** Every entry, which the streak needs. */
  all: readonly Pick<Entry, "date">[]
  vision: VisionFacts | null
  now: Date
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

function tally(values: readonly string[]): { value: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1)
  return [...counts].map(([value, n]) => ({ value, count: n })).sort((a, b) => b.count - a.count)
}

const clean = (values: readonly string[]) => values.map((v) => v.trim()).filter(Boolean)

function sentimentOf(e: ReadingEntry): "positive" | "negative" | "neutral" {
  const s = e.sentimentAI.toLowerCase()
  return s.includes("positive") ? "positive" : s.includes("negative") ? "negative" : "neutral"
}

function moodReading(entries: readonly ReadingEntry[]): string {
  const positive = entries.filter((e) => sentimentOf(e) === "positive").length
  const negative = entries.filter((e) => sentimentOf(e) === "negative").length
  if (entries.length === 1) return `Your one entry felt ${sentimentOf(entries[0]) === "negative" ? "hard" : sentimentOf(entries[0])}.`
  return `${positive} of ${entries.length} entries felt positive and ${negative} felt hard.`
}

function conflictsReading(entries: readonly ReadingEntry[]): string {
  const tensions = tally(clean(entries.map((e) => e.contradiction)))
  if (tensions.length === 0) return "None of these entries named an inner tension."
  const top = tensions[0]
  if (top.count === 1) return `${count(tensions.length, "tension was", "tensions were")} named, none more than once.`
  return `"${top.value}" came up most, in ${top.count} entries.`
}

function rhythmReading(entries: readonly ReadingEntry[]): string {
  const days = tally(entries.map((e) => WEEKDAYS[entryDay(e.date).getDay()]))
  if (days.length === 1) return `Every entry here was written on a ${days[0].value}.`
  return `You wrote most on ${days[0].value}s: ${days[0].count} of ${entries.length} entries.`
}

function modesReading(entries: readonly ReadingEntry[]): string {
  const modes = tally(clean(entries.map((e) => e.inferredMode)))
  if (modes.length === 0) return "These entries have no state of mind recorded yet."
  if (modes.length === 1) return `Every entry was written from a ${modes[0].value.toLowerCase()} state of mind.`
  return `${modes[0].value} led, in ${count(modes[0].count, "entry", "entries")}, out of ${modes.length} states of mind.`
}

function energyReading(entries: readonly ReadingEntry[]): string {
  const shapes = tally(clean(entries.map((e) => e.energyShape)))
  if (shapes.length === 0) return "These entries have no energy shape recorded yet."
  return `${shapes[0].value} was the most common energy shape, in ${shapes[0].count} of ${entries.length} entries.`
}

function energyModeReading(entries: readonly ReadingEntry[]): string {
  const levels = tally(clean(entries.map((e) => e.inferredEnergy.toLowerCase())))
  if (levels.length === 0) return "These entries have no energy level recorded yet."
  const high = entries.filter((e) => ["elevated", "high"].includes(e.inferredEnergy.trim().toLowerCase())).length
  return `Energy was most often ${levels[0].value}; ${high} of ${entries.length} entries ran high.`
}

function flowReading(entries: readonly ReadingEntry[]): string {
  const withTension = entries.filter((e) => e.contradiction.trim())
  if (withTension.length === 0) return "No entry named a tension, so there is nothing to trace yet."
  const types = new Set(clean(withTension.map((e) => e.type))).size
  const tensions = new Set(clean(withTension.map((e) => e.contradiction))).size
  return `${count(types, "kind of entry leads", "kinds of entry lead")} to ${count(tensions, "tension", "different tensions")}.`
}

function themesReading(entries: readonly ReadingEntry[]): string {
  const themes = tally(clean(entries.flatMap((e) => e.themeTagsAI ?? []).map((t) => t.toLowerCase())))
  if (themes.length === 0) return "These entries have no themes recorded yet."
  if (themes[0].count === 1) return `${count(themes.length, "theme", "themes")}, none more than once.`
  return `"${themes[0].value}" came up most, in ${themes[0].count} entries.`
}

function visionReading(vision: VisionFacts | null): string {
  if (!vision) return "Add your goals in Life Blueprint to see how your writing lines up with them."
  if (vision.entriesAnalysed === 0) return "No entries in the last 30 days to compare with your goals."
  return `Over the last 30 days, ${vision.overall}% of your writing lined up with your goals.`
}

function streakReading(all: readonly Pick<Entry, "date">[], now: Date): string {
  const days = currentStreak(all, now)
  if (days === 0) return "No entry today or yesterday. Write today to start a new streak."
  const wroteToday = all.some((e) => dayKey(entryDay(e.date)) === dayKey(now))
  return wroteToday
    ? `You have written on each of the last ${count(days, "day", "days")}, today included.`
    : `You wrote on each of the ${count(days, "day", "days")} up to yesterday. Write today to keep it going.`
}

/** The sentence under a chart's headline number. Vision and streak look past the period by design. */
export function chartReading(chartId: string, input: ReadingInput): string {
  if (chartId === "vision") return visionReading(input.vision)
  if (chartId === "streak") return streakReading(input.all, input.now)
  const entries = input.inPeriod
  if (entries.length === 0) return "No entries in this period."
  switch (chartId) {
    case "mood":
      return moodReading(entries)
    case "conflicts":
      return conflictsReading(entries)
    case "rhythm":
      return rhythmReading(entries)
    case "modes":
      return modesReading(entries)
    case "energy":
      return energyReading(entries)
    case "energy-mode":
      return energyModeReading(entries)
    case "flow":
      return flowReading(entries)
    case "themes":
      return themesReading(entries)
    default:
      return ""
  }
}
