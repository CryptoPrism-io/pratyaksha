import { useEffect, useMemo, useRef, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { Loader2 } from "lucide-react"
import { BacklogBanner } from "../../components/backlog/BacklogBanner"
import { PageHeader } from "../../components/desktop/PageHeader"
import { DesktopPromptChips } from "../../components/desktop/write/DesktopPromptChips"
import { bloomAfterSave, entriesThisWeek, type SavedBloom } from "../../components/desktop/soul/savedBloom"
import { SaveResult } from "../../components/desktop/write/SaveResult"
import { WriteSide } from "../../components/desktop/write/WriteSide"
import { toneMix } from "../../components/soul/bloomModel"
import { Wash } from "../../components/soul/Wash"
import { suggestPrompts } from "../../components/today/periodSentences"
import { Button } from "../../components/ui/button"
import { MicButton } from "../../components/write/MicButton"
import { PromptLine } from "../../components/write/PromptLine"
import { hasOwnWords } from "../../components/write/prompt"
import { describeSaveError, streakNote, toOutcome, type SaveOutcome } from "../../components/write/saveOutcome"
import { welcomeContent } from "../../components/write/welcomeContent"
import { WriteInvitation } from "../../components/write/WriteInvitation"
import { WriteNotice } from "../../components/write/WriteNotice"
import { cn } from "../../lib/utils"
import { useAuth } from "../../contexts/AuthContext"
import { useDemoPersona } from "../../contexts/DemoPersonaContext"
import { useKarma } from "../../contexts/KarmaContext"
import { useOffline } from "../../contexts/OfflineContext"
import { useEntries } from "../../hooks/useEntries"
import { useHeldRecordings } from "../../hooks/useHeldRecordings"
import { useSpeechToText } from "../../hooks/useSpeechToText"
import { useStreak } from "../../hooks/useStreak"
import { useWriteDraft, type DraftStatus } from "../../hooks/useWriteDraft"
import type { Invitation } from "../../lib/unlocks/engine"
import { winAfterSave } from "../../lib/share/cardWins"
import type { ShareCard } from "../../lib/share/types"
import { PreviousAnswer } from "../../components/unlocks/PreviousAnswer"
import { useWriteJourney } from "../../components/unlocks/useWriteJourney"

type SaveState =
  | { status: "idle" }
  | { status: "saving" }
  | { status: "saved"; outcome: SaveOutcome; rewardLine: string; invite: Invitation | null; bloom: SavedBloom; win: ShareCard | null }
  | { status: "failed"; message: string }

const SIGN_IN_TO_SAVE = "Saving needs an account. Sign in to save entries to your journal."

const DRAFT_TEXT: Record<DraftStatus, string> = {
  empty: "",
  saving: "Saving draft…",
  saved: "Draft saved on this computer",
  unavailable: "Draft can't be saved on this computer",
}

/** The wash sits behind the question and thins out down the page, so the words being written stay on plain paper. */
const WASH_FADE = "[mask-image:linear-gradient(to_bottom,black,transparent_75%)]"

const SAVE_KEYS = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘ Enter" : "Ctrl+Enter"

function appendSpoken(text: string, spoken: string) {
  if (!text || /\s$/.test(text)) return text + spoken
  return `${text} ${spoken}`
}

/** The phone's Write, laid out for a wide screen: the same draft, prompt, voice and save path. */
export function DesktopWrite() {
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
  const journey = useWriteJourney()

  const { isOnline, submitEntry } = useOffline()
  const { earnKarma } = useKarma()
  const { data: loadedEntries } = useEntries()
  const entries = useMemo(() => loadedEntries ?? [], [loadedEntries])
  const { streak, loggedToday } = useStreak(entries)
  const recordings = useHeldRecordings(user?.uid)
  const [now] = useState(() => new Date())
  const week = useMemo(() => entriesThisWeek(entries, now), [entries, now])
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
    if (!hasOwnWords(words) || saving.current || busy) return
    if (!user) {
      setSave({ status: "failed", message: SIGN_IN_TO_SAVE })
      return
    }
    saving.current = true
    setSave({ status: "saving" })
    try {
      const result = await submitEntry(words)
      if (!result.success) throw new Error("not saved")
      const karma = earnKarma("JOURNAL_ENTRY", true)
      const outcome = toOutcome(result, navigator.onLine)
      const note = outcome.kind === "on-device" ? null : streakNote(streak, loggedToday, entries.length)
      draft.clear()
      const rewardLine = [note?.line, `+${karma} karma.`].filter(Boolean).join(" ")
      const invite = journey.afterSave(words, outcome)
      const bloom = bloomAfterSave(entries, outcome.kind === "analysed" ? outcome.analysis : null, new Date())
      // Only from a journal that has loaded: an unloaded one looks empty, and every save would be a "first page".
      const win = outcome.kind !== "on-device" && loadedEntries ? winAfterSave(loadedEntries.filter((e) => !e.isDeleted), new Date()) : null
      setSave({ status: "saved", outcome, rewardLine, invite, bloom, win })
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

  // Save already cleared the draft; anything typed since belongs to the next entry.
  const writeAnother = () => {
    setSave({ status: "idle" })
    textarea.current?.focus()
  }

  const pickPrompt = (next: string | null) => {
    journey.forget()
    setPrompt(next)
    textarea.current?.focus()
  }

  const heldCount = recordings.held.length
  const pageEmpty = text.trim() === "" && save.status !== "saved"
  const welcomeShown = text === "" && save.status !== "saved" && !speech.isRecording && !speech.isProcessing
  const name = user ? user.displayName?.split(" ")[0] : personaConfig.name
  const welcome = welcomeContent({
    now,
    signedIn: !!user,
    name,
    loading: loadedEntries === undefined,
    hasEntries: entries.length > 0,
    streak,
    loggedToday,
    week,
    prompt,
  })
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })

  return (
    <>
      <PageHeader title="Write" subtitle={today} />
      <div className="grid grid-cols-[minmax(0,680px)_minmax(240px,300px)] justify-between gap-10">
        <div
          className="min-w-0 space-y-4"
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
              e.preventDefault()
              void handleSave()
            }
          }}
        >
          <BacklogBanner />

          <div
            className="relative cursor-text overflow-hidden rounded border border-border bg-card transition-colors focus-within:border-foreground focus-within:ring-1 focus-within:ring-foreground"
            onClick={(e) => {
              // The welcome lets clicks through to the page; they mean "start writing".
              if (!(e.target as HTMLElement).closest("button, a, textarea")) textarea.current?.focus()
            }}
          >
            <Wash mix={weekMix} soft className={cn(WASH_FADE, "transition-opacity duration-700", pageEmpty ? "opacity-60" : "!opacity-0")} />
            <div className="relative z-10 px-5 pb-2 pt-3">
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
            <WriteInvitation layout="desktop" shown={welcomeShown} {...welcome} />
            <label htmlFor="write-text" className="sr-only">
              Your entry
            </label>
            <textarea
              id="write-text"
              ref={textarea}
              value={text}
              onChange={(e) => setText(e.target.value)}
              readOnly={save.status === "saving"}
              aria-describedby={prompt ? "write-prompt" : welcomeShown ? "write-invitation" : undefined}
              placeholder={
                speech.isRecording
                  ? "Listening… speak now."
                  : prompt
                    ? "Write your answer, or hold the mic to talk."
                    : "Start writing, or hold the mic to talk."
              }
              className={cn(
                "mt-2 block w-full resize-y bg-transparent font-serif text-lg leading-relaxed transition-[min-height] duration-300 placeholder:text-muted-foreground focus:outline-none focus-visible:!outline-none motion-reduce:transition-none",
                // The welcome and the text area share the page's height, so Save stays where it is.
                welcomeShown ? "min-h-[120px]" : "min-h-[320px]",
              )}
            />
            </div>
          </div>

          <DesktopPromptChips disabled={busy} selected={prompt} onPick={pickPrompt} />

          <div className="flex flex-wrap items-center gap-3">
            {voiceSupported ? (
              <div className="flex w-56">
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
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Voice isn't available in this browser.</p>
            )}
            <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground" role="status">
              {!isOnline && <span className="text-amber-700 dark:text-amber-400">Offline · </span>}
              {DRAFT_TEXT[draft.status]}
            </p>
            <span className="font-mono text-xs text-muted-foreground" aria-hidden>
              {SAVE_KEYS}
            </span>
            <Button
              className="h-12 min-w-28 rounded text-base shadow-none"
              disabled={!canSave}
              aria-keyshortcuts="Control+Enter Meta+Enter"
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

          <div className="space-y-3" aria-live="polite">
            {save.status === "saved" && (
              <SaveResult bloom={save.bloom} win={save.win}outcome={save.outcome} rewardLine={save.rewardLine} invite={save.invite} onWriteAnother={writeAnother} />
            )}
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
                    ? "A recording couldn't be turned into text. It's kept on this computer."
                    : `${heldCount} recordings couldn't be turned into text. They're kept on this computer.`
                }
                action={{ label: "Try again", onClick: () => void retryHeld(), busy: busy }}
                secondary={{ label: "Delete", onClick: () => void recordings.remove(recordings.held[0].id) }}
              />
            )}
            {voiceError && heldCount === 0 && <WriteNotice tone="warning" message={voiceError} />}
          </div>
        </div>

        <WriteSide
          showHello={!(welcomeShown && welcome.hello)}
          name={name}
          streak={streak}
          loggedToday={loggedToday}
          hasEntries={entries.length > 0}
          prompts={suggestPrompts(entries)}
          onPick={pickPrompt}
        />
      </div>
    </>
  )
}
