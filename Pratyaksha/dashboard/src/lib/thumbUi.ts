/**
 * The thumb-first phone UI ships behind a per-device switch so it can be tried
 * on the live site before it becomes the default. `?ui=thumb` turns it on,
 * `?ui=classic` turns it off; the choice is remembered on the device.
 */
export type UiMode = "thumb" | "classic"

const STORAGE_KEY = "becoming.ui"
export const DEFAULT_UI_MODE: UiMode = "classic"
export const PHONE_MAX_SHORT_SIDE_PX = 768

function parse(value: string | null): UiMode | null {
  return value === "thumb" || value === "classic" ? value : null
}

export function readUiMode(): UiMode {
  if (typeof window === "undefined") return DEFAULT_UI_MODE
  const fromUrl = parse(new URLSearchParams(window.location.search).get("ui"))
  try {
    if (fromUrl) {
      window.localStorage.setItem(STORAGE_KEY, fromUrl)
      return fromUrl
    }
    return parse(window.localStorage.getItem(STORAGE_KEY)) ?? DEFAULT_UI_MODE
  } catch {
    return fromUrl ?? DEFAULT_UI_MODE
  }
}

/**
 * A phone is judged by the screen's shorter side, not the viewport width, so
 * turning it sideways does not flip the UI (and unmount a recording in
 * progress), and a narrow desktop window stays on the classic layout.
 */
export function isPhoneDevice(): boolean {
  if (typeof window === "undefined") return false
  const { width, height } = window.screen
  return Math.min(width, height) < PHONE_MAX_SHORT_SIDE_PX
}

/** True when this device should render the thumb-first phone UI. */
export function useThumbUi(): boolean {
  return isPhoneDevice() && readUiMode() === "thumb"
}
