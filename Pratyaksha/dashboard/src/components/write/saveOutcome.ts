import type { EntryAnalysis, SavedEntryResult } from "../../lib/entryResult"
import { STREAK_MILESTONES } from "../../hooks/useStreak"

/** What the person learns right after saving. */
export type SaveOutcome =
  | { kind: "analysed"; analysis: EntryAnalysis }
  | { kind: "pending" }
  /** Kept on the device; `deviceOnline` tells a lost connection apart from a server that didn't answer. */
  | { kind: "on-device"; deviceOnline: boolean }

export function toOutcome(result: SavedEntryResult, deviceOnline: boolean): SaveOutcome {
  if (result.offline) return { kind: "on-device", deviceOnline }
  if (result.analysis && !result.pending) return { kind: "analysed", analysis: result.analysis }
  return { kind: "pending" }
}

export interface StreakNote {
  line: string
  celebrate: boolean
}

const MILESTONE_LINES: Record<(typeof STREAK_MILESTONES)[number], string> = {
  7: "One week of journaling. You're building a habit.",
  14: "Two weeks strong. Consistency is key.",
  30: "One month in. You're on fire.",
  60: "Two months. This is dedication.",
  100: "100 days. You've achieved something special.",
  365: "One year. You're an inspiration.",
}

function isMilestone(days: number): days is (typeof STREAK_MILESTONES)[number] {
  return (STREAK_MILESTONES as readonly number[]).includes(days)
}

/** The streak line the classic form shows in its toast, computed for the entry just saved. */
export function streakNote(streak: number, loggedToday: boolean, entriesBefore: number): StreakNote {
  if (entriesBefore === 0) {
    return { line: "Your first entry. Your journey begins now.", celebrate: true }
  }
  const days = loggedToday ? streak : streak + 1
  if (isMilestone(days)) {
    return { line: `${days} day milestone. ${MILESTONE_LINES[days]}`, celebrate: !loggedToday }
  }
  return {
    line: days > 1 ? `Day ${days} streak. Keep the momentum going.` : "Day 1. Come back tomorrow to start a streak.",
    celebrate: false,
  }
}

/** Plain words for why saving failed. */
export function describeSaveError(error: unknown): string {
  const message = error instanceof Error ? error.message : ""
  const status = /HTTP (\d{3})/.exec(message)?.[1]
  if (status === "401" || status === "403") return "The server didn't accept your sign-in. Sign in again, then retry."
  if (status === "429") return "The server is busy right now. Wait a moment, then retry."
  if (status) return `The server had a problem saving this entry (error ${status}).`
  if (error instanceof TypeError) return "Couldn't reach the server. Check your connection, then retry."
  return "The entry wasn't saved. The server sent back an error."
}
