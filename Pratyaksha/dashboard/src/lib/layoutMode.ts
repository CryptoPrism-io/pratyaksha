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
/** The new desktop ships dark: a device opts in with ?desktop=new and back out with ?desktop=classic. */
export const DEFAULT_DESKTOP_MODE: DesktopMode = "classic"

function parse(value: string | null): DesktopMode | null {
  return value === "new" || value === "classic" ? value : null
}

export function readDesktopMode(): DesktopMode {
  if (typeof window === "undefined") return DEFAULT_DESKTOP_MODE
  const fromUrl = parse(new URLSearchParams(window.location.search).get("desktop"))
  try {
    if (fromUrl) {
      window.localStorage.setItem(DESKTOP_KEY, fromUrl)
      return fromUrl
    }
    return parse(window.localStorage.getItem(DESKTOP_KEY)) ?? DEFAULT_DESKTOP_MODE
  } catch {
    return fromUrl ?? DEFAULT_DESKTOP_MODE
  }
}

export function currentLayout(): Layout {
  if (isPhoneDevice()) return readUiMode() === "thumb" ? "phone" : "classic"
  return readDesktopMode() === "new" ? "desktop" : "classic"
}

/** Read during render, like useThumbUi: the switch only changes on a full page load. */
export function useLayout(): Layout {
  return currentLayout()
}
