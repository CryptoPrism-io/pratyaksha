import { Star } from "lucide-react"
import type { Entry } from "../../../lib/airtable"
import { cn } from "../../../lib/utils"
import { DayLabel } from "../../journal/DayLabel"
import { PetalGlyph } from "../../soul/glyphs"
import { LABEL } from "../../journal/folio"
import { TONE_LABEL, isWaitingForAnalysis, statusLabel, toneOf, type DayGroup } from "../../journal/model"
import { daySummary, rowWords } from "../../journal/voice"

interface EntryListProps {
  groups: DayGroup[]
  /** Every entry of each day (YYYY-MM-DD), whatever the filters hide, so a day's moon and words stay true. */
  days?: ReadonlyMap<string, Entry[]>
  selectedId: string | null
  onSelect: (id: string) => void
}

function Row({ entry, selected, onSelect }: { entry: Entry; selected: boolean; onSelect: () => void }) {
  const waiting = isWaitingForAnalysis(entry)
  const tone = toneOf(entry)
  const { excerpt, title } = rowWords(entry)
  return (
    <button
      type="button"
      data-entry-id={entry.id}
      aria-current={selected ? "true" : undefined}
      onClick={onSelect}
      className={cn(
        "block min-h-8 w-full border-l-2 py-2.5 pl-3 pr-2 text-left transition-colors hover:bg-muted/50",
        selected ? "border-primary bg-muted/60" : "border-transparent",
      )}
    >
      {excerpt && <span className="line-clamp-2 break-words font-serif text-base leading-snug text-foreground">{excerpt}</span>}
      <span className={cn("flex items-center gap-1.5 text-[0.8125rem] text-muted-foreground", excerpt && "mt-1")}>
        {waiting ? (
          <span>{statusLabel(entry)}</span>
        ) : (
          <>
            <span role="img" aria-label={TONE_LABEL[tone]} className="shrink-0">
              <PetalGlyph tone={tone} size={14} className="block" />
            </span>
            <span className="shrink-0 font-medium text-foreground">{entry.inferredMode || "No mood yet"}</span>
            <span className="shrink-0">· {entry.type || "Entry"}</span>
          </>
        )}
        {title && <span className={cn("min-w-0 truncate", !excerpt && "text-foreground")}>· {title}</span>}
        {entry.isBookmarked && (
          <span className="ml-auto flex shrink-0 items-center gap-1 pl-1 text-xs">
            <Star className="h-3.5 w-3.5 fill-current text-primary" aria-hidden />
            Starred
          </span>
        )}
      </span>
    </button>
  )
}

/** Entries grouped by day, newest first, as ruled rows. */
export function EntryList({ groups, days, selectedId, onSelect }: EntryListProps) {
  return (
    <div>
      {groups.map((group) => {
        const all = days?.get(group.date.slice(0, 10)) ?? group.entries
        return (
        <section key={group.label} aria-label={group.label}>
          <h2 className={cn(LABEL, "sticky top-0 z-10 border-b bg-background px-3 pb-1.5 pt-3")}>
            <DayLabel date={group.date} count={all.length} note={daySummary(all)} />
          </h2>
          <div className="divide-y">
            {group.entries.map((entry) => (
              <Row key={entry.id} entry={entry} selected={entry.id === selectedId} onSelect={() => onSelect(entry.id)} />
            ))}
          </div>
        </section>
        )
      })}
    </div>
  )
}
