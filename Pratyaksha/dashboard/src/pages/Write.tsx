import { useEffect, useMemo, useRef, useState } from "react"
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
import { welcomeContent } from "../components/write/welcomeContent"
import { WriteHeader } from "../components/write/WriteHeader"
import { WriteInvitation } from "../components/write/WriteInvitation"
import { WriteNotice } from "../components/write/WriteNotice"
import { WriteWelcome } from "../components/write/WriteWelcome"
import { entriesIn, periodWindow, suggestPrompts } from "../components/today/periodSentences"
import { useJournal } from "../components/patterns/journal"
import { toneMix } from "../components/soul/bloomModel"
import { Wash } from "../components/soul/Wash"
import { bloomAfterSave, type SavedBloom } from "../components/write/savedBloom"
import { describeSaveError, streakNote, toOutcome, type SaveOutcome } from "../components/write/saveOutcome"
import { useAuth } from "../contexts/AuthContext"
import { useDemoPersona } from "../contexts/DemoPersonaContext"
import { useOffline } from "../contexts/OfflineContext"
import { useKarma } from "../contexts/KarmaContext"
import { useEntries } from "../hooks/useEntries"
import { useHeldRecordings } from "../hooks/useHeldRecordings"
import { useKeyboardInset } from "../hooks/useKeyboardInset"
import { useSpeechToText } from "../hooks/useSpeechToText"
import { useStreak } from "../hooks/useStreak"
import { useWriteDraft } from "../hooks/useWriteDraft"
import { TAB_BAR_HEIGHT_PX } from "../lib/thumbLayout"
import type { Invitation } from "../lib/unlocks/engine"
import { winAfterSave } from "../lib/share/cardWins"
import type { ShareCard } from "../lib/share/types"
import { PreviousAnswer } from "../components/unlocks/PreviousAnswer"
import { useWriteJourney } from "../components/unlocks/useWriteJourney"

type SaveState =
  | { status: "idle" }
  | { status: "saving" }
  | { status: "saved"; outcome: SaveOutcome; rewardLine: string; invite: Invitation | null; bloom: SavedBloom; win: ShareCard | null }
  | { status: "failed"; message: string }

/** The date / draft row (44px) plus room for the close badge sonner hangs off each toast's corner. */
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
  const { personaConfig } = useDemoPersona()
  const draft = useWriteDraft(user?.uid)
  const { text, setText, prompt, setPrompt } = draft
  const [save, setSave] = useState<SaveState>({ status: "idle" })
  const [voiceError, setVoiceError] = useState<string | null>(null)
  const textarea = useRef<HTMLTextAreaElement>(null)
  // State lags a render behind, so two presses in one frame would both see "idle".
  const saving = useRef(false)
  const keyboardInset = useKeyboardInset()
  const journey = useWriteJourney()

  const { isOnline, submitEntry } = useOffline()
  const { earnKarma } = useKarma()
  const { data: entries = [] } = useEntries()
  const { streak, loggedToday } = useStreak(entries)
  const recordings = useHeldRecordings(user?.uid)
  // The art follows this week whatever period the other screens are on.
  const journal = useJournal()
  const week = useMemo(
    () => entriesIn(journal.entries, periodWindow({ kind: "week", offset: 0 }, journal.now)),
    [journal.entries, journal.now],
  )
  const weekMix = useMemo(() => toneMix(week), [week])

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
  const linkedTopic = searchParams.get("topic")
  useEffect(() => {
    if (!linkedPrompt && !linkedTopic) return
    const topicQuestion = journey.choose(linkedTopic)
    const next = linkedPrompt ?? topicQuestion
    if (next) setPrompt(next)
    setSearchParams(
      (params) => {
        params.delete("prompt")
        params.delete("topic")
        return params
      },
      { replace: true },
    )
  }, [linkedPrompt, linkedTopic, setPrompt, setSearchParams]) // eslint-disable-line react-hooks/exhaustive-deps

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
      const invite = journey.afterSave(words, outcome)
      // Only from a journal that has loaded: an unloaded one looks empty, and every save would be a "first page".
      const win = outcome.kind !== "on-device" && !journal.isLoading && !journal.isError ? winAfterSave(journal.entries, new Date()) : null
      setSave({ status: "saved", outcome, rewardLine, invite, bloom: bloomAfterSave(journal.entries, outcome, new Date()), win })
    } catch (error) {
      setSave({ status: "failed", message: describeSaveError(error) })
    } finally {
      saving.current = false
    }
  }

  const retryHeld = async () => {
    // A save clears the draft when it lands, which would wipe a transcript arriving at the same time
    if (saving.current) return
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
  const keyboardOpen = keyboardInset > 0
  const pageEmpty = !text && save.status === "idle" && !speech.isRecording && !speech.isProcessing
  const showWelcome = pageEmpty && !prompt && !keyboardOpen
  const name = user ? user.displayName?.split(" ")[0] : personaConfig.name
  const welcome = welcomeContent({
    now: journal.now,
    signedIn: !!user,
    name,
    loading: journal.isLoading,
    hasEntries: entries.length > 0,
    streak,
    loggedToday,
    week,
    prompt,
  })
  // With the keyboard up only the question has room; with a chosen prompt there is no question of ours to keep.
  const invitationShown = pageEmpty && !(keyboardOpen && prompt)
  const pickPrompt = (next: string | null) => {
    journey.forget()
    setPrompt(next)
    textarea.current?.focus()
  }

  // Portalled out of the app layout's stacking context so it covers the app header and sits above the
  // app-wide offline badge (z-50), which would otherwise cover Save; the header shows offline instead.
  // It stops at the tab bar so the other places stay one tap away, and takes the whole screen while
  // the keyboard is up, when every row counts.
  return createPortal(
    <div
      className="fixed inset-x-0 top-0 z-[55] flex flex-col bg-background text-foreground"
      style={{ bottom: keyboardOpen ? keyboardInset : `calc(${TAB_BAR_HEIGHT_PX}px + env(safe-area-inset-bottom))` }}
    >
      {/* App-wide toasts sit at the top; drop them below this screen's header. */}
      <style>{`[data-sonner-toaster][data-y-position="top"]{top:calc(${HEADER_HEIGHT_PX}px + env(safe-area-inset-top)) !important}`}</style>
      <WriteHeader draftStatus={draft.status} offline={!isOnline} />

      <main className="relative flex min-h-0 flex-1 flex-col px-4">
        {!text && (
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-80 [mask-image:linear-gradient(to_bottom,transparent,black_18%,black_45%,transparent)]">
            <Wash mix={weekMix} soft />
          </div>
        )}
        <div
          className="relative z-10 flex min-h-0 flex-1 flex-col"
          onClick={(e) => {
            // The welcome lets presses through to here; they mean "start writing".
            if (e.target === e.currentTarget) textarea.current?.focus()
          }}
        >
          {journey.previous && <PreviousAnswer answer={journey.previous} />}
          {prompt && (
            <PromptLine
              prompt={prompt}
              onDismiss={() => {
                journey.forget()
                setPrompt(null)
              }}
            />
          )}
          <WriteInvitation layout="phone" shown={invitationShown} compact={keyboardOpen} {...welcome} />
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
            aria-describedby={prompt ? "write-prompt" : invitationShown ? "write-invitation" : undefined}
            placeholder={
              speech.isRecording
                ? "Listening… speak now."
                : prompt
                  ? "Write your answer, or hold the mic to talk."
                  : "Start writing, or hold the mic to talk."
            }
            className={`-mx-2 mt-1 min-h-0 resize-none ${showWelcome ? "h-24 flex-none [@media(max-height:779px)]:h-16" : "flex-1"} rounded bg-transparent px-2 py-2 font-serif text-xl leading-relaxed placeholder:text-muted-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring/25 focus-visible:ring-offset-0`}
          />

          {showWelcome && (
            <WriteWelcome prompts={suggestPrompts(entries)} onPick={pickPrompt} />
          )}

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
                action={{ label: "Try again", onClick: () => void retryHeld(), busy: busy }}
                secondary={{ label: "Delete", onClick: () => void recordings.remove(recordings.held[0].id) }}
              />
            )}
            {voiceError && heldCount === 0 && <WriteNotice tone="warning" message={voiceError} />}
          </div>
        </div>
      </main>

      <div className="shrink-0 border-t border-border bg-background">
        <div className="space-y-2 px-4 py-3">
          <PromptChips
            disabled={busy}
            selected={prompt}
            onPick={pickPrompt}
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
              className="h-12 min-w-28 rounded text-base shadow-none"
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
        invite={save.status === "saved" ? save.invite : null}
        bloom={save.status === "saved" ? save.bloom : null}
        win={save.status === "saved" ? save.win : null}
        onWriteAnother={writeAnother}
        onDone={() => navigate("/journal", { replace: true })}
      />
    </div>,
    document.body,
  )
}
