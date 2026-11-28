import { createPortal } from "react-dom"
import { Search, X } from "lucide-react"
import { DOCK_ABOVE_TAB_BAR } from "../../lib/thumbLayout"
import { cn } from "../../lib/utils"
import { activeFilters, type JournalFilters } from "./model"

interface FilterDockProps {
  filters: JournalFilters
  searching: boolean
  onSearching: (on: boolean) => void
  onChange: (next: JournalFilters) => void
  onOpenTypes: () => void
}

const chip = "inline-flex min-h-11 min-w-11 shrink-0 justify-center items-center gap-1.5 rounded-full border px-3 text-sm font-medium"

function Chip({ active, onClick, children }: { active?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(chip, active ? "border-primary bg-primary text-primary-foreground" : "bg-background")}
    >
      {children}
    </button>
  )
}

/** Labelled filters docked above the tab bar. Search swaps the chips for a text field. */
export function FilterDock({ filters, searching, onSearching, onChange, onOpenTypes }: FilterDockProps) {
  const active = activeFilters(filters).filter((a) => a.key !== "type")
  const set = (patch: Partial<JournalFilters>) => onChange({ ...filters, ...patch })

  // Portaled because the app shell's backdrop-filter would otherwise become the containing block for position: fixed.
  return createPortal(
    <div className={cn(DOCK_ABOVE_TAB_BAR, "z-30 border-t bg-background/95 backdrop-blur")}>
      {active.length > 0 && (
        <div className="flex gap-2 overflow-x-auto px-4 pt-2">
          {active.map((a) => (
            <button
              key={a.key}
              type="button"
              onClick={() => set({ [a.key]: "" })}
              aria-label={`Clear filter ${a.label}`}
              className={cn(chip, "border-primary/40 bg-primary/10")}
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
            className="min-h-11 min-w-0 flex-1 rounded-full border bg-background px-4 text-base"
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
        <div className="flex gap-1.5 overflow-x-auto px-4 py-2">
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
            {filters.type ? `Type: ${filters.type}` : "Type"}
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
