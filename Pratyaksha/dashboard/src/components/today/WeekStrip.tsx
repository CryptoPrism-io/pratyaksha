import { useMemo } from "react"
import { useNavigate } from "react-router-dom"
import type { Entry } from "../../lib/airtable"
import { useStreak } from "../../hooks/useStreak"
import { cn } from "../../lib/utils"
import { dayKey, entryDay, startOfWeek } from "./periodSentences"

const LETTER = new Intl.DateTimeFormat("en-US", { weekday: "narrow" })
const SPOKEN = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" })

/** This week, Monday to Sunday: filled where you wrote, today ringed, with the current streak. */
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
    <section aria-labelledby="week-strip-title">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 id="week-strip-title" className="text-sm font-medium text-muted-foreground">
          This week
        </h2>
        <p className="text-sm text-muted-foreground">
          {streak > 0 ? `${streak}-day streak` : "No streak yet"}
        </p>
      </div>
      <ol className="grid grid-cols-7 gap-1">
        {days.map((d) => {
          const key = dayKey(d)
          const count = counts.get(key) ?? 0
          const isToday = key === todayKey
          const future = d > now && !isToday
          return (
            <li key={key} className="flex flex-col items-center gap-1">
              <span aria-hidden className={cn("text-xs", isToday ? "font-semibold text-foreground" : "text-muted-foreground")}>
                {LETTER.format(d)}
              </span>
              <button
                type="button"
                disabled={future}
                onClick={() => navigate("/journal")}
                aria-label={`${SPOKEN.format(d)}${isToday ? ", today" : ""}: ${count === 0 ? "no entries" : count === 1 ? "1 entry" : `${count} entries`}`}
                className={cn(
                  "flex h-11 w-11 items-center justify-center rounded-full text-sm font-medium transition-colors",
                  count > 0 ? "bg-primary text-primary-foreground" : "border bg-background",
                  isToday && "ring-2 ring-primary ring-offset-2 ring-offset-background",
                  future && "opacity-40",
                )}
              >
                {d.getDate()}
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
