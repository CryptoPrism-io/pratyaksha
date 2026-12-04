/**
 * Pure moves for the journey simulator. The pace is the plan's: a daily writer earns 20 karma a day
 * (entry 10 + writing day 10), onboarding gives 50, and every answered topic or area gives 25.
 */
import { EARN } from "../../lib/unlocks/ladder"
import { EMPTY_JOURNEY, type JourneyRecord, type StepState } from "../../lib/unlocks/engine"
import type { Simulation } from "../../lib/unlocks/store"

const DAY_MS = 86_400_000
export const KARMA_PER_DAY = EARN.entry + EARN.writingDay
export const JUMP_PRESETS = [1, 3, 13, 15, 24, 45, 48, 90] as const

const answersIn = (r: JourneyRecord) =>
  Object.values(r.soulAnswers).reduce((n, list) => n + (list?.length ?? 0), 0) + Object.keys(r.blueprintReviewed).length

/** Karma for a given day at the plan's pace, counting the answers already recorded. */
export function karmaForDay(day: number, record: JourneyRecord): number {
  return EARN.onboarding + day * KARMA_PER_DAY + answersIn(record) * EARN.soulAnswer
}

export function startSimulation(today: Date): Simulation {
  return { day: 1, earned: karmaForDay(1, EMPTY_JOURNEY), startedAt: today.toISOString().slice(0, 10), record: EMPTY_JOURNEY }
}

export function advance(sim: Simulation, days: number): Simulation {
  return { ...sim, day: sim.day + days, earned: sim.earned + days * KARMA_PER_DAY }
}

export function jumpTo(sim: Simulation, day: number): Simulation {
  return { ...sim, day, earned: karmaForDay(day, sim.record) }
}

export const simulatedDate = (sim: Simulation): string =>
  new Date(new Date(sim.startedAt).getTime() + (sim.day - 1) * DAY_MS).toISOString()

/** Answers every open Soul Mapping topic and Blueprint step not yet answered, dated on the simulated day. */
export function answerOpen(sim: Simulation, steps: readonly StepState[]): Simulation {
  const when = simulatedDate(sim)
  const record: JourneyRecord = { ...sim.record, soulAnswers: { ...sim.record.soulAnswers }, blueprintReviewed: { ...sim.record.blueprintReviewed } }
  let added = 0
  for (const s of steps) {
    if (!s.open) continue
    if (s.kind === "soul" && s.answeredOn.length === 0) {
      record.soulAnswers[s.topic] = [when]
      added++
    } else if (s.kind === "blueprint" && !record.blueprintReviewed[s.id]) {
      record.blueprintReviewed[s.id] = when
      added++
    }
  }
  return { ...sim, record, earned: sim.earned + added * EARN.soulAnswer }
}
