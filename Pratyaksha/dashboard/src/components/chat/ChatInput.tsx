import { useState, useRef, useEffect } from "react"
import { Send, Square } from "lucide-react"
import { cn } from "../../lib/utils"

interface ChatInputProps {
  onSend: (message: string) => void
  isLoading?: boolean
  /** True while the assistant is generating; shows a stop button. */
  isStreaming?: boolean
  onStop?: () => void
  placeholder?: string
  /** Phone layout: a compact row with a labelled 44px Send button, meant to sit in a fixed dock. */
  docked?: boolean
}

export function ChatInput({ onSend, isLoading, isStreaming, onStop, placeholder = "Ask about your journal patterns...", docked }: ChatInputProps) {
  const [input, setInput] = useState("")
  const [isFocused, setIsFocused] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current
    if (textarea) {
      textarea.style.height = "auto"
      textarea.style.height = `${Math.min(textarea.scrollHeight, 150)}px`
    }
  }, [input])

  const busy = isLoading || isStreaming

  const handleSubmit = () => {
    const trimmed = input.trim()
    if (trimmed && !busy) {
      onSend(trimmed)
      setInput("")
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  if (docked) {
    return (
      <div className="flex items-end gap-2">
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label="Message"
          disabled={busy}
          rows={1}
          enterKeyHint="send"
          className={cn(
            "flex-1 resize-none rounded border border-border bg-card px-3 py-2.5 text-base leading-6",
            "placeholder:text-muted-foreground focus:border-foreground/60",
            "disabled:opacity-50 min-h-[44px] max-h-[120px]"
          )}
        />
        {isStreaming && onStop ? (
          <button
            type="button"
            onClick={onStop}
            className="flex-shrink-0 h-11 min-w-[72px] px-4 rounded border border-border bg-transparent text-sm font-medium transition-colors hover:border-foreground/40"
          >
            Stop
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!input.trim() || isLoading}
            className={cn(
              "flex-shrink-0 h-11 min-w-[72px] px-4 rounded bg-primary text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90",
              "disabled:cursor-not-allowed disabled:opacity-50"
            )}
          >
            Send
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="border-t bg-background pt-2">
      <div className={cn(
        "flex gap-2 items-end p-2 mx-4 mb-4 rounded border bg-card transition-colors",
        isFocused ? "border-foreground/60" : "border-border hover:border-foreground/40"
      )}>

        {/* Input field */}
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          placeholder={placeholder}
          disabled={busy}
          rows={1}
          className={cn(
            "flex-1 resize-none bg-transparent px-2 py-2 text-sm",
            "placeholder:text-muted-foreground focus:outline-none",
            "disabled:opacity-50 disabled:cursor-not-allowed",
            "min-h-[36px] max-h-[150px]"
          )}
        />

        {/* Send / Stop button */}
        {isStreaming && onStop ? (
          <button
            onClick={onStop}
            aria-label="Stop generating"
            className={cn(
              "flex-shrink-0 h-9 w-9 rounded flex items-center justify-center border border-border transition-colors hover:border-foreground/40"
            )}
          >
            <Square className="h-3.5 w-3.5 fill-current" />
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={!input.trim() || isLoading}
            aria-label={isLoading ? "Sending message" : "Send message"}
            className={cn(
              "flex-shrink-0 h-9 w-9 rounded flex items-center justify-center bg-primary text-primary-foreground transition-colors hover:bg-primary/90",
              "disabled:opacity-50 disabled:cursor-not-allowed"
            )}
          >
            <Send className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Keyboard hint */}
      <p className="text-[10px] text-muted-foreground text-center pb-2">
        Press <kbd className="font-mono">Enter</kbd> to send, <kbd className="font-mono">Shift + Enter</kbd> for new line
      </p>
    </div>
  )
}
