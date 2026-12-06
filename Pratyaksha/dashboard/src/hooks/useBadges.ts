import type { EarnedBadge } from "../lib/share/types"

export interface BadgesState {
  earned: EarnedBadge[]
  loading: boolean
}

/** The signed-in person's badges (the demo journal's when signed out). Placeholder: the badges package fills this in. */
export function useBadges(): BadgesState {
  return { earned: [], loading: false }
}
