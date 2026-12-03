export function TypingIndicator() {
  return (
    <div role="status" className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground">
      <span className="h-2 w-2 animate-pulse rounded-full bg-primary" aria-hidden="true" />
      Reading your journal...
    </div>
  )
}
