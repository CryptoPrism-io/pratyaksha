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
  "streak-30": { id: "streak-30", name: "Thirty days", line: "You wrote thirty days in a row.", kind: "writing" },
  "entries-25": { id: "entries-25", name: "Twenty-five pages", line: "You wrote 25 entries.", kind: "writing" },
  "entries-100": { id: "entries-100", name: "A hundred pages", line: "You wrote 100 entries.", kind: "writing" },
  "weeks-4": { id: "weeks-4", name: "Four flowers", line: "You wrote in four weeks running.", kind: "writing" },
  "stage-deep": { id: "stage-deep", name: "Growing", line: "The Deep questions opened for you.", kind: "depth" },
  "stage-core": { id: "stage-core", name: "In the cocoon", line: "The Core questions opened for you.", kind: "depth" },
  "stage-whole": { id: "stage-whole", name: "Whole", line: "You answered every Soul Mapping question.", kind: "depth" },
  "first-share": { id: "first-share", name: "Shared a win", line: "You shared a win from your journey.", kind: "sharing" },
  "first-invite": { id: "first-invite", name: "Brought a friend", line: "Someone you invited started writing.", kind: "sharing", rare: true },
}

export interface BadgeInput {
  entries: readonly Entry[]
  /** Longest run of days written, including the current one. */
  bestStreak: number
  stage: MothStage
  shared: boolean
  invited: boolean
}

/** Every badge earned, in the order of BADGES. Placeholder: the badges package fills this in. */
export function earnedBadges(_input: BadgeInput): EarnedBadge[] {
  return []
}
