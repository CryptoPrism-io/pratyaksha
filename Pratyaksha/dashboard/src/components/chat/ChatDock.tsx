import { forwardRef } from "react"
import { DOCK_ABOVE_TAB_BAR } from "../../lib/thumbLayout"
import { cn } from "../../lib/utils"
import { ChatInput } from "./ChatInput"
import { useKeyboardInset } from "./useKeyboardInset"

export interface ChatSuggestion {
  /** Chip text. */
  label: string
  /** Message sent when the chip is tapped. */
  message: string
}

interface ChatDockProps {
  suggestions: ChatSuggestion[]
  onSend: (message: string) => void
  isLoading: boolean
  isStreaming: boolean
  onStop: () => void
}

/** Suggestion chips and the message box, pinned above the tab bar and lifted over the keyboard. */
export const ChatDock = forwardRef<HTMLDivElement, ChatDockProps>(function ChatDock(
  { suggestions, onSend, isLoading, isStreaming, onStop },
  ref
) {
  const keyboardInset = useKeyboardInset()

  return (
    <div
      ref={ref}
      className={cn(DOCK_ABOVE_TAB_BAR, "z-30 border-t bg-background px-3 pt-2 pb-2")}
      style={keyboardInset > 0 ? { transform: `translateY(-${keyboardInset}px)` } : undefined}
    >
      {suggestions.length > 0 && (
        <div className="mb-2">
          <p className="mb-1 text-xs font-medium text-muted-foreground">Try asking</p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => onSend(s.message)}
                disabled={isLoading}
                className="min-h-[44px] rounded-full border border-violet-200 dark:border-violet-800 bg-violet-50/50 dark:bg-violet-900/10 px-4 py-2 text-left text-sm disabled:opacity-50"
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      )}
      <ChatInput docked onSend={onSend} isLoading={isLoading} isStreaming={isStreaming} onStop={onStop} />
    </div>
  )
})
