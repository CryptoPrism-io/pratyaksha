import { useEffect, useRef, type ReactNode } from "react"

interface BottomSheetProps {
  title: string
  onDismiss: () => void
  children: ReactNode
}

/** A panel that rises from the bottom edge; tapping outside it or pressing Escape dismisses it. */
export function BottomSheet({ title, onDismiss, children }: BottomSheetProps) {
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    panel.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onDismiss()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onDismiss])

  return (
    <div className="fixed inset-0 z-[60] flex flex-col justify-end">
      <button
        type="button"
        aria-label="Close"
        onClick={onDismiss}
        className="absolute inset-0 bg-black/40 animate-in fade-in-0"
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="relative max-h-[85dvh] overflow-y-auto rounded-t-2xl border-t bg-background px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-lg outline-none animate-in slide-in-from-bottom-8"
      >
        <div aria-hidden className="mx-auto mb-3 h-1 w-10 rounded-full bg-muted" />
        {children}
      </div>
    </div>
  )
}
