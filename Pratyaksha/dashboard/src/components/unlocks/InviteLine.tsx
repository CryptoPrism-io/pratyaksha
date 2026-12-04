import { useEffect, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { ArrowRight } from "lucide-react"
import { useJourney } from "../../hooks/useJourney"
import type { Invitation } from "../../lib/unlocks/engine"
import { EARN } from "../../lib/unlocks/ladder"
import { longDate, stepLink } from "./links"

interface InviteLineProps {
  invite: Invitation
  /** Close the save result before following the link (Write links back to Write). */
  onFollow: () => void
}

function wording(invite: Invitation, now: Date): ReactNode {
  const { label } = invite.step
  const karma = <span className="whitespace-nowrap text-muted-foreground">+<span className="font-mono tabular-nums">{EARN.soulAnswer}</span> karma</span>
  if (invite.kind === "soul" && invite.reason === "season" && invite.lastAnswered) {
    return <>You wrote about {label} on {longDate(invite.lastAnswered, now)}. Want to see what changed? {karma}</>
  }
  if (invite.kind === "soul") return <>This touches {label}. Go deeper on it? {karma}</>
  if (invite.reason === "review") return <>Your {label} vision is 3 months old. Keep, change or drop each line?</>
  return <>Your Life Blueprint has a new area: {label}.</>
}

/** The one invitation after a save: a ruled row that opens the topic or the Blueprint area. */
export function InviteLine({ invite, onFollow }: InviteLineProps) {
  const { noteInvite, now } = useJourney()
  // Shown is what uses up today's (or this week's) invitation.
  useEffect(() => noteInvite(invite), [invite]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Link
      to={stepLink(invite.step)}
      onClick={onFollow}
      data-testid="unlock-invite"
      className="group mt-4 flex min-h-11 items-center justify-between gap-3 border-y border-border py-2 text-sm leading-snug transition-colors hover:text-primary"
    >
      <span>{wording(invite, now)}</span>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden />
    </Link>
  )
}
