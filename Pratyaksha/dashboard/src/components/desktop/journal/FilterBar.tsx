import { X } from "lucide-react"
import { cn } from "../../../lib/utils"
import { ACTIVE_FILTER, toggleClass } from "../../journal/folio"
import { activeFilters, type JournalFilters } from "../../journal/model"

interface FilterBarProps {
  filters: JournalFilters
  types: string[]
  onChange: (next: JournalFilters) => void
}

const control = "inline-flex min-h-8 items-center rounded border border-border bg-transparent px-3 text-sm transition-colors"

function Preset({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(control, "font-medium", toggleClass(active))}
    >
      {children}
    </button>
  )
}

/** The phone's filters, laid out as one labelled row above the list. */
export function FilterBar({ filters, types, onChange }: FilterBarProps) {
  const set = (patch: Partial<JournalFilters>) => onChange({ ...filters, ...patch })
  const active = activeFilters(filters).filter((a) => a.key !== "type")
  return (
    <div className="space-y-2">
      <div role="group" aria-label="Filters" className="flex flex-wrap items-center gap-2">
        <Preset active={filters.preset === "all"} onClick={() => set({ preset: "all" })}>
          All
        </Preset>
        <Preset active={filters.preset === "starred"} onClick={() => set({ preset: "starred" })}>
          Starred
        </Preset>
        <Preset active={filters.preset === "week"} onClick={() => set({ preset: "week" })}>
          This week
        </Preset>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          Type
          <select
            value={filters.type}
            onChange={(e) => set({ type: e.target.value })}
            className={cn(control, "pr-2 text-foreground hover:border-foreground/40")}
          >
            <option value="">Any type</option>
            {types.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-1 items-center gap-2 text-sm text-muted-foreground">
          Search
          <input
            type="search"
            value={filters.search}
            onChange={(e) => set({ search: e.target.value })}
            placeholder="Words, mood or tag"
            className={cn(control, "min-w-0 flex-1 text-foreground placeholder:text-muted-foreground")}
          />
        </label>
      </div>
      {active.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Active filters">
          {active.map((a) => (
            <li key={a.key}>
              <button
                type="button"
                onClick={() => set({ [a.key]: "" })}
                className={cn(control, "gap-1.5", ACTIVE_FILTER)}
              >
                {a.label}
                <X className="h-3.5 w-3.5" aria-hidden />
                <span className="sr-only">Clear this filter</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
