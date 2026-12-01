import { useCallback, useEffect, useRef, useState, type SetStateAction } from "react"

/** Where the draft stands relative to what is stored on this device. */
export type DraftStatus = "empty" | "saving" | "saved" | "unavailable"

const STORAGE_KEY = "becoming.writeDraft"
const PROMPT_KEY = "becoming.writePrompt"
const SAVE_DELAY_MS = 600

/** One draft per account on a shared device; signed-out writing has its own slot. */
function draftKey(owner: string | undefined) {
  return `${STORAGE_KEY}:${owner ?? "signed-out"}`
}

function promptKey(textKey: string) {
  return textKey.replace(STORAGE_KEY, PROMPT_KEY)
}

function readStored(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? ""
  } catch {
    return ""
  }
}

function writeStored(key: string, text: string): boolean {
  try {
    if (text) window.localStorage.setItem(key, text)
    else window.localStorage.removeItem(key)
    return true
  } catch {
    return false
  }
}

interface Draft {
  key: string
  text: string
  stored: string
  /** The question the person chose to answer; shown above the text, never part of it. */
  prompt: string | null
}

function load(key: string): Draft {
  const text = readStored(key)
  return { key, text, stored: text, prompt: readStored(promptKey(key)) || null }
}

/**
 * The writing screen's text and chosen prompt for the signed-in account. The text is auto-saved to this
 * device shortly after each change; the prompt is saved as soon as it is chosen.
 */
export function useWriteDraft(owner: string | undefined) {
  const key = draftKey(owner)
  const [loaded, setDraft] = useState(() => load(key))
  // A different account signed in: show its draft, never the previous one's.
  const draft = loaded.key === key ? loaded : load(key)
  if (draft !== loaded) setDraft(draft)
  const [unavailable, setUnavailable] = useState(false)
  const latest = useRef(draft.text)

  // Leaving the screen, the app or the account must not drop the keystrokes still inside the save delay.
  useEffect(() => {
    const flush = () => writeStored(key, latest.current)
    const onHidden = () => document.visibilityState === "hidden" && flush()
    window.addEventListener("pagehide", flush)
    document.addEventListener("visibilitychange", onHidden)
    return () => {
      window.removeEventListener("pagehide", flush)
      document.removeEventListener("visibilitychange", onHidden)
      flush()
    }
  }, [key])

  const { text, stored } = draft
  useEffect(() => {
    latest.current = text
    if (text === stored) return
    const timer = setTimeout(() => {
      const ok = writeStored(key, text)
      setUnavailable(!ok)
      if (ok) setDraft((d) => (d.key === key ? { ...d, stored: text } : d))
    }, SAVE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [key, text, stored])

  const setText = useCallback((next: SetStateAction<string>) => {
    setDraft((d) => ({ ...d, text: typeof next === "function" ? next(d.text) : next }))
  }, [])

  const setPrompt = useCallback(
    (prompt: string | null) => {
      writeStored(promptKey(key), prompt ?? "")
      setDraft((d) => ({ ...d, prompt }))
    },
    [key],
  )

  const clear = useCallback(() => {
    latest.current = ""
    writeStored(key, "")
    writeStored(promptKey(key), "")
    setDraft({ key, text: "", stored: "", prompt: null })
  }, [key])

  const status: DraftStatus = unavailable ? "unavailable" : !text ? "empty" : text === stored ? "saved" : "saving"
  return { text, setText, prompt: draft.prompt, setPrompt, status, clear }
}
