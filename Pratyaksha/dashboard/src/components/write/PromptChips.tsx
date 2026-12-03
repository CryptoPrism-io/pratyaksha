import { useState } from "react"
import { Check, ChevronRight } from "lucide-react"
import { ENTRY_TEMPLATES } from "../logs/LogEntryForm"
import { cn } from "../../lib/utils"
import { BottomSheet } from "./BottomSheet"

type Template = (typeof ENTRY_TEMPLATES)[number]

/** The three prompts people reach for most; the rest sit behind "More". */
const FRONT_IDS = ["morning", "stress", "goals"]
const FRONT = FRONT_IDS.flatMap((id) => ENTRY_TEMPLATES.filter((t) => t.id === id))

function sentenceCase(name: string) {
  return name.charAt(0) + name.slice(1).toLowerCase()
}

const CHIP =
  "flex h-11 shrink-0 items-center gap-1.5 rounded border bg-transparent px-3.5 text-sm transition-colors hover:text-primary disabled:opacity-50"

interface PromptChipsProps {
  disabled: boolean
  /** The prompt currently shown above the text, if any. */
  selected: string | null
  /** Picking the prompt already shown takes it away again. */
  onPick: (prompt: string | null) => void
}

export function PromptChips({ disabled, selected, onPick }: PromptChipsProps) {
  const [showAll, setShowAll] = useState(false)

  const pick = (template: Template) => {
    setShowAll(false)
    onPick(template.prompt === selected ? null : template.prompt)
  }

  return (
    <>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 scrollbar-hide" role="group" aria-label="Prompts">
        {FRONT.map((t) => {
          const on = t.prompt === selected
          return (
            <button
              key={t.id}
              type="button"
              disabled={disabled}
              aria-pressed={on}
              className={cn(CHIP, on ? "border-foreground font-medium text-foreground" : "border-border text-muted-foreground")}
              onClick={() => pick(t)}
            >
              {on && <Check className="h-4 w-4" aria-hidden />}
              {sentenceCase(t.name)}
            </button>
          )
        })}
        <button type="button" disabled={disabled} className={cn(CHIP, "border-border text-muted-foreground")} onClick={() => setShowAll(true)}>
          More
          <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <BottomSheet open={showAll} title="Pick a prompt" onDismiss={() => setShowAll(false)}>
        <ul className="divide-y">
          {ENTRY_TEMPLATES.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                aria-pressed={t.prompt === selected}
                className="flex min-h-12 w-full items-center gap-3 py-3 text-left text-base transition-colors hover:text-primary"
                onClick={() => pick(t)}
              >
                {t.icon}
                <span className="shrink-0 font-medium">{sentenceCase(t.name)}</span>
                <span className="ml-auto truncate text-sm text-muted-foreground">
                  {t.prompt.split("\n")[0]}
                </span>
                {t.prompt === selected && <Check className="h-4 w-4 shrink-0" aria-label="Chosen" />}
              </button>
            </li>
          ))}
        </ul>
      </BottomSheet>
    </>
  )
}
