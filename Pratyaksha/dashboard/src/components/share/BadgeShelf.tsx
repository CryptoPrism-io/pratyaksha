import { useEffect, useState } from "react"
import { Link, useLocation } from "react-router-dom"
import { Share2 } from "lucide-react"
import { useAuth } from "../../contexts/AuthContext"
import { useDemoPersona } from "../../contexts/DemoPersonaContext"
import { useBadges } from "../../hooks/useBadges"
import { BADGES, BADGE_GOALS } from "../../lib/share/badges"
import type { BadgeId, ShareCard } from "../../lib/share/types"
import { Section, hairlineButton } from "../profile/ui"
import { BadgeMark } from "./BadgeMark"
import { ShareCardDialog } from "./ShareCardDialog"

const ALL = Object.keys(BADGES) as BadgeId[]

function longDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number)
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

const sentence = (words: string) => `${words.charAt(0).toUpperCase()}${words.slice(1)}.`

/** Profile's badges: what the person has earned, the one that comes next, and the rest, faint. */
export function BadgeShelf() {
  const { user } = useAuth()
  const { personaConfig } = useDemoPersona()
  const { earned, next, loading, error, retry, entryCount } = useBadges()
  const [card, setCard] = useState<ShareCard | null>(null)
  const { hash } = useLocation()

  // Profile scrolls to a section as it opens, before the journal above has loaded and pushed this one down.
  useEffect(() => {
    if (hash !== "#badges" || loading) return
    const t = setTimeout(() => document.getElementById("badges")?.scrollIntoView({ block: "start" }), 150)
    return () => clearTimeout(t)
  }, [hash, loading])

  const have = new Set(earned.map((b) => b.id))
  const later = ALL.filter((id) => !have.has(id) && id !== next?.id)

  let lead: string
  if (error) lead = "Your badges could not be loaded."
  else if (loading) lead = "Loading your badges…"
  else if (entryCount === 0 && earned.length === 0) lead = "Your badges will gather here as you write. The first is one entry away."
  else lead = `Small marks for what you have done. You have ${earned.length} of ${ALL.length}.`

  return (
    <Section
      id="badges"
      title="Badges"
      lead={lead}
      note={!loading && !error && !user ? `From ${personaConfig.name}'s demo journal, not yours.` : undefined}
    >
      {error ? (
        <button type="button" onClick={retry} className={hairlineButton}>
          Try again
        </button>
      ) : loading ? null : (
        <div data-testid="badge-shelf">
          {earned.length > 0 && (
            <ul aria-label="Badges you have earned" className="border-b border-border">
              {earned.map((badge) => {
                const def = BADGES[badge.id]
                return (
                  <li key={badge.id} data-badge-row={badge.id} className="flex items-center gap-4 border-t border-border py-3 first:border-t-0 first:pt-0">
                    <BadgeMark id={badge.id} size={48} className="shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="font-serif text-lg leading-snug">{def.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {def.line}
                        {badge.earnedOn && (
                          <>
                            {" "}
                            <time dateTime={badge.earnedOn} className="whitespace-nowrap font-mono text-xs tabular-nums">
                              {longDate(badge.earnedOn)}
                            </time>
                          </>
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCard({ kind: "badge", badge: badge.id })}
                      aria-label={`Share ${def.name}`}
                      className={hairlineButton}
                    >
                      <Share2 className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                      Share
                    </button>
                  </li>
                )
              })}
            </ul>
          )}

          {next && (
            <div data-testid="badge-next" className="flex items-center gap-4 border-b border-border py-3">
              <BadgeMark id={next.id} size={48} earned={false} className="shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">Next</p>
                <p className="font-serif text-lg leading-snug">{BADGES[next.id].name}</p>
                <p className="text-sm text-muted-foreground">{sentence(next.away)}</p>
              </div>
              {entryCount === 0 && (
                <Link to="/write" className={hairlineButton}>
                  Write an entry
                </Link>
              )}
            </div>
          )}

          {later.length > 0 && (
            <>
              <p id="badges-later" className="mt-5 text-xs text-muted-foreground">
                Still to come
              </p>
              <ul aria-labelledby="badges-later" className="mt-2 grid gap-x-8 gap-y-3 sm:grid-cols-2">
                {later.map((id) => (
                  <li key={id} data-badge-row={id} className="flex items-center gap-3">
                    <BadgeMark id={id} size={36} earned={false} className="shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm">{BADGES[id].name}</p>
                      <p className="text-xs text-muted-foreground">{BADGE_GOALS[id]}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      <ShareCardDialog card={card} onClose={() => setCard(null)} />
    </Section>
  )
}
