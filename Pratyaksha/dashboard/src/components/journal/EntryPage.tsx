import type { Entry } from "../../lib/airtable"
import { cn } from "../../lib/utils"
import { GlossaryTerm } from "../glossary/GlossaryTerm"
import { PetalGlyph } from "../soul/glyphs"
import { LABEL } from "./folio"
import { TONE_LABEL, dayParts, isWaitingForAnalysis, statusLabel, titleOf, toneOf } from "./model"

/** The day at the top of an open entry, said the way a diary page is dated: "Today, 5 Dec". */
export function pageDate(date: string): string {
  const { word, date: calendar } = dayParts(date)
  return calendar ? `${word}, ${calendar}` : word
}

/** The person's own words as the page itself: serif, largest on the page, a comfortable measure. */
export function EntryWords({ text, wide = false }: { text: string; wide?: boolean }) {
  return (
    <section aria-label="Your words">
      <h3 className={LABEL}>Your words</h3>
      {text.trim() ? (
        <p
          data-testid="entry-words"
          className={cn(
            "mt-2 max-w-[34rem] whitespace-pre-wrap break-words font-serif leading-[1.6] text-foreground",
            wide ? "text-[1.375rem]" : "text-[1.1875rem]",
          )}
        >
          {text}
        </p>
      ) : (
        <p className="mt-2 font-serif text-base italic text-muted-foreground">No words were saved with this entry.</p>
      )}
    </section>
  )
}

/** A separator stays with the word after it, so a wrapped line never ends on a lone dot. */
const DOTTED = "inline-flex items-center gap-x-2"

function Heard({ label, children }: { label: string; children: string }) {
  if (!children.trim()) return null
  return (
    <div>
      <h4 className={LABEL}>{label}</h4>
      <p className="mt-1 max-w-[34rem] whitespace-pre-wrap font-serif text-base leading-relaxed">{children}</p>
    </div>
  )
}

interface AppReadingProps {
  entry: Entry
  /** The label the next step has always had on this screen. */
  nextLabel: string
}

/** What the app made of the entry, set apart from the person's words and named as the app's. */
export function AppReading({ entry, nextLabel }: AppReadingProps) {
  if (isWaitingForAnalysis(entry)) {
    return (
      <p className="border-t pt-3 text-sm text-muted-foreground">
        {entry.processingStatus === "failed" ? "The analysis did not finish. Your words are saved." : statusLabel(entry)}
      </p>
    )
  }
  const tone = toneOf(entry)
  const title = titleOf(entry)
  const summary = entry.summaryAI || entry.snapshot || ""
  const tags = entry.themeTagsAI ?? []
  return (
    <section aria-label="What Becoming heard" data-testid="app-reading" className="border-l-2 border-border pl-4">
      <h3 className="font-sans text-sm font-medium">What Becoming heard</h3>
      <p className={cn(LABEL, "mt-0.5")}>The app's reading of this entry. The words above are yours.</p>
      <div className="mt-3 space-y-4">
        <div className="flex flex-wrap items-center gap-x-2 text-sm">
          <PetalGlyph tone={tone} className="-ml-0.5 shrink-0" />
          <span className="text-muted-foreground">{TONE_LABEL[tone]}</span>
          <span className={DOTTED}>
            <span className="text-muted-foreground">·</span>
            {entry.inferredMode ? <GlossaryTerm kind="mode" term={entry.inferredMode} /> : <span>No mood yet</span>}
          </span>
          <span className={DOTTED}>
            <span className="text-muted-foreground">·</span>
            {entry.type ? <GlossaryTerm kind="type" term={entry.type} /> : <span>Entry</span>}
          </span>
          {entry.energyShape && (
            <span className={DOTTED}>
              <span className="text-muted-foreground">·</span>
              <GlossaryTerm kind="energyShape" term={entry.energyShape} />
            </span>
          )}
        </div>
        <Heard label="Summary">{summary === title ? "" : summary}</Heard>
        <Heard label="Insight">{entry.actionableInsightsAI ?? ""}</Heard>
        <Heard label={nextLabel}>{entry.nextAction ?? ""}</Heard>
        {entry.contradiction && (
          <div>
            <h4 className={LABEL}>Tension</h4>
            <p className="mt-1 text-base">
              <GlossaryTerm kind="contradiction" term={entry.contradiction} />
            </p>
          </div>
        )}
        {tags.length > 0 && (
          <div>
            <h4 className={LABEL}>Tags</h4>
            <ul className="mt-1.5 flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <li key={tag} className="rounded border border-border px-2 py-0.5 text-sm">
                  {tag}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}
