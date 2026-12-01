import { useState, type ReactNode } from "react"
import { BottomSheet } from "../journal/BottomSheet"
import { DEFINITIONS } from "./definitions"

export type GlossaryKind = "mode" | "energyShape" | "contradiction" | "type"

interface GlossaryTermProps {
  kind: GlossaryKind
  term: string
  children?: ReactNode
}

/** A product word the reader can tap to see what it means. */
export function GlossaryTerm({ kind, term, children }: GlossaryTermProps) {
  const [open, setOpen] = useState(false)
  const definition = DEFINITIONS[kind][term]
  if (!definition) return <span>{children ?? term}</span>

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 min-w-11 items-center justify-center underline decoration-dotted decoration-muted-foreground underline-offset-4"
      >
        {children ?? term}
      </button>
      <BottomSheet open={open} onOpenChange={setOpen} title={term} description="What this word means">
        <p className="pb-2 text-base leading-relaxed">{definition}</p>
      </BottomSheet>
    </>
  )
}
