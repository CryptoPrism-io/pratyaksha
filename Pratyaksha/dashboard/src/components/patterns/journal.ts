import { useMemo, useState } from "react"
import { useAllEntriesRaw, useEntriesRaw } from "../../hooks/useEntries"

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

/**
 * Every non-deleted entry, analysed or not, for the Journal list. The period never narrows it:
 * the Journal has its own filters, and a silently shortened list reads as lost entries.
 */
export function useJournalList() {
  const { data, ...rest } = useAllEntriesRaw()
  const entries = useMemo(() => data?.filter((e) => !e.isDeleted), [data])
  return { ...rest, data: entries }
}

export const primaryAction =
  "flex min-h-11 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
export const secondaryAction =
  "flex min-h-11 items-center justify-center rounded-md border bg-transparent px-4 text-sm font-medium hover:text-primary"
