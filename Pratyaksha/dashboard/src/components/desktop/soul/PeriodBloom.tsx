import { useMemo } from "react"
import type { Entry } from "../../../lib/airtable"
import { cn } from "../../../lib/utils"
import { Bloom } from "../../soul/Bloom"
import { MAX_PETALS, describeBloom, petalUnit, petalsFor, type Petal, type PetalUnit } from "../../soul/bloomModel"
import { periodName, type PeriodRef } from "../../today/periodSentences"

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** What the flower is drawn from, in plain words under it. */
export function bloomCaption(title: string, petals: readonly Petal[], unit: PetalUnit, entryCount: number): string {
  if (petals.length === 0) return "A closed bud. It opens when you write."
  if (unit === "day") return `${title}, drawn from the ${count(petals.length, "day", "days")} you wrote.`
  if (unit === "week") return `${title}, drawn from your ${count(petals.length, "week", "weeks")} of writing.`
  if (entryCount > MAX_PETALS) return `${title}, drawn from your last ${MAX_PETALS} entries.`
  return `${title}, drawn from your ${count(petals.length, "entry", "entries")}.`
}

interface PeriodBloomProps {
  /** The entries of the chosen period. */
  entries: readonly Entry[]
  period: PeriodRef
  now: Date
  size?: number
  animate?: boolean
  className?: string
}

/** The chosen period as a flower with its caption; a closed bud when nothing was written in it. */
export function PeriodBloom({ entries, period, now, size = 190, animate = false, className }: PeriodBloomProps) {
  const unit = petalUnit(period.kind, entries)
  const petals = useMemo(() => petalsFor(entries, unit), [entries, unit])
  return (
    <figure className={cn("text-center", className)} data-testid="period-bloom">
      <Bloom petals={petals} size={size} label={describeBloom(petals, unit)} animate={animate} className="mx-auto block" />
      <figcaption className="mx-auto mt-1 max-w-[15rem] text-xs text-muted-foreground">
        {bloomCaption(periodName(period, now).title, petals, unit, entries.length)}
      </figcaption>
    </figure>
  )
}
