import { useEffect, useRef, type ReactNode } from "react"
import * as Dialog from "@radix-ui/react-dialog"
import { X } from "lucide-react"
import { cn } from "../../lib/utils"
import { useBackToClose } from "../../hooks/useBackToClose"

/** Open sheets, oldest first. Back closes only the newest, so nested sheets close one at a time. */
const openSheets: object[] = []

interface BottomSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: ReactNode
  children: ReactNode
  /** Pinned under the scrolling body, inside thumb reach. */
  footer?: ReactNode
  /** Decoration behind the top of the sheet (a Wash); the title and body are lifted above it. */
  backdrop?: ReactNode
  /** A diary page: the description (the day) reads first and large, the title sits under it as a quiet line. */
  diary?: boolean
  className?: string
}

/** A sheet that slides up from the bottom edge, with a labelled Close at the top. */
export function BottomSheet({ open, onOpenChange, title, description, children, footer, backdrop, diary = false, className }: BottomSheetProps) {
  const id = useRef({}).current
  useEffect(() => {
    if (!open) return
    openSheets.push(id)
    return () => {
      openSheets.splice(openSheets.indexOf(id), 1)
    }
  }, [open, id])
  useBackToClose(open, () => {
    if (openSheets[openSheets.length - 1] === id) onOpenChange(false)
  })

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-lg border-t bg-popover text-popover-foreground",
            "data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom",
            className,
          )}
        >
          {backdrop && (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 h-40 overflow-hidden rounded-t-lg [mask-image:linear-gradient(to_bottom,black_50%,transparent)]"
            >
              {backdrop}
            </div>
          )}
          <div className={cn("flex items-start justify-between gap-3 px-4 pt-4", backdrop && "relative z-10")}>
            <div className={cn("flex min-w-0", diary ? "flex-col-reverse" : "flex-col")}>
              <Dialog.Title className={diary ? "mt-0.5 font-sans text-sm font-normal text-muted-foreground" : "font-serif text-xl font-medium leading-snug"}>
                {title}
              </Dialog.Title>
              <Dialog.Description className={diary ? "font-serif text-xl font-medium leading-snug text-foreground" : "mt-0.5 text-sm text-muted-foreground"}>
                {description}
              </Dialog.Description>
            </div>
            <Dialog.Close className="-mr-2 -mt-1 inline-flex min-h-11 shrink-0 items-center gap-1 rounded px-3 text-sm text-muted-foreground transition-colors hover:text-foreground">
              <X className="h-4 w-4" aria-hidden />
              Close
            </Dialog.Close>
          </div>
          <div className={cn("min-h-0 flex-1 overflow-y-auto px-4 py-3", backdrop && "relative z-10")}>{children}</div>
          {footer ? (
            <div className="border-t bg-popover px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">{footer}</div>
          ) : (
            <div className="pb-[env(safe-area-inset-bottom)]" />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
