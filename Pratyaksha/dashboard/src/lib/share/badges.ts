/**
 * Badges: what someone has earned. Pure rules over their entries and journey. Owned by the badges package;
 * the exports below are the contract the cards and public-page packages build against.
 */
import type { Entry } from "../airtable"
import type { MothStage } from "../../components/soul/MothStages"
import type { BadgeDef, BadgeId, EarnedBadge } from "./types"

export const BADGES: Record<BadgeId, BadgeDef> = {
  "first-entry": { id: "first-entry", name: "First page", line: "You wrote your first entry.", kind: "writing" },
  "streak-7": { id: "streak-7", name: "Seven days", line: "You wrote seven days in a row.", kind: "writing" },
  "streak-14": { id: "streak-14", name: "Two weeks", line: "You wrote fourteen days in a row.", kind: "writing" },
  "streak-30": { id: "streak-30", name: "A full moon", line: "You wrote thirty days in a row.", kind: "writing" },
  "entries-25": { id: "entries-25", name: "Twenty-five pages", line: "You wrote 25 entries.", kind: "writing" },
  "entries-100": { id: "entries-100", name: "A hundred pages", line: "You wrote 100 entries.", kind: "writing" },
  "weeks-4": { id: "weeks-4", name: "Four flowers", line: "You wrote in four weeks running.", kind: "writing" },
  "stage-deep": { id: "stage-deep", name: "Growing", line: "The Deep questions opened for you.", kind: "depth" },
  "stage-core": { id: "stage-core", name: "In the cocoon", line: "The Core questions opened for you.", kind: "depth" },
  "stage-whole": { id: "stage-whole", name: "Whole", line: "You answered every Soul Mapping question.", kind: "depth" },
  "first-share": { id: "first-share", name: "Shared a win", line: "You shared a win from your journey.", kind: "sharing" },
  "first-invite": { id: "first-invite", name: "Brought a friend", line: "Someone you invited started writing.", kind: "sharing", rare: true },
}

/** What earns each badge, said to someone who has not earned it yet. */
export const BADGE_GOALS: Record<BadgeId, string> = {
  "first-entry": "Write your first entry.",
  "streak-7": "Write seven days in a row.",
  "streak-14": "Write fourteen days in a row.",
  "streak-30": "Write thirty days in a row.",
  "entries-25": "Write 25 entries.",
  "entries-100": "Write 100 entries.",
  "weeks-4": "Write in four weeks running.",
  "stage-deep": "Keep writing until the Deep questions open.",
  "stage-core": "Keep writing until the Core questions open.",
  "stage-whole": "Answer every Soul Mapping question once.",
  "first-share": "Share a win from your journey.",
  "first-invite": "Invite someone who starts writing.",
}

export interface BadgeInput {
  entries: readonly Entry[]
  /** Longest run of days written, including the current one. */
  bestStreak: number
  stage: MothStage
  shared: boolean
  invited: boolean
}

const DAY_MS = 86_400_000
const STREAKS: [BadgeId, number][] = [["streak-7", 7], ["streak-14", 14], ["streak-30", 30]]
const COUNTS: [BadgeId, number][] = [["entries-25", 25], ["entries-100", 100]]
const WEEKS_RUNNING = 4
const STAGE_ORDER: MothStage[] = ["egg", "caterpillar", "cocoon", "moth"]
const STAGE_BADGES: [BadgeId, MothStage][] = [["stage-deep", "caterpillar"], ["stage-core", "cocoon"], ["stage-whole", "moth"]]

/** A calendar day as a whole number, so neighbours differ by one whatever the clock or time zone. */
function dayNumber(date: string): number {
  const [y, m, d] = date.slice(0, 10).split("-").map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS)
}

/** Days since Monday, 0 to 6. Day zero (1 January 1970) was a Thursday. */
const weekday = (day: number) => (((day + 3) % 7) + 7) % 7

/** The week a day falls in, counted from a Monday, so neighbouring weeks differ by one. */
const weekNumber = (day: number) => Math.floor((day + 3) / 7)

const sameDay = (day: number) => day

/** Entry dates (YYYY-MM-DD), oldest first, one per entry. */
function datesOf(entries: readonly Entry[]): string[] {
  return entries
    .map((e) => (e.date ?? "").slice(0, 10))
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort()
}

interface Runs {
  /** The longest run of neighbouring days (or weeks). */
  best: number
  /** The run that ends at the last one written. */
  last: number
  /** The date on which a run first reached each length asked for. */
  reachedOn: Map<number, string>
}

function runs(dates: readonly string[], unit: (day: number) => number, lengths: readonly number[] = []): Runs {
  const reachedOn = new Map<number, string>()
  let best = 0
  let last = 0
  let previous: number | null = null
  for (const date of dates) {
    const at = unit(dayNumber(date))
    if (at === previous) continue
    last = previous !== null && at === previous + 1 ? last + 1 : 1
    previous = at
    best = Math.max(best, last)
    for (const n of lengths) if (last === n && !reachedOn.has(n)) reachedOn.set(n, date)
  }
  return { best, last, reachedOn }
}

/** The longest run of days in a row with an entry. */
export function bestStreak(entries: readonly Entry[]): number {
  return runs(datesOf(entries), sameDay).best
}

/** Every badge earned, in the order of BADGES. */
export function earnedBadges(input: BadgeInput): EarnedBadge[] {
  const dates = datesOf(input.entries)
  const days = runs(dates, sameDay, STREAKS.map(([, n]) => n))
  const weeks = runs(dates, weekNumber, [WEEKS_RUNNING])
  const longest = Math.max(days.best, input.bestStreak)
  const stageAt = STAGE_ORDER.indexOf(input.stage)

  const earned = new Map<BadgeId, string | undefined>()
  if (dates.length > 0) earned.set("first-entry", dates[0])
  for (const [id, n] of STREAKS) if (longest >= n) earned.set(id, days.reachedOn.get(n))
  for (const [id, n] of COUNTS) if (dates.length >= n) earned.set(id, dates[n - 1])
  if (weeks.best >= WEEKS_RUNNING) earned.set("weeks-4", weeks.reachedOn.get(WEEKS_RUNNING))
  for (const [id, stage] of STAGE_BADGES) if (stageAt >= STAGE_ORDER.indexOf(stage)) earned.set(id, undefined)
  if (input.shared) earned.set("first-share", undefined)
  if (input.invited) earned.set("first-invite", undefined)

  return (Object.keys(BADGES) as BadgeId[])
    .filter((id) => earned.has(id))
    .map((id) => {
      const earnedOn = earned.get(id)
      return earnedOn ? { id, earnedOn } : { id }
    })
}

export interface NextBadge {
  id: BadgeId
  /** How many more days, entries or weeks it takes. */
  remaining: number
  /** The same in words: "3 more days in a row". */
  away: string
}

const more = (n: number, one: string, many: string) => `${n} more ${n === 1 ? one : many}`

/**
 * The nearest writing badge not yet earned, and how far away it is. Nearest means soonest for someone who
 * writes once a day from now. `today` is YYYY-MM-DD; a run of days is alive if it reached yesterday, a run
 * of weeks if it reached last week.
 */
export function nextBadge(input: BadgeInput, today: string): NextBadge | null {
  const have = new Set(earnedBadges(input).map((b) => b.id))
  const dates = datesOf(input.entries)
  if (dates.length === 0) return { id: "first-entry", remaining: 1, away: "one entry away" }

  const now = dayNumber(today)
  const lastDay = dayNumber(dates[dates.length - 1])
  const streak = now - lastDay <= 1 ? runs(dates, sameDay).last : 0
  const weekGap = weekNumber(now) - weekNumber(lastDay)
  const weekRun = weekGap <= 1 ? runs(dates, weekNumber).last : 0

  const candidates: (NextBadge & { daysAway: number })[] = []
  for (const [id, n] of STREAKS) {
    if (have.has(id)) continue
    const remaining = n - streak
    candidates.push({ id, remaining, away: `${more(remaining, "day", "days")} in a row`, daysAway: remaining })
  }
  for (const [id, n] of COUNTS) {
    if (have.has(id)) continue
    const remaining = n - dates.length
    candidates.push({ id, remaining, away: more(remaining, "entry", "entries"), daysAway: remaining })
  }
  if (!have.has("weeks-4")) {
    const remaining = WEEKS_RUNNING - weekRun
    // A week already written in cannot count again: the next one that can starts on Monday.
    const untilAWeekCounts = weekGap === 0 ? 7 - weekday(now) : 0
    candidates.push({
      id: "weeks-4",
      remaining,
      away: `${more(remaining, "week", "weeks")} with an entry`,
      daysAway: untilAWeekCounts + (remaining - 1) * 7,
    })
  }
  if (candidates.length === 0) return null
  const order = Object.keys(BADGES)
  candidates.sort((a, b) => a.daysAway - b.daysAway || order.indexOf(a.id) - order.indexOf(b.id))
  const { id, remaining, away } = candidates[0]
  return { id, remaining, away }
}
