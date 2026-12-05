/**
 * Pure rules for the unlock journey: what is open, what opens next, what is due again, and whether
 * to invite someone to go deeper after they save an entry. No storage, no clock: callers pass both.
 */
import type { SoulMappingTopicId } from "../gamificationStorage"
import { EARN, LADDER, MODE_RULES, RECUR, TOPIC_WORDS, type ChatModeId, type LadderStep, type SoulTier } from "./ladder"

/** What the journey remembers, per account, beyond the journal itself. */
export interface JourneyRecord {
  /** Every time a topic was answered (ISO date), oldest first. Topics come back, so there can be many. */
  soulAnswers: Partial<Record<SoulMappingTopicId, string[]>>
  /** Blueprint areas filled in or reviewed, with the date of the last time. */
  blueprintReviewed: Partial<Record<string, string>>
  /** Unlock steps already announced, so each is announced once. */
  announced: string[]
  /** Last day (YYYY-MM-DD) a Soul Mapping invitation was shown, and a Blueprint one. */
  lastSoulInvite?: string
  lastBlueprintInvite?: string
}

export const EMPTY_JOURNEY: JourneyRecord = { soulAnswers: {}, blueprintReviewed: {}, announced: [] }

/** The parts of a journal that earn karma toward unlocks. */
export interface JournalFacts {
  entries: number
  writingDays: number
  onboarded: boolean
}

const DAY_MS = 86_400_000
const dayKey = (d: Date) => d.toISOString().slice(0, 10)
const daysBetween = (a: Date, b: Date) => Math.floor((b.getTime() - a.getTime()) / DAY_MS)

/** Karma earned toward unlocks. It only goes up: spending on Chat or receiving gifts does not change it. */
export function earnedKarma(journal: JournalFacts, journey: JourneyRecord): number {
  const answers = Object.values(journey.soulAnswers).reduce((n, list) => n + (list?.length ?? 0), 0)
  const areas = Object.keys(journey.blueprintReviewed).length
  return (
    journal.entries * EARN.entry +
    journal.writingDays * EARN.writingDay +
    answers * EARN.soulAnswer +
    areas * EARN.blueprintArea +
    (journal.onboarded ? EARN.onboarding : 0)
  )
}

export type StepState = LadderStep & {
  open: boolean
  /** Dates this topic was answered (Soul Mapping only). */
  answeredOn: string[]
  /** Answered before and come round again on its ~30-day season. */
  dueAgain: boolean
}

export interface ModeState {
  id: ChatModeId
  open: boolean
  /** Plain words for what opens it, when it is not open yet. */
  needs: string | null
}

export interface UnlockState {
  earned: number
  steps: StepState[]
  next: StepState | null
  /** Open steps not yet announced, oldest first. */
  fresh: StepState[]
  modes: ModeState[]
}

function answeredCount(journey: JourneyRecord, tier: SoulTier): number {
  return LADDER.filter((s) => s.kind === "soul" && s.tier === tier && (journey.soulAnswers[s.topic]?.length ?? 0) > 0).length
}

export function unlockState(earned: number, journey: JourneyRecord, now: Date): UnlockState {
  const steps: StepState[] = LADDER.map((s) => {
    const answeredOn = s.kind === "soul" ? journey.soulAnswers[s.topic] ?? [] : []
    const last = answeredOn[answeredOn.length - 1]
    const dueAgain = !!last && daysBetween(new Date(last), now) >= RECUR.seasonalDays
    return { ...s, open: earned >= s.at, answeredOn, dueAgain }
  })
  const modes: ModeState[] = (Object.keys(MODE_RULES) as ChatModeId[]).map((id) => {
    const rule = MODE_RULES[id]
    const have = rule.answered ? answeredCount(journey, rule.answered.tier) : 0
    const open = earned >= rule.karma && (!rule.answered || have >= rule.answered.count)
    const needs = open
      ? null
      : [
          earned < rule.karma ? `${rule.karma.toLocaleString("en-US")} karma earned (you have ${earned.toLocaleString("en-US")})` : null,
          rule.answered && have < rule.answered.count
            ? `${rule.answered.count} ${rule.answered.tier === "surface" ? "Surface" : "Deep"} topics answered (${have} so far)`
            : null,
        ]
          .filter(Boolean)
          .join(" and ")
    return { id, open, needs }
  })
  return {
    earned,
    steps,
    next: steps.find((s) => !s.open) ?? null,
    fresh: steps.filter((s) => s.open && !journey.announced.includes(s.id)),
    modes,
  }
}

export interface SavedEntry {
  text: string
  tags?: readonly string[]
  tone?: "positive" | "negative" | "neutral"
}

export type Invitation =
  | { kind: "soul"; step: StepState; reason: "touches" | "season"; lastAnswered: string | null }
  | { kind: "blueprint"; step: StepState; reason: "review" | "new" }

function touches(entry: SavedEntry, topic: SoulMappingTopicId): boolean {
  const hay = ` ${[entry.text, ...(entry.tags ?? [])].join(" ").toLowerCase()} `
  return TOPIC_WORDS[topic].some((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(hay))
}

/**
 * At most one quiet invitation after a save, and at most one a day of any kind: a Soul Mapping topic
 * the entry touches (not answered in the last 30 days) or one whose season has come round; otherwise a
 * Blueprint area that is new or due for review, at most once a week. Nothing after a negative entry.
 */
export function inviteAfterSave(state: UnlockState, journey: JourneyRecord, entry: SavedEntry, now: Date): Invitation | null {
  if (entry.tone === "negative") return null
  const today = dayKey(now)
  if (journey.lastSoulInvite === today || journey.lastBlueprintInvite === today) return null

  if (journey.lastSoulInvite !== today) {
    const soul = state.steps.filter((s): s is StepState & { kind: "soul" } => s.kind === "soul" && s.open)
    const restedLongEnough = (s: StepState) => {
      const last = s.answeredOn[s.answeredOn.length - 1]
      return !last || daysBetween(new Date(last), now) >= RECUR.minDays
    }
    const hit = soul.find((s) => restedLongEnough(s) && touches(entry, s.topic))
    if (hit) return { kind: "soul", step: hit, reason: "touches", lastAnswered: hit.answeredOn[hit.answeredOn.length - 1] ?? null }
    const season = soul.find((s) => s.dueAgain)
    if (season) return { kind: "soul", step: season, reason: "season", lastAnswered: season.answeredOn[season.answeredOn.length - 1] ?? null }
  }

  const lastBp = journey.lastBlueprintInvite ? new Date(journey.lastBlueprintInvite) : null
  if (!lastBp || daysBetween(lastBp, now) >= 7) {
    for (const s of state.steps) {
      if (s.kind !== "blueprint" || !s.open) continue
      const reviewed = journey.blueprintReviewed[s.id]
      if (!reviewed) return { kind: "blueprint", step: s, reason: "new" }
      if (daysBetween(new Date(reviewed), now) >= RECUR.blueprintReviewDays) return { kind: "blueprint", step: s, reason: "review" }
    }
  }
  return null
}

/** How long, in plain words, until the next step opens at the pace someone writes now. */
export function untilNext(state: UnlockState, karmaPerDay: number): string | null {
  if (!state.next) return null
  const gap = state.next.at - state.earned
  if (karmaPerDay <= 0) return `${gap.toLocaleString("en-US")} more karma`
  const days = Math.ceil(gap / karmaPerDay)
  if (days <= 1) return "about a day of writing"
  if (days < 14) return `about ${days} days of writing`
  return `about ${Math.round(days / 7)} weeks of writing`
}
