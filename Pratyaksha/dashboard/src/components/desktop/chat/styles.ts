/** Primary action: a flat green fill. */
export const primaryButton =
  "inline-flex min-h-8 items-center justify-center rounded bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"

/** Secondary action: a 1px hairline on transparent; hover changes colour only. */
export const quietButton =
  "inline-flex min-h-8 items-center justify-center rounded border border-border bg-transparent px-3 text-sm font-medium transition-colors hover:border-foreground/40 hover:text-primary disabled:opacity-50 disabled:cursor-not-allowed"

/** A small label: 12px muted sans, sentence case. */
export const smallLabel = "font-sans text-xs font-normal text-muted-foreground"
