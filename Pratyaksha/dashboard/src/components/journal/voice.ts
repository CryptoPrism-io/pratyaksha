/**
 * What the Journal says in words: the excerpt that leads a row, the few words beside a day, the
 * opening sentences, the ribbon of recent days and the empty states. Pure functions; every
 * sentence is counted from the entries it is given.
 */
import type { Entry } from "../../lib/airtable"
import { dayKey, formatDay, hasAnyFilter, isWaitingForAnalysis, titleOf, toneOf, type JournalFilters, type Tone } from "./model"

/** How a tone is said in a sentence. Hard days are named, never judged. */
export const TONE_WORD: Record<Tone, string> = { positive: "light", neutral: "steady", negative: "hard" }
const TONES: Tone[] = ["positive", "neutral", "negative"]

/** Whose journal the words are about: the person reading, or the named owner of a demo journal. */
export interface Reader {
  /** Set for a demo journal; the sentences then speak about that person by name. */
  demoName?: string
}

const plural = (n: number, word: string) => `${n} ${n === 1 ? word : pluralOf(word)}`
const pluralOf = (word: string) => (word === "entry" ? "entries" : `${word}s`)

/**
 * The start of what the person wrote, for a list row: whole sentences while they fit, otherwise
 * cut at a word with an ellipsis. Empty when there are no words.
 */
export function excerptOf(text: string | null | undefined, max = 110): string {
  const clean = (text ?? "").replace(/\s+/g, " ").trim()
  if (clean.length <= max) return clean
  const sentences = clean.match(/[^.!?…]+[.!?…]+["'”’)]*\s*/g) ?? []
  let kept = ""
  for (const s of sentences) {
    if ((kept + s).trimEnd().length > max) break
    kept += s
  }
  if (kept.trim().length >= 40) return kept.trim()
  const cut = clean.slice(0, max + 1)
  const atWord = cut.slice(0, Math.max(cut.lastIndexOf(" "), 1)).replace(/[\s,;:.\-–—]+$/, "")
  return `${atWord.length >= max / 2 ? atWord : clean.slice(0, max)}…`
}

export interface RowWords {
  /** The person's own words, to lead the row. Empty when the entry has no text. */
  excerpt: string
  /** The app's title for the entry, for the quiet line. Empty when it would only repeat the excerpt. */
  title: string
}

export function rowWords(entry: Entry): RowWords {
  const excerpt = excerptOf(entry.text)
  const title = titleOf(entry)
  const repeats = excerpt !== "" && (isWaitingForAnalysis(entry) || title.trim().toLowerCase() === excerpt.toLowerCase())
  return { excerpt, title: repeats ? "" : title }
}

function countTones(tones: readonly Tone[]): Record<Tone, number> {
  const count = { positive: 0, neutral: 0, negative: 0 }
  for (const t of tones) count[t]++
  return count
}

/** The tone most of the entries share, or null when there is no clear one. Same rule as the flower's day petals. */
function leadingTone(tones: readonly Tone[]): Tone | null {
  if (tones.length === 0) return null
  const c = countTones(tones)
  if (c.positive > c.negative && c.positive >= c.neutral) return "positive"
  if (c.negative > c.positive && c.negative >= c.neutral) return "negative"
  return "neutral"
}

/** A few words beside a day with two or more entries: "3 entries, mostly steady". Empty for a single entry. */
export function daySummary(entries: readonly Entry[]): string {
  if (entries.length < 2) return ""
  const count = `${entries.length} entries`
  const tones = entries.filter((e) => !isWaitingForAnalysis(e)).map(toneOf)
  if (tones.length < 2) return count
  const c = countTones(tones)
  const top = TONES.reduce((a, b) => (c[b] > c[a] ? b : a))
  if (c[top] === tones.length) return `${count}, ${tones.length === 2 ? "both" : "all"} ${TONE_WORD[top]}`
  if (c[top] * 2 > tones.length) return `${count}, mostly ${TONE_WORD[top]}`
  return `${count}, mixed`
}

/** Every entry of each local day, keyed YYYY-MM-DD. */
export function entriesByDay(entries: readonly Entry[]): Map<string, Entry[]> {
  const days = new Map<string, Entry[]>()
  for (const e of entries) {
    const key = e.date.slice(0, 10)
    const list = days.get(key)
    if (list) list.push(e)
    else days.set(key, [e])
  }
  return days
}

export interface RibbonDay {
  /** YYYY-MM-DD */
  key: string
  /** Entries written that day. */
  count: number
  /** How the day felt, from its analysed entries; null when nothing was written or nothing is analysed yet. */
  tone: Tone | null
}

export const RIBBON_DAYS = 30

/** The last `days` days ending today, oldest first. */
export function ribbonDays(entries: readonly Entry[], now: Date, days = RIBBON_DAYS): RibbonDay[] {
  const byDay = entriesByDay(entries)
  const out: RibbonDay[] = []
  for (let back = days - 1; back >= 0; back--) {
    const key = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - back))
    const written = byDay.get(key) ?? []
    out.push({ key, count: written.length, tone: leadingTone(written.filter((e) => !isWaitingForAnalysis(e)).map(toneOf)) })
  }
  return out
}

/** "most felt light, 4 steady, 3 hard" for a set of days; empty when none has a tone yet. */
function feltClause(tones: readonly Tone[]): string {
  if (tones.length === 0) return ""
  const c = countTones(tones)
  const top = TONES.reduce((a, b) => (c[b] > c[a] ? b : a))
  const rest = TONES.filter((t) => t !== top && c[t] > 0).map((t) => `${c[t]} ${TONE_WORD[t]}`)
  if (tones.length === 1) return `it felt ${TONE_WORD[top]}`
  if (c[top] === tones.length) return `${tones.length === 2 ? "both" : "all"} felt ${TONE_WORD[top]}`
  if (c[top] * 2 > tones.length) return [`most felt ${TONE_WORD[top]}`, ...rest].join(", ")
  const all = TONES.filter((t) => c[t] > 0).map((t, i) => (i === 0 ? `${c[t]} felt ${TONE_WORD[t]}` : `${c[t]} ${TONE_WORD[t]}`))
  return all.join(", ")
}

function daysBetween(from: string, now: Date): number {
  const [y, m, d] = from.slice(0, 10).split("-").map(Number)
  const start = new Date(y, m - 1, d).getTime()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  return Math.max(0, Math.round((today - start) / 86_400_000))
}

/** A whole number of the largest unit that fits, so the span is never overstated. */
function span(days: number): string {
  if (days < 14) return plural(days, "day")
  if (days < 60) return plural(Math.floor(days / 7), "week")
  if (days < 365) return plural(Math.floor(days / 30), "month")
  const years = Math.floor(days / 365)
  return years === 1 ? "a year" : `${years} years`
}

const ago = (days: number) => (days === 0 ? "today" : days === 1 ? "yesterday" : `${span(days)} ago`)

/**
 * One or two true sentences that open the Journal: how long the person has been writing and how
 * the recent days felt. Empty for an empty journal (the empty state speaks instead).
 */
export function openingSentences(entries: readonly Entry[], now: Date, reader: Reader = {}): string[] {
  if (entries.length === 0) return []
  const you = reader.demoName ?? "You"
  const have = reader.demoName ? "has" : "have"
  const first = entries.reduce((a, b) => (b.date < a.date ? b : a))
  const since = daysBetween(first.date, now)
  const dayCount = entriesByDay(entries).size
  const ribbon = ribbonDays(entries, now)
  const written = ribbon.filter((d) => d.count > 0)
  const felt = feltClause(written.flatMap((d) => (d.tone ? [d.tone] : [])))

  if (entries.length === 1) {
    const only = `${you} wrote ${reader.demoName ? "a" : "your"} first entry ${ago(since)}.`
    return isWaitingForAnalysis(first) ? [only] : [only, `It felt ${TONE_WORD[toneOf(first)]}.`]
  }

  const counts = `${plural(entries.length, "entry")} on ${plural(dayCount, "day")}`
  const lead =
    since === 0
      ? `${you} started this journal today, with ${plural(entries.length, "entry")}.`
      : since < 14
        ? `${you} started this journal ${ago(since)}: ${counts}.`
        : `${you} ${have} been writing here for ${span(since)}: ${counts}.`

  if (since < RIBBON_DAYS) {
    if (!felt) return [lead]
    return [lead, dayCount === 1 ? `That day felt ${felt.replace(/^it felt /, "")}.` : `Of those days, ${felt}.`]
  }
  if (written.length === 0) return [lead, `Nothing in the last ${RIBBON_DAYS} days.`]
  const recent = `${you} wrote on ${written.length} of the last ${RIBBON_DAYS} days`
  return [lead, felt ? `${recent}: ${felt}.` : `${recent}.`]
}

/** The ribbon in words, for its aria-label. */
export function describeRibbon(days: readonly RibbonDay[], reader: Reader = {}): string {
  const written = days.filter((d) => d.count > 0)
  const who = reader.demoName ?? "you"
  if (written.length === 0) return `The last ${days.length} days: nothing written.`
  const c = countTones(written.flatMap((d) => (d.tone ? [d.tone] : [])))
  const unread = written.filter((d) => !d.tone).length
  const parts = [
    `${c.positive} felt light, ${c.neutral} steady, ${c.negative} hard.`,
    unread > 0 ? `${plural(unread, "day")} not read yet.` : "",
    `${plural(days.length - written.length, "day")} empty.`,
  ].filter(Boolean)
  return `The last ${days.length} days, oldest first: ${who} wrote on ${written.length}. ${parts.join(" ")}`
}

/** The plain caption under the ribbon. */
export function ribbonCaption(days: readonly RibbonDay[]): string {
  return `Last ${days.length} days. Each petal is a day, tinted by how it felt.`
}

export interface EmptyMessage {
  title: string
  body: string
  /** The one next step offered. */
  action: "write-first" | "write" | "clear" | "sign-in"
}

/** What to say when the list has nothing to show: what will appear here, and the one next step. */
export function emptyMessage(total: number, filters: JournalFilters, reader: Reader = {}, now = new Date()): EmptyMessage {
  if (total === 0) {
    return reader.demoName
      ? {
          title: "This demo journal has no entries",
          body: "Sign in and write a few lines. Your own days will gather here, each in your words.",
          action: "sign-in",
        }
      : {
          title: "Your journal begins with one entry",
          body: "Write a few lines about today. They will wait here in your own words, with a petal for how the day felt.",
          action: "write-first",
        }
  }
  const kept = `${reader.demoName ? "All" : "Your"} ${plural(total, "entry")} ${total === 1 ? "is" : "are"} still here.`
  if (filters.day) {
    const day = formatDay(filters.day, now)
    const when = day === "Today" || day === "Yesterday" ? day.toLowerCase() : `on ${day}`
    return { title: `Nothing written ${when}`, body: "You have no entries for this day.", action: "write" }
  }
  const query = filters.search.trim()
  if (query) {
    const shown = query.length > 40 ? `${query.slice(0, 40)}…` : query
    return { title: "No entries match", body: `Nothing here mentions “${shown}”. ${kept}`, action: "clear" }
  }
  const onlyPreset = hasAnyFilter(filters) && !hasAnyFilter({ ...filters, preset: "all" })
  if (onlyPreset && filters.preset === "starred") {
    return { title: "No starred entries yet", body: `Star an entry you want to come back to and it will wait here. ${kept}`, action: "clear" }
  }
  if (onlyPreset && filters.preset === "week") {
    return { title: "Nothing written this week yet", body: `This week's entries will appear here as you write them. ${kept}`, action: "clear" }
  }
  return { title: "No entries match", body: `Nothing fits the filters that are on. ${kept}`, action: "clear" }
}
