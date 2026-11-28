import { useCallback, useEffect, useState } from "react"

/** A voice recording that could not be turned into text yet, kept on this device. */
export interface HeldRecording {
  id: string
  audio: Blob
  createdAt: string
  lastError: string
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

/** Recordings whose transcription failed, stored in IndexedDB until they succeed or the person deletes them. */
export function useHeldRecordings() {
  const [held, setHeld] = useState<HeldRecording[]>([])

  useEffect(() => {
    run<HeldRecording[]>("readonly", (s) => s.getAll())
      .then((all) => setHeld(all.sort(oldestFirst)))
      .catch(() => setHeld([]))
  }, [])

  const keep = useCallback(async (audio: Blob, lastError: string) => {
    const recording: HeldRecording = {
      id: `voice-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      audio,
      createdAt: new Date().toISOString(),
      lastError,
    }
    setHeld((prev) => [...prev, recording])
    await run("readwrite", (s) => s.put(recording)).catch(() => undefined)
  }, [])

  const remove = useCallback(async (id: string) => {
    setHeld((prev) => prev.filter((r) => r.id !== id))
    await run("readwrite", (s) => s.delete(id)).catch(() => undefined)
  }, [])

  return { held, keep, remove }
}
