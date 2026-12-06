import { Check, Laptop } from "lucide-react"
import { Link } from "react-router-dom"
import { Button } from "../../ui/button"
import type { EntryAnalysis } from "../../../lib/entryResult"
import { MonoNumbers } from "../../write/MonoNumbers"
import type { SaveOutcome } from "../../write/saveOutcome"
import type { Invitation } from "../../../lib/unlocks/engine"
import { InviteLine } from "../../unlocks/InviteLine"
import { Bloom } from "../../soul/Bloom"
import { describeBloom } from "../../soul/bloomModel"
import type { SavedBloom } from "../soul/savedBloom"
import type { ShareCard } from "../../../lib/share/types"
import { ShareWinButton } from "../../share/cardShareButton"

interface SaveResultProps {
  outcome: SaveOutcome
  /** This week as a flower, with the petal this entry added. */
  bloom: SavedBloom
  rewardLine: string
  /** At most one invitation to go deeper (preview only). */
  invite?: Invitation | null
  /** A win this save completed, offered as a card to share. */
  win?: ShareCard | null
  onWriteAnother: () => void
}

interface Wording {
  title: string
  /** Where the entry is now, in a few words above the details. */
  where: string
  body: string | null
  onDevice: boolean
}

/** The phone sheet's wording, for a computer. */
function wordingFor(outcome: SaveOutcome): Wording {
  switch (outcome.kind) {
    case "analysed":
      return { title: "What I heard", where: "Saved in your journal", body: null, onDevice: false }
    case "pending":
      return {
        title: "Saved. Analysis will follow.",
        where: "Saved in your journal",
        body: "The analysis is still running and will appear in your journal when it's ready.",
        onDevice: false,
      }
    case "on-device":
      return {
        title: "Saved on this computer",
        where: "Not sent yet",
        body: outcome.deviceOnline
          ? "The server didn't answer just now, so your entry is kept on this computer. It will be sent automatically."
          : "You're offline, so your entry is kept on this computer. It will be sent automatically when you're back online.",
        onDevice: true,
      }
  }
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

/** What the AI understood, or where the entry is while it waits; a ruled section under the editor after Save. */
export function SaveResult({ outcome, bloom, rewardLine, invite, win, onWriteAnother }: SaveResultProps) {
  const { title, where, body, onDevice } = wordingFor(outcome)
  const Icon = onDevice ? Laptop : Check
  return (
    <section aria-labelledby="save-result-title" className="border-t-2 border-foreground pt-4">
      <div className="flex items-start gap-8">
        <div className="min-w-0 flex-1">
      <p
        className={
          onDevice
            ? "flex items-center gap-2 text-xs text-muted-foreground"
            : "flex items-center gap-2 text-xs text-positive"
        }
      >
        <Icon className="h-4 w-4" aria-hidden />
        {where}
      </p>
      <h2 id="save-result-title" className="mb-3 mt-1 font-serif text-2xl font-medium">
        {title}
      </h2>
      {outcome.kind === "analysed" ? (
        <Analysed analysis={outcome.analysis} />
      ) : (
        <p className="text-base leading-relaxed">{body}</p>
      )}
      {rewardLine && (
        <p className="mt-3 text-xs text-muted-foreground">
          <MonoNumbers text={rewardLine} />
        </p>
      )}
        </div>
        <figure className="w-48 shrink-0 text-center" data-testid="saved-bloom">
          <Bloom petals={bloom.petals} size={150} freshKey={bloom.freshKey} label={`Your week with a new petal. ${describeBloom(bloom.petals, "entry")}`} className="mx-auto block" />
          <figcaption className="mt-1 text-xs text-muted-foreground">A new petal opened for today.</figcaption>
        </figure>
      </div>
      {invite && <InviteLine invite={invite} onFollow={onWriteAnother} />}
      <div className="mt-4 flex items-center gap-2">
        <Button variant="outline" className="h-10 rounded border-border bg-transparent shadow-none hover:bg-transparent hover:text-primary" onClick={onWriteAnother}>
          Write another
        </Button>
        <Button asChild variant="ghost" className="h-10 rounded hover:bg-transparent hover:text-primary">
          <Link to="/journal">Open journal</Link>
        </Button>
        {win && <ShareWinButton card={win} label="Share this win" className="ml-2" />}
      </div>
    </section>
  )
}
