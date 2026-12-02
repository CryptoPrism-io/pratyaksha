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
}

/** The quiet top row of the writing screen: date and draft status. */
export function WriteHeader({ draftStatus, offline }: WriteHeaderProps) {
  const today = new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })
  return (
    <header className="flex h-11 shrink-0 items-center gap-3 px-4 pt-[env(safe-area-inset-top)] text-sm text-muted-foreground">
      <span className="font-medium text-foreground">{today}</span>
      <span className="flex-1 truncate" role="status">
        {offline && <span className="text-amber-600 dark:text-amber-400">Offline · </span>}
        {STATUS_TEXT[draftStatus]}
      </span>
    </header>
  )
}
