import { useEffect, useMemo, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { PageHeader } from "../../components/desktop/PageHeader"
import { Message } from "../../components/desktop/chat/Message"
import { Composer } from "../../components/desktop/chat/Composer"
import { ModeChoice } from "../../components/desktop/chat/ModeChoice"
import { ThreadList } from "../../components/desktop/chat/ThreadList"
import { quietButton, tealButton } from "../../components/desktop/chat/styles"
import { QUICK_PROMPTS } from "../../components/chat/QuickPrompts"
import { useChat } from "../../hooks/useChat"
import { useAuth } from "../../contexts/AuthContext"
import { useKarma } from "../../contexts/KarmaContext"
import { getModeMeta } from "../../config/chatModes"
import { KARMA_COSTS } from "../../lib/gamificationStorage"

const INTRO = "Ask about what you have written. Becoming reads your journal entries and answers from them."

/** Chat on a wide screen: past conversations, the conversation, and the message box under it. */
export function DesktopChat() {
  const { user } = useAuth()
  const signedIn = !!user
  const { canAfford, spendKarma, karma, isUnlimited } = useKarma()
  const endRef = useRef<HTMLDivElement>(null)
  const [outOfXp, setOutOfXp] = useState(false)

  const chat = useChat()
  const { messages, isLoading, isStreaming, error, mode, setMode, followups } = chat

  const meta = getModeMeta(mode)
  const cost = KARMA_COSTS[meta.costKey]
  const busy = isLoading || isStreaming

  const suggestions = useMemo(
    () => (meta.starters.length > 0 ? meta.starters : QUICK_PROMPTS.slice(0, 3).map((q) => q.prompt)),
    [meta]
  )

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" })
  }, [messages, isLoading])

  /** Starts the reply and returns true, or returns false (and says why) when the message cannot be sent. */
  const send = (text: string): boolean => {
    if (!canAfford(meta.costKey)) {
      setOutOfXp(true)
      return false
    }
    setOutOfXp(false)
    void chat.sendMessage(text).then((outcome) => {
      if (outcome === "done") spendKarma(meta.costKey)
    })
    return true
  }

  const retry = () => {
    const last = [...messages].reverse().find((m) => m.role === "user")
    if (last) void send(last.content)
  }

  const lastMessage = messages[messages.length - 1]
  const showFollowups = !busy && !error && lastMessage?.role === "assistant" && lastMessage.content.trim() !== "" && followups.length > 0
  const visible = messages.filter((m) => m.role === "user" || m.content.trim() !== "")

  const errorText = !navigator.onLine
    ? "You are offline, so the reply could not be fetched. No XP was used."
    : "The reply could not be fetched just now. No XP was used."

  return (
    <>
      <PageHeader title="Chat" subtitle="Talk with your journal. Past conversations stay on this device." />
      <div className="grid h-[calc(100vh-11rem)] min-h-[480px] grid-cols-[240px_minmax(0,1fr)] gap-6">
        <ThreadList
          threads={chat.threads}
          activeThreadId={chat.activeThreadId}
          onSelect={chat.loadThread}
          onDelete={chat.deleteThread}
          onNew={chat.newChat}
        />

        <section aria-label="Conversation" className="flex min-h-0 min-w-0 flex-col gap-3">
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-1" aria-live="polite">
            {visible.length === 0 ? (
              <div className="max-w-xl space-y-4 py-4">
                <h2 className="text-lg font-semibold">What is on your mind?</h2>
                <p className="text-sm text-muted-foreground">{INTRO}</p>
                {signedIn ? (
                  <ul className="space-y-2">
                    {suggestions.map((s) => (
                      <li key={s}>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void send(s)}
                          className="min-h-8 w-full rounded-md border px-3 py-2 text-left text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                        >
                          {s}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <>
                    <p className="text-sm text-muted-foreground">Once you sign in you can ask things like:</p>
                    <ul className="list-disc space-y-1 pl-5 text-sm marker:text-teal-600">
                      {suggestions.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            ) : (
              visible.map((m) => (
                <Message key={m.id} message={m} onReact={m.role === "assistant" ? (r) => chat.setReaction(m.id, r) : undefined} />
              ))
            )}

            {isLoading && (
              <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
                <span className="h-2 w-2 animate-pulse rounded-full bg-teal-600" aria-hidden="true" />
                Reading your journal...
              </p>
            )}

            {showFollowups && (
              <div className="space-y-2">
                <h3 className="text-xs font-medium text-muted-foreground">You could ask next</h3>
                <ul className="flex flex-wrap gap-2">
                  {followups.map((f) => (
                    <li key={f}>
                      <button type="button" onClick={() => void send(f)} className={quietButton}>
                        {f}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {error && (
              <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3">
                <p className="min-w-0 flex-1 text-sm text-rose-800 dark:text-rose-200">{errorText}</p>
                <button type="button" onClick={retry} className={quietButton}>
                  Try again
                </button>
              </div>
            )}

            {outOfXp && !canAfford(meta.costKey) && (
              <div role="alert" className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
                <p>
                  You have {karma} XP and {meta.label} needs {cost}. Writing a journal entry earns XP, or you can pick a mode that costs less.
                </p>
                <Link to="/write" className={`${quietButton} mt-2`}>
                  Write an entry
                </Link>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="space-y-2 border-t pt-3">
            <ModeChoice value={mode} onChange={setMode} disabled={busy} />
            {signedIn ? (
              <Composer onSend={send} onStop={chat.stop} busy={busy} streaming={isStreaming} />
            ) : (
              <div className="flex flex-wrap items-center gap-3 rounded-lg border px-4 py-3">
                <p className="min-w-0 flex-1 text-sm">Chat answers from your own journal, so it needs you to sign in.</p>
                <Link to="/login" className={tealButton}>
                  Sign in
                </Link>
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              {isUnlimited ? (
                <>{meta.label}: unlimited messages.</>
              ) : (
                <>
                  {meta.label} costs {cost} XP per message. You have {karma} XP. A failed reply costs nothing.
                </>
              )}
            </p>
          </div>
        </section>
      </div>
    </>
  )
}
