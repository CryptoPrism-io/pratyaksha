/**
 * Plain-language sentences about a stretch of journal entries. Pure functions
 * over entries and a clock, with no network and no React, so Today, Patterns
 * and anything else speak in one voice and the wording is easy to test.
 */
import type { Entry } from "../../lib/airtable"
import type { Scores } from "../patterns/scores"

/** The fields the sentences read. Any full `Entry` satisfies it. */
export type JournalEntry = Pick<
  Entry,
  "date" | "inferredMode" | "sentimentAI" | "themeTagsAI" | "contradiction" | "nextAction"
>

export type Granularity = "day" | "week" | "month"

/** A stretch of time: a day, week or month counted back from now, or everything. */
export type PeriodRef = { kind: Granularity; offset: number } | { kind: "all" }

export interface DateWindow {
  start: Date
  end: Date
}

/** How a period is named: at the start of a sentence, after "vs", and inside a sentence. */
export interface PeriodName {
  title: string
  short: string
  inline: string
}

const MONTH_LONG = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" })
const MONTH_DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" })
const WEEKDAY_DATE = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric" })

/** Entry dates are calendar days ("2026-01-08"); read them in local time, not UTC. */
export function entryDay(date: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  return d
}

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

export function startOfWeek(d: Date): Date {
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  s.setDate(s.getDate() - ((s.getDay() + 6) % 7))
  return s
}

/** The calendar window a period covers, or null for all time. */
export function periodWindow(ref: PeriodRef, now: Date): DateWindow | null {
  if (ref.kind === "all") return null
  let start: Date
  let end: Date
  if (ref.kind === "day") {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ref.offset)
    end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1)
  } else if (ref.kind === "week") {
    start = startOfWeek(now)
    start.setDate(start.getDate() + 7 * ref.offset)
    end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7)
  } else {
    start = new Date(now.getFullYear(), now.getMonth() + ref.offset, 1)
    end = new Date(now.getFullYear(), now.getMonth() + ref.offset + 1, 1)
  }
  return { start, end: new Date(end.getTime() - 1) }
}

/** The current day, week or month is still running, so its counts are not final. */
export function isInProgress(ref: PeriodRef): boolean {
  return ref.kind !== "all" && ref.offset === 0
}

export function previousPeriod(ref: PeriodRef): PeriodRef | null {
  return ref.kind === "all" ? null : { kind: ref.kind, offset: ref.offset - 1 }
}

export function periodName(ref: PeriodRef, now: Date): PeriodName {
  if (ref.kind === "all") return { title: "All time", short: "all time", inline: "across all your entries" }
  const start = periodWindow(ref, now)!.start
  const relative = { day: ["today", "yesterday"], week: ["this week", "last week"], month: ["this month", "last month"] }[ref.kind]
  if (ref.offset === 0 || ref.offset === -1) {
    const short = relative[-ref.offset]
    return { title: capitalize(short), short, inline: short }
  }
  if (ref.kind === "day") {
    const label = WEEKDAY_DATE.format(start)
    return { title: label, short: label, inline: `on ${label}` }
  }
  if (ref.kind === "week") {
    const label = MONTH_DAY.format(start)
    return { title: `Week of ${label}`, short: `week of ${label}`, inline: `in the week of ${label}` }
  }
  const label = MONTH_LONG.format(start)
  return { title: label, short: label, inline: `in ${label}` }
}

/** The offset of the period that holds `day`, counted back from `now`. */
export function offsetOf(kind: Granularity, day: Date, now: Date): number {
  if (kind === "day") {
    const a = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    const b = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime()
    return Math.round((b - a) / 86_400_000)
  }
  if (kind === "week") {
    return Math.round((startOfWeek(day).getTime() - startOfWeek(now).getTime()) / (7 * 86_400_000))
  }
  return (day.getFullYear() - now.getFullYear()) * 12 + (day.getMonth() - now.getMonth())
}

export function entriesIn<E extends JournalEntry>(entries: readonly E[], window: DateWindow | null): E[] {
  if (!window) return [...entries]
  return entries.filter((e) => {
    const d = entryDay(e.date)
    return d >= window.start && d <= window.end
  })
}

type Sentiment = "positive" | "negative" | "neutral"

function sentimentOf(e: JournalEntry): Sentiment {
  const s = e.sentimentAI.toLowerCase()
  if (s.includes("positive")) return "positive"
  if (s.includes("negative")) return "negative"
  return "neutral"
}

function topOf(values: readonly string[]): { value: string; count: number } | null {
  const counts = new Map<string, number>()
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1)
  let best: { value: string; count: number } | null = null
  for (const [value, count] of counts) if (!best || count > best.count) best = { value, count }
  return best
}

/** What a stretch of entries adds up to. Shares are null when there is nothing to divide. */
export interface PeriodFacts {
  count: number
  topMood: string | null
  positivePercent: number | null
  topContradiction: { value: string; count: number } | null
  topTheme: { value: string; count: number } | null
  themes: Set<string>
}

export function periodFacts(entries: readonly JournalEntry[]): PeriodFacts {
  const count = entries.length
  const positive = entries.filter((e) => sentimentOf(e) === "positive").length
  const themes = entries.flatMap((e) => e.themeTagsAI ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean)
  return {
    count,
    topMood: topOf(entries.map((e) => e.inferredMode.trim()))?.value ?? null,
    positivePercent: count === 0 ? null : Math.round((positive / count) * 100),
    topContradiction: topOf(entries.map((e) => e.contradiction.trim())),
    topTheme: topOf(themes),
    themes: new Set(themes),
  }
}

function plural(n: number, one: string, many: string): string {
  return `${n === 1 ? "one" : n} ${n === 1 ? one : many}`
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/**
 * One sentence about a period: the most common mood, the share of positive
 * entries, and which way that share moved against the previous period when
 * the previous period has entries.
 */
export function describePeriod(all: readonly JournalEntry[], ref: PeriodRef, now: Date): string {
  const name = periodName(ref, now)
  const cur = periodFacts(entriesIn(all, periodWindow(ref, now)))
  const prevRef = previousPeriod(ref)
  const prev = prevRef ? periodFacts(entriesIn(all, periodWindow(prevRef, now))) : null
  const prevName = prevRef ? periodName(prevRef, now) : null

  if (cur.count === 0) {
    if (ref.kind === "all") return "No entries yet."
    return ref.offset === 0 ? `No entries ${name.inline} yet.` : `No entries ${name.inline}.`
  }

  const entries = plural(cur.count, "entry", "entries")
  const when = isInProgress(ref) ? `So far ${name.inline}` : capitalize(name.inline)
  const opening =
    ref.kind === "all"
      ? `All time: ${entries}${cur.topMood ? `, mostly ${cur.topMood}` : ""}.`
      : `${when} you wrote ${entries}${
          cur.topMood ? (cur.count === 1 ? ` and it read as ${cur.topMood}` : ` and felt mostly ${cur.topMood}`) : ""
        }.`

  const pct = cur.positivePercent!
  let share = cur.count === 1 ? (pct === 100 ? "It was positive." : "It was not positive.") : `${pct}% were positive`
  if (cur.count > 1) {
    if (prev && prevName && prev.count > 0 && prev.positivePercent !== null) {
      const was = prev.positivePercent
      share +=
        pct > was ? `, up from ${was}% ${prevName.inline}.` : pct < was ? `, down from ${was}% ${prevName.inline}.` : `, the same as ${prevName.inline}.`
    } else {
      share += "."
    }
  }
  return `${opening} ${share}`
}

/** A short label naming the period and its entry count, such as "This week so far · 6 entries". */
export function periodCaption(all: readonly JournalEntry[], ref: PeriodRef, now: Date): string {
  const count = entriesIn(all, periodWindow(ref, now)).length
  return `${periodName(ref, now).title}${isInProgress(ref) ? " so far" : ""} · ${count === 0 ? "no entries" : plural(count, "entry", "entries")}`
}

/** One line worth a second look: a conflict that keeps coming back, or else the most frequent theme. */
export function thingToNotice(entries: readonly JournalEntry[]): string | null {
  const facts = periodFacts(entries)
  if (facts.topContradiction && facts.topContradiction.count >= 2) {
    return `"${facts.topContradiction.value}" came up ${facts.topContradiction.count} times.`
  }
  if (facts.topTheme && facts.topTheme.count >= 2) {
    return `"${facts.topTheme.value}" was your most frequent theme, in ${facts.topTheme.count} entries.`
  }
  return null
}

/** Up to two writing prompts drawn from what keeps coming up. */
export function suggestPrompts(entries: readonly JournalEntry[]): string[] {
  const facts = periodFacts(entries)
  const prompts: string[] = []
  if (facts.topContradiction) {
    prompts.push(`"${facts.topContradiction.value}" keeps coming up. What is one small step you could take?`)
  }
  if (facts.topTheme) prompts.push(`What is on your mind about ${facts.topTheme.value} today?`)
  if (prompts.length < 2) prompts.push("How are you feeling right now, and why?")
  return prompts.slice(0, 2)
}

/** The most recent day anyone wrote, or null with no entries. */
export function latestEntryDay(entries: readonly JournalEntry[]): Date | null {
  return entries.reduce<Date | null>((max, e) => {
    const d = entryDay(e.date)
    return !max || d > max ? d : max
  }, null)
}

/** The next step the entries themselves suggested, newest first. */
export function latestNextStep(entries: readonly JournalEntry[]): string | null {
  const withStep = entries.filter((e) => e.nextAction?.trim())
  if (withStep.length === 0) return null
  const newest = withStep.reduce((a, b) => (entryDay(b.date) > entryDay(a.date) ? b : a))
  return newest.nextAction.trim()
}

export type Direction = "up" | "down" | "same" | "changed"

/** One measure in a comparison. `before` is null when the measure only exists for the newer period. */
export interface CompareRow {
  label: string
  before: string | null
  after: string
  direction: Direction | null
}

export interface Comparison {
  title: string
  sentence: string
  rows: CompareRow[]
  currentCount: number
  previousCount: number
}

function direction(a: number, b: number): Direction {
  return b > a ? "up" : b < a ? "down" : "same"
}

function newThemes(cur: PeriodFacts, prev: PeriodFacts): string[] {
  return [...cur.themes].filter((t) => !prev.themes.has(t))
}

const SCORE_PART_NAMES = { mood: "mood", energy: "energy", consistency: "consistency" } as const
type ScorePart = keyof typeof SCORE_PART_NAMES

/**
 * The score's move in words, naming the part that moved it most the same way, so the sentence never
 * reads as better news than the score it sits above. Empty when either period has no score.
 */
function scoreChange(before: Scores, after: Scores): string {
  const a = before.overall
  const b = after.overall
  if (a === null || b === null) return ""
  if (a === b) return `Score the same, at ${b}.`
  const sign = Math.sign(b - a)
  const driver = (Object.keys(SCORE_PART_NAMES) as ScorePart[])
    .map((key) => ({ key, was: before[key], is: after[key] }))
    .filter((p): p is { key: ScorePart; was: number; is: number } => p.was !== null && p.is !== null)
    .filter((p) => Math.sign(p.is - p.was) === sign)
    .sort((x, y) => Math.abs(y.is - y.was) - Math.abs(x.is - x.was))[0]
  const why = driver ? `, mostly from ${SCORE_PART_NAMES[driver.key]} (${driver.was} → ${driver.is})` : ""
  return `Score ${sign > 0 ? "up" : "down"} from ${a} to ${b}${why}.`
}

/**
 * A period against the one before it: a title, a sentence on what changed, and a row per measure.
 * `scores` are the two periods' scores, which the page shows above the rows; the sentence leads with them.
 */
export function comparePeriods(
  all: readonly JournalEntry[],
  ref: PeriodRef,
  now: Date,
  scores: { before: Scores; after: Scores },
): Comparison {
  const prevRef = previousPeriod(ref) ?? ref
  const name = periodName(ref, now)
  const prevName = periodName(prevRef, now)
  const cur = periodFacts(entriesIn(all, periodWindow(ref, now)))
  const prev = periodFacts(entriesIn(all, periodWindow(prevRef, now)))
  const fresh = newThemes(cur, prev)
  const partial = isInProgress(ref)
  const soFar = partial ? " so far" : ""

  // A running period against a finished one has fewer entries by design, and a
  // jump from zero says nothing, so those cases get words instead of an arrow.
  const entriesRow: CompareRow =
    cur.count === 0 || prev.count === 0
      ? {
          label: "Entries",
          before: null,
          after:
            cur.count === 0 && prev.count === 0
              ? "None in either"
              : prev.count === 0
                ? `${cur.count}${soFar}, none ${prevName.inline}`
                : `None ${name.inline}${partial ? " yet" : ""}, ${prev.count} ${prevName.inline}`,
          direction: null,
        }
      : {
          label: "Entries",
          before: String(prev.count),
          after: `${cur.count}${soFar}`,
          direction: partial && cur.count < prev.count ? null : direction(prev.count, cur.count),
        }

  const rows: CompareRow[] = [
    entriesRow,
    {
      label: "Share positive",
      before: prev.positivePercent === null ? null : `${prev.positivePercent}%`,
      after: cur.positivePercent === null ? "No entries" : `${cur.positivePercent}%`,
      direction:
        prev.positivePercent === null || cur.positivePercent === null ? null : direction(prev.positivePercent, cur.positivePercent),
    },
    {
      label: "Most common mood",
      before: prev.count === 0 ? null : (prev.topMood ?? "None"),
      after: cur.topMood ?? "None",
      direction: !prev.topMood || !cur.topMood ? null : prev.topMood === cur.topMood ? "same" : "changed",
    },
    {
      label: "New themes",
      before: null,
      after: fresh.length === 0 ? "None" : fresh.slice(0, 3).join(", ") + (fresh.length > 3 ? ` and ${fresh.length - 3} more` : ""),
      direction: null,
    },
  ]

  let sentence: string
  if (cur.count === 0 && prev.count === 0) {
    sentence = `No entries ${name.inline} or ${prevName.inline}.`
  } else if (prev.count === 0) {
    sentence = `${capitalize(plural(cur.count, "entry", "entries"))} ${name.inline}${soFar}, none ${prevName.inline}.`
  } else if (cur.count === 0) {
    sentence = `No entries ${name.inline}${ref.kind !== "all" && ref.offset === 0 ? " yet" : ""}, after ${plural(prev.count, "entry", "entries")} ${prevName.inline}.`
  } else {
    const parts: string[] = []
    if (cur.count > prev.count) parts.push("more entries")
    if (cur.count < prev.count) parts.push(`fewer entries${soFar}`)
    const posDelta = cur.positivePercent! - prev.positivePercent!
    if (Math.abs(posDelta) >= 5) {
      parts.push(`${cur.positivePercent}% positive, ${posDelta > 0 ? "up" : "down"} from ${prev.positivePercent}%`)
    }
    if (cur.topMood && prev.topMood && cur.topMood !== prev.topMood) parts.push(`mostly ${cur.topMood} instead of ${prev.topMood}`)
    if (fresh.length > 0 && fresh.length <= 3) parts.push(plural(fresh.length, "new theme", "new themes"))
    const lead = scoreChange(scores.before, scores.after)
    const rest = parts.length === 0 ? "" : `${capitalize(parts.join(", "))}.`
    sentence = lead || rest ? [lead, rest].filter(Boolean).join(" ") : `About the same as ${prevName.inline}.`
  }

  return {
    title: `${name.title}${soFar} vs ${prevName.short}`,
    sentence,
    rows,
    currentCount: cur.count,
    previousCount: prev.count,
  }
}
