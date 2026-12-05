import type { KeptAnswer } from "./lastAnswers"
import { shortDate } from "./links"

/** What was written for this topic last time, above the page for the new answer. */
export function PreviousAnswer({ answer }: { answer: KeptAnswer }) {
  return (
    <figure className="border-b border-border py-3" aria-label="Your last answer">
      <figcaption className="text-xs text-muted-foreground">
        Your answer on <span className="font-mono tabular-nums">{shortDate(answer.at)}</span>
      </figcaption>
      <blockquote className="mt-1.5 line-clamp-3 whitespace-pre-line border-l border-border pl-3 text-sm leading-relaxed text-muted-foreground">
        {answer.text}
      </blockquote>
    </figure>
  )
}
