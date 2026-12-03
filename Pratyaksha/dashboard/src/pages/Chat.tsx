import { useEffect, useRef, useState, useMemo } from "react"
import { useThumbUi } from "../lib/thumbUi"
import { TAB_BAR_HEIGHT_PX } from "../lib/thumbLayout"
import { ChatDock, type ChatSuggestion } from "../components/chat/ChatDock"
import { QUICK_PROMPTS } from "../components/chat/QuickPrompts"
import { AlertCircle, Plus, RotateCcw } from "lucide-react"
import { useChat } from "../hooks/useChat"
import { useKarma } from "../contexts/KarmaContext"
import { ChatMessage } from "../components/chat/ChatMessage"
import { ChatInput } from "../components/chat/ChatInput"
import { ChatEmptyState } from "../components/chat/ChatEmptyState"
import { TypingIndicator } from "../components/chat/TypingIndicator"
import { FollowUpSuggestions } from "../components/chat/FollowUpSuggestions"
import { ModePicker } from "../components/chat/ModePicker"
import { ThreadHistory } from "../components/chat/ThreadHistory"
import { InsufficientKarmaDialog } from "../components/gamification/InsufficientKarmaDialog"
import { Button } from "../components/ui/button"
import { toast } from "sonner"
import { cn } from "../lib/utils"
import { DemoBanner } from "../components/layout/DemoBanner"
import { getModeMeta } from "../config/chatModes"
import { KARMA_COSTS } from "../lib/gamificationStorage"

export function Chat() {
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const [showFollowUp, setShowFollowUp] = useState(false)
  const [showKarmaDialog, setShowKarmaDialog] = useState(false)
  const thumb = useThumbUi()
  const dockRef = useRef<HTMLDivElement>(null)
  const [dockHeight, setDockHeight] = useState(0)

  useEffect(() => {
    const el = dockRef.current
    if (!thumb || !el) return
    const measure = () => setDockHeight(el.offsetHeight)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [thumb])

  const { canAfford, spendKarma, karma, isUnlimited } = useKarma()
  const karmaDisplay = isUnlimited ? "∞" : `${karma}`

  const {
    messages,
    isLoading,
    isStreaming,
    error,
    mode,
    setMode,
    sendMessage,
    stop,
    newChat,
    setReaction,
    followups,
    threads,
    activeThreadId,
    loadThread,
    deleteThread,
  } = useChat({
    onError: (err) => {
      if (!thumb) toast.error(err.message || "Failed to get response")
    },
  })

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  // Show follow-up suggestions after AI finishes responding
  useEffect(() => {
    const last = messages[messages.length - 1]
    if (last && last.role === "assistant" && last.content.trim() && !isLoading && !isStreaming) {
      const timer = setTimeout(() => setShowFollowUp(true), 500)
      return () => clearTimeout(timer)
    }
    setShowFollowUp(false)
  }, [messages, isLoading, isStreaming])

  // Determine follow-up context based on conversation
  const followUpContext = useMemo(() => {
    const lastMessage = messages[messages.length - 1]
    if (!lastMessage || lastMessage.role !== "assistant") return "general"

    const content = lastMessage.content.toLowerCase()
    if (content.includes("pattern") || content.includes("recurring")) return "patterns"
    if (content.includes("emotion") || content.includes("feel") || content.includes("mood")) return "emotions"
    if (content.includes("insight") || content.includes("notice")) return "insights"
    return "general"
  }, [messages])

  // Active persona's cost (Shiva > Krishna > Rama)
  const activeMeta = getModeMeta(mode)
  const costKey = activeMeta.costKey
  const messageCost = KARMA_COSTS[costKey]

  const suggestions: ChatSuggestion[] =
    messages.length > 0
      ? []
      : activeMeta.starters.length > 0
        ? activeMeta.starters.map((t) => ({ label: t, message: t }))
        : QUICK_PROMPTS.slice(0, 3).map((q) => ({ label: q.label, message: q.prompt }))

  const handleSend = async (message: string) => {
    // Check if user can afford this persona's message cost
    if (!canAfford(costKey)) {
      setShowKarmaDialog(true)
      return
    }

    setShowFollowUp(false)
    // Charge only for a finished reply; a failed or stopped one costs nothing
    if ((await sendMessage(message)) === "done") spendKarma(costKey)
  }

  const retryLast = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === "user")
    if (lastUser) void handleSend(lastUser.content)
  }

  const plainError = !navigator.onLine
    ? "You're offline, so I can't reach the AI. Your karma was not used."
    : "I couldn't get a reply just now. Your karma was not used."

  return (
    <div className={cn("flex flex-col", !thumb && "h-[calc(100vh-4rem)]")}>
      {/* Demo Mode Banner */}
      <DemoBanner compact />

      <div className="container mx-auto max-w-4xl flex-1 flex flex-col bg-background">
      {/* Header */}
      {thumb ? (
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-b bg-background">
          <h1 className="font-serif text-xl font-medium text-foreground">Becoming AI</h1>
          <div className="flex items-center gap-2">
            <ModePicker value={mode} onChange={setMode} disabled={isLoading || isStreaming} large />
            <ThreadHistory
              threads={threads}
              activeThreadId={activeThreadId}
              onSelect={loadThread}
              onDelete={deleteThread}
              onNew={newChat}
              large
            />
          </div>
        </div>
      ) : (
      <div className="flex flex-wrap items-center justify-between gap-2 p-4 border-b bg-background sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="font-serif text-2xl font-medium text-foreground">
              Becoming AI
            </h1>
            <p className="text-xs text-muted-foreground">
              Your personal journal companion
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* Mode picker */}
          <ModePicker value={mode} onChange={setMode} disabled={isLoading || isStreaming} />

          {/* Conversation history */}
          <ThreadHistory
            threads={threads}
            activeThreadId={activeThreadId}
            onSelect={loadThread}
            onDelete={deleteThread}
            onNew={newChat}
          />

          {/* XP badge */}
          <span className="hidden md:inline text-xs text-muted-foreground">
            <span className="font-mono tabular-nums text-foreground">{karmaDisplay}</span> XP
          </span>

          {messages.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={newChat}
              className="text-muted-foreground hover:text-foreground gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New</span>
            </Button>
          )}
        </div>
      </div>
      )}

      {/* Messages Area */}
      <div
        className="flex-1 overflow-y-auto p-4 space-y-4"
        style={thumb ? { paddingBottom: dockHeight + TAB_BAR_HEIGHT_PX + 16 } : undefined}
      >
        {messages.length === 0 ? (
          <ChatEmptyState onSelect={handleSend} disabled={isLoading} starters={activeMeta.starters} compact={thumb} />
        ) : (
          <>
            {/* Conversation start indicator */}
            <p className="border-t pt-2 text-xs text-muted-foreground">Conversation started</p>

            {messages
              // Hide the assistant placeholder until its first token arrives
              .filter((m) => m.role === "user" || m.content.trim().length > 0)
              .map((message, index, arr) => (
                <ChatMessage
                  key={message.id}
                  message={message}
                  isLatest={index === arr.length - 1}
                  onReact={
                    message.role === "assistant"
                      ? (reaction) => setReaction(message.id, reaction)
                      : undefined
                  }
                />
              ))}

            {/* Typing Indicator — only before the first token streams in */}
            {isLoading && !isStreaming && <TypingIndicator />}

            {/* Follow-up Suggestions */}
            {showFollowUp && !isLoading && (
              <FollowUpSuggestions
                onSelect={handleSend}
                disabled={isLoading}
                context={followUpContext as "patterns" | "emotions" | "insights" | "general"}
                suggestions={followups}
              />
            )}

            {/* Error Display */}
            {error && (
              <div role="alert" className="flex items-center gap-3 border-t border-negative px-3 py-3">
                <AlertCircle className="h-4 w-4 shrink-0 text-negative" aria-hidden />
                <div className="flex-1">
                  <p className="text-sm font-medium text-negative">{thumb ? "No reply" : "Something went wrong"}</p>
                  <p className="text-xs text-muted-foreground">{thumb ? plainError : error.message}</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={retryLast}
                  className={cn("rounded border-border bg-transparent shadow-none hover:border-foreground/40 hover:bg-transparent hover:text-primary", thumb && "min-h-[44px] min-w-[44px]")}
                >
                  <RotateCcw className="h-3.5 w-3.5 mr-1" />
                  Retry
                </Button>
              </div>
            )}

            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* XP cost notice — per active persona */}
      {!thumb && (
      <div className="flex items-center justify-center gap-1.5 py-1.5 border-t text-xs text-muted-foreground">
        <span>{isUnlimited ? (
          <><span className="text-foreground">{activeMeta.label}</span> · Unlimited access</>
        ) : (
          <><span className="text-foreground">{activeMeta.label}</span> costs <span className="font-mono tabular-nums text-foreground">{messageCost}</span> XP per message · You have <span className="font-mono tabular-nums text-foreground">{karma}</span> XP</>
        )}</span>
      </div>
      )}

      {/* Input */}
      {thumb ? (
        <ChatDock
          ref={dockRef}
          suggestions={suggestions}
          onSend={handleSend}
          isLoading={isLoading}
          isStreaming={isStreaming}
          onStop={stop}
        />
      ) : (
        <ChatInput
          onSend={handleSend}
          isLoading={isLoading}
          isStreaming={isStreaming}
          onStop={stop}
        />
      )}

      {/* Insufficient Karma Dialog */}
      <InsufficientKarmaDialog
        open={showKarmaDialog}
        onOpenChange={setShowKarmaDialog}
        requiredCost={costKey}
        action={`${activeMeta.label} chat`}
      />
      </div>
    </div>
  )
}
