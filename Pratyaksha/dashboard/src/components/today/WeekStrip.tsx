import { useMemo } from "react"
import { useNavigate } from "react-router-dom"
import type { Entry } from "../../lib/airtable"
import { useStreak } from "../../hooks/useStreak"
import { cn } from "../../lib/utils"
import { dayKey, entryDay, startOfWeek } from "./periodSentences"

const LETTER = new Intl.DateTimeFormat("en-US", { weekday: "narrow" })
const SPOKEN = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" })

type DayState = "wrote" | "empty" | "future"

const CIRCLE: Record<DayState, string> = {
  wrote: "border border-primary/50 bg-primary/15 text-foreground hover:bg-primary/25",
  empty: "border border-dashed border-muted-foreground/60 text-muted-foreground hover:text-foreground",
  future: "text-muted-foreground/50",
}

function spokenCount(count: number): string {
  return count === 0 ? "no entry" : count === 1 ? "1 entry" : `${count} entries`
}

/**
 * This week at a glance, Monday to Sunday, apart from the period the rest of Today shows.
 * Filled days have an entry, dashed days do not, today is ringed, and days still to come are faint.
 */
export function WeekStrip({ entries, now }: { entries: Entry[]; now: Date }) {
  const navigate = useNavigate()
  const { streak } = useStreak(entries)

  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const e of entries) {
      const k = dayKey(entryDay(e.date))
      m.set(k, (m.get(k) ?? 0) + 1)
    }
    return m
  }, [entries])

  const monday = startOfWeek(now)
  const todayKey = dayKey(now)
  const days = Array.from({ length: 7 }, (_, i) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i))

  return (
    <section aria-labelledby="week-strip-title" className="border-t border-border pt-3">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 id="week-strip-title" className="font-sans text-xs font-normal tracking-normal text-muted-foreground">
          This week at a glance
        </h2>
        <p className="text-xs text-muted-foreground">
          {streak > 0 ? (
            <>
              <span className="font-mono tabular-nums text-foreground">{streak}</span>-day streak
            </>
          ) : (
            "No streak yet"
          )}
        </p>
      </div>
      <ol className="grid grid-cols-7 gap-1">
        {days.map((d) => {
          const key = dayKey(d)
          const count = counts.get(key) ?? 0
          const isToday = key === todayKey
          const state: DayState = d > now && !isToday ? "future" : count > 0 ? "wrote" : "empty"
          const circle = cn(
            "flex h-11 w-11 items-center justify-center rounded-full font-mono text-sm tabular-nums transition-colors",
            CIRCLE[state],
            isToday && "ring-1 ring-foreground ring-offset-2 ring-offset-background",
          )
          return (
            <li key={key} className="flex flex-col items-center gap-1">
              <span aria-hidden className={cn("text-xs", isToday ? "font-semibold text-foreground" : "text-muted-foreground")}>
                {isToday ? "Today" : LETTER.format(d)}
              </span>
              {state === "future" ? (
                <span role="img" aria-label={`${SPOKEN.format(d)}: still to come`} className={circle}>
                  {d.getDate()}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate(`/journal?date=${key}`)}
                  aria-label={`${isToday ? "Today, " : ""}${SPOKEN.format(d)}: ${spokenCount(count)}`}
                  className={circle}
                >
                  {d.getDate()}
                </button>
              )}
            </li>
          )
        })}
      </ol>
      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="h-3 w-3 rounded-full border border-primary/50 bg-primary/15" />
          Wrote
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="h-3 w-3 rounded-full border border-dashed border-muted-foreground/60" />
          No entry
        </span>
        <span>Tap a day to read it</span>
      </p>
    </section>
  )
}
