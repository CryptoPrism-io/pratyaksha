import { useEffect, useRef } from "react"

/**
 * Popstate events caused by our own `history.back()` (closing a sheet with its
 * button) must not be mistaken for the person pressing Back.
 */
let selfInflictedPops = 0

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

    const marker = `${Date.now()}-${Math.random()}`
    // Keep the router's own state fields so it sees this as the same location
    window.history.pushState({ ...window.history.state, becomingSheet: marker }, "")

    let closedByBack = false
    const onPop = () => {
      if (selfInflictedPops > 0) {
        selfInflictedPops -= 1
        return
      }
      closedByBack = true
      onCloseRef.current()
    }
    window.addEventListener("popstate", onPop)

    return () => {
      window.removeEventListener("popstate", onPop)
      if (!closedByBack && window.history.state?.becomingSheet === marker) {
        selfInflictedPops += 1
        window.history.back()
      }
    }
  }, [open])
}
