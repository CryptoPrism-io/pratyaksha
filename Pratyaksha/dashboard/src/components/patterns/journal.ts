import { useMemo, useState } from "react"
import { useEntriesRaw } from "../../hooks/useEntries"

/**
 * Analysed entries for the thumb Today and Patterns pages, without the date filter, so each view can pick
 * its own window. Entries still waiting for analysis are left out: their mood fields are placeholders.
 */
export function useJournal() {
  const { data, isError, refetch } = useEntriesRaw()
  const [now] = useState(() => new Date())
  const entries = useMemo(() => (data ?? []).filter((e) => !e.isDeleted), [data])
  return { entries, isLoading: data === undefined && !isError, isError, refetch, now }
}

export const primaryAction =
  "flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground"
export const secondaryAction = "flex min-h-11 items-center justify-center rounded-lg border px-4 text-sm font-medium"
