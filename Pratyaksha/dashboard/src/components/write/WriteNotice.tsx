import { AlertCircle, Loader2 } from "lucide-react"
import { cn } from "../../lib/utils"

interface NoticeAction {
  label: string
  onClick: () => void
  busy?: boolean
}

interface WriteNoticeProps {
  tone: "error" | "warning"
  message: string
  action?: NoticeAction
  secondary?: NoticeAction
}

/** A plain-words problem report that sits just above the dock, with the fix one tap away. */
export function WriteNotice({ tone, message, action, secondary }: WriteNoticeProps) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded border-l-2 p-3 text-sm",
        tone === "error" ? "border-negative bg-negative/10" : "border-amber-500 bg-amber-500/10",
      )}
    >
      <p className="flex gap-2">
        <AlertCircle
          className={cn("mt-0.5 h-4 w-4 shrink-0", tone === "error" ? "text-negative" : "text-amber-700 dark:text-amber-400")}
          aria-hidden
        />
        {message}
      </p>
      {(action || secondary) && (
        <div className="mt-2 flex justify-end gap-2">
          {secondary && (
            <button type="button" onClick={secondary.onClick} className="h-11 rounded px-4 font-medium transition-colors hover:text-primary">
              {secondary.label}
            </button>
          )}
          {action && (
            <button
              type="button"
              onClick={action.onClick}
              disabled={action.busy}
              className="flex h-11 items-center gap-2 rounded border border-border bg-transparent px-4 font-medium transition-colors hover:text-primary disabled:opacity-50"
            >
              {action.busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              {action.label}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
