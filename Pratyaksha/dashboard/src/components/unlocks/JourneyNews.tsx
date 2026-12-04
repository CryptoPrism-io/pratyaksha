import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { ArrowRight } from "lucide-react"
import { useJournal } from "../patterns/journal"
import { useJourney } from "../../hooks/useJourney"
import { untilNext, type StepState } from "../../lib/unlocks/engine"
import { cn } from "../../lib/utils"
import { stepLink } from "./links"

/**
 * Today's two quiet lines in preview: what just opened (once per step, ever) and what opens next.
 * What opened stays on screen for this visit, though it is marked announced as soon as it shows.
 */
export function JourneyNews({ className }: { className?: string }) {
  const journey = useJourney()
  const { isLoading } = useJournal()
  const { preview, state, karmaPerDay, markAnnounced } = journey
  const [shown, setShown] = useState<StepState[] | null>(null)

  useEffect(() => {
    if (!preview || shown || isLoading || state.fresh.length === 0) return
    setShown(state.fresh)
    markAnnounced(state.fresh.map((s) => s.id))
  }, [preview, shown, isLoading, state.fresh]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!preview || isLoading) return null
  // Only name steps open now: starting or moving a simulation in preview changes what is open without a reload
  const stillOpen = shown?.filter((s) => state.steps.some((x) => x.id === s.id && x.open)) ?? []
  const newest = stillOpen[stillOpen.length - 1]
  const others = Math.max(0, stillOpen.length - 1)
  const next = state.next
  const pace = untilNext(state, karmaPerDay)
  if (!newest && !next) return null

  return (
    <div className={cn("text-sm", className)} data-testid="unlock-news">
      {newest && (
        <Link
          to={stepLink(newest)}
          className="group flex min-h-11 items-center justify-between gap-3 border-b border-border py-2 transition-colors hover:text-primary"
        >
          <span>
            New: {newest.label}
            {others > 0 && (
              <span className="text-muted-foreground">
                {" "}(and <span className="font-mono tabular-nums">{others}</span> more, listed in Profile)
              </span>
            )}
            . Write about it when it fits.
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden />
        </Link>
      )}
      {next && (
        <p className="pt-2 text-xs text-muted-foreground">
          Next: {next.label} opens at <span className="font-mono tabular-nums">{next.at.toLocaleString("en-US")}</span> karma
          {pace && <> — {pace}</>}
        </p>
      )}
    </div>
  )
}
