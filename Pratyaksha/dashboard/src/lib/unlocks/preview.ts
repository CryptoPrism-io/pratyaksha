/**
 * The unlock journey's quiet lines are on for everyone; nothing is ever locked. A device can turn
 * them off with ?gamify=off and back on with ?gamify=on. ?gamify=preview also shows the journey
 * simulator, a testing tool that never appears otherwise. The choice is remembered on the device.
 */
type Mode = "on" | "off" | "preview"

const KEY = "becoming.gamify"
let session: Mode | null = null

function parse(value: string | null): Mode | null {
  return value === "on" || value === "off" || value === "preview" ? value : null
}

function mode(): Mode {
  if (typeof window === "undefined") return "on"
  const fromUrl = parse(new URLSearchParams(window.location.search).get("gamify"))
  if (fromUrl) {
    session = fromUrl
    try {
      localStorage.setItem(KEY, fromUrl)
    } catch {
      // Holds for this visit.
    }
  }
  if (session === null) {
    try {
      session = parse(localStorage.getItem(KEY)) ?? "on"
    } catch {
      session = "on"
    }
  }
  return session
}

/** The journey's lines show (Today, after saving, Profile, Chat). */
export function isJourneyOn(): boolean {
  return mode() !== "off"
}

/** The simulator, for walking the journey day by day in testing. */
export function isSimulatorOn(): boolean {
  return mode() === "preview"
}
