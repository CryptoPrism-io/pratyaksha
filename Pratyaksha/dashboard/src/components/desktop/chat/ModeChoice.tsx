import { cn } from "../../../lib/utils"
import { CHAT_MODES, type ChatModeId } from "../../../config/chatModes"
import { KARMA_COSTS } from "../../../lib/gamificationStorage"
import { isJourneyPreview } from "../../../lib/unlocks/preview"
import { ModeNeedsLines } from "../../unlocks/ModeNeeds"

interface ModeChoiceProps {
  value: ChatModeId
  onChange: (id: ChatModeId) => void
  disabled?: boolean
}

/** The three styles of answer, side by side, each with what it costs. */
export function ModeChoice({ value, onChange, disabled }: ModeChoiceProps) {
  const preview = isJourneyPreview()
  return (
    <div className="space-y-1">
      <div role="radiogroup" aria-label="Chat mode" className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground">Mode</span>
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
                "inline-flex min-h-8 items-center gap-2 rounded border px-3 text-sm font-medium transition-colors disabled:opacity-60",
                selected ? "border-foreground text-foreground" : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground"
              )}
            >
              <span
                aria-hidden
                className={cn("h-3 w-3 shrink-0 rounded-full border", selected ? "border-[3px] border-primary" : "border-muted-foreground/60")}
              />
              {m.label}
              <span className="font-normal text-muted-foreground">
                <span className="font-mono tabular-nums">{KARMA_COSTS[m.costKey]}</span> XP
              </span>
            </button>
          )
        })}
      </div>
      {preview && <ModeNeedsLines />}
    </div>
  )
}
