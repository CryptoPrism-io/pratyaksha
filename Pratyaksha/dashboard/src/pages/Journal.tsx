import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { toast } from "sonner"
import { useDeleteEntry, useToggleBookmark } from "../hooks/useEntries"
import { useJournalList } from "../components/patterns/journal"
import type { Entry } from "../lib/airtable"
import { Button } from "../components/ui/button"
import { BacklogBanner } from "../components/backlog/BacklogBanner"
import { JournalCard } from "../components/journal/JournalCard"
import { EntrySheet } from "../components/journal/EntrySheet"
import { FilterDock } from "../components/journal/FilterDock"
import { EditEntrySheet } from "../components/journal/EditEntrySheet"
import { TypeSheet } from "../components/journal/TypeSheet"
import { DayLabel } from "../components/journal/DayLabel"
import { LABEL } from "../components/journal/folio"
import { formatDay, groupByDay, hasAnyFilter, matchesFilters, NO_FILTERS, type JournalFilters } from "../components/journal/model"

/** Query keys charts and chat citations use to open the list already filtered. */
function filtersFromUrl(params: URLSearchParams): JournalFilters {
  return {
    ...NO_FILTERS,
    type: params.get("type") ?? "",
    mode: params.get("mode") ?? "",
    energy: params.get("energy") ?? "",
    contradiction: params.get("contradiction") ?? "",
    tag: params.get("tag") ?? "",
    day: /^\d{4}-\d{2}-\d{2}$/.test(params.get("date") ?? "") ? params.get("date")! : "",
  }
}

const CLEARED_PARAMS = ["type", "mode", "energy", "contradiction", "tag", "date", "view", "entry"]

function Message({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <h2 className="font-serif text-xl font-medium">{title}</h2>
      <p className="mt-1 max-w-xs text-sm text-muted-foreground">{body}</p>
      <div className="mt-5">{children}</div>
    </div>
  )
}

function Placeholders() {
  return (
    <div className="divide-y border-t" aria-busy="true" aria-label="Loading entries">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="py-4">
          <div className="h-3 w-1/3 animate-pulse rounded-sm bg-muted" />
          <div className="mt-2 h-3 w-3/4 animate-pulse rounded-sm bg-muted" />
        </div>
      ))}
    </div>
  )
}

export function Journal() {
  const { data: entries, isLoading, error, refetch } = useJournalList()
  const deleteEntry = useDeleteEntry()
  const toggleBookmark = useToggleBookmark()
  const [searchParams, setSearchParams] = useSearchParams()

  const [filters, setFilters] = useState<JournalFilters>(() => filtersFromUrl(searchParams))
  const [openId, setOpenId] = useState<string | null>(() => searchParams.get("entry"))
  const [searching, setSearching] = useState(false)
  const [typesOpen, setTypesOpen] = useState(false)
  const [editing, setEditing] = useState<Entry | null>(null)
  const [dockHeight, setDockHeight] = useState(112)

  useEffect(() => {
    if (!CLEARED_PARAMS.some((k) => searchParams.has(k))) return
    if (["type", "mode", "energy", "contradiction", "tag", "date"].some((k) => searchParams.has(k))) {
      setFilters(filtersFromUrl(searchParams))
    }
    if (searchParams.has("entry")) setOpenId(searchParams.get("entry"))
    const next = new URLSearchParams(searchParams)
    CLEARED_PARAMS.forEach((k) => next.delete(k))
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])

  const types = useMemo(() => [...new Set((entries ?? []).map((e) => e.type).filter(Boolean))].sort(), [entries])
  const visible = useMemo(() => (entries ?? []).filter((e) => matchesFilters(e, filters)), [entries, filters])
  const groups = useMemo(() => groupByDay(visible), [visible])
  // The moon shows how much was written that day, whatever the filters hide.
  const writtenOn = useMemo(() => {
    const counts = new Map<string, number>()
    for (const e of entries ?? []) counts.set(e.date.slice(0, 10), (counts.get(e.date.slice(0, 10)) ?? 0) + 1)
    return counts
  }, [entries])
  // A deleted entry stays on screen until its sheet has closed, so the sheets close one history step at a time.
  const lastOpened = useRef<Entry | null>(null)
  const found = entries?.find((e) => e.id === openId) ?? null
  if (found) lastOpened.current = found
  const openEntry = openId ? (found ?? lastOpened.current) : null

  const toggleStar = async (entry: Entry) => {
    try {
      await toggleBookmark.mutateAsync({ recordId: entry.id, bookmarked: !entry.isBookmarked })
      toast.success(entry.isBookmarked ? "Star removed" : "Entry starred")
    } catch {
      toast.error("Could not update the star. Try again.")
    }
  }

  const removeEntry = async (entry: Entry) => {
    try {
      await deleteEntry.mutateAsync(entry.id)
      toast.success("Entry deleted")
      return true
    } catch {
      toast.error("Could not delete the entry. Try again.")
      return false
    }
  }
  const onDockHeight = useCallback((px: number) => setDockHeight(px), [])
  const writeLink = (
    <Button asChild className="min-h-11 px-6 shadow-none">
      <Link to="/write">Write an entry</Link>
    </Button>
  )

  const body = () => {
    if (error) {
      return (
        <Message title="Could not load your journal" body="Something went wrong while fetching your entries.">
          <Button className="min-h-11 px-6 shadow-none" onClick={() => refetch()}>
            Retry
          </Button>
        </Message>
      )
    }
    if (isLoading || !entries) return <Placeholders />
    if (entries.length === 0) {
      return (
        <Message title="Your journal is empty" body="Write a few lines about your day and they will show up here.">
          <Button asChild className="min-h-11 px-6 shadow-none">
            <Link to="/write">Write your first entry</Link>
          </Button>
        </Message>
      )
    }
    if (visible.length === 0 && filters.day) {
      return (
        <Message title={`Nothing written ${formatDay(filters.day) === "Today" || formatDay(filters.day) === "Yesterday" ? formatDay(filters.day).toLowerCase() : "on " + formatDay(filters.day)}`} body="You have no entries for this day.">
          {writeLink}
        </Message>
      )
    }
    if (visible.length === 0) {
      return (
        <Message title="No entries match" body="Nothing fits the filters you have on right now.">
          <Button
            className="min-h-11 px-6 shadow-none"
            onClick={() => {
              setFilters(NO_FILTERS)
              setSearching(false)
            }}
          >
            Clear filters
          </Button>
        </Message>
      )
    }
    return (
      <div className="space-y-5">
        {groups.map((group) => (
          <section key={group.label} aria-label={group.label}>
            {/* !text-xs: a global `.min-h-screen section h2` rule would otherwise set this label at 20px. */}
            <h2 className={`${LABEL} pb-1.5 !text-xs`}>
              <DayLabel date={group.date} count={writtenOn.get(group.date.slice(0, 10)) ?? group.entries.length} />
            </h2>
            <div className="divide-y border-y">
              {group.entries.map((entry) => (
                <JournalCard
                  key={entry.id}
                  entry={entry}
                  onOpen={() => setOpenId(entry.id)}
                  onToggleStar={() => toggleStar(entry)}
                  onEdit={() => setEditing(entry)}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <div
        className="mx-auto max-w-xl px-4 pt-6"
        style={{ paddingBottom: `calc(56px + env(safe-area-inset-bottom) + ${dockHeight}px + 1rem)` }}
      >
        <header className="flex items-baseline justify-between">
          <h1 className="font-serif text-3xl font-medium">Journal</h1>
          {entries && (
            <p className="text-sm text-muted-foreground">
              <span className="font-mono tabular-nums">
                {hasAnyFilter(filters) ? `${visible.length} of ${entries.length}` : entries.length}
              </span>{" "}
              {entries.length === 1 ? "entry" : "entries"}
            </p>
          )}
        </header>
        <BacklogBanner />
        <div className="mt-3 border-t-2 border-foreground pt-4">{body()}</div>
      </div>

      <FilterDock
        filters={filters}
        searching={searching}
        onSearching={setSearching}
        onChange={setFilters}
        onOpenTypes={() => setTypesOpen(true)}
        onHeight={onDockHeight}
      />
      <TypeSheet
        open={typesOpen}
        onOpenChange={setTypesOpen}
        types={types}
        selected={filters.type}
        onSelect={(type) => setFilters((f) => ({ ...f, type }))}
      />
      <EntrySheet
        entry={openEntry}
        onClose={() => setOpenId(null)}
        onToggleStar={toggleStar}
        onEdit={setEditing}
        onDelete={removeEntry}
        deleting={deleteEntry.isPending}
      />
      <EditEntrySheet entry={editing} onClose={() => setEditing(null)} />
    </div>
  )
}
