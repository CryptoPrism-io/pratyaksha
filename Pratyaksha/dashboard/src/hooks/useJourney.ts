import { useCallback, useMemo } from "react"
import { useAuth } from "../contexts/AuthContext"
import { useJournal } from "../components/patterns/journal"
import { ONBOARDING_COMPLETED_KEY } from "../lib/onboardingStorage"
import type { SoulMappingTopicId } from "../lib/gamificationStorage"
import { earnedKarma, inviteAfterSave, unlockState, type JourneyRecord, type SavedEntry, type UnlockState, type Invitation } from "../lib/unlocks/engine"
import { isJourneyOn, isSimulatorOn } from "../lib/unlocks/preview"
import { currentJourney, currentSimulation, saveJourney, saveSimulation, useSimulation, useStoredJourney } from "../lib/unlocks/store"
import { loadLifeBlueprint } from "../lib/lifeBlueprintStorage"
import { LADDER } from "../lib/unlocks/ladder"

const DAY_MS = 86_400_000

function onboarded(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_COMPLETED_KEY) === "true"
  } catch {
    return false
  }
}

/**
 * Blueprint steps someone has filled in, read from Life Blueprint's own answers (question ids look like
 * "career-v1" for a vision line, "career-av1"/"career-l1" for the rest, "open-1" for open questions).
 */
function blueprintProgress(): Record<string, string> {
  const done: Record<string, string> = {}
  const note = (id: string, at: string) => {
    if (!done[id] || done[id] < at) done[id] = at
  }
  try {
    const bp = loadLifeBlueprint()
    for (const r of bp.responses) {
      if (!r.answer?.trim()) continue
      const at = r.updatedAt ?? r.answeredAt
      const [area, kind] = r.questionId.split("-")
      if (area === "open") note("bp:horizons", at)
      else if (area === "career") note(kind?.startsWith("v") ? "bp:career:vision" : "bp:career:full", at)
      else if (LADDER.some((s) => s.id === `bp:${area}`)) note(`bp:${area}`, at)
    }
    if (bp.timeHorizonGoals.length > 0) note("bp:horizons", bp.lastUpdatedAt)
  } catch {
    // No blueprint yet, or storage blocked.
  }
  return done
}

export interface Journey {
  /** The journey's lines show: on for everyone unless this device turned them off with ?gamify=off. */
  preview: boolean
  /** A simulated journey is driving the numbers (only with ?gamify=preview). */
  simulated: boolean
  now: Date
  state: UnlockState
  record: JourneyRecord
  /** Karma earned toward unlocks per day, at the pace of the last two weeks. */
  karmaPerDay: number
  answerSoul: (topic: SoulMappingTopicId) => void
  reviewBlueprint: (stepId: string) => void
  markAnnounced: (stepIds: string[]) => void
  /** The one invitation to show after a save, if any; recording it uses up today's or this week's. */
  inviteFor: (entry: SavedEntry) => Invitation | null
  noteInvite: (invite: Invitation) => void
}

/** The unlock journey for whoever is here: their journal, their record, or the simulation in preview. */
export function useJourney(): Journey {
  const { user } = useAuth()
  const owner = user?.uid ?? "demo"
  const preview = isJourneyOn()
  const stored = useStoredJourney(owner)
  const sim = useSimulation()
  const { entries, now: realNow } = useJournal()
  const simulated = isSimulatorOn() && sim !== null

  const record = useMemo<JourneyRecord>(
    () => (simulated ? sim.record : { ...stored, blueprintReviewed: { ...blueprintProgress(), ...stored.blueprintReviewed } }),
    [simulated, sim?.record, stored],
  )
  const now = useMemo(
    () => (simulated ? new Date(new Date(sim.startedAt).getTime() + (sim.day - 1) * DAY_MS) : realNow),
    [simulated, sim?.startedAt, sim?.day, realNow],
  )

  const earned = useMemo(() => {
    if (simulated) return sim.earned
    const days = new Set(entries.map((e) => e.date)).size
    return earnedKarma({ entries: entries.length, writingDays: days, onboarded: onboarded() }, record)
  }, [simulated, sim?.earned, entries, record])

  const karmaPerDay = useMemo(() => {
    if (simulated) return 20
    const since = realNow.getTime() - 14 * DAY_MS
    const recent = entries.filter((e) => new Date(e.date).getTime() >= since)
    const days = new Set(recent.map((e) => e.date)).size
    return (recent.length * 10 + days * 10) / 14
  }, [simulated, entries, realNow])

  const state = useMemo(() => unlockState(earned, record, now), [earned, record, now])

  const update = useCallback(
    (change: (r: JourneyRecord) => JourneyRecord) => {
      // Start from what is stored now, not this render's copy: one action can make two updates.
      const latestSim = currentSimulation()
      if (simulated && latestSim) saveSimulation({ ...latestSim, record: change(latestSim.record) })
      else saveJourney(owner, change(currentJourney(owner)))
    },
    [simulated, owner],
  )
  const today = now.toISOString().slice(0, 10)

  return {
    preview,
    simulated,
    now,
    state,
    record,
    karmaPerDay,
    answerSoul: (topic) =>
      update((r) => ({ ...r, soulAnswers: { ...r.soulAnswers, [topic]: [...(r.soulAnswers[topic] ?? []), now.toISOString()] } })),
    reviewBlueprint: (stepId) => update((r) => ({ ...r, blueprintReviewed: { ...r.blueprintReviewed, [stepId]: now.toISOString() } })),
    markAnnounced: (ids) => update((r) => ({ ...r, announced: [...new Set([...r.announced, ...ids])] })),
    inviteFor: (entry) => (preview ? inviteAfterSave(state, record, entry, now) : null),
    noteInvite: (invite) =>
      update((r) => (invite.kind === "soul" ? { ...r, lastSoulInvite: today } : { ...r, lastBlueprintInvite: today })),
  }
}
