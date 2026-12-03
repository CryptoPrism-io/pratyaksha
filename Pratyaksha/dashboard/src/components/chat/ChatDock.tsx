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
          <p className="text-xs text-muted-foreground">Try asking</p>
          <ul className="mt-1 divide-y border-y">
            {suggestions.map((s) => (
              <li key={s.label}>
                <button
                  type="button"
                  onClick={() => onSend(s.message)}
                  disabled={isLoading}
                  className="min-h-[44px] w-full py-2 text-left text-sm transition-colors hover:text-primary disabled:opacity-50"
                >
                  {s.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <ChatInput docked onSend={onSend} isLoading={isLoading} isStreaming={isStreaming} onStop={onStop} />
    </div>
  )
})
