import { cn } from "../../../lib/utils"
import type { ChatThread } from "../../../lib/chatStorage"
import { getModeMeta } from "../../../config/chatModes"
import { quietButton } from "./styles"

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
  return (
    <aside aria-label="Past conversations" className="flex min-h-0 flex-col gap-3 border-r pr-4">
      <button type="button" onClick={onNew} className={cn(quietButton, "w-full justify-start")}>
        New conversation
      </button>
      <h2 className="text-xs font-medium text-muted-foreground">Past conversations</h2>
      {threads.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing yet. Your conversations are kept here, on this device.</p>
      ) : (
        <ul className="-mr-2 min-h-0 flex-1 space-y-1 overflow-y-auto pr-2">
          {threads.map((t) => {
            const active = t.id === activeThreadId
            return (
              <li key={t.id} className={cn("rounded-md border", active ? "border-teal-600/50 bg-teal-500/10" : "border-transparent")}>
                <button
                  type="button"
                  onClick={() => onSelect(t.id)}
                  aria-current={active ? "true" : undefined}
                  className="block min-h-8 w-full rounded-md px-3 py-2 text-left hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="block truncate text-sm font-medium">{t.title}</span>
                  <span className="block text-xs text-muted-foreground">
                    {getModeMeta(t.modeId).label} · {when(t.updatedAt)}
                  </span>
                </button>
                {active && (
                  <button
                    type="button"
                    onClick={() => onDelete(t.id)}
                    className="mx-3 mb-2 min-h-8 rounded-md px-2 text-xs text-rose-700 hover:bg-rose-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-rose-400"
                  >
                    Delete this conversation
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </aside>
  )
}
