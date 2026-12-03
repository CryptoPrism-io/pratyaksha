import { useRef, useState } from "react"
import { Loader2, Mic, Square } from "lucide-react"
import { cn } from "../../lib/utils"

/** A press shorter than this is a tap (recording keeps going); longer is hold-to-talk (release stops). */
const HOLD_MS = 350

interface MicButtonProps {
  recording: boolean
  transcribing: boolean
  seconds: number
  disabled: boolean
  onStart: () => void
  onStop: () => void
}

function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
}

export function MicButton({ recording, transcribing, seconds, disabled, onStart, onStop }: MicButtonProps) {
  const press = useRef<{ startedAt: number; stopsOnRelease: boolean } | null>(null)
  const [holding, setHolding] = useState(false)

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    if (recording) {
      press.current = { startedAt: Date.now(), stopsOnRelease: false }
      onStop()
      return
    }
    press.current = { startedAt: Date.now(), stopsOnRelease: true }
    setHolding(true)
    onStart()
  }

  const onPointerUp = () => {
    const current = press.current
    press.current = null
    setHolding(false)
    if (current?.stopsOnRelease && Date.now() - current.startedAt >= HOLD_MS) onStop()
  }

  const onClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    // Pointer presses are handled above; detail 0 means Enter or Space from a keyboard.
    if (e.detail !== 0 || disabled) return
    if (recording) onStop()
    else onStart()
  }

  const stopHint = holding ? "Release to stop" : "Tap to stop"

  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={recording}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onClick={onClick}
      onContextMenu={(e) => e.preventDefault()}
      className={cn(
        "flex h-12 min-w-0 flex-1 touch-none select-none items-center justify-center gap-2 rounded border px-4 text-base font-medium transition-colors disabled:opacity-50",
        recording ? "border-negative bg-negative/10 text-negative" : "border-border bg-transparent text-foreground hover:text-primary",
      )}
    >
      {transcribing ? (
        <>
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
          Transcribing…
        </>
      ) : recording ? (
        <>
          <Square className="h-4 w-4 fill-current" aria-hidden />
          <span className="font-mono tabular-nums" aria-label={`Recording, ${seconds} seconds`}>{clock(seconds)}</span>
          <span className="truncate">{stopHint}</span>
        </>
      ) : (
        <>
          <Mic className="h-5 w-5 text-primary" aria-hidden />
          Hold to talk
        </>
      )}
    </button>
  )
}
