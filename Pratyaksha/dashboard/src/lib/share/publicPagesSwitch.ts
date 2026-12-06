/**
 * Public pages are parked: built and tested, but off for everyone until the owner decides to ship them.
 * A device can turn them on with ?publicpages=on (and off with ?publicpages=off); the choice is remembered.
 * The server has its own switch (PUBLIC_PAGES=on), so the routes do not exist until then either.
 */
const KEY = "becoming.publicPages"
let session: boolean | null = null

export function isPublicPagesOn(): boolean {
  if (typeof window === "undefined") return false
  const fromUrl = new URLSearchParams(window.location.search).get("publicpages")
  if (fromUrl === "on" || fromUrl === "off") {
    session = fromUrl === "on"
    try {
      localStorage.setItem(KEY, fromUrl)
    } catch {
      // Holds for this visit.
    }
  }
  if (session === null) {
    try {
      session = localStorage.getItem(KEY) === "on"
    } catch {
      session = false
    }
  }
  return session
}
