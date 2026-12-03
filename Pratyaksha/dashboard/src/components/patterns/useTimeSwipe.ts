import { useRef, type TouchEvent } from "react"
import { usePeriod } from "./period"

const MIN_DISTANCE_PX = 50

/**
 * Horizontal swipe through time for Summaries and Compare. Dragging right
 * reveals the earlier period, like turning back a page; dragging left goes
 * forward, never past the current period. All time does not move.
 */
export function useTimeSwipe() {
  const { rangeRef, moveTo } = usePeriod()
  const start = useRef<{ x: number; y: number } | null>(null)

  return {
    onTouchStart: (e: TouchEvent) => {
      start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
    },
    onTouchEnd: (e: TouchEvent) => {
      const from = start.current
      start.current = null
      if (!from || rangeRef.kind === "all") return
      const dx = e.changedTouches[0].clientX - from.x
      const dy = e.changedTouches[0].clientY - from.y
      if (Math.abs(dx) < MIN_DISTANCE_PX || Math.abs(dx) < Math.abs(dy)) return
      moveTo(rangeRef.offset + (dx > 0 ? -1 : 1))
    },
  }
}
