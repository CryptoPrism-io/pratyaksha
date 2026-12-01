import { Check, Smartphone } from "lucide-react"
import { Button } from "../ui/button"
import { BottomSheet } from "./BottomSheet"
import type { EntryAnalysis } from "../../lib/entryResult"
import type { SaveOutcome } from "./saveOutcome"

interface WhatIHeardSheetProps {
  /** Null while nothing has been saved; the sheet stays mounted so Back can close it. */
  outcome: SaveOutcome | null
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
      {(type || mode) && (
        <div className="flex flex-wrap gap-2">
          {type && <Fact label="Type" value={type} />}
          {mode && <Fact label="Mood" value={mode} />}
        </div>
      )}
      {line && <p className="mt-4 text-base leading-relaxed">{line}</p>}
      {nextAction && (
        <p className="mt-4 rounded-lg bg-muted/60 p-3 text-sm">
          <span className="font-medium">Next step: </span>
          {nextAction}
        </p>
      )}
    </>
  )
}

interface Wording {
  title: string
  body: string | null
  onDevice: boolean
}

function wordingFor(outcome: SaveOutcome | null): Wording {
  if (!outcome) return { title: "", body: null, onDevice: false }
  switch (outcome.kind) {
    case "analysed":
      return { title: "Saved. Here's what I heard.", body: null, onDevice: false }
    case "pending":
      return {
        title: "Saved.",
        body: "Your entry is in your journal. The analysis will appear there shortly.",
        onDevice: false,
      }
    case "on-device":
      return {
        title: "Saved on this phone.",
        body: outcome.deviceOnline
          ? "The server couldn't be reached just now. The entry will be sent automatically when it answers."
          : "It will be sent when the connection is back.",
        onDevice: true,
      }
  }
}

/** Shown after every successful save: what the AI understood, or where the entry is while it waits. */
export function WhatIHeardSheet({ outcome, rewardLine, onWriteAnother, onDone }: WhatIHeardSheetProps) {
  const { title, body, onDevice } = wordingFor(outcome)
  const Icon = onDevice ? Smartphone : Check
  return (
    <BottomSheet
      open={outcome !== null}
      title={title}
      onDismiss={onWriteAnother}
      footer={
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" className="h-12 text-base" onClick={onWriteAnother}>
            Write another
          </Button>
          <Button className="h-12 text-base" onClick={onDone}>
            Done
          </Button>
        </div>
      }
    >
      <p
        className={
          onDevice
            ? "mb-3 flex items-center gap-2 text-sm font-medium text-muted-foreground"
            : "mb-3 flex items-center gap-2 text-sm font-medium text-teal-600 dark:text-teal-400"
        }
      >
        <Icon className="h-4 w-4" aria-hidden />
        {onDevice ? "Kept on this phone" : "In your journal"}
      </p>
      {outcome?.kind === "analysed" ? (
        <Analysed analysis={outcome.analysis} />
      ) : (
        <p className="text-base leading-relaxed">{body}</p>
      )}
      <p className="mt-4 text-sm text-muted-foreground">{rewardLine}</p>
    </BottomSheet>
  )
}
