import { useState } from "react"
import { useNavigate } from "react-router-dom"
import ReactMarkdown from "react-markdown"
import { cn } from "../../lib/utils"
import { Copy, Check, ThumbsUp, ThumbsDown, ChevronDown } from "lucide-react"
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

/** One turn as a calm text block: the user's on a faint tint, the reply plain. */
export function ChatMessage({ message, onReact }: ChatMessageProps) {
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
  const action = cn(
    "inline-flex items-center gap-1 rounded px-2 text-xs transition-colors",
    thumb ? "min-h-[44px] min-w-[44px] justify-center" : "py-1",
  )

  return (
    <div className={cn("space-y-1.5 px-3", isUser ? "rounded bg-muted/60 py-3" : "py-2")}>
      <div className="flex items-baseline gap-2 text-xs text-muted-foreground">
        <span className="text-sm font-medium text-foreground">{isUser ? "You" : "Becoming AI"}</span>
        <span className="font-mono tabular-nums">
          {message.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </span>
      </div>

      <div className="text-[15px] leading-relaxed text-foreground">
        {isUser ? (
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
        ) : (
          <div className="break-words">
            <ReactMarkdown
              components={{
                h1: ({ children }) => <h3 className="mb-1 mt-3 font-serif text-lg font-medium">{children}</h3>,
                h2: ({ children }) => <h3 className="mb-1 mt-3 font-serif text-lg font-medium">{children}</h3>,
                h3: ({ children }) => <h4 className="mb-1 mt-2 font-medium">{children}</h4>,
                p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                ul: ({ children }) => <ul className="my-2 list-disc space-y-1 pl-5 marker:text-muted-foreground">{children}</ul>,
                ol: ({ children }) => <ol className="my-2 list-decimal space-y-1 pl-5 marker:font-mono marker:text-muted-foreground">{children}</ol>,
                strong: ({ children }) => <strong className="font-medium">{children}</strong>,
                em: ({ children }) => <em className="italic text-muted-foreground">{children}</em>,
                code: ({ children }) => <code className="font-mono text-[13px]">{children}</code>,
                blockquote: ({ children }) => (
                  <blockquote className="my-3 border-l-2 border-border pl-4 text-muted-foreground">{children}</blockquote>
                ),
              }}
            >
              {message.content}
            </ReactMarkdown>
          </div>
        )}
      </div>

      {/* Sources / citations (AI messages only) */}
      {!isUser && sources.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowSources((s) => !s)}
            aria-expanded={showSources}
            className={cn(action, "-ml-2 text-muted-foreground hover:text-foreground")}
          >
            <span>
              Based on <span className="font-mono tabular-nums">{sources.length}</span> of your{" "}
              {sources.length === 1 ? "entry" : "entries"}
            </span>
            <ChevronDown className={cn("h-3 w-3", showSources && "rotate-180")} aria-hidden />
          </button>
          {showSources && (
            <ul className="mt-1 divide-y border-y">
              {sources.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => navigate(`/logs?entry=${encodeURIComponent(s.id)}`)}
                    className={cn("flex w-full items-start gap-3 py-2 text-left transition-colors hover:text-primary", thumb && "min-h-[44px]")}
                  >
                    <span className="mt-0.5 shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">{formatDate(s.date)}</span>
                    <span className="min-w-0 flex-1">
                      {s.title && <span className="block truncate text-xs font-medium">{s.title}</span>}
                      {s.snippet && <span className="line-clamp-2 block text-xs text-muted-foreground">{s.snippet}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Actions for AI messages */}
      {!isUser && (
        <div className="-ml-2 flex items-center gap-1">
          <button type="button" onClick={handleCopy} className={cn(action, "text-muted-foreground hover:text-foreground")}>
            {copied ? <Check className="h-3 w-3 text-primary" aria-hidden /> : <Copy className="h-3 w-3" aria-hidden />}
            {copied ? "Copied" : "Copy"}
          </button>
          <button
            type="button"
            onClick={() => handleReaction("up")}
            aria-label="Helpful"
            aria-pressed={reaction === "up"}
            className={cn(action, reaction === "up" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground")}
          >
            <ThumbsUp className="h-3 w-3" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => handleReaction("down")}
            aria-label="Not helpful"
            aria-pressed={reaction === "down"}
            className={cn(action, reaction === "down" ? "bg-negative/10 text-negative" : "text-muted-foreground hover:text-foreground")}
          >
            <ThumbsDown className="h-3 w-3" aria-hidden />
          </button>
        </div>
      )}
    </div>
  )
}
