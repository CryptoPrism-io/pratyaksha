import { useMemo } from "react"
import { Link } from "react-router-dom"
import type { Entry } from "../../lib/airtable"
import { cn } from "../../lib/utils"
import { PeriodBloom } from "../desktop/soul/PeriodBloom"
import type { PeriodRef } from "../today/periodSentences"
import { primaryAction, secondaryAction } from "./journal"
import { periodReading } from "./reading"

interface PeriodHeroProps {
  /** Every entry; the reading looks at the period before as well. */
  entries: readonly Entry[]
  /** The entries of the chosen period. */
  inPeriod: readonly Entry[]
  period: PeriodRef
  now: Date
  /** The small line under the reading that names the period and its count. */
  caption: string
  /** Phone: the flower above the words. Wide: the flower beside them. */
  wide?: boolean
  /** With nothing in the period, a way to where the entries are. */
  alternative?: { label: string; onClick: () => void }
}

/**
 * The period's flower and a reading of it, written to the person. With nothing written it is the
 * bud, what will appear, and a way to write; with one or two entries the reading stays short.
 */
export function PeriodHero({ entries, inPeriod, period, now, caption, wide = false, alternative }: PeriodHeroProps) {
  const reading = useMemo(() => periodReading(entries, period, now), [entries, period, now])
  const empty = reading.state === "empty"
  return (
    <section
      aria-label="This period"
      data-testid="period-reading"
      data-reading={reading.state}
      className={cn("border-t-2 border-foreground pt-4", wide && "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-12")}
    >
      <PeriodBloom entries={inPeriod} period={period} now={now} size={wide ? 200 : 168} animate />
      <div className={cn("max-w-[34rem]", !wide && "mt-3")}>
        <p className={cn("font-serif leading-snug", wide ? "text-2xl" : "text-xl")} data-testid={empty ? "period-empty" : "period-sentence"}>
          {reading.lead}
        </p>
        {reading.more.length > 0 && (
          <p className={cn("mt-3 font-serif leading-relaxed", wide ? "text-xl" : "text-lg")} data-testid="period-more">
            {reading.more.join(" ")}
          </p>
        )}
        {empty ? (
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/write" className={primaryAction}>
              Write an entry
            </Link>
            {alternative && (
              <button type="button" onClick={alternative.onClick} className={secondaryAction}>
                {alternative.label}
              </button>
            )}
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">{caption}</p>
        )}
      </div>
    </section>
  )
}
