import { useEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { Search, X } from "lucide-react"
import { DOCK_ABOVE_TAB_BAR } from "../../lib/thumbLayout"
import { cn } from "../../lib/utils"
import { ACTIVE_FILTER, toggleClass } from "./folio"
import { activeFilters, type JournalFilters } from "./model"

interface FilterDockProps {
  filters: JournalFilters
  searching: boolean
  onSearching: (on: boolean) => void
  onChange: (next: JournalFilters) => void
  onOpenTypes: () => void
  /** Called with the dock's height whenever it changes, so the list can leave room under it. */
  onHeight: (px: number) => void
}

const chip = "inline-flex min-h-11 min-w-11 shrink-0 justify-center items-center gap-1.5 rounded border px-3 text-sm font-medium whitespace-nowrap transition-colors"

function Chip({ active, onClick, children, className }: { active?: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(chip, toggleClass(active), "px-2.5", className)}
    >
      {children}
    </button>
  )
}

/** Labelled filters docked above the tab bar. Search swaps the chips for a text field. */
export function FilterDock({ filters, searching, onSearching, onChange, onOpenTypes, onHeight }: FilterDockProps) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const report = () => onHeight(el.offsetHeight)
    report()
    const ro = new ResizeObserver(report)
    ro.observe(el)
    return () => ro.disconnect()
  }, [onHeight])
  const active = activeFilters(filters)
  const set = (patch: Partial<JournalFilters>) => onChange({ ...filters, ...patch })

  // Portaled because the app shell's backdrop-filter would otherwise become the containing block for position: fixed.
  return createPortal(
    <div ref={ref} className={cn(DOCK_ABOVE_TAB_BAR, "z-30 border-t bg-background")}>
      {active.length > 0 && (
        <div className="flex gap-2 overflow-x-auto px-4 pt-2">
          {active.map((a) => (
            <button
              key={a.key}
              type="button"
              onClick={() => set({ [a.key]: "" })}
              aria-label={`Clear filter ${a.label}`}
              className={cn(chip, ACTIVE_FILTER)}
            >
              {a.label}
              <X className="h-4 w-4" aria-hidden />
              <span className="sr-only">Clear</span>
            </button>
          ))}
        </div>
      )}
      {searching ? (
        <div className="flex items-center gap-2 px-4 py-2">
          <input
            autoFocus
            type="search"
            value={filters.search}
            onChange={(e) => set({ search: e.target.value })}
            placeholder="Search your entries"
            aria-label="Search your entries"
            className="min-h-11 min-w-0 flex-1 rounded border border-border bg-background px-3 text-base placeholder:text-muted-foreground"
          />
          <button
            type="button"
            onClick={() => {
              set({ search: "" })
              onSearching(false)
            }}
            className="inline-flex min-h-11 min-w-11 shrink-0 justify-center items-center px-3 text-sm font-medium"
          >
            Cancel
          </button>
        </div>
      ) : (
        <div className="flex gap-1 px-3 py-2">
          <Chip active={filters.preset === "all"} onClick={() => set({ preset: "all" })}>
            All
          </Chip>
          <Chip active={filters.preset === "starred"} onClick={() => set({ preset: "starred" })}>
            Starred
          </Chip>
          <Chip active={filters.preset === "week"} onClick={() => set({ preset: "week" })}>
            This week
          </Chip>
          <Chip active={Boolean(filters.type)} onClick={onOpenTypes}>
            Type
          </Chip>
          <Chip active={filters.search !== ""} onClick={() => onSearching(true)}>
            <Search className="h-4 w-4" aria-hidden />
            Search
          </Chip>
        </div>
      )}
    </div>,
    document.body,
  )
}
