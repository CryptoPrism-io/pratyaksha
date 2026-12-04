/**
 * The unlock journey is only shown in preview while we test the flow: a device opts in with
 * ?gamify=preview and out with ?gamify=off. Nothing is ever locked, in preview or not.
 */
const KEY = "becoming.gamify"
let session: boolean | null = null

export function isJourneyPreview(): boolean {
  if (typeof window === "undefined") return false
  const fromUrl = new URLSearchParams(window.location.search).get("gamify")
  if (fromUrl === "preview" || fromUrl === "off") {
    session = fromUrl === "preview"
    try {
      localStorage.setItem(KEY, fromUrl)
    } catch {
      // Holds for this visit.
    }
  }
  if (session === null) {
    try {
      session = localStorage.getItem(KEY) === "preview"
    } catch {
      session = false
    }
  }
  return session
}
