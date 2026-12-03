import { useState } from "react"
import { Check, ChevronDown } from "lucide-react"
import { ENTRY_TEMPLATES } from "../../logs/LogEntryForm"
import { Popover, PopoverContent, PopoverTrigger } from "../../ui/popover"
import { cn } from "../../../lib/utils"

type Template = (typeof ENTRY_TEMPLATES)[number]

/** The same three front prompts as the phone; the rest sit behind "More". */
const FRONT_IDS = ["morning", "stress", "goals"]
const FRONT = FRONT_IDS.flatMap((id) => ENTRY_TEMPLATES.filter((t) => t.id === id))

function sentenceCase(name: string) {
  return name.charAt(0) + name.slice(1).toLowerCase()
}

const CHIP =
  "flex h-9 shrink-0 items-center gap-1.5 rounded border bg-transparent px-3.5 text-sm transition-colors hover:text-primary disabled:opacity-50"

interface DesktopPromptChipsProps {
  disabled: boolean
  /** The prompt shown above the text, if any. */
  selected: string | null
  /** Picking the prompt already shown takes it away again. */
  onPick: (prompt: string | null) => void
}

export function DesktopPromptChips({ disabled, selected, onPick }: DesktopPromptChipsProps) {
  const [open, setOpen] = useState(false)

  const pick = (template: Template) => {
    setOpen(false)
    onPick(template.prompt === selected ? null : template.prompt)
  }

  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Prompts">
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
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button type="button" disabled={disabled} className={cn(CHIP, "border-border text-muted-foreground")}>
            More
            <ChevronDown className="h-4 w-4" aria-hidden />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-96 rounded-md p-1 shadow-none" aria-label="Pick a prompt">
          <ul>
            {ENTRY_TEMPLATES.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  aria-pressed={t.prompt === selected}
                  className="flex min-h-9 w-full items-center gap-3 rounded px-3 py-2 text-left text-sm transition-colors hover:text-primary"
                  onClick={() => pick(t)}
                >
                  {t.icon}
                  <span className="shrink-0 font-medium">{sentenceCase(t.name)}</span>
                  <span className="ml-auto truncate text-muted-foreground">{t.prompt.split("\n")[0]}</span>
                  {t.prompt === selected && <Check className="h-4 w-4 shrink-0" aria-label="Chosen" />}
                </button>
              </li>
            ))}
          </ul>
        </PopoverContent>
      </Popover>
    </div>
  )
}
