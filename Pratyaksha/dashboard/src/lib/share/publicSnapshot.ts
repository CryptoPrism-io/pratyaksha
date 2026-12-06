/**
 * The public snapshot: the only thing a public page is ever drawn from. It is built here, on the
 * person's own device, from counts. From an entry it reads the date (to find its week and the
 * first month) and, only when colours are switched on, whether it felt positive, neutral or hard.
 * It never reads an entry's text, title, mood word, themes or id, so none of them can leave.
 */
import type { Entry } from "../airtable"
import type { MothStage } from "../../components/soul/MothStages"
import { MAX_PETALS } from "../../components/soul/bloomModel"
import { toneOf } from "../../components/journal/model"
import { BADGES } from "./badges"
import { HANDLE_RULE, type BadgeId, type PublicShow, type PublicSnapshot, type PublicTone, type PublicWeek } from "./types"

export const PUBLIC_WEEKS = 12

/** What a new public page shows until the person changes it: everything but how the weeks felt. */
export const DEFAULT_SHOW: PublicShow = { garden: true, colours: false, stage: true, badges: true, streak: true }

const STAGES: readonly MothStage[] = ["egg", "caterpillar", "cocoon", "moth"]
const TONES: readonly PublicTone[] = ["positive", "neutral", "negative"]

const pad = (n: number) => String(n).padStart(2, "0")
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** An entry's calendar day as a local Date, or null when its date is not a date. */
function dayOf(entry: Entry): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(entry.date ?? "")
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return Number.isNaN(d.getTime()) ? null : d
}

const mondayOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7))

/** The longest run of days in a row with at least one entry. A high: it never goes down. */
export function longestStreak(entries: readonly Entry[]): number {
  const days = new Set<number>()
  for (const e of entries) {
    if (e.isDeleted) continue
    const d = dayOf(e)
    if (d) days.add(Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000))
  }
  let best = 0
  for (const day of days) {
    if (days.has(day - 1)) continue
    let run = 1
    while (days.has(day + run)) run++
    best = Math.max(best, run)
  }
  return best
}

export interface SnapshotInput {
  entries: readonly Entry[]
  handle: string
  show: PublicShow
  onWall: boolean
  stage: MothStage
  badges: readonly BadgeId[]
  /** Days; the caller decides which streak (the settings send the longest one). */
  streak: number
  now: Date
}

/**
 * Builds the public copy. A block whose switch is off is left out entirely, not sent empty.
 * Tones are sorted (positive, neutral, hard), so their order says nothing about which day was which.
 */
export function buildSnapshot({ entries, handle, show, onWall, stage, badges, streak, now }: SnapshotInput): PublicSnapshot {
  const live = entries.filter((e) => !e.isDeleted)
  const snapshot: PublicSnapshot = {
    v: 1,
    handle,
    show: { garden: show.garden, colours: show.colours, stage: show.stage, badges: show.badges, streak: show.streak },
    onWall,
    updatedAt: now.toISOString(),
  }

  if (show.garden) {
    const byWeek = new Map<string, Entry[]>()
    for (const e of live) {
      const d = dayOf(e)
      if (!d) continue
      const key = ymd(mondayOf(d))
      byWeek.set(key, [...(byWeek.get(key) ?? []), e])
    }
    const thisMonday = mondayOf(now)
    const weeks: PublicWeek[] = []
    for (let back = PUBLIC_WEEKS - 1; back >= 0; back--) {
      const start = ymd(new Date(thisMonday.getFullYear(), thisMonday.getMonth(), thisMonday.getDate() - back * 7))
      const inWeek = byWeek.get(start) ?? []
      const petals = Math.min(inWeek.length, MAX_PETALS)
      const week: PublicWeek = { start, petals }
      if (show.colours) {
        const tones = inWeek.slice(-MAX_PETALS).map(toneOf)
        week.tones = TONES.flatMap((tone) => tones.filter((t) => t === tone))
      }
      weeks.push(week)
    }
    snapshot.weeks = weeks
  }

  if (show.stage) snapshot.stage = stage
  if (show.badges) snapshot.badges = (Object.keys(BADGES) as BadgeId[]).filter((id) => badges.includes(id))
  if (show.streak) snapshot.streak = Math.max(0, Math.floor(streak))

  const first = live.map((e) => /^\d{4}-\d{2}/.exec(e.date ?? "")?.[0]).filter((m): m is string => Boolean(m)).sort()[0]
  if (first) snapshot.since = first

  return snapshot
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)
const isCount = (v: unknown, max: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max

/**
 * Reads a snapshot that came over the network, keeping only the fields this page knows how to draw.
 * The public page shows nothing that has not passed through here, so even a wrong server response
 * cannot put free text on screen. Returns null when it is not a snapshot at all.
 */
export function readSnapshot(raw: unknown): PublicSnapshot | null {
  if (!isRecord(raw) || typeof raw.handle !== "string" || !HANDLE_RULE.test(raw.handle)) return null
  const show = isRecord(raw.show) ? raw.show : {}
  const snapshot: PublicSnapshot = {
    v: 1,
    handle: raw.handle,
    show: {
      garden: show.garden === true,
      colours: show.colours === true,
      stage: show.stage === true,
      badges: show.badges === true,
      streak: show.streak === true,
    },
    onWall: raw.onWall === true,
    updatedAt: typeof raw.updatedAt === "string" && Number.isFinite(Date.parse(raw.updatedAt)) ? new Date(raw.updatedAt).toISOString() : "",
  }
  if (Array.isArray(raw.weeks)) {
    const weeks: PublicWeek[] = []
    for (const w of raw.weeks.slice(-PUBLIC_WEEKS)) {
      if (!isRecord(w) || typeof w.start !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(w.start) || !isCount(w.petals, MAX_PETALS)) continue
      const week: PublicWeek = { start: w.start, petals: w.petals }
      if (Array.isArray(w.tones)) week.tones = w.tones.filter((t): t is PublicTone => TONES.includes(t as PublicTone)).slice(0, w.petals)
      weeks.push(week)
    }
    snapshot.weeks = weeks
  }
  if (STAGES.includes(raw.stage as MothStage)) snapshot.stage = raw.stage as MothStage
  if (Array.isArray(raw.badges)) snapshot.badges = (Object.keys(BADGES) as BadgeId[]).filter((id) => (raw.badges as unknown[]).includes(id))
  if (isCount(raw.streak, 5000)) snapshot.streak = raw.streak
  if (typeof raw.since === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(raw.since)) snapshot.since = raw.since
  return snapshot
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

/** "2026-11" as "November 2026". */
export function monthWords(since: string): string {
  const [year, month] = since.split("-").map(Number)
  return `${MONTHS[month - 1]} ${year}`
}

/** A week's Monday, "2026-11-02", as "2 Nov" (or "2 November" in full). No timezone can shift it. */
export function weekWords(start: string, full = false): string {
  const [, month, day] = start.split("-").map(Number)
  const name = MONTHS[month - 1] ?? ""
  return `${day} ${full ? name : name.slice(0, 3)}`
}
