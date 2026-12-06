import { useEffect, useMemo, useState } from "react"
import { useAuth } from "../contexts/AuthContext"
import { useJournalList } from "../components/patterns/journal"
import { mothStage } from "../components/soul/MothStages"
import { bestStreak, earnedBadges, nextBadge, type BadgeInput, type NextBadge } from "../lib/share/badges"
import { hasShared } from "../lib/share/shareStore"
import type { EarnedBadge } from "../lib/share/types"
import { useJourney } from "./useJourney"

export interface BadgesState {
  earned: EarnedBadge[]
  loading: boolean
  /** The entries could not be loaded, so nothing here can be trusted. */
  error: boolean
  retry: () => void
  /** The nearest writing badge not yet earned; null while loading or when every one is earned. */
  next: NextBadge | null
  /** How many entries the badges were worked out from. */
  entryCount: number
  /** Today as YYYY-MM-DD on this device's calendar. */
  today: string
}

const pad = (n: number) => String(n).padStart(2, "0")
const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

function useShared(uid: string | undefined): boolean {
  const [shared, setShared] = useState(() => hasShared(uid))
  useEffect(() => {
    const update = () => setShared(hasShared(uid))
    update()
    window.addEventListener("becoming:shared", update)
    return () => window.removeEventListener("becoming:shared", update)
  }, [uid])
  return shared
}

/** The signed-in person's badges (the demo journal's when signed out). */
export function useBadges(): BadgesState {
  const { user, loading: authLoading } = useAuth()
  const list = useJournalList()
  const { state, now } = useJourney()
  const shared = useShared(user?.uid)
  const stage = mothStage(state)
  const today = localDate(now)
  const entries = list.data
  const error = list.isError && entries === undefined
  const loading = !error && (authLoading || entries === undefined)

  const worked = useMemo(() => {
    if (!entries) return { earned: [], next: null }
    const input: BadgeInput = { entries, bestStreak: bestStreak(entries), stage, shared, invited: false }
    return { earned: earnedBadges(input), next: nextBadge(input, today) }
  }, [entries, stage, shared, today])

  return { ...worked, loading, error, retry: () => void list.refetch(), entryCount: entries?.length ?? 0, today }
}
