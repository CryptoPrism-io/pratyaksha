import { useEffect, useState } from "react"
import { LoadingLines } from "../../patterns/states"
import { secondaryAction } from "../../patterns/journal"

const PATIENCE_MS = 10_000

/** Placeholder lines while entries load; after ten seconds, words and a way to try again instead. */
export function Loading({ onRetry }: { onRetry: () => void }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), PATIENCE_MS)
    return () => clearTimeout(timer)
  }, [])
  if (!slow) return <LoadingLines />
  return (
    <div className="rounded-lg border p-4">
      <p>Your entries are taking longer than usual to load.</p>
      <button type="button" onClick={onRetry} className={`${secondaryAction} mt-3`}>
        Try again
      </button>
    </div>
  )
}
