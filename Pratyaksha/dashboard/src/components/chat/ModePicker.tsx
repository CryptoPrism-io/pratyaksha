import { useState } from "react"
import { Check, ChevronDown } from "lucide-react"
import { Popover, PopoverTrigger, PopoverContent } from "../ui/popover"
import { cn } from "../../lib/utils"
import { useThumbUi } from "../../lib/thumbUi"
import { KARMA_COSTS } from "../../lib/gamificationStorage"
import { CHAT_MODES, getModeMeta, type ChatModeId } from "../../config/chatModes"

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
  const ActiveIcon = active.icon

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label="Choose chat mode"
          className={cn(
            "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border transition-colors",
            "bg-background/60 hover:bg-muted/60 border-border",
            large && "min-h-[44px] px-3",
            "disabled:opacity-50 disabled:cursor-not-allowed"
          )}
        >
          <span
            className={cn(
              "h-5 w-5 rounded-md flex items-center justify-center text-white",
              thumb ? "bg-teal-600" : active.gradient
            )}
          >
            <ActiveIcon className="h-3 w-3" />
          </span>
          <span className="text-xs font-medium">{active.label}</span>
          <ChevronDown className="h-3 w-3 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-1.5">
        <p className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          {thumb ? "How should I answer?" : "Conversation mode"}
        </p>
        <div className="space-y-0.5">
          {CHAT_MODES.map((m) => {
            const Icon = m.icon
            const selected = m.id === value
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  onChange(m.id)
                  setOpen(false)
                }}
                className={cn(
                  "w-full flex items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors",
                  thumb && "min-h-[44px]",
                  selected ? "bg-muted" : "hover:bg-muted/60"
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 h-7 w-7 flex-shrink-0 rounded-lg flex items-center justify-center text-white",
                    thumb ? "bg-teal-600" : m.gradient
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-1.5">
                    <span className="text-sm font-medium">{m.label}</span>
                    {!thumb && <span className="text-[10px] text-muted-foreground">· {m.tagline}</span>}
                    {thumb && <span className="text-xs text-muted-foreground">· {KARMA_COSTS[m.costKey]} karma</span>}
                    {selected && <Check className={cn("h-4 w-4 ml-auto", thumb ? "text-teal-600 dark:text-teal-400" : "h-3 w-3 text-violet-500")} />}
                  </span>
                  <span className="block text-xs text-muted-foreground leading-snug mt-0.5">
                    {thumb ? THUMB_MODE_LINES[m.id] : m.blurb}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      </PopoverContent>
    </Popover>
  )
}
