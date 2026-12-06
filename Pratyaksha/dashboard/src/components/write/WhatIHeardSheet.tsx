import { useState } from "react"
import { Check, Smartphone } from "lucide-react"
import { Button } from "../ui/button"
import { BottomSheet } from "./BottomSheet"
import { MonoNumbers } from "./MonoNumbers"
import type { EntryAnalysis } from "../../lib/entryResult"
import type { SaveOutcome } from "./saveOutcome"
import type { Invitation } from "../../lib/unlocks/engine"
import { InviteLine } from "../unlocks/InviteLine"
import { Bloom } from "../soul/Bloom"
import { describeBloom } from "../soul/bloomModel"
import type { SavedBloom } from "./savedBloom"
import type { ShareCard } from "../../lib/share/types"
import { ShareWinTrigger } from "../share/cardShareButton"
import { ShareCardDialog } from "../share/ShareCardDialog"

interface WhatIHeardSheetProps {
  /** Null while nothing has been saved; the sheet stays mounted so Back can close it. */
  outcome: SaveOutcome | null
  rewardLine: string
  /** At most one invitation to go deeper (preview only). */
  invite?: Invitation | null
  /** This week's flower with a petal for the entry just saved. */
  bloom?: SavedBloom | null
  /** A win this save completed, offered as a card to share. */
  win?: ShareCard | null
  onWriteAnother: () => void
  onDone: () => void
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <p className="flex items-baseline justify-between gap-4 border-t border-border py-2 text-sm">
      <span className="text-muted-foreground">{label}: </span>
      <span className="font-medium">{value}</span>
    </p>
  )
}

function Analysed({ analysis }: { analysis: EntryAnalysis }) {
  const { type, mode, summary, snapshot, nextAction } = analysis
  const line = summary ?? snapshot
  return (
    <>
      {line && <p className="font-serif text-xl leading-snug">{line}</p>}
      {(type || mode) && (
        <div className="mt-3 border-b border-border">
          {type && <Fact label="Type" value={type} />}
          {mode && <Fact label="Mood" value={mode} />}
        </div>
      )}
      {nextAction && (
        <p className="mt-3 text-sm leading-relaxed">
          <span className="font-medium">Next step: </span>
          {nextAction}
        </p>
      )}
    </>
  )
}

interface Wording {
  title: string
  /** Where the entry is now, in a word or two above the details. */
  where: string
  body: string | null
  onDevice: boolean
}

function wordingFor(outcome: SaveOutcome | null): Wording {
  if (!outcome) return { title: "", where: "", body: null, onDevice: false }
  switch (outcome.kind) {
    case "analysed":
      return { title: "What I heard", where: "Saved in your journal", body: null, onDevice: false }
    case "pending":
      return {
        title: "Analysis will follow",
        where: "Saved in your journal",
        body: "Your words are saved. The analysis is still running and will appear in your journal when it's ready.",
        onDevice: false,
      }
    case "on-device":
      return {
        title: "Saved on this phone",
        where: "Not sent yet",
        body: outcome.deviceOnline
          ? "The server didn't answer just now, so your entry is kept on this phone. It will be sent automatically."
          : "You're offline, so your entry is kept on this phone. It will be sent automatically when you're back online.",
        onDevice: true,
      }
  }
}

/** Shown after every successful save: what the AI understood, or where the entry is while it waits. */
export function WhatIHeardSheet({ outcome, rewardLine, invite, bloom, win, onWriteAnother, onDone }: WhatIHeardSheetProps) {
  const { title, where, body, onDevice } = wordingFor(outcome)
  const Icon = onDevice ? Smartphone : Check
  // This sheet steps aside while the card is open: two layers would both answer Escape, Back and Tab.
  const [sharing, setSharing] = useState(false)
  return (
    <>
    <BottomSheet
      open={outcome !== null && !sharing}
      title={title}
      onDismiss={onWriteAnother}
      footer={
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" className="h-12 rounded border-border bg-transparent text-base shadow-none hover:bg-transparent hover:text-primary" onClick={onWriteAnother}>
            Write another
          </Button>
          <Button className="h-12 rounded text-base shadow-none" onClick={onDone}>
            Done
          </Button>
        </div>
      }
    >
      <p
        className={
          onDevice
            ? "mb-3 flex items-center gap-2 border-t-2 border-foreground pt-3 text-xs text-muted-foreground"
            : "mb-3 flex items-center gap-2 border-t-2 border-foreground pt-3 text-xs text-positive"
        }
      >
        <Icon className="h-4 w-4" aria-hidden />
        {where}
      </p>
      {outcome?.kind === "analysed" ? (
        <Analysed analysis={outcome.analysis} />
      ) : (
        <p className="text-base leading-relaxed">{body}</p>
      )}
      {/* Beside the words, not above them: a taller sheet would push the invitation under the buttons. */}
      <div className="mt-3 flex items-center gap-3">
        {bloom && (
          <Bloom
            petals={bloom.petals}
            freshKey={bloom.freshKey}
            size={84}
            label={`This week's flower with a new petal. ${describeBloom(bloom.petals, "entry")}`}
            className="shrink-0"
          />
        )}
        <div className="space-y-1 text-xs text-muted-foreground">
          {bloom && <p>A new petal opened in this week's flower.</p>}
          <p>
            <MonoNumbers text={rewardLine} />
          </p>
        </div>
      </div>
      {win && <ShareWinTrigger label="Share this win" onClick={() => setSharing(true)} />}
      {invite && <InviteLine invite={invite} onFollow={onWriteAnother} />}
    </BottomSheet>
    {/* Back on the next tick: the Escape that closes the card is still travelling and would dismiss this sheet too. */}
    <ShareCardDialog card={sharing ? (win ?? null) : null} onClose={() => setTimeout(() => setSharing(false), 0)} />
    </>
  )
}
