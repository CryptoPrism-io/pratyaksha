import { useState, useRef, useEffect } from "react"
import { Send, Sparkles, Square } from "lucide-react"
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
            "flex-1 resize-none rounded-xl border bg-card px-3 py-2.5 text-base leading-6",
            "placeholder:text-muted-foreground focus:outline-none focus:border-primary",
            "disabled:opacity-50 min-h-[44px] max-h-[120px]"
          )}
        />
        {isStreaming && onStop ? (
          <button
            type="button"
            onClick={onStop}
            className="flex-shrink-0 h-11 min-w-[72px] px-4 rounded-xl bg-primary text-primary-foreground text-sm font-medium"
          >
            Stop
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!input.trim() || isLoading}
            className={cn(
              "flex-shrink-0 h-11 min-w-[72px] px-4 rounded-xl text-sm font-medium",
              input.trim() && !isLoading ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
              "disabled:cursor-not-allowed"
            )}
          >
            Send
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="border-t bg-card pt-2">
      <div className={cn(
        "flex gap-2 items-end p-3 mx-4 mb-4 rounded-2xl border-2 transition-colors duration-300",
        "bg-card",
        isFocused
          ? "border-violet-400 dark:border-violet-500"
          : "border-border hover:border-violet-300 dark:hover:border-violet-700"
      )}>
        {/* AI indicator */}
        <div className={cn(
          "flex-shrink-0 h-9 w-9 rounded-xl flex items-center justify-center transition-colors duration-300",
          isFocused
            ? "bg-violet-600"
            : "bg-muted"
        )}>
          <Sparkles className={cn(
            "h-4 w-4 transition-colors duration-300",
            isFocused ? "text-white" : "text-muted-foreground"
          )} />
        </div>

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
              "flex-shrink-0 h-9 w-9 rounded-xl flex items-center justify-center transition-colors duration-300",
              "bg-violet-600 text-white hover:bg-violet-500",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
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
              "flex-shrink-0 h-9 w-9 rounded-xl flex items-center justify-center transition-colors duration-300",
              input.trim() && !isLoading
                ? "bg-violet-600 text-white hover:bg-violet-500"
                : "bg-muted text-muted-foreground",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            )}
          >
            <Send className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Keyboard hint */}
      <p className="text-[10px] text-muted-foreground text-center pb-2">
        Press <kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono">Enter</kbd> to send, <kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono">Shift + Enter</kbd> for new line
      </p>
    </div>
  )
}
