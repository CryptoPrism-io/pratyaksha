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
import { useEntriesRaw } from "./useEntries"
import { apiFetch } from "@/lib/api"

const SYNC_INTERVAL = 30_000
const FIRST_RETRY_DELAY = 30_000
const MAX_RETRY_DELAY = 30 * 60_000

type ProcessEntryReply = CreateEntryResponse & { pending?: boolean }

/** The server did not store the words (no connection, or it failed), so they stay on the device. */
class ServerUnreachableError extends Error {}

function isUnreachableStatus(status: number): boolean {
  return status >= 500 || status === 408 || status === 429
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

function postEntry(text: string, userId?: string) {
  return postJson("/api/process-entry", { text, userId })
}

function reprocessOnServer(entryId: string, userId: string) {
  return postJson(`/api/entry/${encodeURIComponent(entryId)}/reprocess`, { userId }, { "X-Firebase-UID": userId })
}

function toSavedResult(reply: ProcessEntryReply): SavedEntryResult {
  if (reply.pending || !reply.entry || !reply.processing) {
    return { success: true, offline: false, pending: reply.pending === true }
  }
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

// One sync at a time per tab, even with several hook instances mounted,
// so a queued entry is never sent twice.
let deviceSyncInFlight: Promise<DeviceSyncResult> | null = null

async function sendDeviceQueue(fallbackUserId: string | undefined, ignoreBackoff: boolean): Promise<DeviceSyncResult> {
  const now = Date.now()
  const due = (await getPendingEntries()).filter(
    (entry) => ignoreBackoff || !entry.nextAttemptAt || Date.parse(entry.nextAttemptAt) <= now
  )

  let synced = 0
  let problem: unknown = null
  for (const entry of due) {
    try {
      await updatePendingEntry(entry.id, { status: "syncing" })
      await postEntry(entry.text, entry.userId ?? fallbackUserId)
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
  const { data: entries } = useEntriesRaw()
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [isSyncing, setIsSyncing] = useState(false)
  const [pendingEntries, setPendingEntries] = useState<PendingEntry[]>([])
  const [isRetrying, setIsRetrying] = useState(false)
  const [retryError, setRetryError] = useState<string | null>(null)

  const serverWaitingIds = useMemo(
    () => (entries ?? []).filter((entry) => !entry.isDeleted && entry.processingStatus).map((entry) => entry.id),
    [entries]
  )

  const refreshPendingEntries = useCallback(async () => {
    try {
      setPendingEntries(await getPendingEntries())
    } catch (error) {
      console.error("[OfflineSync] Failed to read the device queue:", error)
    }
  }, [])

  const syncDeviceQueue = useCallback(
    async (ignoreBackoff: boolean): Promise<DeviceSyncResult> => {
      if (deviceSyncInFlight) return deviceSyncInFlight
      setIsSyncing(true)
      deviceSyncInFlight = sendDeviceQueue(user?.uid, ignoreBackoff)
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
    [user, queryClient, refreshPendingEntries]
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

  // Retry on app open, once we know whose entries these are.
  useEffect(() => {
    if (!authLoading) syncRef.current()
  }, [authLoading])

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

  /** Saves an entry. Any failure to reach the server keeps the words on this device. */
  const submitEntry = useCallback(
    async (text: string): Promise<SavedEntryResult> => {
      const keepOnDevice = async (): Promise<SavedEntryResult> => {
        await addPendingEntry(text, user?.uid)
        await refreshPendingEntries()
        return { success: true, offline: true }
      }

      if (!navigator.onLine) return keepOnDevice()
      try {
        const reply = await postEntry(text, user?.uid)
        queryClient.invalidateQueries({ queryKey: ["entries"] })
        return toSavedResult(reply)
      } catch (error) {
        if (error instanceof ServerUnreachableError) return keepOnDevice()
        throw error
      }
    },
    [user, queryClient, refreshPendingEntries]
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
            if (reply.pending) problem ??= ANALYSIS_UNAVAILABLE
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
