/** Shared Folio classes for the Journal (phone and desktop): ruled, hairline, one green accent. */

/** A small field label: 12px muted sans, sentence case. Not a heading in looks. */
export const LABEL = "font-sans text-xs font-normal text-muted-foreground"

/** Secondary action: 1px hairline, transparent; hover changes colour only. */
export const HAIRLINE_BUTTON =
  "inline-flex items-center justify-center gap-1.5 rounded border border-border bg-transparent px-3 text-sm font-medium text-foreground shadow-none transition-colors hover:border-foreground/40 hover:bg-transparent hover:text-primary disabled:pointer-events-none disabled:opacity-50"

/** A filter toggle: hairline when off, ink when on. */
export function toggleClass(active: boolean | undefined): string {
  return active
    ? "border-foreground bg-foreground text-background"
    : "border-border bg-transparent text-foreground hover:border-foreground/40"
}

/** A removable active-filter chip: the accent as a 10% tint. */
export const ACTIVE_FILTER = "border-primary/40 bg-primary/10 text-foreground"
