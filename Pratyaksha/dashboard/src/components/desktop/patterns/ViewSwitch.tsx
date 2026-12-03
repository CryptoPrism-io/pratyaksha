import { useRef, type KeyboardEvent } from "react"
import { cn } from "../../../lib/utils"

export type View = "overview" | "summaries" | "compare"

export const VIEWS: { value: View; label: string }[] = [
  { value: "overview", label: "Overview" },
  { value: "summaries", label: "Summaries" },
  { value: "compare", label: "Compare" },
]

export function parseView(value: string | null): View {
  return value === "summaries" || value === "compare" ? value : "overview"
}

/** Overview, Summaries and Compare as one segmented switch. Arrow keys move between them. */
export function ViewSwitch({ value, onChange }: { value: View; onChange: (view: View) => void }) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const onKeyDown = (e: KeyboardEvent, index: number) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = (index + step + VIEWS.length) % VIEWS.length
    onChange(VIEWS[next].value)
    buttons.current[next]?.focus()
  }
  return (
    <div role="radiogroup" aria-label="Patterns view" className="flex rounded-lg border p-0.5">
      {VIEWS.map((v, i) => (
        <button
          key={v.value}
          ref={(el) => (buttons.current[i] = el)}
          type="button"
          role="radio"
          aria-checked={v.value === value}
          tabIndex={v.value === value ? 0 : -1}
          onClick={() => onChange(v.value)}
          onKeyDown={(e) => onKeyDown(e, i)}
          className={cn(
            "min-h-10 rounded-md px-4 text-sm font-medium",
            v.value === value ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {v.label}
        </button>
      ))}
    </div>
  )
}
