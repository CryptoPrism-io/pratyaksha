import { cn } from "../../../lib/utils"
import { CHAT_MODES, type ChatModeId } from "../../../config/chatModes"
import { KARMA_COSTS } from "../../../lib/gamificationStorage"

interface ModeChoiceProps {
  value: ChatModeId
  onChange: (id: ChatModeId) => void
  disabled?: boolean
}

/** The three styles of answer, side by side, each with what it costs. */
export function ModeChoice({ value, onChange, disabled }: ModeChoiceProps) {
  return (
    <div role="radiogroup" aria-label="Chat mode" className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted-foreground">Mode</span>
      {CHAT_MODES.map((m) => {
        const selected = m.id === value
        return (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            title={m.blurb}
            onClick={() => onChange(m.id)}
            className={cn(
              "min-h-8 rounded-md border px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
              selected ? "border-teal-600 bg-teal-500/10 text-teal-800 dark:text-teal-200" : "hover:bg-muted"
            )}
          >
            {m.label}
            <span className="ml-1.5 font-normal text-muted-foreground">{KARMA_COSTS[m.costKey]} XP</span>
          </button>
        )
      })}
    </div>
  )
}
