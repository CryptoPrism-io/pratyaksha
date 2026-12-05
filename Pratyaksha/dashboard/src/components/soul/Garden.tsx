import { Bloom } from "./Bloom"
import { describeBloom, type GardenWeek } from "./bloomModel"

interface GardenProps {
  weeks: readonly GardenWeek[]
  /** With this, each flower is a button that shows that week. */
  onPick?: (offset: number) => void
  size?: number
  className?: string
}

/** Past weeks as a row of small flowers. A week with no entries is a bud, not a gap. */
export function Garden({ weeks, onPick, size = 62, className }: GardenProps) {
  return (
    <ul className={className ?? "grid gap-1 text-center"} style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` }} data-soul="garden">
      {weeks.map((w) => {
        const flower = <Bloom petals={w.petals} size={size} label={`${w.label}: ${describeBloom(w.petals, "entry")}`} className="mx-auto block" />
        const caption = <span className="mt-1 block font-mono text-[11px] text-muted-foreground">{w.label}</span>
        return (
          <li key={w.offset}>
            {onPick ? (
              <button type="button" onClick={() => onPick(w.offset)} className="w-full rounded-md py-1 hover:text-primary">
                {flower}
                {caption}
              </button>
            ) : (
              <>
                {flower}
                {caption}
              </>
            )}
          </li>
        )
      })}
    </ul>
  )
}
