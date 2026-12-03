/**
 * Offline Sync Hook
 * Keeps every entry's words: queues on the device when the server can't be
 * reached, and finishes entries the server saved but could not analyse.
 */

import { useState, useEffect, useCallback, useMemo, useRef } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import type { EntryAnalysis, SavedEntryResult } from "../lib/entryResult"
import type { CreateEntryResponse } from "../lib/airtable"
import {
  initOfflineDb,
  addPendingEntry,
  getPendingEntries,
  updatePendingEntry,
  removePendingEntry,
} from "../lib/offlineDb"
import type { PendingEntry } from "../lib/offlineDb"
import { useAuth } from "../contexts/AuthContext"
import { useAllEntriesRaw } from "./useEntries"
import { apiFetch } from "@/lib/api"

const SYNC_INTERVAL = 30_000
const FIRST_RETRY_DELAY = 30_000
const MAX_RETRY_DELAY = 30 * 60_000

type ProcessEntryReply = CreateEntryResponse & { pending?: boolean }

/** The server did not store the words (no connection, or it failed), so they stay on the device. */
class ServerUnreachableError extends Error {}

/** Statuses where the words were not stored and a later try can work. 401: sign-in still loading or expired. */
function isUnreachableStatus(status: number): boolean {
  return status >= 500 || status === 401 || status === 408 || status === 429
}

async function postJson(path: string, body: unknown, headers: Record<string, string> = {}): Promise<ProcessEntryReply> {
  let response: Response
  try {
    response = await apiFetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    })
  } catch {
    throw new ServerUnreachableError("network")
  }

  const reply: ProcessEntryReply | null = await response.json().catch(() => null)
  if (isUnreachableStatus(response.status) || !reply) {
    throw new ServerUnreachableError(`HTTP ${response.status}`)
  }
  if (!response.ok || !reply.success) {
    throw new Error(reply.error || `HTTP ${response.status}`)
  }
  return reply
}

/** One id per press of Save, kept with a queued entry and sent on every attempt. */
function newClientEntryId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID()
  return `e-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`
}

function postEntry(text: string, userId: string, clientEntryId: string) {
  return postJson("/api/process-entry", { text, userId, clientEntryId })
}

function reprocessOnServer(entryId: string, userId: string) {
  return postJson(`/api/entry/${encodeURIComponent(entryId)}/reprocess`, { userId }, { "X-Firebase-UID": userId })
}

/** A resend of an entry the server had already analysed returns the stored fields instead of `processing`. */
function analysisFromFields(entry: NonNullable<ProcessEntryReply["entry"]>): EntryAnalysis {
  const field = (name: string) => (typeof entry.fields[name] === "string" ? (entry.fields[name] as string) : undefined)
  const tags = field("Entry Theme Tags (AI)")
  return {
    entryId: entry.id,
    type: field("Type"),
    name: field("Name"),
    mode: field("Inferred Mode"),
    energy: field("Inferred Energy"),
    sentiment: field("Entry Sentiment (AI)"),
    snapshot: field("Snapshot"),
    summary: field("Summary (AI)"),
    nextAction: field("Next Action"),
    themes: tags ? tags.split(",").map((t) => t.trim()) : undefined,
  }
}

function toSavedResult(reply: ProcessEntryReply): SavedEntryResult {
  if (reply.pending || !reply.entry) {
    return { success: true, offline: false, pending: reply.pending === true }
  }
  if (!reply.processing) return { success: true, offline: false, analysis: analysisFromFields(reply.entry) }
  const { intent, emotion, themes, insights } = reply.processing
  const analysis: EntryAnalysis = {
    entryId: reply.entry.id,
    type: (reply.entry.fields.Type as string | undefined) ?? intent.type,
    name: intent.name,
    mode: emotion.inferredMode,
    energy: emotion.inferredEnergy,
    sentiment: emotion.sentimentAI,
    snapshot: intent.snapshot,
    summary: insights.summaryAI,
    nextAction: insights.nextAction,
    themes: themes.themeTagsAI,
  }
  return { success: true, offline: false, analysis }
}

function nextAttemptAt(retryCount: number): string {
  const delay = Math.min(FIRST_RETRY_DELAY * 2 ** (retryCount - 1), MAX_RETRY_DELAY)
  return new Date(Date.now() + delay).toISOString()
}

const ANALYSIS_UNAVAILABLE = "The analysis service isn't answering right now. Your words are saved; try again later."

function describeRetryProblem(error: unknown): string {
  if (error instanceof ServerUnreachableError) {
    return error.message === "network"
      ? "Couldn't reach the server. Check your connection and try again."
      : "The server had a problem. Your words are safe; try again in a few minutes."
  }
  return "Something went wrong while retrying. Your words are safe; try again later."
}

interface DeviceSyncResult {
  synced: number
  problem: unknown
}

/** Entries this account may send. Entries from older versions carry no owner and were queued signed in, so they go with the current account. */
function belongsTo(entry: PendingEntry, userId: string | undefined): boolean {
  return userId !== undefined && (entry.userId === undefined || entry.userId === userId)
}

// One sync at a time per tab, even with several hook instances mounted.
let deviceSyncInFlight: Promise<DeviceSyncResult> | null = null

/**
 * One sync at a time across tabs: a tab that finds the lock taken skips this
 * round. Without Web Locks two tabs may both send; the server's clientEntryId
 * check makes that harmless.
 */
async function withDeviceQueueLock(work: () => Promise<DeviceSyncResult>): Promise<DeviceSyncResult> {
  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined
  if (!locks) return work()
  return await locks.request("becoming-device-queue", { ifAvailable: true }, (lock) =>
    lock ? work() : { synced: 0, problem: null }
  )
}

async function sendDeviceQueue(userId: string, ignoreBackoff: boolean): Promise<DeviceSyncResult> {
  const now = Date.now()
  const due = (await getPendingEntries()).filter(
    (entry) =>
      belongsTo(entry, userId) && (ignoreBackoff || !entry.nextAttemptAt || Date.parse(entry.nextAttemptAt) <= now)
  )

  let synced = 0
  let problem: unknown = null
  for (const entry of due) {
    try {
      await updatePendingEntry(entry.id, { status: "syncing" })
      await postEntry(entry.text, userId, entry.id)
      await removePendingEntry(entry.id)
      synced++
    } catch (error) {
      problem ??= error
      const retryCount = entry.retryCount + 1
      await updatePendingEntry(entry.id, {
        status: "failed",
        retryCount,
        lastError: error instanceof Error ? error.message : String(error),
        nextAttemptAt: nextAttemptAt(retryCount),
      })
    }
  }
  return { synced, problem }
}

export interface OfflineSyncState {
  isOnline: boolean
  isSyncing: boolean
  pendingCount: number
  pendingEntries: PendingEntry[]
}

export function useOfflineSync() {
  const queryClient = useQueryClient()
  const { user, loading: authLoading } = useAuth()
  const { data: entries } = useAllEntriesRaw()
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [isSyncing, setIsSyncing] = useState(false)
  const [deviceQueue, setDeviceQueue] = useState<PendingEntry[]>([])
  const [isRetrying, setIsRetrying] = useState(false)
  const [retryError, setRetryError] = useState<string | null>(null)

  const serverWaitingIds = useMemo(
    () => (entries ?? []).filter((entry) => !entry.isDeleted && entry.processingStatus).map((entry) => entry.id),
    [entries]
  )

  const userId = user?.uid
  const pendingEntries = useMemo(() => deviceQueue.filter((entry) => belongsTo(entry, userId)), [deviceQueue, userId])

  const refreshPendingEntries = useCallback(async () => {
    try {
      setDeviceQueue(await getPendingEntries())
    } catch (error) {
      console.error("[OfflineSync] Failed to read the device queue:", error)
    }
  }, [])

  const syncDeviceQueue = useCallback(
    async (ignoreBackoff: boolean): Promise<DeviceSyncResult> => {
      if (!userId) return { synced: 0, problem: null }
      if (deviceSyncInFlight) return deviceSyncInFlight
      setIsSyncing(true)
      deviceSyncInFlight = withDeviceQueueLock(() => sendDeviceQueue(userId, ignoreBackoff))
      try {
        const result = await deviceSyncInFlight
        if (result.synced > 0) {
          queryClient.invalidateQueries({ queryKey: ["entries"] })
          toast.success(`Sent ${result.synced} saved ${result.synced === 1 ? "entry" : "entries"} from this device`)
        }
        return result
      } finally {
        deviceSyncInFlight = null
        setIsSyncing(false)
        await refreshPendingEntries()
      }
    },
    [userId, queryClient, refreshPendingEntries]
  )

  const syncPendingEntries = useCallback(async () => {
    if (!navigator.onLine) return
    await syncDeviceQueue(false)
  }, [syncDeviceQueue])

  const syncRef = useRef(syncPendingEntries)
  syncRef.current = syncPendingEntries

  useEffect(() => {
    initOfflineDb().then(refreshPendingEntries).catch(console.error)
  }, [refreshPendingEntries])

  // Retry on app open and on sign-in, once we know whose entries these are.
  useEffect(() => {
    if (!authLoading) syncRef.current()
  }, [authLoading, userId])

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true)
      toast.success("You're back online!")
      syncRef.current()
    }
    const handleOffline = () => {
      setIsOnline(false)
      toast.warning("You're offline. Entries will be saved on this device.")
    }
    window.addEventListener("online", handleOnline)
    window.addEventListener("offline", handleOffline)
    return () => {
      window.removeEventListener("online", handleOnline)
      window.removeEventListener("offline", handleOffline)
    }
  }, [])

  const hasDeviceQueue = pendingEntries.length > 0
  useEffect(() => {
    if (!isOnline || !hasDeviceQueue) return
    const interval = setInterval(() => syncRef.current(), SYNC_INTERVAL)
    return () => clearInterval(interval)
  }, [isOnline, hasDeviceQueue])

  /**
   * Saves an entry. Any failure to reach the server keeps the words on this
   * device, under the same id, so a resend cannot store a second copy.
   */
  const submitEntry = useCallback(
    async (text: string): Promise<SavedEntryResult> => {
      // Without an account there is nobody to file it under, so nothing is sent or queued.
      if (!userId) throw new Error("HTTP 401: sign in to save entries")
      const clientEntryId = newClientEntryId()
      const keepOnDevice = async (): Promise<SavedEntryResult> => {
        await addPendingEntry(clientEntryId, text, userId)
        await refreshPendingEntries()
        return { success: true, offline: true }
      }

      if (!navigator.onLine) return keepOnDevice()
      try {
        const reply = await postEntry(text, userId, clientEntryId)
        queryClient.invalidateQueries({ queryKey: ["entries"] })
        return toSavedResult(reply)
      } catch (error) {
        if (error instanceof ServerUnreachableError) return keepOnDevice()
        throw error
      }
    },
    [userId, queryClient, refreshPendingEntries]
  )

  /** Sends everything on the device now and asks the server to finish every waiting entry. */
  const retryAll = useCallback(async () => {
    setIsRetrying(true)
    setRetryError(null)
    try {
      const device = await syncDeviceQueue(true)
      let problem: string | null = device.problem ? describeRetryProblem(device.problem) : null

      if (user && serverWaitingIds.length > 0) {
        for (const id of serverWaitingIds) {
          try {
            const reply = await reprocessOnServer(id, user.uid)
            // pending without an error means another run is still working on it.
            if (reply.pending && reply.error) problem ??= ANALYSIS_UNAVAILABLE
          } catch (error) {
            problem ??= describeRetryProblem(error)
          }
        }
        await queryClient.invalidateQueries({ queryKey: ["entries"] })
      }

      setRetryError(problem)
    } finally {
      setIsRetrying(false)
    }
  }, [syncDeviceQueue, user, serverWaitingIds, queryClient])

  const retryFailedEntries = useCallback(async () => {
    await syncDeviceQueue(true)
  }, [syncDeviceQueue])

  const clearFailedEntry = useCallback(
    async (id: string) => {
      await removePendingEntry(id)
      await refreshPendingEntries()
    },
    [refreshPendingEntries]
  )

  return {
    isOnline,
    isSyncing,
    /** Entries kept on this device, not yet on the server. */
    pendingCount: pendingEntries.length,
    pendingEntries,
    /** Entries on the server still waiting for analysis. */
    serverWaitingCount: serverWaitingIds.length,
    isRetrying,
    retryError,
    retryAll,
    submitEntry,
    syncPendingEntries,
    retryFailedEntries,
    clearFailedEntry,
    refreshPendingEntries,
  }
}
