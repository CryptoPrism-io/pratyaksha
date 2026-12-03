import { Link } from "react-router-dom"
import { primaryAction, secondaryAction, useJournal } from "./journal"
import { Skeleton } from "../ui/skeleton"
import { usePeriod, type Unit } from "./period"

const STEPPABLE: { value: Exclude<Unit, "all">; label: string }[] = [
  { value: "day", label: "Today" },
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
]

/**
 * All time is chosen but this view needs one day, week or month: say so and offer the three.
 * With no entries at all, picking would only lead to another empty page, so it asks for an entry.
 */
export function PickAUnit({ message }: { message: string }) {
  const { chooseRange } = usePeriod()
  const { entries, isLoading } = useJournal()
  if (!isLoading && entries.length === 0) return <EmptyPeriod message="No entries yet." />
  return (
    <div className="rounded-lg border border-dashed p-4" data-testid="pick-a-unit">
      <p className="text-base">{message}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {STEPPABLE.map((u) => (
          <button key={u.value} type="button" onClick={() => chooseRange(u.value)} className={secondaryAction}>
            {u.label}
          </button>
        ))}
      </div>
    </div>
  )
}

/** A period with nothing in it: say so, offer to write, and optionally a way to where the entries are. */
export function EmptyPeriod({
  message,
  alternative,
}: {
  message: string
  alternative?: { label: string; onClick: () => void }
}) {
  return (
    <div className="rounded-lg border border-dashed p-4">
      <p className="text-base">{message}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link to="/write" className={primaryAction}>
          Write an entry
        </Link>
        {alternative && (
          <button type="button" onClick={alternative.onClick} className={secondaryAction}>
            {alternative.label}
          </button>
        )}
      </div>
    </div>
  )
}

export function LoadingLines() {
  return (
    <div className="space-y-2" aria-label="Loading">
      <Skeleton className="h-5 w-3/4" />
      <Skeleton className="h-5 w-1/2" />
    </div>
  )
}

export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="rounded-lg border p-4">
      <p>Your entries could not be loaded. Check your connection and try again.</p>
      <button type="button" onClick={onRetry} className={`${secondaryAction} mt-3`}>
        Try again
      </button>
    </div>
  )
}
