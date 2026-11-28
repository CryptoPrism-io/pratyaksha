import { RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useOffline } from "@/contexts/OfflineContext"
import { cn } from "@/lib/utils"

function plural(count: number): string {
  return `${count} ${count === 1 ? "entry" : "entries"}`
}

function backlogLine(onDevice: number, onServer: number): string {
  if (onServer === 0) return `${plural(onDevice)} saved on this device, waiting to send`
  return `${plural(onDevice + onServer)} waiting for analysis`
}

/** One quiet line for entries whose words are kept but not yet analysed. Renders nothing when there is no backlog. */
export function BacklogBanner() {
  const { pendingCount, serverWaitingCount, isRetrying, retryError, retryAll } = useOffline()

  if (pendingCount + serverWaitingCount === 0) return null

  return (
    <section aria-label="Entries waiting for analysis" className="rounded-lg border bg-muted/40 px-3 py-2">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-sm text-muted-foreground" aria-live="polite">
          {isRetrying ? "Retrying…" : backlogLine(pendingCount, serverWaitingCount)}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11 shrink-0 px-4"
          onClick={retryAll}
          disabled={isRetrying}
        >
          <RefreshCw className={cn("mr-2 h-4 w-4", isRetrying && "animate-spin")} aria-hidden="true" />
          {isRetrying ? "Retrying" : "Retry"}
        </Button>
      </div>
      {retryError && !isRetrying && (
        <p role="status" className="mt-1 text-sm text-rose-600 dark:text-rose-400">
          {retryError}
        </p>
      )}
    </section>
  )
}
