import { cn } from "../../lib/utils"
import { SCORE_PARTS, type Scores } from "./scores"

/** The period's score out of 100 and the three parts it averages, each with its own number. */
export function ScoreCard({ scores, wide = false }: { scores: Scores; wide?: boolean }) {
  if (scores.overall === null) return null
  return (
    <section
      aria-labelledby="score-title"
      className={cn("rounded-lg border px-4 py-3", wide && "grid grid-cols-[auto_1fr] items-center gap-x-10 bg-card px-6 py-4")}
    >
      <div>
      <h2 id="score-title" className="text-sm font-medium text-muted-foreground">
        Score
      </h2>
      <p className="mt-1 flex items-baseline gap-2">
        <span className="text-5xl font-semibold tabular-nums leading-none">{scores.overall}</span>
        <span className="text-base text-muted-foreground">out of 100</span>
      </p>
      </div>
      <dl className={wide ? "grid grid-cols-3 gap-8" : "mt-4 space-y-3"}>
        {SCORE_PARTS.map((part) => {
          const value = scores[part.key]
          return (
            <div key={part.key}>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="min-w-0">
                  <span className="font-medium">{part.label}</span>
                  <span className={cn("text-sm text-muted-foreground", wide ? "block" : "ml-2")}>{part.meaning}</span>
                </dt>
                <dd className="shrink-0 font-medium tabular-nums">{value === null ? "No data" : value}</dd>
              </div>
              <div aria-hidden className="mt-1 h-1.5 rounded-full bg-muted">
                {value !== null && <div className="h-full rounded-full bg-primary" style={{ width: `${value}%` }} />}
              </div>
            </div>
          )
        })}
      </dl>
    </section>
  )
}
