import { useState } from "react"
import { ChevronDown } from "lucide-react"
import { Popover, PopoverTrigger, PopoverContent } from "../ui/popover"
import { cn } from "../../lib/utils"
import { useThumbUi } from "../../lib/thumbUi"
import { KARMA_COSTS } from "../../lib/gamificationStorage"
import { CHAT_MODES, getModeMeta, type ChatModeId } from "../../config/chatModes"
import { isJourneyPreview } from "../../lib/unlocks/preview"
import { ModeNeedLine } from "../unlocks/ModeNeeds"

interface ModePickerProps {
  value: ChatModeId
  onChange: (id: ChatModeId) => void
  disabled?: boolean
  /** Phone layout: 44px tall trigger. */
  large?: boolean
}

/** What each style does differently, in plain words (phone UI). */
const THUMB_MODE_LINES: Record<ChatModeId, string> = {
  rama: "Quick, light replies for everyday check-ins. Costs the least.",
  krishna: "Slower and more thoughtful. Good for decisions and feeling stuck.",
  shiva: "The deepest replies, for hard questions. Costs the most.",
}

export function ModePicker({ value, onChange, disabled, large }: ModePickerProps) {
  const [open, setOpen] = useState(false)
  const thumb = useThumbUi()
  const active = getModeMeta(value)
  const preview = isJourneyPreview()

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label="Choose chat mode"
          className={cn(
            "inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-border bg-transparent transition-colors",
            "hover:border-foreground/40",
            large && "min-h-[44px] px-3",
            "disabled:opacity-50 disabled:cursor-not-allowed"
          )}
        >
          <span className="text-xs font-medium">{active.label}</span>
          <ChevronDown className="h-3 w-3 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 rounded p-1.5 shadow-none">
        <p className="px-2.5 py-1.5 text-xs text-muted-foreground">
          {thumb ? "How should I answer?" : "Conversation mode"}
        </p>
        <div role="radiogroup" aria-label="Chat mode" className="divide-y border-t">
          {CHAT_MODES.map((m) => {
            const selected = m.id === value
            return (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => {
                  onChange(m.id)
                  setOpen(false)
                }}
                className={cn(
                  "w-full flex items-start gap-2.5 px-2.5 py-2 text-left transition-colors hover:text-primary",
                  thumb && "min-h-[44px]"
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "mt-1 h-3.5 w-3.5 flex-shrink-0 rounded-full border",
                    selected ? "border-[4px] border-primary" : "border-muted-foreground/60"
                  )}
                />
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-1.5">
                    <span className="text-sm font-medium">{m.label}</span>
                    {!thumb && <span className="text-[10px] text-muted-foreground">· {m.tagline}</span>}
                    {thumb && (
                      <span className="text-xs text-muted-foreground">
                        · <span className="font-mono tabular-nums">{KARMA_COSTS[m.costKey]}</span> karma
                      </span>
                    )}
                  </span>
                  <span className="block text-xs text-muted-foreground leading-snug mt-0.5">
                    {thumb ? THUMB_MODE_LINES[m.id] : m.blurb}
                  </span>
                  {preview && <ModeNeedLine id={m.id} />}
                </span>
              </button>
            )
          })}
        </div>
      </PopoverContent>
    </Popover>
  )
}
