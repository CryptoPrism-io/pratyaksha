import { Star } from "lucide-react"
import type { Entry } from "../../../lib/airtable"
import { cn } from "../../../lib/utils"
import { TONE_DOT, TONE_LABEL, isWaitingForAnalysis, statusLabel, titleOf, toneOf, type DayGroup } from "../../journal/model"

interface EntryListProps {
  groups: DayGroup[]
  selectedId: string | null
  onSelect: (id: string) => void
}

function Row({ entry, selected, onSelect }: { entry: Entry; selected: boolean; onSelect: () => void }) {
  const waiting = isWaitingForAnalysis(entry)
  const tone = toneOf(entry)
  return (
    <button
      type="button"
      data-entry-id={entry.id}
      aria-current={selected ? "true" : undefined}
      onClick={onSelect}
      className={cn(
        "block min-h-8 w-full border-l-2 px-3 py-2.5 text-left hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        selected ? "border-primary bg-muted" : "border-transparent",
      )}
    >
      <span className="flex items-center gap-2 text-sm">
        {waiting ? (
          <span className="font-medium text-muted-foreground">{statusLabel(entry)}</span>
        ) : (
          <>
            <span role="img" aria-label={TONE_LABEL[tone]} className={cn("h-2.5 w-2.5 shrink-0 rounded-full", TONE_DOT[tone])} />
            <span className="font-medium">{entry.inferredMode || "No mood yet"}</span>
            <span className="truncate text-muted-foreground">· {entry.type || "Entry"}</span>
          </>
        )}
        {entry.isBookmarked && (
          <span className="ml-auto flex shrink-0 items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
            <Star className="h-3.5 w-3.5 fill-current" aria-hidden />
            Starred
          </span>
        )}
      </span>
      <span className="mt-1 line-clamp-2 block text-sm leading-snug">{titleOf(entry)}</span>
    </button>
  )
}

/** Entries grouped by day, newest first. */
export function EntryList({ groups, selectedId, onSelect }: EntryListProps) {
  return (
    <div>
      {groups.map((group) => (
        <section key={group.label} aria-label={group.label}>
          <h2 className="sticky top-0 z-10 border-b bg-background px-3 py-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {group.label}
          </h2>
          <div className="divide-y">
            {group.entries.map((entry) => (
              <Row key={entry.id} entry={entry} selected={entry.id === selectedId} onSelect={() => onSelect(entry.id)} />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
