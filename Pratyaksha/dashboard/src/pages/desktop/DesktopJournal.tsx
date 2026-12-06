import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { toast } from "sonner"
import { useDeleteEntry, useToggleBookmark } from "../../hooks/useEntries"
import { useJournalList } from "../../components/patterns/journal"
import type { Entry } from "../../lib/airtable"
import { Button } from "../../components/ui/button"
import { BacklogBanner } from "../../components/backlog/BacklogBanner"
import { PageHeader } from "../../components/desktop/PageHeader"
import { FilterBar } from "../../components/desktop/journal/FilterBar"
import { EntryList } from "../../components/desktop/journal/EntryList"
import { ReadingPane } from "../../components/desktop/journal/ReadingPane"
import { JournalMessage } from "../../components/journal/JournalMessage"
import { JournalOpening, useJournalReader } from "../../components/journal/JournalOpening"
import { groupByDay, hasAnyFilter, matchesFilters, NO_FILTERS, type JournalFilters } from "../../components/journal/model"
import { emptyMessage, entriesByDay } from "../../components/journal/voice"

const FILTER_PARAMS = ["type", "mode", "energy", "contradiction", "tag", "date"]
/** Keys classic and chart links carry that are consumed on arrival; `entry` stays so Back and links work. */
const CONSUMED_PARAMS = [...FILTER_PARAMS, "view"]

function filtersFromUrl(params: URLSearchParams): JournalFilters {
  const date = params.get("date") ?? ""
  return {
    ...NO_FILTERS,
    type: params.get("type") ?? "",
    mode: params.get("mode") ?? "",
    energy: params.get("energy") ?? "",
    contradiction: params.get("contradiction") ?? "",
    tag: params.get("tag") ?? "",
    day: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "",
  }
}

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  if (!el) return false
  return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)
}

function Placeholders() {
  return (
    <div className="divide-y" aria-busy="true" aria-label="Loading entries">
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="py-3">
          <div className="h-3 w-1/3 animate-pulse rounded-sm bg-muted" />
          <div className="mt-2 h-3 w-2/3 animate-pulse rounded-sm bg-muted" />
        </div>
      ))}
    </div>
  )
}

export function DesktopJournal() {
  const { data: entries, isLoading, error, refetch } = useJournalList()
  const deleteEntry = useDeleteEntry()
  const toggleBookmark = useToggleBookmark()
  const [searchParams, setSearchParams] = useSearchParams()
  const [filters, setFilters] = useState<JournalFilters>(() => filtersFromUrl(searchParams))
  const [editing, setEditing] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!CONSUMED_PARAMS.some((k) => searchParams.has(k))) return
    if (FILTER_PARAMS.some((k) => searchParams.has(k))) setFilters(filtersFromUrl(searchParams))
    const next = new URLSearchParams(searchParams)
    CONSUMED_PARAMS.forEach((k) => next.delete(k))
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])

  const types = useMemo(() => [...new Set((entries ?? []).map((e) => e.type).filter(Boolean))].sort(), [entries])
  const visible = useMemo(() => (entries ?? []).filter((e) => matchesFilters(e, filters)), [entries, filters])
  const groups = useMemo(() => groupByDay(visible), [visible])
  const ordered = useMemo(() => groups.flatMap((g) => g.entries), [groups])
  const days = useMemo(() => entriesByDay(entries ?? []), [entries])
  const reader = useJournalReader()

  const urlId = searchParams.get("entry")
  const selected: Entry | null =
    (urlId ? entries?.find((e) => e.id === urlId) : undefined) ?? ordered[0] ?? null

  const select = (id: string | null, replace = false) => {
    setEditing(false)
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (id) next.set("entry", id)
        else next.delete("entry")
        return next
      },
      { replace },
    )
  }

  // Pin the entry shown by default into the address, so a refetch that brings a newer entry to the
  // top cannot swap the reading pane (and an open edit) to a different entry.
  const pinnedId = selected?.id
  useEffect(() => {
    if (urlId || !pinnedId) return
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.set("entry", pinnedId)
        return next
      },
      { replace: true },
    )
  }, [urlId, pinnedId, setSearchParams])

  const toggleStar = async (entry: Entry) => {
    try {
      await toggleBookmark.mutateAsync({ recordId: entry.id, bookmarked: !entry.isBookmarked })
      toast.success(entry.isBookmarked ? "Star removed" : "Entry starred")
    } catch {
      toast.error("Could not update the star. Try again.")
    }
  }

  const removeEntry = async (entry: Entry) => {
    const index = ordered.findIndex((e) => e.id === entry.id)
    const after = ordered[index + 1] ?? ordered[index - 1] ?? null
    try {
      await deleteEntry.mutateAsync(entry.id)
      toast.success("Entry deleted")
      select(after?.id ?? null, true)
      return true
    } catch {
      toast.error("Could not delete the entry. Try again.")
      return false
    }
  }

  const keys = useRef({ ordered, selected, toggleStar, select, editing })
  keys.current = { ordered, selected, toggleStar, select, editing }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return
      // An open edit or dialog owns the keyboard; a letter must not move away from unsaved work.
      if (keys.current.editing || document.querySelector('[role="dialog"],[role="alertdialog"]')) return
      const { ordered: list, selected } = keys.current
      // The address bar is the freshest record of the selection when keys arrive faster than renders.
      const urlEntry = new URLSearchParams(window.location.search).get("entry")
      const current = list.find((x) => x.id === urlEntry) ?? selected
      const key = e.key.toLowerCase()
      if (key === "j" || key === "k") {
        if (list.length === 0) return
        const at = current ? list.findIndex((x) => x.id === current.id) : -1
        const to = list[Math.max(0, Math.min(list.length - 1, at + (key === "j" ? 1 : -1)))]
        keys.current.select(to.id)
        requestAnimationFrame(() =>
          listRef.current?.querySelector(`[data-entry-id="${to.id}"]`)?.scrollIntoView({ block: "nearest" }),
        )
      } else if (key === "s" && current) {
        void keys.current.toggleStar(current)
      } else if (key === "e" && current) {
        e.preventDefault()
        setEditing(true)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const subtitle = entries
    ? `${hasAnyFilter(filters) ? `${visible.length} of ${entries.length}` : entries.length} ${entries.length === 1 ? "entry" : "entries"}. J and K move, S stars, E edits.`
    : undefined

  const clearFilters = () => setFilters(NO_FILTERS)

  const content = () => {
    if (error) {
      return (
        <JournalMessage title="Could not load your journal" body="Something went wrong while fetching your entries.">
          <Button className="min-h-8 shadow-none" onClick={() => refetch()}>
            Retry
          </Button>
        </JournalMessage>
      )
    }
    if (isLoading || !entries) {
      return <Placeholders />
    }
    if (visible.length === 0) {
      const message = emptyMessage(entries.length, filters, reader)
      return (
        <JournalMessage title={message.title} body={message.body} bud={entries.length === 0}>
          {message.action === "clear" ? (
            <Button className="min-h-8 shadow-none" onClick={clearFilters}>
              Clear filters
            </Button>
          ) : (
            <Button asChild className="min-h-8 shadow-none">
              {message.action === "sign-in" ? (
                <Link to="/login">Sign in</Link>
              ) : (
                <Link to="/write">{message.action === "write-first" ? "Write your first entry" : "Write an entry"}</Link>
              )}
            </Button>
          )}
        </JournalMessage>
      )
    }
    return null
  }
  const state = content()
  const showPanes = !state

  return (
    <div>
      <PageHeader title="Journal" subtitle={subtitle} />
      <BacklogBanner />
      {entries && entries.length > 0 && (
        <div className="mb-4 mt-4">
          <JournalOpening entries={entries} reader={reader} wide />
        </div>
      )}
      {entries && entries.length > 0 && (
        <div className="mb-3 mt-3">
          <FilterBar filters={filters} types={types} onChange={setFilters} />
        </div>
      )}
      {!showPanes ? (
        <div className="border-t-2 border-foreground">{state}</div>
      ) : (
        <div className="grid h-[calc(100dvh-21rem)] min-h-[420px] grid-cols-[minmax(300px,380px)_minmax(0,1fr)] gap-8 border-t-2 border-foreground">
          <nav aria-label="Entries" ref={listRef} className="overflow-y-auto border-r">
            <EntryList groups={groups} days={days} selectedId={selected?.id ?? null} onSelect={(id) => select(id)} />
          </nav>
          <div className="overflow-y-auto pr-1 pt-5">
            {selected && (
              <ReadingPane
                key={selected.id}
                entry={selected}
                editing={editing}
                deleting={deleteEntry.isPending}
                onEditingChange={setEditing}
                onToggleStar={() => toggleStar(selected)}
                onDelete={() => removeEntry(selected)}
              />
            )}
          </div>
        </div>
      )}
    </div>
  )
}
