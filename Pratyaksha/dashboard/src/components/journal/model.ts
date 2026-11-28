import type { Entry } from "../../lib/airtable"
import { getDateRangeFromPreset, isDateInRange } from "../../lib/dateFilters"

export type Tone = "positive" | "negative" | "neutral"

/** Filters the Journal list applies. Deep-link fields mirror the classic Logs URL parameters. */
export interface JournalFilters {
  preset: "all" | "starred" | "week"
  type: string
  mode: string
  energy: string
  contradiction: string
  tag: string
  search: string
}

export const NO_FILTERS: JournalFilters = {
  preset: "all",
  type: "",
  mode: "",
  energy: "",
  contradiction: "",
  tag: "",
  search: "",
}

/** An active filter that can be shown as a removable chip. */
export interface ActiveFilter {
  key: keyof JournalFilters
  label: string
}

const DEEP_LINK_LABELS: [keyof JournalFilters, string][] = [
  ["mode", "Mood"],
  ["energy", "Energy"],
  ["contradiction", "Tension"],
  ["tag", "Tag"],
]

export function activeFilters(f: JournalFilters): ActiveFilter[] {
  const out: ActiveFilter[] = []
  for (const [key, label] of DEEP_LINK_LABELS) {
    if (f[key]) out.push({ key, label: `${label}: ${f[key]}` })
  }
  if (f.type) out.push({ key: "type", label: `Type: ${f.type}` })
  return out
}

export function hasAnyFilter(f: JournalFilters): boolean {
  return f.preset !== "all" || activeFilters(f).length > 0 || f.search.trim() !== ""
}

/** Entries from the server may not carry processingStatus yet; absent means done. */
export function isWaitingForAnalysis(entry: Entry): boolean {
  const status = (entry as Entry & { processingStatus?: string }).processingStatus
  return status === "pending" || status === "failed"
}

export function toneOf(entry: Entry): Tone {
  const s = entry.sentimentAI?.toLowerCase() ?? ""
  if (s.includes("positive")) return "positive"
  if (s.includes("negative")) return "negative"
  return "neutral"
}

export function summaryOf(entry: Entry): string {
  const firstLine = entry.text?.split("\n").find((l) => l.trim())?.trim() ?? ""
  return entry.snapshot?.trim() || entry.summaryAI?.trim() || firstLine
}

export function matchesFilters(entry: Entry, f: JournalFilters): boolean {
  if (f.preset === "starred" && !entry.isBookmarked) return false
  if (f.preset === "week") {
    const range = getDateRangeFromPreset("thisWeek")
    if (!isDateInRange(entry.date, range)) return false
  }
  if (f.type && entry.type !== f.type) return false
  if (f.mode && entry.inferredMode !== f.mode) return false
  if (f.energy && entry.inferredEnergy !== f.energy) return false
  if (f.contradiction && entry.contradiction !== f.contradiction) return false
  if (f.tag && !entry.themeTagsAI?.some((t) => t.toLowerCase() === f.tag.toLowerCase())) return false
  const q = f.search.trim().toLowerCase()
  if (q) {
    const hit =
      entry.name?.toLowerCase().includes(q) ||
      entry.text?.toLowerCase().includes(q) ||
      entry.type?.toLowerCase().includes(q) ||
      entry.snapshot?.toLowerCase().includes(q) ||
      entry.contradiction?.toLowerCase().includes(q) ||
      entry.themeTagsAI?.some((t) => t.toLowerCase().includes(q))
    if (!hit) return false
  }
  return true
}

/** Date-only strings are read as local days, not UTC, so a day never shifts. */
function parseDay(value: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(value)
}

function sortKey(entry: Entry): number {
  const t = new Date(entry.timestamp || entry.date).getTime()
  return Number.isNaN(t) ? parseDay(entry.date).getTime() : t
}

function dayLabel(day: Date, now: Date): string {
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const diffDays = Math.round((startOf(now) - startOf(day)) / 86_400_000)
  if (diffDays === 0) return "Today"
  if (diffDays === 1) return "Yesterday"
  if (Number.isNaN(day.getTime())) return "Earlier"
  return day.toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: day.getFullYear() === now.getFullYear() ? undefined : "numeric",
  })
}

export interface DayGroup {
  label: string
  entries: Entry[]
}

export function groupByDay(entries: Entry[], now = new Date()): DayGroup[] {
  const sorted = [...entries].sort((a, b) => sortKey(b) - sortKey(a))
  const groups: DayGroup[] = []
  for (const entry of sorted) {
    const label = dayLabel(parseDay(entry.date), now)
    const last = groups[groups.length - 1]
    if (last && last.label === label) last.entries.push(entry)
    else groups.push({ label, entries: [entry] })
  }
  return groups
}

export const TONE_DOT: Record<Tone, string> = {
  positive: "bg-teal-500",
  negative: "bg-rose-500",
  neutral: "bg-amber-500",
}
