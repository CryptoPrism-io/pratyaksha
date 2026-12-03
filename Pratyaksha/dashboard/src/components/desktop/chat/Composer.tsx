import { useEffect, useRef, useState } from "react"
import { quietButton, primaryButton } from "./styles"

interface ComposerProps {
  /** Returns false when the message was refused (say, not enough XP), so the words stay in the box. */
  onSend: (message: string) => boolean
  onStop: () => void
  busy: boolean
  streaming: boolean
}

/** Message box. Enter sends, Shift+Enter makes a new line. */
export function Composer({ onSend, onStop, busy, streaming }: ComposerProps) {
  const [text, setText] = useState("")
  const ref = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = "auto"
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [text])

  const send = () => {
    const trimmed = text.trim()
    if (!trimmed || busy) return
    if (onSend(trimmed)) setText("")
  }

  return (
    <div className="flex items-end gap-2">
      <label className="min-w-0 flex-1">
        <span className="sr-only">Message</span>
        <textarea
          ref={ref}
          value={text}
          rows={2}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              send()
            }
          }}
          placeholder="Ask about your journal. Enter sends, Shift+Enter adds a line."
          className="block w-full resize-none rounded border border-border bg-card px-3 py-2 text-sm transition-colors placeholder:text-muted-foreground hover:border-foreground/40"
        />
      </label>
      {streaming ? (
        <button type="button" onClick={onStop} className={quietButton}>
          Stop
        </button>
      ) : (
        <button type="button" onClick={send} disabled={busy || !text.trim()} className={primaryButton}>
          Send
        </button>
      )}
    </div>
  )
}
