import { useCallback, useEffect, useMemo, useState } from "react"

/** A voice recording that could not be turned into text yet, kept on this device. */
export interface HeldRecording {
  id: string
  audio: Blob
  createdAt: string
  lastError: string
  /** Firebase UID of the account that recorded it, or "signed-out"; only that account sees it. */
  owner: string
}

// Its own database, so the offline entry queue's schema version is never touched.
const DB_NAME = "becoming-voice"
const STORE = "held-recordings"

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function run<T>(mode: IDBTransactionMode, op: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const request = op(db.transaction(STORE, mode).objectStore(STORE))
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function oldestFirst(a: HeldRecording, b: HeldRecording) {
  return a.createdAt.localeCompare(b.createdAt)
}

/** The signed-in account's recordings whose transcription failed, stored in IndexedDB until they succeed or are deleted. */
export function useHeldRecordings(userId: string | undefined) {
  const owner = userId ?? "signed-out"
  const [all, setAll] = useState<HeldRecording[]>([])
  const held = useMemo(() => all.filter((r) => r.owner === owner).sort(oldestFirst), [all, owner])

  useEffect(() => {
    run<HeldRecording[]>("readonly", (s) => s.getAll())
      .then(setAll)
      .catch(() => setAll([]))
  }, [])

  const keep = useCallback(async (audio: Blob, lastError: string) => {
    const recording: HeldRecording = {
      id: `voice-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      audio,
      createdAt: new Date().toISOString(),
      lastError,
      owner,
    }
    setAll((prev) => [...prev, recording])
    await run("readwrite", (s) => s.put(recording)).catch(() => undefined)
  }, [owner])

  const remove = useCallback(async (id: string) => {
    setAll((prev) => prev.filter((r) => r.id !== id))
    await run("readwrite", (s) => s.delete(id)).catch(() => undefined)
  }, [])

  return { held, keep, remove }
}
