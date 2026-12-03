import { useEffect, useId, useRef, type ReactNode } from "react"
import { Button } from "../ui/button"
import { useBackToClose } from "../../hooks/useBackToClose"

interface BottomSheetProps {
  open: boolean
  title: string
  onDismiss: () => void
  children: ReactNode
  /** Actions pinned at the bottom in thumb reach; a plain Close button when omitted. */
  footer?: ReactNode
}

const FOCUSABLE = "button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])"

/**
 * A panel that rises from the bottom edge. Back, Escape and tapping outside it dismiss it; keyboard focus
 * stays inside while it is open and returns to where it was when it closes.
 */
export function BottomSheet({ open, title, onDismiss, children, footer }: BottomSheetProps) {
  const panel = useRef<HTMLDivElement>(null)
  const titleId = useId()
  // Driven by `open` on a mounted sheet, not by mounting: React's dev double-mount would race two history entries.
  useBackToClose(open, onDismiss)

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    panel.current?.focus()
    return () => opener?.focus()
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onDismiss()
      if (e.key !== "Tab" || !panel.current) return
      const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)]
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      const inside = panel.current.contains(document.activeElement)
      if (e.shiftKey && (!inside || document.activeElement === first || document.activeElement === panel.current)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (!inside || document.activeElement === last)) {
        e.preventDefault()
        first.focus()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onDismiss])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-[60] flex flex-col justify-end">
      <div aria-hidden onClick={onDismiss} className="absolute inset-0 bg-black/40 animate-in fade-in-0" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative flex max-h-[85dvh] flex-col rounded-t-lg border-t border-border bg-popover text-popover-foreground outline-none animate-in fade-in-0"
      >
        <div aria-hidden className="mx-auto mt-3 h-1 w-10 shrink-0 rounded-full bg-border" />
        <h2 id={titleId} className="px-4 pt-3 font-serif text-2xl font-medium">
          {title}
        </h2>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">{children}</div>
        <div className="border-t px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          {footer ?? (
            <Button variant="outline" className="h-12 w-full rounded border-border bg-transparent text-base shadow-none hover:bg-transparent hover:text-primary" onClick={onDismiss}>
              Close
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
