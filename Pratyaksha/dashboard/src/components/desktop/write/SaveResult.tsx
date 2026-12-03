import { Check, Laptop } from "lucide-react"
import { Link } from "react-router-dom"
import { Button } from "../../ui/button"
import type { EntryAnalysis } from "../../../lib/entryResult"
import type { SaveOutcome } from "../../write/saveOutcome"

interface SaveResultProps {
  outcome: SaveOutcome
  rewardLine: string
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
      {line && <p className="mt-3 text-base leading-relaxed">{line}</p>}
      {nextAction && (
        <p className="mt-3 rounded-lg bg-muted/60 p-3 text-sm">
          <span className="font-medium">Next step: </span>
          {nextAction}
        </p>
      )}
    </>
  )
}

/** What the AI understood, or where the entry is while it waits; shown under the editor after Save. */
export function SaveResult({ outcome, rewardLine, onWriteAnother }: SaveResultProps) {
  const { title, where, body, onDevice } = wordingFor(outcome)
  const Icon = onDevice ? Laptop : Check
  return (
    <section aria-labelledby="save-result-title" className="rounded-xl border p-5">
      <p
        className={
          onDevice
            ? "flex items-center gap-2 text-sm font-medium text-muted-foreground"
            : "flex items-center gap-2 text-sm font-medium text-teal-600 dark:text-teal-400"
        }
      >
        <Icon className="h-4 w-4" aria-hidden />
        {where}
      </p>
      <h2 id="save-result-title" className="mt-1 mb-3 text-lg font-semibold">
        {title}
      </h2>
      {outcome.kind === "analysed" ? (
        <Analysed analysis={outcome.analysis} />
      ) : (
        <p className="text-base leading-relaxed">{body}</p>
      )}
      {rewardLine && <p className="mt-3 text-sm text-muted-foreground">{rewardLine}</p>}
      <div className="mt-4 flex items-center gap-2">
        <Button variant="outline" className="h-10" onClick={onWriteAnother}>
          Write another
        </Button>
        <Button asChild variant="ghost" className="h-10">
          <Link to="/journal">Open journal</Link>
        </Button>
      </div>
    </section>
  )
}
