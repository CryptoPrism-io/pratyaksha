import { useState } from "react"
import { Link } from "react-router-dom"
import ReactMarkdown from "react-markdown"
import { cn } from "../../../lib/utils"
import type { Message as ChatMessage } from "../../chat/ChatMessage"

interface MessageProps {
  message: ChatMessage
  onReact?: (reaction: "up" | "down") => void
}

const quiet = "min-h-8 rounded px-2 text-xs text-muted-foreground transition-colors hover:text-foreground"

function sourceDate(date: string | null): string {
  const d = date ? new Date(date) : null
  return d && !isNaN(d.getTime()) ? d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" }) : "Undated"
}

/** One turn as a calm text block: yours on a faint tint, Becoming's plain. */
export function Message({ message, onReact }: MessageProps) {
  const isUser = message.role === "user"
  const [copied, setCopied] = useState(false)
  const [showSources, setShowSources] = useState(false)
  const sources = message.sources ?? []

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.content)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <article className={cn("max-w-[44rem] space-y-1.5 px-4", isUser ? "rounded bg-muted/60 py-3" : "py-2")}>
      <header className="flex items-baseline gap-2 text-xs text-muted-foreground">
        <span className="text-sm font-medium text-foreground">{isUser ? "You" : "Becoming"}</span>
        <span className="font-mono tabular-nums">
          {message.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </span>
      </header>

      {isUser ? (
        <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{message.content}</p>
      ) : (
        <div className="break-words text-[15px] leading-relaxed">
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

      {!isUser && sources.length > 0 && (
        <div>
          <button type="button" aria-expanded={showSources} onClick={() => setShowSources((s) => !s)} className={quiet}>
            {showSources ? "Hide" : "Show"} the <span className="font-mono tabular-nums">{sources.length}</span>{" "}
            {sources.length === 1 ? "entry" : "entries"} this is based on
          </button>
          {showSources && (
            <ul className="mt-1 divide-y border-y">
              {sources.map((s) => (
                <li key={s.id}>
                  <Link
                    to={`/journal?entry=${encodeURIComponent(s.id)}`}
                    className="block min-h-8 py-2 text-xs transition-colors hover:text-primary"
                  >
                    <span className="font-mono tabular-nums text-muted-foreground">{sourceDate(s.date)}</span>
                    {s.title && <span className="ml-2 font-medium">{s.title}</span>}
                    {s.snippet && <span className="line-clamp-2 text-muted-foreground">{s.snippet}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {!isUser && onReact && (
        <footer className="flex flex-wrap items-center gap-1">
          <button type="button" onClick={copy} className={quiet}>
            {copied ? "Copied" : "Copy"}
          </button>
          <button
            type="button"
            onClick={() => onReact("up")}
            aria-pressed={message.reaction === "up"}
            className={cn(quiet, message.reaction === "up" && "bg-primary/10 text-primary")}
          >
            Helpful
          </button>
          <button
            type="button"
            onClick={() => onReact("down")}
            aria-pressed={message.reaction === "down"}
            className={cn(quiet, message.reaction === "down" && "bg-negative/10 text-negative")}
          >
            Not helpful
          </button>
        </footer>
      )}
    </article>
  )
}
