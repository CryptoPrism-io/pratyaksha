import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { ArrowRight } from "lucide-react"
import { useAuth } from "../../contexts/AuthContext"
import { useBadges } from "../../hooks/useBadges"
import { BADGES } from "../../lib/share/badges"
import { freshBadges, readSeen, writeSeen } from "../../lib/share/badgeNews"
import type { EarnedBadge } from "../../lib/share/types"
import { cn } from "../../lib/utils"
import { BadgeMark } from "./BadgeMark"

/**
 * Today's quiet line for a badge just earned: said once per badge on this device, then never again.
 * It stays on screen for this visit, though it is marked as said as soon as it shows.
 */
export function BadgeNews({ className }: { className?: string }) {
  const { user } = useAuth()
  const { earned, loading, error, today } = useBadges()
  const uid = user?.uid
  const [shown, setShown] = useState<{ uid: string | undefined; badges: EarnedBadge[] } | null>(null)

  useEffect(() => {
    if (loading || error) return
    const seen = readSeen(uid)
    const fresh = freshBadges(seen, earned, today)
    if (seen !== null && fresh.length === 0) return
    writeSeen(uid, [...(seen ?? []), ...earned.map((b) => b.id)])
    if (fresh.length > 0) setShown({ uid, badges: fresh })
  }, [loading, error, earned, today, uid])

  const badges = shown && shown.uid === uid ? shown.badges : []
  const newest = badges[badges.length - 1]
  if (!newest) return null
  const others = badges.length - 1
  const def = BADGES[newest.id]

  return (
    <Link
      to="/profile#badges"
      data-testid="badge-news"
      className={cn(
        "group flex min-h-11 items-center justify-between gap-3 border-b border-border py-2 text-sm transition-colors hover:text-primary",
        className,
      )}
    >
      <span className="flex min-w-0 items-center gap-3">
        <BadgeMark id={newest.id} size={28} className="shrink-0" />
        <span>
          New badge: {def.name}
          {others > 0 && (
            <span className="text-muted-foreground">
              {" "}(and <span className="font-mono tabular-nums">{others}</span> more)
            </span>
          )}
          . {def.line}
        </span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden />
    </Link>
  )
}
