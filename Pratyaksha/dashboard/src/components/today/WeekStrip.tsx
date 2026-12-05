import { useMemo } from "react"
import { useNavigate } from "react-router-dom"
import type { Entry } from "../../lib/airtable"
import { useStreak } from "../../hooks/useStreak"
import { cn } from "../../lib/utils"
import { Moon } from "../soul/glyphs"
import { dayKey, entryDay, startOfWeek } from "./periodSentences"

const LETTER = new Intl.DateTimeFormat("en-US", { weekday: "narrow" })
const SPOKEN = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" })

type DayState = "wrote" | "empty" | "future"

/** A day with three or more entries is a full moon; one entry lights a third of it. */
const FULL_AT = 3
const moonLit = (count: number) => Math.min(1, count / FULL_AT)

function spokenCount(count: number): string {
  return count === 0 ? "no entry" : count === 1 ? "1 entry" : `${count} entries`
}

/**
 * This week at a glance, Monday to Sunday, apart from the period the rest of Today shows.
 * Each day is a moon, fuller the more was written; a dotted ring has no entry, today is underlined,
 * and days still to come are faint.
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
          const moon = cn("flex h-11 w-11 items-center justify-center rounded-full transition-colors", state !== "future" && "hover:bg-primary/10")
          return (
            <li key={key} className="flex flex-col items-center">
              <span aria-hidden className={cn("text-xs", isToday ? "font-semibold text-foreground" : "text-muted-foreground")}>
                {isToday ? "Today" : LETTER.format(d)}
              </span>
              {state === "future" ? (
                <span role="img" aria-label={`${SPOKEN.format(d)}: still to come`} className={cn(moon, "opacity-40")}>
                  <Moon lit={0} size={34} />
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate(`/journal?date=${key}`)}
                  aria-label={`${isToday ? "Today, " : ""}${SPOKEN.format(d)}: ${spokenCount(count)}`}
                  className={moon}
                >
                  <Moon lit={moonLit(count)} size={34} />
                </button>
              )}
              <span
                aria-hidden
                className={cn(
                  "border-b pb-0.5 font-mono text-xs tabular-nums",
                  isToday ? "border-foreground font-semibold text-foreground" : "border-transparent",
                  state === "future" ? "text-muted-foreground/50" : !isToday && "text-muted-foreground",
                )}
              >
                {d.getDate()}
              </span>
            </li>
          )
        })}
      </ol>
      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Moon lit={1} size={14} />
          Wrote, fuller for more
        </span>
        <span className="flex items-center gap-1.5">
          <Moon lit={0} size={14} />
          No entry
        </span>
        <span>Tap a day to read it</span>
      </p>
    </section>
  )
}
