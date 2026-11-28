import { useState } from "react"
import { ChevronRight } from "lucide-react"
import { ENTRY_TEMPLATES } from "../logs/LogEntryForm"
import { BottomSheet } from "./BottomSheet"

type Template = (typeof ENTRY_TEMPLATES)[number]

/** The three prompts people reach for most; the rest sit behind "More". */
const FRONT_IDS = ["morning", "stress", "goals"]
const FRONT = FRONT_IDS.flatMap((id) => ENTRY_TEMPLATES.filter((t) => t.id === id))

function sentenceCase(name: string) {
  return name.charAt(0) + name.slice(1).toLowerCase()
}

const CHIP =
  "flex h-11 shrink-0 items-center gap-1.5 rounded-full border bg-background px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"

interface PromptChipsProps {
  disabled: boolean
  onPick: (prompt: string) => void
}

export function PromptChips({ disabled, onPick }: PromptChipsProps) {
  const [showAll, setShowAll] = useState(false)

  const pick = (template: Template) => {
    setShowAll(false)
    onPick(template.prompt)
  }

  return (
    <>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 scrollbar-hide" role="group" aria-label="Prompts">
        {FRONT.map((t) => (
          <button key={t.id} type="button" disabled={disabled} className={CHIP} onClick={() => pick(t)}>
            {sentenceCase(t.name)}
          </button>
        ))}
        <button type="button" disabled={disabled} className={CHIP} onClick={() => setShowAll(true)}>
          More
          <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
      {showAll && (
        <BottomSheet title="Prompts" onDismiss={() => setShowAll(false)}>
          <h2 className="text-lg font-semibold">Pick a prompt</h2>
          <ul className="mt-3 divide-y">
            {ENTRY_TEMPLATES.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  className="flex min-h-12 w-full items-center gap-3 py-3 text-left text-base"
                  onClick={() => pick(t)}
                >
                  {t.icon}
                  <span className="shrink-0 font-medium">{sentenceCase(t.name)}</span>
                  <span className="ml-auto truncate text-sm text-muted-foreground">
                    {t.prompt.split("\n")[0]}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </BottomSheet>
      )}
    </>
  )
}
