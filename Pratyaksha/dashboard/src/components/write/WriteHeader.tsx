import { X } from "lucide-react"
import type { DraftStatus } from "../../hooks/useWriteDraft"

const STATUS_TEXT: Record<DraftStatus, string> = {
  empty: "",
  saving: "Saving draft…",
  saved: "Draft saved",
  unavailable: "Draft can't be saved on this device",
}

interface WriteHeaderProps {
  draftStatus: DraftStatus
  offline: boolean
  onClose: () => void
}

/** The quiet top row of the writing screen: date, draft status, close. */
export function WriteHeader({ draftStatus, offline, onClose }: WriteHeaderProps) {
  const today = new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })
  return (
    <header className="flex items-center gap-3 px-4 pt-[env(safe-area-inset-top)] text-sm text-muted-foreground">
      <span className="font-medium text-foreground">{today}</span>
      <span className="flex-1 truncate" role="status">
        {offline && <span className="text-amber-600 dark:text-amber-400">Offline · </span>}
        {STATUS_TEXT[draftStatus]}
      </span>
      <button
        type="button"
        onClick={onClose}
        className="-mr-2 flex h-11 items-center gap-1 rounded-lg px-3 hover:bg-muted hover:text-foreground"
      >
        <X className="h-4 w-4" aria-hidden />
        Close
      </button>
    </header>
  )
}
