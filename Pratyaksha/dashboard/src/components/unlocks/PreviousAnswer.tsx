import type { KeptAnswer } from "./lastAnswers"
import { shortDate } from "./links"

/** What was written for this topic last time, above the page for the new answer. */
export function PreviousAnswer({ answer }: { answer: KeptAnswer }) {
  return (
    <figure className="border-b border-border py-2" aria-label="Your last answer">
      <figcaption className="text-xs text-muted-foreground">
        Last time, <span className="font-mono tabular-nums">{shortDate(answer.at)}</span>
      </figcaption>
      <blockquote className="mt-1 line-clamp-3 whitespace-pre-line font-serif text-base leading-snug text-muted-foreground">
        {answer.text}
      </blockquote>
    </figure>
  )
}
