/**
 * Which badges this device has already told someone about, per signed-in person. A badge is announced once.
 * The first time this runs for someone, what they already hold is taken as known, so a long-time writer is
 * not shown their whole history; only a badge earned today is still news.
 */
import type { BadgeId, EarnedBadge } from "./types"

const key = (uid: string | null | undefined) => `becoming.badges.seen.v1:${uid ?? "demo"}`

/** Badges already announced; null when this device has never looked for this person. */
export function readSeen(uid: string | null | undefined): BadgeId[] | null {
  try {
    const raw = localStorage.getItem(key(uid))
    if (!raw) return null
    const seen = (JSON.parse(raw) as { seen?: unknown }).seen
    return Array.isArray(seen) ? (seen as BadgeId[]) : null
  } catch {
    return null
  }
}

export function writeSeen(uid: string | null | undefined, seen: readonly BadgeId[]) {
  try {
    localStorage.setItem(key(uid), JSON.stringify({ seen: [...new Set(seen)] }))
  } catch {
    // Storage is unavailable: the line may show again on the next visit.
  }
}

/** The badges to announce now, oldest first in the order of BADGES. Pure. */
export function freshBadges(seen: readonly BadgeId[] | null, earned: readonly EarnedBadge[], today: string): EarnedBadge[] {
  if (seen === null) return earned.filter((b) => b.earnedOn === today)
  return earned.filter((b) => !seen.includes(b.id))
}
