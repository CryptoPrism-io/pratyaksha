import { useState } from "react"
import { History, Plus, Trash2, MessageSquare } from "lucide-react"
import { Popover, PopoverTrigger, PopoverContent } from "../ui/popover"
import { cn } from "../../lib/utils"
import { useThumbUi } from "../../lib/thumbUi"
import type { ChatThread } from "../../lib/chatStorage"
import { getModeMeta } from "../../config/chatModes"

interface ThreadHistoryProps {
  threads: ChatThread[]
  activeThreadId: string | null
  onSelect: (id: string) => void
  onDelete: (id: string) => void
  onNew: () => void
  /** Phone layout: 44px tall trigger with the label always visible. */
  large?: boolean
}

function relativeTime(ts: number): string {
  const diff = Date.now() - ts
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return "just now"
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 7) return `${days}d ago`
  return new Date(ts).toLocaleDateString([], { month: "short", day: "numeric" })
}

export function ThreadHistory({
  threads,
  activeThreadId,
  onSelect,
  onDelete,
  onNew,
  large,
}: ThreadHistoryProps) {
  const [open, setOpen] = useState(false)
  const thumb = useThumbUi()

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Conversation history"
          className={cn(
            "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-border bg-background/60 hover:bg-muted/60 transition-colors",
            large && "min-h-[44px] px-3"
          )}
        >
          <History className="h-3.5 w-3.5 text-muted-foreground" />
          <span className={cn("text-xs font-medium", !large && "hidden sm:inline")}>History</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-1.5">
        <div className="flex items-center justify-between px-2.5 py-1.5">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Conversations
          </p>
          <button
            type="button"
            onClick={() => {
              onNew()
              setOpen(false)
            }}
            className={cn("inline-flex items-center gap-1 text-xs hover:underline", thumb ? "min-h-[44px] px-2 text-foreground" : "text-violet-600 dark:text-violet-400")}
          >
            <Plus className="h-3 w-3" /> New
          </button>
        </div>

        {threads.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-muted-foreground">
            <MessageSquare className="h-5 w-5 mx-auto mb-2 opacity-40" />
            No saved conversations yet.
          </div>
        ) : (
          <div className="max-h-80 overflow-y-auto space-y-0.5">
            {threads.map((t) => {
              const meta = getModeMeta(t.modeId)
              const Icon = meta.icon
              const isActive = t.id === activeThreadId
              return (
                <div
                  key={t.id}
                  className={cn(
                    "group flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors",
                    isActive ? "bg-muted" : "hover:bg-muted/60"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(t.id)
                      setOpen(false)
                    }}
                    className={cn("flex flex-1 min-w-0 items-center gap-2 text-left", thumb && "min-h-[44px]")}
                    aria-label={`Open conversation: ${t.title}`}
                  >
                    <span
                      className={cn(
                        "h-6 w-6 flex-shrink-0 rounded-md flex items-center justify-center text-white",
                        thumb ? "bg-teal-600" : meta.gradient
                      )}
                    >
                      <Icon className="h-3 w-3" />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-xs font-medium truncate">{t.title}</span>
                      <span className="block text-[10px] text-muted-foreground">
                        {meta.label} · {relativeTime(t.updatedAt)}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label="Delete conversation"
                    onClick={(e) => {
                      e.stopPropagation()
                      onDelete(t.id)
                    }}
                    className={cn("flex items-center rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors", thumb ? "h-11 w-11 justify-center" : "p-1")}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
