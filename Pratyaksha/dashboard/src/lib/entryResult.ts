/**
 * What saving an entry returns to the UI. The words are always kept; the
 * analysis may arrive now (`analysis` set), later (`pending`), or after the
 * device is back online (`offline`).
 */
export interface EntryAnalysis {
  entryId: string
  type?: string
  name?: string
  mode?: string
  energy?: string
  sentiment?: string
  snapshot?: string
  summary?: string
  nextAction?: string
  themes?: string[]
}

export interface SavedEntryResult {
  success: boolean
  /** Kept on this device only; will be sent when back online. */
  offline: boolean
  /** Saved on the server, analysis not finished (AI failed or still running). */
  pending?: boolean
  analysis?: EntryAnalysis
}

/** How an entry stands with the analysis pipeline. */
export type EntryProcessingStatus = "done" | "pending" | "failed"
