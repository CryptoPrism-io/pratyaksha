// Karma: the balance in the classic header, and one plain line on the Profile page.
import { useKarma } from "../../contexts/KarmaContext"
import { KARMA_REWARDS, KARMA_COSTS } from "../../lib/gamificationStorage"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../ui/tooltip"
import { cn } from "../../lib/utils"

interface KarmaDisplayProps {
  compact?: boolean
  showTooltip?: boolean
  className?: string
}

/** What karma is for, as the rest of the app charges and pays it. */
function KarmaRules() {
  return (
    <ul className="space-y-1 text-xs">
      <li className="flex justify-between gap-4 border-t pt-1"><span>Each journal entry</span><span className="font-mono tabular-nums">+{KARMA_REWARDS.JOURNAL_ENTRY}</span></li>
      <li className="flex justify-between gap-4 border-t pt-1"><span>A Soul Mapping topic, first time</span><span className="font-mono tabular-nums">+{KARMA_REWARDS.SOUL_MAPPING_COMPLETE}</span></li>
      <li className="flex justify-between gap-4 border-t pt-1"><span>Opening Today, daily</span><span className="font-mono tabular-nums">+{KARMA_REWARDS.DAILY_DASHBOARD_VIEW}</span></li>
      <li className="flex justify-between gap-4 border-t pt-1"><span>A chat message</span><span className="font-mono tabular-nums">−{KARMA_COSTS.AI_CHAT_RAMA} to −{KARMA_COSTS.AI_CHAT_SHIVA}</span></li>
      <li className="flex justify-between gap-4 border-t pt-1"><span>A chart explanation</span><span className="font-mono tabular-nums">−{KARMA_COSTS.AI_CHART_EXPLAINER}</span></li>
    </ul>
  )
}

export function KarmaDisplay({ compact = false, showTooltip = true, className }: KarmaDisplayProps) {
  const { karma, isUnlimited } = useKarma()
  const shown = isUnlimited ? "Unlimited" : karma.toLocaleString()

  const content = (
    <span className={cn("flex items-center gap-1.5 px-2 py-1 text-sm transition-colors hover:text-foreground", className)}>
      <span className="font-mono font-medium tabular-nums">{shown}</span>
      <span className="text-muted-foreground">{compact ? "karma" : "Karma"}</span>
    </span>
  )

  if (!showTooltip) return content

  return (
    <TooltipProvider>
      <Tooltip delayDuration={300}>
        <TooltipTrigger asChild>{content}</TooltipTrigger>
        <TooltipContent side="bottom" className="w-64 p-3">
          <p className="mb-2 text-sm">You earn karma by writing. Chat messages spend it.</p>
          <KarmaRules />
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

/** The Profile page's karma section body: the balance in mono and what it is for. */
export function KarmaDisplayExpanded({ className }: { className?: string }) {
  const { karma, isUnlimited } = useKarma()
  return (
    <div className={className}>
      <p className="text-sm">
        You have{" "}
        <span className="font-mono font-medium tabular-nums">{isUnlimited ? "unlimited" : karma.toLocaleString()}</span>{" "}
        karma. You earn it by writing; chat messages and chart explanations spend it.
      </p>
      <details className="mt-2 text-sm">
        <summary className="flex min-h-11 cursor-pointer items-center text-muted-foreground transition-colors hover:text-foreground">
          How karma is earned and spent
        </summary>
        <div className="pb-2">
          <KarmaRules />
        </div>
      </details>
    </div>
  )
}
