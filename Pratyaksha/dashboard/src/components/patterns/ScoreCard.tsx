import { cn } from "../../lib/utils"
import type { ScoreFindings } from "./reading"
import { SCORE_PARTS, type Scores } from "./scores"

/**
 * The period's score out of 100 and the three parts it averages, as ruled rows with their own numbers.
 * With `findings`, each part also says in a sentence what its number means for this period.
 */
export function ScoreCard({ scores, wide = false, findings }: { scores: Scores; wide?: boolean; findings?: ScoreFindings }) {
  if (scores.overall === null) return null
  const measured = SCORE_PARTS.filter((part) => scores[part.key] !== null).length
  return (
    <section
      aria-labelledby="score-title"
      className={cn("border-t border-border pt-3", wide && "grid grid-cols-[auto_1fr] items-start gap-x-10")}
    >
      <div>
        <h2 id="score-title" className="font-sans text-xs font-normal tracking-normal text-muted-foreground">
          Score
        </h2>
        <p className="mt-1 flex items-baseline gap-2">
          <span className="font-mono text-3xl font-medium leading-none tabular-nums">{scores.overall}</span>
          <span className="text-sm text-muted-foreground">out of 100</span>
        </p>
        {measured < SCORE_PARTS.length && (
          <p className="mt-1 text-xs text-muted-foreground">
            Partial: <span className="font-mono tabular-nums">{measured}</span> of{" "}
            <span className="font-mono tabular-nums">{SCORE_PARTS.length}</span> parts measured
          </p>
        )}
      </div>
      <dl className={wide ? "grid grid-cols-3 gap-8" : "mt-3"}>
        {SCORE_PARTS.map((part) => {
          const value = scores[part.key]
          return (
            <div key={part.key} className="border-t border-border py-2">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="min-w-0 text-sm">
                  <span className="font-medium">{part.label}</span>
                  <span className={cn("text-muted-foreground", wide ? "block" : "ml-2")}>{part.meaning}</span>
                </dt>
                <dd className="shrink-0 font-mono text-sm tabular-nums">{value === null ? "—" : value}</dd>
              </div>
              {findings?.[part.key] && (
                <p className="mt-1 font-serif text-base" data-testid={`score-finding-${part.key}`}>
                  {findings[part.key]}
                </p>
              )}
              <div aria-hidden className="mt-1.5 h-0.5 bg-border">
                {value !== null && <div className="h-full bg-primary" style={{ width: `${value}%` }} />}
              </div>
            </div>
          )
        })}
      </dl>
    </section>
  )
}
