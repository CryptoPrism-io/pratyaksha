import { useCallback, useEffect, useRef, useState } from "react"

/** Where the draft stands relative to what is stored on this device. */
export type DraftStatus = "empty" | "saving" | "saved" | "unavailable"

const STORAGE_KEY = "becoming.writeDraft"
const SAVE_DELAY_MS = 600

function readStored(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? ""
  } catch {
    return ""
  }
}

function writeStored(text: string): boolean {
  try {
    if (text) window.localStorage.setItem(STORAGE_KEY, text)
    else window.localStorage.removeItem(STORAGE_KEY)
    return true
  } catch {
    return false
  }
}

/** The writing screen's text, auto-saved to this device shortly after each change. */
export function useWriteDraft() {
  const [text, setText] = useState(readStored)
  const [stored, setStored] = useState(text)
  const [unavailable, setUnavailable] = useState(false)
  const latest = useRef(text)

  // Leaving the screen or the app must not drop the keystrokes still inside the save delay.
  useEffect(() => {
    const flush = () => writeStored(latest.current)
    const onHidden = () => document.visibilityState === "hidden" && flush()
    window.addEventListener("pagehide", flush)
    document.addEventListener("visibilitychange", onHidden)
    return () => {
      window.removeEventListener("pagehide", flush)
      document.removeEventListener("visibilitychange", onHidden)
      flush()
    }
  }, [])

  useEffect(() => {
    latest.current = text
    if (text === stored) return
    const timer = setTimeout(() => {
      const ok = writeStored(text)
      setUnavailable(!ok)
      if (ok) setStored(text)
    }, SAVE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [text, stored])

  const clear = useCallback(() => {
    latest.current = ""
    writeStored("")
    setStored("")
    setText("")
  }, [])

  const status: DraftStatus = unavailable ? "unavailable" : !text ? "empty" : text === stored ? "saved" : "saving"
  return { text, setText, status, clear }
}
