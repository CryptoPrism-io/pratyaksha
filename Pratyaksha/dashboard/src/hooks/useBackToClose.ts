import { useEffect, useRef } from "react"

interface OpenSheet {
  onBack: () => void
}

/** Sheets open right now, oldest first. Back closes only the newest. */
const openSheets: OpenSheet[] = []
/** The history entries we added for them, oldest first, by the marker stored in each entry's state. */
let pushedMarkers: string[] = []
/** Popstate events caused by our own `history.go()` must not be mistaken for the person pressing Back. */
let selfInflictedPops = 0
let reconcileQueued = false

function newMarker() {
  return `${Date.now()}-${Math.random()}`
}

/**
 * Brings history in line with the open sheets once the current commit is done. Deferring it lets a
 * StrictMode close-and-reopen cancel out, and lets several sheets that close together undo their
 * entries with one `history.go()`.
 */
function reconcile() {
  reconcileQueued = false
  const extra = pushedMarkers.length - openSheets.length
  if (extra < 0) {
    for (let i = extra; i < 0; i++) {
      const marker = newMarker()
      // Keep the router's own state fields so it sees this as the same location.
      window.history.pushState({ ...window.history.state, becomingSheet: marker }, "")
      pushedMarkers.push(marker)
    }
    return
  }
  if (extra === 0) return
  const top = pushedMarkers[pushedMarkers.length - 1]
  if (window.history.state?.becomingSheet !== top) {
    // The app navigated over our entries (say, Done went to another page); stepping back would undo that.
    pushedMarkers = []
    if (openSheets.length > 0) reconcile()
    return
  }
  pushedMarkers = pushedMarkers.slice(0, openSheets.length)
  selfInflictedPops += 1
  window.history.go(-extra)
}

function queueReconcile() {
  if (reconcileQueued) return
  reconcileQueued = true
  queueMicrotask(reconcile)
}

function onPopState() {
  if (selfInflictedPops > 0) {
    selfInflictedPops -= 1
    return
  }
  if (pushedMarkers.length === 0) return
  pushedMarkers.pop()
  openSheets[openSheets.length - 1]?.onBack()
}

if (typeof window !== "undefined") window.addEventListener("popstate", onPopState)

/**
 * While `open` is true, the phone's Back gesture closes the sheet instead of
 * leaving the page. Opening adds one history entry at the same URL; closing by
 * any other means removes it again.
 */
export function useBackToClose(open: boolean, onClose: () => void): void {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    const sheet: OpenSheet = { onBack: () => onCloseRef.current() }
    openSheets.push(sheet)
    queueReconcile()
    return () => {
      openSheets.splice(openSheets.indexOf(sheet), 1)
      queueReconcile()
    }
  }, [open])
}
