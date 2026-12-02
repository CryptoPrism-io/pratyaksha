import { SCORE_PARTS, type Scores } from "./scores"

/** The period's score out of 100 and the three parts it averages, each with its own number. */
export function ScoreCard({ scores }: { scores: Scores }) {
  if (scores.overall === null) return null
  return (
    <section aria-labelledby="score-title" className="rounded-lg border px-4 py-3">
      <h2 id="score-title" className="text-sm font-medium text-muted-foreground">
        Score
      </h2>
      <p className="mt-1 flex items-baseline gap-2">
        <span className="text-5xl font-semibold tabular-nums leading-none">{scores.overall}</span>
        <span className="text-base text-muted-foreground">out of 100</span>
      </p>
      <dl className="mt-4 space-y-3">
        {SCORE_PARTS.map((part) => {
          const value = scores[part.key]
          return (
            <div key={part.key}>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="min-w-0">
                  <span className="font-medium">{part.label}</span>
                  <span className="ml-2 text-sm text-muted-foreground">{part.meaning}</span>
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
