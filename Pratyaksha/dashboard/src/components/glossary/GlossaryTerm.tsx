import { useState, type ReactNode } from "react"
import { useLayout } from "../../lib/layoutMode"
import { BottomSheet } from "../journal/BottomSheet"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { DEFINITIONS } from "./definitions"

export type GlossaryKind = "mode" | "energyShape" | "contradiction" | "type"

interface GlossaryTermProps {
  kind: GlossaryKind
  term: string
  children?: ReactNode
}

const WORD = "inline-flex items-center justify-center underline decoration-dotted decoration-muted-foreground underline-offset-4"

/**
 * A product word the reader can tap to see what it means: a bottom sheet on the phone, and on the
 * desktop a small popover beside the word that leaves the page in view.
 */
export function GlossaryTerm({ kind, term, children }: GlossaryTermProps) {
  const [open, setOpen] = useState(false)
  const desktop = useLayout() === "desktop"
  const definition = DEFINITIONS[kind][term]
  if (!definition) return <span>{children ?? term}</span>

  if (desktop) {
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button type="button" className={`${WORD} min-h-8 rounded-sm transition-colors hover:text-primary`}>
            {children ?? term}
          </button>
        </PopoverTrigger>
        <PopoverContent side="bottom" align="start" className="w-72 rounded border-border bg-popover text-sm shadow-none" data-glossary-popover>
          <p className="font-serif text-base font-medium">{term}</p>
          <p className="mt-1 leading-relaxed text-muted-foreground">{definition}</p>
        </PopoverContent>
      </Popover>
    )
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${WORD} min-h-11 min-w-11 transition-colors hover:text-primary`}>
        {children ?? term}
      </button>
      <BottomSheet open={open} onOpenChange={setOpen} title={term} description="What this word means">
        <p className="pb-2 text-base leading-relaxed">{definition}</p>
      </BottomSheet>
    </>
  )
}
