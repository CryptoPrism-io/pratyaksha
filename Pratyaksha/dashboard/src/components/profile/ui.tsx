import type { ReactNode } from "react"
import { cn } from "../../lib/utils"

export const primaryButton =
  "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
export const hairlineButton =
  "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded border border-border bg-transparent px-4 text-sm font-medium transition-colors hover:text-primary disabled:opacity-50"

interface SectionProps {
  id?: string
  title: string
  /** The plain sentence that says what the section shows. */
  lead?: ReactNode
  children?: ReactNode
  /** One muted line under the section: where the numbers come from. */
  note?: ReactNode
  /** The page's lead section takes a 2px ink rule instead of the hairline. */
  leadRule?: boolean
}

/** A ruled section: a 1px top rule, a serif headline, its lead sentence, then rows. */
export function Section({ id, title, lead, children, note, leadRule = false }: SectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={id ? `${id}-title` : undefined}
      className={cn("scroll-mt-6 pt-5", leadRule ? "mt-6 border-t-2 border-foreground" : "mt-10 border-t border-border")}
    >
      <h2 id={id ? `${id}-title` : undefined} className="font-serif text-xl font-medium tracking-tight">
        {title}
      </h2>
      {lead && <p className="mt-1 text-sm text-muted-foreground">{lead}</p>}
      {children && <div className="mt-4">{children}</div>}
      {note && <p className="mt-3 text-xs text-muted-foreground">{note}</p>}
    </section>
  )
}

interface RowProps {
  label: ReactNode
  children?: ReactNode
  /** Numbers sit in mono, right-aligned. */
  mono?: boolean
  className?: string
}

/** One ruled row: a label on the left and its value on the right. */
export function Row({ label, children, mono = false, className }: RowProps) {
  return (
    <div className={cn("flex min-h-11 items-center justify-between gap-4 border-t border-border py-2 text-sm first:border-t-0", className)}>
      <span className="min-w-0 text-foreground">{label}</span>
      <span className={cn("min-w-0 text-right", mono ? "font-mono tabular-nums" : "text-muted-foreground")}>{children}</span>
    </div>
  )
}

/** A ruled list: hairlines between rows, one below the last. */
export function Rows({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <div role={label ? "group" : undefined} aria-label={label} className="border-b border-border">
      {children}
    </div>
  )
}
