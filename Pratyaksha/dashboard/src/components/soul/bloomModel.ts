/**
 * The flower is someone's period, drawn from their entries: one petal per entry (a day or a week),
 * per writing day (a month) or per week (all time), so it never turns into a blob. A petal's colour
 * is how that time felt and its length is the energy in it. Pure functions; the drawing is Bloom.tsx.
 */
import type { Entry } from "../../lib/airtable"
import type { PeriodRef } from "../today/periodSentences"
import { toneOf, type Tone } from "../journal/model"

export interface Petal {
  key: string
  tone: Tone
  /** 0 (drained) to 1 (elevated). */
  energy: number
}

export type PetalUnit = "entry" | "day" | "week"

/** More petals than this stop reading as petals; the most recent are kept. */
export const MAX_PETALS = 34

const ENERGY: Record<string, number> = {
  "Very Low": 0.15,
  Drained: 0.15,
  Low: 0.3,
  Flat: 0.3,
  Scattered: 0.45,
  Moderate: 0.5,
  Restorative: 0.55,
  Balanced: 0.6,
  High: 0.85,
  Elevated: 1,
}
const energyOf = (entry: Entry) => ENERGY[entry.inferredEnergy] ?? 0.5

/**
 * What one petal stands for. Given the period's entries, the finest unit that still fits in one
 * flower: each entry if there are few, else each writing day, else each week. Without them, the
 * period's usual unit.
 */
export function petalUnit(kind: PeriodRef["kind"], entries?: readonly Entry[]): PetalUnit {
  if (!entries) return kind === "month" ? "day" : kind === "all" ? "week" : "entry"
  if (kind === "day" || kind === "week" || entries.length <= MAX_PETALS) return "entry"
  const days = new Set(entries.map((e) => e.date.slice(0, 10))).size
  return kind === "month" || days <= MAX_PETALS ? "day" : "week"
}

/** The Monday that starts an entry's week, as YYYY-MM-DD. */
function weekKey(date: string): string {
  const [y, m, d] = date.slice(0, 10).split("-").map(Number)
  const day = new Date(y, m - 1, d)
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7))
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`
}

function dominantTone(entries: readonly Entry[]): Tone {
  const count = { positive: 0, negative: 0, neutral: 0 }
  for (const e of entries) count[toneOf(e)]++
  if (count.positive > count.negative && count.positive >= count.neutral) return "positive"
  if (count.negative > count.positive && count.negative >= count.neutral) return "negative"
  return "neutral"
}

/** Petals for the entries of a period, oldest first. */
export function petalsFor(entries: readonly Entry[], unit: PetalUnit): Petal[] {
  const sorted = [...entries].sort((a, b) => (a.timestamp || a.date).localeCompare(b.timestamp || b.date))
  let petals: Petal[]
  if (unit === "entry") {
    petals = sorted.map((e) => ({ key: e.id, tone: toneOf(e), energy: energyOf(e) }))
  } else {
    const groups = new Map<string, Entry[]>()
    for (const e of sorted) {
      const key = unit === "day" ? e.date.slice(0, 10) : weekKey(e.date)
      groups.set(key, [...(groups.get(key) ?? []), e])
    }
    petals = [...groups].map(([key, group]) => ({
      key,
      tone: dominantTone(group),
      energy: group.reduce((sum, e) => sum + energyOf(e), 0) / group.length,
    }))
  }
  return petals.slice(-MAX_PETALS)
}

export interface ToneMix {
  positive: number
  neutral: number
  negative: number
}

/** The share of entries that felt positive, neutral and negative; even thirds when there are none. */
export function toneMix(entries: readonly Entry[]): ToneMix {
  if (entries.length === 0) return { positive: 1 / 3, neutral: 1 / 3, negative: 1 / 3 }
  const count = { positive: 0, negative: 0, neutral: 0 }
  for (const e of entries) count[toneOf(e)]++
  return { positive: count.positive / entries.length, neutral: count.neutral / entries.length, negative: count.negative / entries.length }
}

const UNIT_PHRASE: Record<PetalUnit, string> = { entry: "entry", day: "day you wrote", week: "week" }

/** What the flower shows, in words, for its caption and for people who cannot see it. */
export function describeBloom(petals: readonly Petal[], unit: PetalUnit): string {
  if (petals.length === 0) return "A closed bud. It opens when you write."
  const n = (tone: Tone) => petals.filter((p) => p.tone === tone).length
  const petalWord = petals.length === 1 ? "petal" : "petals"
  return `A flower with ${petals.length} ${petalWord}, one for each ${UNIT_PHRASE[unit]}: ${n("positive")} felt positive, ${n("neutral")} neutral, ${n("negative")} hard.`
}

export interface GardenWeek {
  /** 0 is this week, -1 last week, and so on. */
  offset: number
  label: string
  petals: Petal[]
}

/** The last `count` weeks as small flowers, oldest first. A week with no entries is a bud. */
export function gardenWeeks(entries: readonly Entry[], now: Date, count: number): GardenWeek[] {
  const thisMonday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7))
  const weeks: GardenWeek[] = []
  for (let offset = -(count - 1); offset <= 0; offset++) {
    const start = new Date(thisMonday.getFullYear(), thisMonday.getMonth(), thisMonday.getDate() + offset * 7)
    const key = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`
    const inWeek = entries.filter((e) => weekKey(e.date) === key)
    const label = offset === 0 ? "This week" : offset === -1 ? "Last week" : `${-offset} weeks ago`
    weeks.push({ offset, label, petals: petalsFor(inWeek, "entry") })
  }
  return weeks
}
