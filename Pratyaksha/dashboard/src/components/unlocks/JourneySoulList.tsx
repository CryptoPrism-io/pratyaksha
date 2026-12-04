import { Link } from "react-router-dom"
import { TOPICS } from "../gamification/SoulMappingProgress"
import { useJourney } from "../../hooks/useJourney"
import type { StepState } from "../../lib/unlocks/engine"
import type { SoulTier } from "../../lib/unlocks/ladder"
import { shortDate, topicLink } from "./links"

type SoulStep = StepState & { kind: "soul" }

const LEVELS: { tier: SoulTier; label: string; description: string }[] = [
  { tier: "surface", label: "Surface", description: "Easy starting points" },
  { tier: "deep", label: "Deep", description: "Needs some reflection" },
  { tier: "core", label: "Core", description: "The most personal" },
]

function Status({ step }: { step: SoulStep }) {
  const last = step.answeredOn[step.answeredOn.length - 1]
  if (last) {
    return (
      <span className="text-xs text-muted-foreground">
        answered <span className="font-mono tabular-nums">{shortDate(last)}</span>
        {step.dueAgain && <span className="text-primary"> · due again</span>}
      </span>
    )
  }
  if (step.open) return <span className="text-xs text-primary">Write</span>
  return (
    <span className="text-xs text-muted-foreground">
      opens at <span className="font-mono tabular-nums">{step.at.toLocaleString("en-US")}</span> karma
    </span>
  )
}

/**
 * Soul Mapping in preview: every topic stays usable; the list only says which are open on the
 * journey, when the rest open, and when each was last answered.
 */
export function JourneySoulList() {
  const { state } = useJourney()
  const soul = state.steps.filter((s): s is SoulStep => s.kind === "soul")
  const open = soul.filter((s) => s.open).length

  return (
    <div className="space-y-6">
      <p className="text-sm" data-testid="soul-summary">
        <span className="font-mono tabular-nums">{state.earned.toLocaleString("en-US")}</span> karma earned ·{" "}
        <span className="font-mono tabular-nums">{open}</span> of <span className="font-mono tabular-nums">{soul.length}</span> topics open
      </p>
      {LEVELS.map(({ tier, label, description }) => {
        const steps = soul.filter((s) => s.tier === tier)
        const answered = steps.filter((s) => s.answeredOn.length > 0).length
        return (
          <div key={tier}>
            <div className="flex items-baseline justify-between gap-4 pb-1">
              <h3 className="font-serif text-base font-medium">
                {label}
                <span className="ml-2 font-sans text-xs font-normal text-muted-foreground">{description}</span>
              </h3>
              <span className="font-mono text-sm tabular-nums text-muted-foreground" aria-label={`${answered} of ${steps.length} answered`}>
                {answered}/{steps.length}
              </span>
            </div>
            <ul className="border-b border-border">
              {steps.map((step) => (
                <li key={step.id} className="border-t border-border">
                  <Link
                    to={topicLink(step.topic)}
                    className="flex min-h-11 w-full items-center justify-between gap-4 py-2 text-left text-sm transition-colors hover:text-primary"
                  >
                    <span className={step.open ? undefined : "text-muted-foreground"}>{TOPICS[step.topic].name}</span>
                    <Status step={step} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </div>
  )
}
