/** What this device knows about sharing, per signed-in person: whether they have shared a win yet. */
const key = (uid: string | null | undefined) => `becoming.share.v1:${uid ?? "demo"}`

interface ShareRecord {
  sharedOn?: string
}

function read(uid: string | null | undefined): ShareRecord {
  try {
    return JSON.parse(localStorage.getItem(key(uid)) ?? "{}") as ShareRecord
  } catch {
    return {}
  }
}

export function hasShared(uid: string | null | undefined): boolean {
  return Boolean(read(uid).sharedOn)
}

/** Record the first share. Returns true when this was the first one, so the caller can award the badge once. */
export function markShared(uid: string | null | undefined, today: string): boolean {
  if (hasShared(uid)) return false
  try {
    localStorage.setItem(key(uid), JSON.stringify({ sharedOn: today }))
    window.dispatchEvent(new Event("becoming:shared"))
  } catch {
    // Storage is unavailable: the share still went out; the badge waits for a device that can remember it.
  }
  return true
}
