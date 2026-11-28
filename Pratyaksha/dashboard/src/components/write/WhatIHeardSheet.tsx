import { Check, Clock, WifiOff } from "lucide-react"
import { Button } from "../ui/button"
import { BottomSheet } from "./BottomSheet"
import type { EntryAnalysis } from "../../lib/entryResult"
import type { SaveOutcome } from "./saveOutcome"

interface WhatIHeardSheetProps {
  outcome: SaveOutcome
  rewardLine: string
  onWriteAnother: () => void
  onDone: () => void
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <span className="rounded-full border px-3 py-1 text-sm">
      <span className="text-muted-foreground">{label}: </span>
      {value}
    </span>
  )
}

function Analysed({ analysis }: { analysis: EntryAnalysis }) {
  const { type, mode, summary, snapshot, nextAction } = analysis
  const line = summary ?? snapshot
  return (
    <>
      <h2 className="text-lg font-semibold">What I heard</h2>
      {(type || mode) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {type && <Fact label="Type" value={type} />}
          {mode && <Fact label="Mood" value={mode} />}
        </div>
      )}
      {line && <p className="mt-4 text-base leading-relaxed">{line}</p>}
      {nextAction && (
        <p className="mt-4 rounded-lg bg-muted/60 p-3 text-sm">
          <span className="font-medium">Try next: </span>
          {nextAction}
        </p>
      )}
    </>
  )
}

const HONEST_VARIANTS = {
  pending: {
    Icon: Clock,
    title: "Saved. Analysis will follow.",
    body: "Your words are safe. What I heard will show in your journal once the analysis finishes.",
  },
  offline: {
    Icon: WifiOff,
    title: "Kept on this device.",
    body: "You're offline. The entry will be sent and analysed when you're back online.",
  },
} as const

/** Shown after every successful save: what the AI understood, or an honest note that it hasn't yet. */
export function WhatIHeardSheet({ outcome, rewardLine, onWriteAnother, onDone }: WhatIHeardSheetProps) {
  const honest = outcome.kind === "analysed" ? null : HONEST_VARIANTS[outcome.kind]
  return (
    <BottomSheet title={honest?.title ?? "What I heard"} onDismiss={onWriteAnother}>
      {!honest && (
        <p className="mb-3 flex items-center gap-2 text-sm font-medium text-teal-600 dark:text-teal-400">
          <Check className="h-4 w-4" aria-hidden />
          Saved
        </p>
      )}
      <div>
        {outcome.kind === "analysed" ? (
          <Analysed analysis={outcome.analysis} />
        ) : honest && (
          <>
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <honest.Icon className="h-5 w-5 text-amber-600 dark:text-amber-400" aria-hidden />
              {honest.title}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">{honest.body}</p>
          </>
        )}
      </div>
      <p className="mt-4 text-sm text-muted-foreground">{rewardLine}</p>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <Button variant="outline" className="h-12 text-base" onClick={onWriteAnother}>
          Write another
        </Button>
        <Button className="h-12 text-base" onClick={onDone}>
          Done
        </Button>
      </div>
    </BottomSheet>
  )
}
