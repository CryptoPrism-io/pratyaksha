/**
 * The Patterns page read aloud: a few sentences about a period written to the person, the meaning
 * beside each score, and the period day by day. Pure functions over entries and a clock. Every
 * sentence is counted from the entries; a part with nothing to count says nothing.
 */
import type { Entry } from "../../lib/airtable"
import { SHAPE_BENCHMARKS } from "../../lib/transforms"
import type { Tone } from "../journal/model"
import {
  dayKey,
  describePeriod,
  entriesIn,
  entryDay,
  isInProgress,
  periodName,
  periodWindow,
  previousPeriod,
  startOfWeek,
  type PeriodRef,
} from "../today/periodSentences"
import { daysCovered, type Scores } from "./scores"

export type ReadingEntry = Pick<
  Entry,
  "date" | "timestamp" | "inferredMode" | "inferredEnergy" | "energyShape" | "sentimentAI" | "themeTagsAI" | "contradiction" | "nextAction"
>

/** With one or two entries there is no pattern to read, only the entries themselves. */
export const SPARSE_BELOW = 3
/** The lead is two sentences, so three more keep the reading at five. */
const MORE_SENTENCES = 3

const WEEKDAY = new Intl.DateTimeFormat("en-US", { weekday: "long" })
const WEEKDAY_SHORT = new Intl.DateTimeFormat("en-US", { weekday: "short" })
const MONTH_DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" })
const SPOKEN_DAY = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" })

function toneOf(e: Pick<Entry, "sentimentAI">): Tone {
  const s = (e.sentimentAI ?? "").toLowerCase()
  return s.includes("positive") ? "positive" : s.includes("negative") ? "negative" : "neutral"
}

const entriesWord = (n: number) => (n === 1 ? "1 entry" : `${n} entries`)
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function tally(values: readonly string[]): { value: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1)
  return [...counts].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count)
}

const inOrder = <E extends ReadingEntry>(entries: readonly E[]) =>
  [...entries].sort((a, b) => (a.timestamp || a.date).localeCompare(b.timestamp || b.date))

/** The other states of mind in the period, and how many entries felt hard. */
function alsoThere(entries: readonly ReadingEntry[]): string | null {
  const others = tally(entries.map((e) => (e.inferredMode ?? "").trim()))
    .slice(1, 3)
    .map((m) => m.value)
  const hard = entries.filter((e) => toneOf(e) === "negative").length
  const hardPart = hard === 0 ? "" : `${entriesWord(hard)} felt hard`
  if (others.length === 0) return hardPart ? `${capitalize(hardPart)}.` : null
  const named = `${others.join(" and ")} ${others.length === 1 ? "was" : "were"} there too`
  return hardPart ? `${named}, and ${hardPart}.` : `${named}.`
}

const ENERGY_LEVEL: Record<string, number> = {
  "very low": 0.15,
  drained: 0.15,
  low: 0.3,
  flat: 0.3,
  scattered: 0.45,
  moderate: 0.5,
  restorative: 0.55,
  balanced: 0.6,
  high: 0.85,
  elevated: 1,
}
const HIGH_FROM = 0.85
const LOW_UP_TO = 0.3
/** Two days whose average energy is closer than this are not called higher and lower. */
const CLEAR_GAP = 0.2

/** Where energy ran high or low: by day for a week when one day clearly leads, else by count. */
function energyLine(entries: readonly ReadingEntry[], ref: PeriodRef): string | null {
  const known = entries
    .map((e) => ({ day: dayKey(entryDay(e.date)), level: ENERGY_LEVEL[(e.inferredEnergy ?? "").trim().toLowerCase()] }))
    .filter((e): e is { day: string; level: number } => e.level !== undefined)
  if (known.length < 2) return null

  if (ref.kind === "week") {
    const byDay = new Map<string, number[]>()
    for (const e of known) byDay.set(e.day, [...(byDay.get(e.day) ?? []), e.level])
    const days = [...byDay].map(([day, levels]) => ({ day, level: levels.reduce((a, b) => a + b, 0) / levels.length }))
    const top = Math.max(...days.map((d) => d.level))
    const bottom = Math.min(...days.map((d) => d.level))
    const highest = days.filter((d) => d.level === top)
    const lowest = days.filter((d) => d.level === bottom)
    if (top - bottom >= CLEAR_GAP && highest.length === 1 && lowest.length === 1) {
      const name = (key: string) => WEEKDAY.format(entryDay(key))
      return `Your energy was highest on ${name(highest[0].day)} and lowest on ${name(lowest[0].day)}.`
    }
  }

  const high = known.filter((e) => e.level >= HIGH_FROM).length
  const low = known.filter((e) => e.level <= LOW_UP_TO).length
  if (high > 0 && low > 0) return `Your energy ran high in ${entriesWord(high)} and low in ${low}.`
  if (high > 0) return `Your energy ran high in ${high} of ${known.length} entries.`
  if (low > 0) return `Your energy ran low in ${low} of ${known.length} entries.`
  return "Your energy stayed in the middle, neither high nor low."
}

/** The tension named most, or else the theme returned to most. Once is not a pattern. */
function returnedTo(entries: readonly ReadingEntry[]): string | null {
  const tension = tally(entries.map((e) => (e.contradiction ?? "").trim()))[0]
  if (tension && tension.count >= 2) return `The tension you named most was "${tension.value}", in ${tension.count} entries.`
  const theme = tally(entries.flatMap((e) => e.themeTagsAI ?? []).map((t) => t.trim().toLowerCase()))[0]
  if (theme && theme.count >= 2) return `The theme you came back to most was "${theme.value}", in ${theme.count} entries.`
  return null
}

/** How many of the period's days have an entry. Null for a single day, or a period one day old. */
export function daysWrittenLine(entries: readonly ReadingEntry[], ref: PeriodRef, now: Date): string | null {
  if (entries.length === 0 || ref.kind === "day") return null
  const written = new Set(entries.map((e) => dayKey(entryDay(e.date)))).size
  const covered = daysCovered(entries, periodWindow(ref, now), now)
  if (covered <= 1) return null
  if (ref.kind === "all") {
    return written === covered
      ? `You wrote on each of the ${covered} days since your first entry.`
      : `You wrote on ${written} of the ${covered} days since your first entry.`
  }
  const soFar = isInProgress(ref) ? " so far" : ""
  return written === covered ? `You wrote on each of the ${covered} days${soFar}.` : `You wrote on ${written} of ${covered} days${soFar}.`
}

/** The entry count against the period before. A running period that is behind says nothing: it is not over. */
function againstBefore(all: readonly ReadingEntry[], count: number, ref: PeriodRef, now: Date): string | null {
  const prevRef = previousPeriod(ref)
  if (!prevRef) return null
  const before = entriesIn(all, periodWindow(prevRef, now)).length
  if (before === 0 || before === count) return null
  const then = periodName(prevRef, now).inline
  if (isInProgress(ref)) return count > before ? `You have already written more than ${then} (${before}).` : null
  return count > before ? `That is ${count - before} more than ${then}.` : `That is ${before - count} fewer than ${then}.`
}

function whatWillAppear(ref: PeriodRef): string {
  if (ref.kind !== "all" && !isInProgress(ref)) return `A ${ref.kind} with nothing written stays a bud.`
  const felt = ref.kind === "all" ? "your days felt" : `the ${ref.kind} felt`
  return `When you write, a flower opens here, one petal for each entry, with a few lines on how ${felt}.`
}

export interface PeriodReading {
  /** Empty: nothing written. Sparse: one or two entries, too few to read a pattern from. */
  state: "empty" | "sparse" | "full"
  /** The period's one-line summary (`describePeriod`), which the rest builds on. */
  lead: string
  /** What the lead does not say, most telling first. */
  more: string[]
}

/** A reading of one period, written to the person whose entries they are. */
export function periodReading(all: readonly ReadingEntry[], ref: PeriodRef, now: Date): PeriodReading {
  const lead = describePeriod(all, ref, now)
  const entries = entriesIn(all, periodWindow(ref, now))
  if (entries.length === 0) return { state: "empty", lead, more: [whatWillAppear(ref)] }
  if (entries.length < SPARSE_BELOW) {
    const more =
      entries.length === 1
        ? "One entry is a beginning. A few more and this page can show how your days differ."
        : "Two entries are too few to call anything a pattern. A few more and this page will have more to say."
    return { state: "sparse", lead, more: [more] }
  }
  const more = [
    alsoThere(entries),
    energyLine(entries, ref),
    returnedTo(entries),
    daysWrittenLine(entries, ref, now),
    againstBefore(all, entries.length, ref, now),
  ].filter((s): s is string => s !== null)
  return { state: "full", lead, more: more.slice(0, MORE_SENTENCES) }
}

/** A score part moves "through the week" only when its two halves differ by this many points. */
const MOVED_BY = 15
/** Fewer entries than this cannot be split into an earlier and a later half worth comparing. */
const TREND_FROM = 4

function moodPoints(entries: readonly ReadingEntry[]): number {
  const points = entries.reduce((sum, e) => sum + (toneOf(e) === "positive" ? 1 : toneOf(e) === "negative" ? 0 : 0.5), 0)
  return (points / entries.length) * 100
}

function moodFinding(entries: readonly ReadingEntry[], ref: PeriodRef): string {
  if (entries.length === 1) return `Your one entry felt ${toneOf(entries[0]) === "negative" ? "hard" : toneOf(entries[0])}.`
  const positive = entries.filter((e) => toneOf(e) === "positive").length
  if (entries.length < TREND_FROM) return `${positive} of ${entries.length} entries felt positive.`
  const sorted = inOrder(entries)
  const half = Math.floor(sorted.length / 2)
  const moved = moodPoints(sorted.slice(-half)) - moodPoints(sorted.slice(0, half))
  const span = ref.kind === "all" ? "over time" : `through the ${ref.kind}${isInProgress(ref) ? " so far" : ""}`
  if (moved >= MOVED_BY) return `Your mood rose ${span}.`
  if (moved <= -MOVED_BY) return `Your mood dipped ${span}.`
  return `Your mood held steady ${span}.`
}

function energyFinding(entries: readonly ReadingEntry[]): string | null {
  const known = entries.map((e) => SHAPE_BENCHMARKS[(e.energyShape ?? "").trim()]).filter(Boolean)
  if (known.length === 0) return null
  const good = known.filter((b) => b.category !== "challenge").length
  if (known.length === 1) return good === 1 ? "Your one entry had growing or steady energy." : "Your one entry had strained energy."
  return `${good} of ${known.length} entries had growing or steady energy.`
}

export type ScoreFindings = Record<Exclude<keyof Scores, "overall">, string | null>

/** What each part of the score means for this period, in a sentence. Null where there is nothing to say. */
export function scoreFindings(entries: readonly ReadingEntry[], ref: PeriodRef, now: Date): ScoreFindings {
  if (entries.length === 0) return { mood: null, energy: null, consistency: null }
  return {
    mood: moodFinding(entries, ref),
    energy: energyFinding(entries),
    consistency: daysWrittenLine(entries, ref, now) ?? `You wrote ${entriesWord(entries.length)} ${periodName(ref, now).inline}.`,
  }
}

export interface DayColumn {
  /** The day, or the Monday of the week, as YYYY-MM-DD. */
  key: string
  /** Spoken name, such as "Monday, December 1" or "Week of Dec 1". */
  name: string
  /** A short label under the column; empty where the axis skips one. */
  tick: string
  /** How each entry felt, in the order written. */
  tones: Tone[]
  /** Days after today are still to come. */
  future: boolean
}

export interface DayPicture {
  /** What one column stands for. */
  unit: "day" | "week"
  columns: DayColumn[]
  /** The most entries in any column. */
  most: number
  /** Said under the drawing. */
  caption: string
  /** Said to people who cannot see it. */
  label: string
}

/** More single days than this are drawn as weeks, and more weeks than this are cut to the latest. */
const MAX_DAY_COLUMNS = 35
const MAX_WEEK_COLUMNS = 26

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

function dayTick(kind: PeriodRef["kind"], day: Date, index: number): string {
  if (kind === "week") return WEEKDAY_SHORT.format(day)
  if (kind === "month") return (day.getDate() - 1) % 7 === 0 ? String(day.getDate()) : ""
  return index % 7 === 0 ? MONTH_DAY.format(day) : ""
}

/**
 * The period as one column per day (per week when all time is long): how many entries and how each
 * felt. Null for a single day, where the flower already shows every entry.
 */
export function dayPicture(entries: readonly ReadingEntry[], ref: PeriodRef, now: Date): DayPicture | null {
  if (ref.kind === "day" || entries.length === 0) return null
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const window = periodWindow(ref, now)
  const sorted = inOrder(entries)
  const first = window ? window.start : sorted.map((e) => entryDay(e.date)).reduce((a, b) => (b < a ? b : a))
  const last = window ? new Date(window.end.getFullYear(), window.end.getMonth(), window.end.getDate()) : today
  const dayCount = Math.round((last.getTime() - first.getTime()) / 86_400_000) + 1
  const unit: DayPicture["unit"] = dayCount > MAX_DAY_COLUMNS ? "week" : "day"

  const tonesBy = new Map<string, Tone[]>()
  for (const e of sorted) {
    const day = entryDay(e.date)
    const key = dayKey(unit === "day" ? day : startOfWeek(day))
    tonesBy.set(key, [...(tonesBy.get(key) ?? []), toneOf(e)])
  }

  let columns: DayColumn[]
  if (unit === "day") {
    columns = Array.from({ length: dayCount }, (_, i) => {
      const day = addDays(first, i)
      const key = dayKey(day)
      return { key, name: SPOKEN_DAY.format(day), tick: dayTick(ref.kind, day, i), tones: tonesBy.get(key) ?? [], future: day > today }
    })
  } else {
    const weeks: Date[] = []
    for (let monday = startOfWeek(first); monday <= last; monday = addDays(monday, 7)) weeks.push(monday)
    columns = weeks.slice(-MAX_WEEK_COLUMNS).map((monday, i) => ({
      key: dayKey(monday),
      name: `Week of ${MONTH_DAY.format(monday)}`,
      tick: i % 4 === 0 ? MONTH_DAY.format(monday) : "",
      tones: tonesBy.get(dayKey(monday)) ?? [],
      future: false,
    }))
  }

  const most = Math.max(...columns.map((c) => c.tones.length))
  const cut = columns.reduce((n, c) => n + c.tones.length, 0) < entries.length
  const each = unit === "day" ? "Each column is a day" : cut ? `Each column is a week, the last ${columns.length} shown` : "Each column is a week"
  const caption = `${each}. Taller means more entries, and the colour is how they felt.`

  const past = columns.filter((c) => !c.future)
  const written = past.filter((c) => c.tones.length > 0).length
  const fullest = columns.find((c) => c.tones.length === most)!
  const said = (c: DayColumn) => (c.future ? "still to come" : c.tones.length === 0 ? "no entry" : entriesWord(c.tones.length))
  const label =
    ref.kind === "week"
      ? `${columns.map((c) => `${c.name.split(",")[0]}: ${said(c)}`).join(". ")}.`
      : `${past.length} ${unit}s, ${written} with entries. The most was ${entriesWord(most)}, ${unit === "day" ? `on ${fullest.name}` : `in the ${fullest.name.toLowerCase()}`}.`
  return { unit, columns, most, caption, label }
}
