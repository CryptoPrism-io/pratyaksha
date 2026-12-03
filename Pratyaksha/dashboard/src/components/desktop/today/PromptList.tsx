import { Link } from "react-router-dom"
import { ArrowRight } from "lucide-react"
import type { JournalEntry } from "../../today/periodSentences"
import { suggestPrompts } from "../../today/periodSentences"

/** Two things to write about, as ruled rows, each opening Write with the prompt filled in. */
export function PromptList({ entries }: { entries: readonly JournalEntry[] }) {
  return (
    <section aria-labelledby="prompts-title" className="border-t border-border pt-3">
      <h2 id="prompts-title" className="mb-1 font-sans text-xs font-normal tracking-normal text-muted-foreground">
        Something to write about
      </h2>
      <ul>
        {suggestPrompts(entries).map((prompt) => (
          <li key={prompt} className="border-b border-border last:border-b-0">
            <Link
              to={`/write?prompt=${encodeURIComponent(prompt)}`}
              className="group flex min-h-10 items-center justify-between gap-3 py-2 text-sm transition-colors hover:text-primary"
            >
              {prompt}
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
