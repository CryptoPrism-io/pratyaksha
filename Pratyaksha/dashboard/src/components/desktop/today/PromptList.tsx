import { Link } from "react-router-dom"
import type { JournalEntry } from "../../today/periodSentences"
import { suggestPrompts } from "../../today/periodSentences"

/** Two things to write about, each opening Write with the prompt filled in. */
export function PromptList({ entries }: { entries: readonly JournalEntry[] }) {
  return (
    <section aria-labelledby="prompts-title">
      <h2 id="prompts-title" className="mb-2 text-sm font-medium text-muted-foreground">
        Something to write about
      </h2>
      <ul className="space-y-2">
        {suggestPrompts(entries).map((prompt) => (
          <li key={prompt}>
            <Link
              to={`/write?prompt=${encodeURIComponent(prompt)}`}
              className="flex min-h-10 items-center rounded-lg border px-4 py-2 text-sm hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {prompt}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
