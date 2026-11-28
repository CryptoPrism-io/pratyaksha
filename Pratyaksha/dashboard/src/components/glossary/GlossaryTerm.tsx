import type { ReactNode } from "react"

// Placeholder from the thumb-UI foundation commit. Owner: package D (journal).
export type GlossaryKind = "mode" | "energyShape" | "contradiction" | "type"

interface GlossaryTermProps {
  kind: GlossaryKind
  term: string
  children?: ReactNode
}

/** A product word the reader can tap to see what it means. */
export function GlossaryTerm({ term, children }: GlossaryTermProps) {
  return <span>{children ?? term}</span>
}
