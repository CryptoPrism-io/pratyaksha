import { isPhoneDevice, readUiMode } from "./thumbUi"

/**
 * Which layout this device renders:
 * - "phone": the thumb-first phone UI (phones, unless switched to classic with ?ui=classic)
 * - "desktop": the new desktop UI with the phone's five sections (tablets and computers that opted in with ?desktop=new)
 * - "classic": the original pages
 */
export type Layout = "phone" | "desktop" | "classic"

type DesktopMode = "new" | "classic"

const DESKTOP_KEY = "becoming.desktop"
/** Computers get the new desktop; ?desktop=classic returns a device to the classic pages, ?desktop=new brings it back. */
export const DEFAULT_DESKTOP_MODE: DesktopMode = "new"

function parse(value: string | null): DesktopMode | null {
  return value === "new" || value === "classic" ? value : null
}

/**
 * Decided once per page load. Where storage is blocked (private windows), ?desktop=new would
 * otherwise be forgotten at the first link that drops the query, bouncing the person to classic.
 */
let sessionMode: DesktopMode | null = null

export function readDesktopMode(): DesktopMode {
  if (typeof window === "undefined") return DEFAULT_DESKTOP_MODE
  const fromUrl = parse(new URLSearchParams(window.location.search).get("desktop"))
  if (fromUrl) sessionMode = fromUrl
  try {
    if (fromUrl) window.localStorage.setItem(DESKTOP_KEY, fromUrl)
    sessionMode ??= parse(window.localStorage.getItem(DESKTOP_KEY)) ?? DEFAULT_DESKTOP_MODE
  } catch {
    sessionMode ??= DEFAULT_DESKTOP_MODE
  }
  return sessionMode
}

export function currentLayout(): Layout {
  if (isPhoneDevice()) return readUiMode() === "thumb" ? "phone" : "classic"
  return readDesktopMode() === "new" ? "desktop" : "classic"
}

/** Read during render, like useThumbUi: the switch only changes on a full page load. */
export function useLayout(): Layout {
  return currentLayout()
}
