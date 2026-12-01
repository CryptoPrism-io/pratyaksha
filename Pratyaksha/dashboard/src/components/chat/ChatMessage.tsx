import { useState } from "react"
import { useNavigate } from "react-router-dom"
import ReactMarkdown from "react-markdown"
import { cn } from "../../lib/utils"
import { User, Bot, Copy, Check, ThumbsUp, ThumbsDown, Sparkles, BookOpen, ChevronDown } from "lucide-react"
import { toast } from "sonner"
import { useThumbUi } from "../../lib/thumbUi"

export interface MessageSource {
  id: string
  date: string | null
  title: string | null
  snippet: string | null
  similarity: number
}

export interface Message {
  id: string
  role: "user" | "assistant"
  content: string
  timestamp: Date
  /** Journal entries that informed this reply (citations). */
  sources?: MessageSource[]
  /** Persisted 👍/👎 feedback. */
  reaction?: "up" | "down" | null
}

interface ChatMessageProps {
  message: Message
  isLatest?: boolean
  /** Called when the user reacts; when provided, the reaction is controlled. */
  onReact?: (reaction: "up" | "down") => void
}

function formatDate(date: string | null): string {
  if (!date) return "Undated"
  const d = new Date(date)
  if (isNaN(d.getTime())) return date
  return d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })
}

export function ChatMessage({ message, isLatest = false, onReact }: ChatMessageProps) {
  const isUser = message.role === "user"
  const thumb = useThumbUi()
  const navigate = useNavigate()
  const [copied, setCopied] = useState(false)
  const [localReaction, setLocalReaction] = useState<"up" | "down" | null>(null)
  const [showSources, setShowSources] = useState(false)

  // Controlled by the parent when onReact is provided; otherwise local-only.
  const reaction = onReact ? message.reaction ?? null : localReaction

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content)
      setCopied(true)
      toast.success("Copied to clipboard")
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("Failed to copy")
    }
  }

  const handleReaction = (type: "up" | "down") => {
    if (onReact) {
      onReact(type)
    } else {
      setLocalReaction((prev) => (prev === type ? null : type))
    }
    if (reaction !== type) {
      toast.success(type === "up" ? "Thanks for the feedback!" : "We'll try to improve")
    }
  }

  const sources = message.sources ?? []

  return (
    <div
      className={cn(
        "group relative flex gap-3 p-4 rounded-2xl transition-colors",
        isUser
          ? "bg-primary/10 ml-8"
          : "bg-muted/50 mr-8 border border-border/60",
        isLatest && !isUser && "animate-in fade-in slide-in-from-bottom-2 duration-500"
      )}
    >
      {/* Avatar */}
      <div
        className={cn(
          "flex-shrink-0 h-10 w-10 rounded-2xl flex items-center justify-center",
          isUser
            ? "bg-primary text-primary-foreground"
            : thumb ? "bg-teal-600" : "bg-violet-600"
        )}
      >
        {isUser ? (
          <User className="h-5 w-5" />
        ) : (
          <Bot className="h-5 w-5 text-white" />
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 space-y-2">
        {/* Header */}
        <div className="flex items-center gap-2">
          <span className={cn(
            "text-sm font-semibold",
            isUser ? "text-primary" : thumb ? "text-teal-700 dark:text-teal-300" : "text-violet-600 dark:text-violet-400"
          )}>
            {isUser ? "You" : "Becoming AI"}
          </span>
          {!isUser && (
            <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium", thumb ? "bg-teal-500/15 text-teal-700 dark:text-teal-300" : "bg-violet-100 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400")}>
              <Sparkles className="h-2.5 w-2.5" />
              AI
            </span>
          )}
          <span className="text-xs text-muted-foreground">
            {message.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </span>
        </div>

        {/* Message Content */}
        <div className={cn(
          "text-sm leading-relaxed",
          isUser ? "text-foreground" : "prose prose-sm dark:prose-invert max-w-none"
        )}>
          {isUser ? (
            <p className="whitespace-pre-wrap break-words">{message.content}</p>
          ) : (
            <ReactMarkdown
              components={{
                h1: ({ children }) => <h1 className={cn("text-lg font-bold mt-4 mb-2", thumb ? "text-foreground" : "text-violet-700 dark:text-violet-300")}>{children}</h1>,
                h2: ({ children }) => <h2 className={cn("text-base font-semibold mt-3 mb-2", thumb ? "text-foreground" : "text-violet-600 dark:text-violet-400")}>{children}</h2>,
                h3: ({ children }) => <h3 className="text-sm font-semibold mt-2 mb-1">{children}</h3>,
                p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                ul: ({ children }) => <ul className="list-none space-y-1 my-2">{children}</ul>,
                ol: ({ children }) => <ol className="list-decimal list-inside space-y-1 my-2">{children}</ol>,
                li: ({ children }) => (
                  <li className="flex items-start gap-2">
                    <span className={cn("mt-1", thumb ? "text-teal-600 dark:text-teal-400" : "text-violet-500")}>•</span>
                    <span>{children}</span>
                  </li>
                ),
                strong: ({ children }) => <strong className={cn("font-semibold", thumb ? "text-foreground" : "text-violet-700 dark:text-violet-300")}>{children}</strong>,
                em: ({ children }) => <em className="italic text-muted-foreground">{children}</em>,
                code: ({ children }) => (
                  <code className={cn("px-1.5 py-0.5 rounded text-xs font-mono", thumb ? "bg-muted text-foreground" : "bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300")}>
                    {children}
                  </code>
                ),
                blockquote: ({ children }) => (
                  <blockquote className={cn("border-l-4 pl-4 py-2 my-3 rounded-r-lg italic", thumb ? "border-teal-500 bg-teal-500/10" : "border-violet-400 bg-violet-50 dark:bg-violet-900/20")}>
                    {children}
                  </blockquote>
                ),
              }}
            >
              {message.content}
            </ReactMarkdown>
          )}
        </div>

        {/* Sources / citations (AI messages only) */}
        {!isUser && sources.length > 0 && (
          <div className="pt-1">
            <button
              onClick={() => setShowSources((s) => !s)}
              className={cn("inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors", thumb ? "min-h-[44px] hover:text-foreground" : "hover:text-violet-600 dark:hover:text-violet-400")}
            >
              <BookOpen className="h-3 w-3" />
              <span>Based on {sources.length} of your {sources.length === 1 ? "entry" : "entries"}</span>
              <ChevronDown className={cn("h-3 w-3 transition-transform", showSources && "rotate-180")} />
            </button>
            {showSources && (
              <div className="mt-2 space-y-1.5 animate-in fade-in slide-in-from-top-1 duration-200">
                {sources.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => navigate(`/logs?entry=${encodeURIComponent(s.id)}`)}
                    className={cn("w-full text-left flex items-start gap-2 rounded-lg border px-2.5 py-1.5 transition-colors", thumb ? "min-h-[44px] border-border bg-muted/40 hover:bg-muted" : "border-violet-200/40 dark:border-violet-800/40 bg-violet-50/50 dark:bg-violet-900/10 hover:bg-violet-100/60 dark:hover:bg-violet-900/20")}
                  >
                    <span className={cn("flex-shrink-0 mt-0.5 text-[10px] font-medium tabular-nums", thumb ? "text-teal-700 dark:text-teal-300" : "text-violet-500")}>
                      {formatDate(s.date)}
                    </span>
                    <span className="flex-1 min-w-0">
                      {s.title && <span className="block text-xs font-medium truncate">{s.title}</span>}
                      {s.snippet && (
                        <span className="block text-[11px] text-muted-foreground line-clamp-2">{s.snippet}</span>
                      )}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Actions for AI messages */}
        {!isUser && (
          <div className="flex items-center gap-1 pt-2">
            <button
              onClick={handleCopy}
              className={cn(
                "inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs",
                "text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              )}
            >
              {copied ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
              {copied ? "Copied" : "Copy"}
            </button>
            <div className="w-px h-4 bg-border mx-1" />
            <button
              onClick={() => handleReaction("up")}
              aria-label="Helpful"
              className={cn(
                "inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs transition-colors",
                reaction === "up"
                  ? "text-green-600 bg-green-50 dark:bg-green-900/20"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              )}
            >
              <ThumbsUp className="h-3 w-3" />
            </button>
            <button
              onClick={() => handleReaction("down")}
              aria-label="Not helpful"
              className={cn(
                "inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs transition-colors",
                reaction === "down"
                  ? "text-red-600 bg-red-50 dark:bg-red-900/20"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              )}
            >
              <ThumbsDown className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
