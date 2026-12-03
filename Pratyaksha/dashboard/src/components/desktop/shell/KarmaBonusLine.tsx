import { useEffect } from "react"
import { useKarma } from "../../../contexts/KarmaContext"

/** How long a bonus stays beside the karma count before the line goes away. */
const SHOW_MS = 6000

/** A karma bonus as one quiet line beside the count, instead of a toast over the page. */
export function KarmaBonusLine() {
  const { lastBonus, clearBonus } = useKarma()
  useEffect(() => {
    if (!lastBonus) return
    const timer = setTimeout(clearBonus, SHOW_MS)
    return () => clearTimeout(timer)
  }, [lastBonus, clearBonus])
  if (!lastBonus) return null
  return (
    <p role="status" data-testid="karma-bonus" className="mr-2 min-w-0 truncate text-sm text-muted-foreground">
      <span className="font-medium text-[hsl(168_70%_36%)] dark:text-[hsl(168_70%_60%)]">{lastBonus.title}</span>{" "}
      {lastBonus.description}
    </p>
  )
}
