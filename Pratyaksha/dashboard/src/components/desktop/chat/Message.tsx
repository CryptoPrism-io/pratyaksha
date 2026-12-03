import { useState } from "react"
import { Link } from "react-router-dom"
import ReactMarkdown from "react-markdown"
import { cn } from "../../../lib/utils"
import type { Message as ChatMessage } from "../../chat/ChatMessage"

interface MessageProps {
  message: ChatMessage
  onReact?: (reaction: "up" | "down") => void
}

const quiet =
  "min-h-8 rounded-md px-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

function sourceDate(date: string | null): string {
  const d = date ? new Date(date) : null
  return d && !isNaN(d.getTime()) ? d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" }) : "Undated"
}

/** One message. The reply is rendered here, not with the shared bubble, so the desktop stays teal. */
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
    <article className={cn("max-w-[44rem] space-y-2 rounded-lg px-4 py-3", isUser ? "ml-auto bg-teal-500/10" : "border bg-muted/40")}>
      <header className="flex items-baseline gap-2 text-xs text-muted-foreground">
        <span className={cn("text-sm font-medium", isUser ? "text-teal-800 dark:text-teal-200" : "text-foreground")}>
          {isUser ? "You" : "Becoming"}
        </span>
        {message.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
      </header>

      {isUser ? (
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{message.content}</p>
      ) : (
        <div className="break-words text-sm leading-relaxed">
          <ReactMarkdown
            components={{
              h1: ({ children }) => <h3 className="mb-1 mt-3 text-base font-semibold">{children}</h3>,
              h2: ({ children }) => <h3 className="mb-1 mt-3 text-base font-semibold">{children}</h3>,
              h3: ({ children }) => <h4 className="mb-1 mt-2 text-sm font-semibold">{children}</h4>,
              p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
              ul: ({ children }) => <ul className="my-2 list-disc space-y-1 pl-5 marker:text-teal-600">{children}</ul>,
              ol: ({ children }) => <ol className="my-2 list-decimal space-y-1 pl-5 marker:text-teal-600">{children}</ol>,
              strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
              em: ({ children }) => <em className="italic text-muted-foreground">{children}</em>,
              code: ({ children }) => <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{children}</code>,
              blockquote: ({ children }) => (
                <blockquote className="my-3 border-l-2 border-teal-600 bg-teal-500/10 py-1 pl-4 italic">{children}</blockquote>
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
            {showSources ? "Hide" : "Show"} the {sources.length} {sources.length === 1 ? "entry" : "entries"} this is based on
          </button>
          {showSources && (
            <ul className="mt-1 space-y-1">
              {sources.map((s) => (
                <li key={s.id}>
                  <Link
                    to={`/journal?entry=${encodeURIComponent(s.id)}`}
                    className="block min-h-8 rounded-md border px-3 py-1.5 text-xs hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="font-medium">{sourceDate(s.date)}</span>
                    {s.title && <span className="ml-2">{s.title}</span>}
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
            className={cn(quiet, message.reaction === "up" && "bg-teal-500/15 text-teal-800 dark:text-teal-200")}
          >
            Helpful
          </button>
          <button
            type="button"
            onClick={() => onReact("down")}
            aria-pressed={message.reaction === "down"}
            className={cn(quiet, message.reaction === "down" && "bg-rose-500/15 text-rose-800 dark:text-rose-200")}
          >
            Not helpful
          </button>
        </footer>
      )}
    </article>
  )
}
