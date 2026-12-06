/**
 * Share your journey: the shapes every part agrees on. Design: docs/superpowers/specs/2026-12-06-share-journey-design.md.
 * Rule for all of it: only wins and progress. Never entry text, a mood on a date, a Soul Mapping topic or Chat.
 */
import type { MothStage } from "../../components/soul/MothStages"

export type BadgeId =
  | "first-entry"
  | "streak-7"
  | "streak-14"
  | "streak-30"
  | "entries-25"
  | "entries-100"
  | "weeks-4"
  | "stage-deep"
  | "stage-core"
  | "stage-whole"
  | "first-share"
  | "first-invite"

export type BadgeKind = "writing" | "depth" | "sharing"

export interface BadgeDef {
  id: BadgeId
  name: string
  /** What earned it, one plain sentence in the second person. */
  line: string
  kind: BadgeKind
  /** Rare badges come only from verified things, such as an invited person who wrote. */
  rare?: boolean
}

export interface EarnedBadge {
  id: BadgeId
  /** YYYY-MM-DD when it can be known from the entries; absent otherwise. */
  earnedOn?: string
}

export type PublicTone = "positive" | "neutral" | "negative"

/** One week of the public garden. Tones are present only when the person switched colours on. */
export interface PublicWeek {
  /** The week's Monday, YYYY-MM-DD. */
  start: string
  petals: number
  tones?: PublicTone[]
}

export interface PublicShow {
  garden: boolean
  colours: boolean
  stage: boolean
  badges: boolean
  streak: boolean
}

/** The whole of what a public page may know about someone. Built on their device, stored as is. */
export interface PublicSnapshot {
  v: 1
  handle: string
  show: PublicShow
  /** Listed on the wall of journeys. Off unless chosen. */
  onWall: boolean
  /** Last 12 weeks, oldest first; present only when show.garden. */
  weeks?: PublicWeek[]
  stage?: MothStage
  badges?: BadgeId[]
  streak?: number
  /** YYYY-MM of the first entry. */
  since?: string
  updatedAt: string
}

export const HANDLE_RULE = /^[a-z0-9][a-z0-9-]{1,22}[a-z0-9]$/
export const CARD_LINE_MAX = 80

export type ShareCard =
  | { kind: "badge"; badge: BadgeId; line?: string }
  | { kind: "week"; week: PublicWeek; title: string; line?: string }
  | { kind: "high"; title: string; line?: string }
