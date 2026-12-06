import { Bloom } from "../soul/Bloom"
import type { Petal } from "../soul/bloomModel"
import { weekWords } from "../../lib/share/publicSnapshot"
import type { PublicWeek } from "../../lib/share/types"

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/**
 * A public week as petals. Without tones every petal is the same calm green: how much was written,
 * not how it felt. A snapshot carries no energy, so every petal is the same length.
 */
function petalsOf(week: PublicWeek): Petal[] {
  return Array.from({ length: week.petals }, (_, i) => ({
    key: `${week.start}-${i}`,
    tone: week.tones?.[i] ?? "positive",
    energy: 0.5,
  }))
}

function describe(week: PublicWeek): string {
  const when = `Week of ${weekWords(week.start, true)}`
  if (week.petals === 0) return `${when}: no entries, a closed bud.`
  if (!week.tones) return `${when}: ${plural(week.petals, "entry", "entries")}.`
  const n = (tone: string) => week.tones!.filter((t) => t === tone).length
  return `${when}: ${plural(week.petals, "entry", "entries")}; ${n("positive")} felt positive, ${n("neutral")} neutral, ${n("negative")} hard.`
}

/** The garden of weeks on a public page: one flower per week, oldest first, four to a row on a phone and six on a wide screen. */
export function PublicGarden({ weeks }: { weeks: readonly PublicWeek[] }) {
  return (
    <ul className="grid grid-cols-4 gap-x-1 gap-y-5 text-center md:grid-cols-6" data-testid="public-garden">
      {weeks.map((week) => (
        <li key={week.start} className="min-w-0">
          <Bloom petals={petalsOf(week)} size={96} label={describe(week)} className="mx-auto block h-auto max-w-full" />
          <span className="mt-1 block whitespace-nowrap font-mono text-[11px] text-muted-foreground">{weekWords(week.start)}</span>
        </li>
      ))}
    </ul>
  )
}
