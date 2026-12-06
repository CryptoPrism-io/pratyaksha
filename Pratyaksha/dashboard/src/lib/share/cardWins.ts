/**
 * Wins that are not badges, built from the journal as share cards. Each builder reads only the days entries
 * were written on and how many there were: never their words, and never how a day felt.
 */
import type { ShareCard } from "./types"

/** All a win needs to know about an entry. */
export interface DatedEntry {
  /** YYYY-MM-DD, possibly followed by a time. */
  date: string
}

const pad = (n: number) => String(n).padStart(2, "0")
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const dayOf = (e: DatedEntry) => e.date.slice(0, 10)

/** The Monday of the week `offset` weeks from this one (0 is this week, -1 last week), as YYYY-MM-DD. */
export function weekStart(now: Date, offset: number): string {
  return key(new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + offset * 7))
}

function mondayOf(day: string): string {
  const [y, m, d] = day.split("-").map(Number)
  return weekStart(new Date(y, m - 1, d), 0)
}

const NUMBER_WORDS = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"]

function weekTitle(count: number, finished: boolean): string {
  if (finished) return count === 1 ? "A week with one entry" : `A week of ${count} entries`
  const said = NUMBER_WORDS[count] ?? String(count)
  return `${said} ${count === 1 ? "entry" : "entries"} so far this week`
}

/** A week's flower as a card, titled by its entry count. A week with nothing written is not a win. */
export function weekWin(entries: readonly DatedEntry[], now: Date, offset: number): ShareCard | null {
  const start = weekStart(now, offset)
  const petals = entries.filter((e) => mondayOf(dayOf(e)) === start).length
  if (petals === 0) return null
  return { kind: "week", week: { start, petals }, title: weekTitle(petals, offset < 0) }
}

/**
 * "My most consistent month yet": true only when this month already has more writing days than every
 * earlier month, and there is an earlier month to beat. A first month is not a record.
 */
export function consistentMonthWin(entries: readonly DatedEntry[], now: Date): ShareCard | null {
  const thisMonth = key(now).slice(0, 7)
  const days = new Map<string, Set<string>>()
  for (const e of entries) {
    const day = dayOf(e)
    const month = day.slice(0, 7)
    if (month > thisMonth) continue
    if (!days.has(month)) days.set(month, new Set())
    days.get(month)!.add(day)
  }
  const current = days.get(thisMonth)?.size ?? 0
  const earlier = [...days].filter(([month]) => month < thisMonth).map(([, set]) => set.size)
  if (earlier.length === 0 || current <= Math.max(...earlier)) return null
  return { kind: "high", title: "My most consistent month yet" }
}

/** The week's flower reaches this many petals: a full week's worth, whichever days they fell on. */
const FULL_FLOWER = 7

/**
 * The win a save has just completed, if any, from the entries known before it: the first entry ever, the
 * seventh petal of this week's flower, or the day this month became the most consistent yet.
 */
export function winAfterSave(entriesBefore: readonly DatedEntry[], now: Date): ShareCard | null {
  if (entriesBefore.length === 0) return { kind: "badge", badge: "first-entry" }
  const after = [...entriesBefore, { date: key(now) }]
  const week = weekWin(after, now, 0)
  if (week?.kind === "week" && week.week.petals === FULL_FLOWER) return week
  if (!consistentMonthWin(entriesBefore, now)) return consistentMonthWin(after, now)
  return null
}
