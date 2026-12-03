import { useState } from "react"
import { cn } from "../../../lib/utils"
import type { ChatThread } from "../../../lib/chatStorage"
import { getModeMeta } from "../../../config/chatModes"
import { quietButton, smallLabel } from "./styles"

interface ThreadListProps {
  threads: ChatThread[]
  activeThreadId: string | null
  onSelect: (id: string) => void
  onDelete: (id: string) => void
  onNew: () => void
}

function when(ts: number): string {
  const days = Math.floor((Date.now() - ts) / 86_400_000)
  if (days < 1) return "Today"
  if (days === 1) return "Yesterday"
  return new Date(ts).toLocaleDateString([], { month: "short", day: "numeric" })
}

/** Past conversations, newest first, with the new-conversation button above them. */
export function ThreadList({ threads, activeThreadId, onSelect, onDelete, onNew }: ThreadListProps) {
  // Deleting is permanent (history lives only on this device), so it takes a second, explicit press.
  const [confirming, setConfirming] = useState<string | null>(null)
  return (
    <aside aria-label="Past conversations" className="flex min-h-0 flex-col gap-3 border-r pr-4">
      <button type="button" onClick={onNew} className={cn(quietButton, "w-full justify-start")}>
        New conversation
      </button>
      <h2 className={smallLabel}>Past conversations</h2>
      {threads.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing yet. Your conversations are kept here, on this device.</p>
      ) : (
        <ul className="-mr-2 min-h-0 flex-1 overflow-y-auto border-t pr-2">
          {threads.map((t) => {
            const active = t.id === activeThreadId
            const ago = when(t.updatedAt)
            return (
              <li key={t.id} className={cn("border-b border-l-2", active ? "border-l-primary bg-muted/60" : "border-l-transparent")}>
                <button
                  type="button"
                  onClick={() => onSelect(t.id)}
                  aria-current={active ? "true" : undefined}
                  className="block min-h-8 w-full px-3 py-2 text-left transition-colors hover:bg-muted/50"
                >
                  <span className="block truncate text-sm font-medium">{t.title}</span>
                  <span className="block text-xs text-muted-foreground">
                    {getModeMeta(t.modeId).label} · <span className={/\d/.test(ago) ? "font-mono tabular-nums" : undefined}>{ago}</span>
                  </span>
                </button>
                {active && confirming !== t.id && (
                  <button
                    type="button"
                    onClick={() => setConfirming(t.id)}
                    className="mx-3 mb-2 min-h-8 rounded px-2 text-xs text-destructive transition-colors hover:bg-destructive/10"
                  >
                    Delete this conversation
                  </button>
                )}
                {active && confirming === t.id && (
                  <div role="group" aria-label="Confirm delete" className="mx-3 mb-2 flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-muted-foreground">Delete for good?</span>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirming(null)
                        onDelete(t.id)
                      }}
                      className="min-h-8 rounded bg-destructive px-3 font-medium text-destructive-foreground transition-colors hover:bg-destructive/90"
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirming(null)}
                      className="min-h-8 rounded border border-border px-3 transition-colors hover:border-foreground/40 hover:text-primary"
                    >
                      Keep
                    </button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </aside>
  )
}
