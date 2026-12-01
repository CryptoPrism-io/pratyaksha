import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useNavigate, useSearchParams } from "react-router-dom"
import confetti from "canvas-confetti"
import { Loader2 } from "lucide-react"
import { Button } from "../components/ui/button"
import { MicButton } from "../components/write/MicButton"
import { PromptChips } from "../components/write/PromptChips"
import { PromptLine } from "../components/write/PromptLine"
import { hasOwnWords } from "../components/write/prompt"
import { WhatIHeardSheet } from "../components/write/WhatIHeardSheet"
import { WriteHeader } from "../components/write/WriteHeader"
import { WriteNotice } from "../components/write/WriteNotice"
import { describeSaveError, streakNote, toOutcome, type SaveOutcome } from "../components/write/saveOutcome"
import { useAuth } from "../contexts/AuthContext"
import { useOffline } from "../contexts/OfflineContext"
import { useKarma } from "../contexts/KarmaContext"
import { useEntries } from "../hooks/useEntries"
import { useHeldRecordings } from "../hooks/useHeldRecordings"
import { useKeyboardInset } from "../hooks/useKeyboardInset"
import { useSpeechToText } from "../hooks/useSpeechToText"
import { useStreak } from "../hooks/useStreak"
import { useWriteDraft } from "../hooks/useWriteDraft"
import { DOCK_AT_BOTTOM } from "../lib/thumbLayout"

type SaveState =
  | { status: "idle" }
  | { status: "saving" }
  | { status: "saved"; outcome: SaveOutcome; rewardLine: string }
  | { status: "failed"; message: string }

/** Chips row (44) + button row (48) + padding and gap (24). */
const DOCK_HEIGHT_PX = 116
/** The date / draft / Close row (44px) plus room for the close badge sonner hangs off each toast's corner. */
const HEADER_HEIGHT_PX = 60

const SIGN_IN_TO_SAVE = "Sign in to save entries to your journal."

function appendSpoken(text: string, spoken: string) {
  if (!text || /\s$/.test(text)) return text + spoken
  return `${text} ${spoken}`
}

export function Write() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user } = useAuth()
  const draft = useWriteDraft(user?.uid)
  const { text, setText, prompt, setPrompt } = draft
  const [save, setSave] = useState<SaveState>({ status: "idle" })
  const [voiceError, setVoiceError] = useState<string | null>(null)
  const textarea = useRef<HTMLTextAreaElement>(null)
  // State lags a render behind, so two presses in one frame would both see "idle".
  const saving = useRef(false)
  const keyboardInset = useKeyboardInset()

  const { isOnline, submitEntry } = useOffline()
  const { earnKarma } = useKarma()
  const { data: entries = [] } = useEntries()
  const { streak, loggedToday } = useStreak(entries)
  const recordings = useHeldRecordings(user?.uid)

  const speech = useSpeechToText({
    processIntent: true,
    onTranscript: (result) => {
      setVoiceError(null)
      setText((prev) => appendSpoken(prev, result.cleanedText || result.rawText))
    },
    onError: setVoiceError,
    onFailedAudio: (audio, error) => void recordings.keep(audio, error),
  })
  const voiceSupported = typeof MediaRecorder !== "undefined"

  const linkedPrompt = searchParams.get("prompt")
  useEffect(() => {
    if (!linkedPrompt) return
    setPrompt(linkedPrompt)
    setSearchParams(
      (params) => {
        params.delete("prompt")
        return params
      },
      { replace: true },
    )
  }, [linkedPrompt, setPrompt, setSearchParams])

  const close = () => {
    if ((window.history.state as { idx?: number } | null)?.idx) navigate(-1)
    else navigate("/today")
  }

  const busy = save.status === "saving" || speech.isRecording || speech.isProcessing
  const canSave = hasOwnWords(text) && !busy

  const handleSave = async () => {
    const words = text.trim()
    if (!hasOwnWords(words) || saving.current) return
    if (!user) {
      setSave({ status: "failed", message: SIGN_IN_TO_SAVE })
      return
    }
    saving.current = true
    setSave({ status: "saving" })
    try {
      const result = await submitEntry(words)
      if (!result.success) throw new Error("not saved")
      // Silent: a karma toast would land on top of the sheet, so the sheet says it instead.
      const karma = earnKarma("JOURNAL_ENTRY", true)
      const outcome = toOutcome(result, navigator.onLine)
      const note = outcome.kind === "on-device" ? null : streakNote(streak, loggedToday, entries.length)
      if (note?.celebrate) confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } })
      draft.clear()
      const rewardLine = [note?.line, `+${karma} karma.`].filter(Boolean).join(" ")
      setSave({ status: "saved", outcome, rewardLine })
    } catch (error) {
      setSave({ status: "failed", message: describeSaveError(error) })
    } finally {
      saving.current = false
    }
  }

  const retryHeld = async () => {
    const oldest = recordings.held[0]
    if (!oldest) return
    const failure = await speech.retryTranscription(oldest.audio)
    if (!failure) await recordings.remove(oldest.id)
  }

  const writeAnother = () => {
    setSave({ status: "idle" })
    textarea.current?.focus()
  }

  const heldCount = recordings.held.length

  // Portalled out of the app layout's stacking context so it covers the app header and sits above the
  // app-wide offline badge (z-50), which would otherwise cover Save; the header shows offline instead.
  return createPortal(
    <div className="fixed inset-0 z-[55] flex flex-col bg-background text-foreground">
      {/* App-wide toasts sit at the top, exactly where Close is; drop them below this screen's header. */}
      <style>{`[data-sonner-toaster][data-y-position="top"]{top:calc(${HEADER_HEIGHT_PX}px + env(safe-area-inset-top)) !important}`}</style>
      <WriteHeader draftStatus={draft.status} offline={!isOnline} onClose={close} />

      <main
        className="flex min-h-0 flex-1 flex-col px-4"
        style={{ paddingBottom: `calc(${DOCK_HEIGHT_PX + keyboardInset}px + env(safe-area-inset-bottom))` }}
      >
        {prompt && <PromptLine prompt={prompt} onDismiss={() => setPrompt(null)} />}
        <label htmlFor="write-text" className="sr-only">
          Your entry
        </label>
        <textarea
          id="write-text"
          ref={textarea}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
              e.preventDefault()
              void handleSave()
            }
          }}
          readOnly={save.status === "saving"}
          aria-describedby={prompt ? "write-prompt" : undefined}
          placeholder={
            speech.isRecording
              ? "Listening… speak now."
              : prompt
                ? "Write your answer, or hold the mic to talk."
                : "Start writing, or hold the mic to talk."
          }
          className="-mx-2 mt-1 min-h-0 flex-1 resize-none rounded-lg bg-transparent px-2 py-2 text-lg leading-relaxed placeholder:text-muted-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring/25 focus-visible:ring-offset-0"
        />

        <div className="space-y-2 pb-2" aria-live="polite">
          {save.status === "failed" && (
            <WriteNotice
              tone="error"
              message={`${save.message} Your words stay here as a draft.`}
              action={
                user
                  ? { label: "Retry", onClick: () => void handleSave() }
                  : { label: "Sign in", onClick: () => navigate("/login") }
              }
            />
          )}
          {heldCount > 0 && (
            <WriteNotice
              tone="warning"
              message={
                heldCount === 1
                  ? "A recording couldn't be turned into text. It's kept on this device."
                  : `${heldCount} recordings couldn't be turned into text. They're kept on this device.`
              }
              action={{ label: "Try again", onClick: () => void retryHeld(), busy: speech.isProcessing }}
              secondary={{ label: "Delete", onClick: () => void recordings.remove(recordings.held[0].id) }}
            />
          )}
          {voiceError && heldCount === 0 && <WriteNotice tone="warning" message={voiceError} />}
        </div>
      </main>

      <div className={`${DOCK_AT_BOTTOM} z-10 border-t bg-background`} style={{ bottom: keyboardInset }}>
        <div className="space-y-2 px-4 py-3">
          <PromptChips
            disabled={busy}
            selected={prompt}
            onPick={(p) => {
              setPrompt(p)
              textarea.current?.focus()
            }}
          />
          <div className="flex items-center gap-3">
            {voiceSupported ? (
              <MicButton
                recording={speech.isRecording}
                transcribing={speech.isProcessing}
                seconds={speech.duration}
                disabled={save.status === "saving" || speech.isProcessing}
                onStart={() => {
                  setVoiceError(null)
                  void speech.startRecording()
                }}
                onStop={speech.stopRecording}
              />
            ) : (
              <p className="flex-1 text-sm text-muted-foreground">Voice isn't available in this browser.</p>
            )}
            <Button
              className="h-12 min-w-28 rounded-xl text-base"
              disabled={!canSave}
              onClick={() => void handleSave()}
            >
              {save.status === "saving" ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
                  Saving…
                </>
              ) : (
                "Save"
              )}
            </Button>
          </div>
        </div>
      </div>

      <WhatIHeardSheet
        outcome={save.status === "saved" ? save.outcome : null}
        rewardLine={save.status === "saved" ? save.rewardLine : ""}
        onWriteAnother={writeAnother}
        onDone={() => navigate("/journal", { replace: true })}
      />
    </div>,
    document.body,
  )
}
