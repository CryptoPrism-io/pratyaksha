import { X } from "lucide-react"
import { TOPICS } from "../gamification/SoulMappingProgress"
import { cn } from "../../lib/utils"
import { promptQuestions } from "./prompt"

interface PromptLineProps {
  prompt: string
  onDismiss: () => void
}

const TOPIC_QUESTIONS = new Set(Object.values(TOPICS).map((t) => t.prompt))

/** The question the person chose to answer, above their words and kept out of them. */
export function PromptLine({ prompt, onDismiss }: PromptLineProps) {
  // A Soul Mapping question is what the page is about, so it reads as the page's question.
  const topicQuestion = TOPIC_QUESTIONS.has(prompt)
  return (
    <div className="flex items-start gap-2 border-b border-border pb-2">
      <p
        id="write-prompt"
        className={cn(
          "flex-1 pt-2.5",
          topicQuestion ? "font-serif text-lg leading-snug text-foreground" : "text-sm leading-relaxed text-muted-foreground",
        )}
      >
        {promptQuestions(prompt)}
      </p>
      <button
        type="button"
        onClick={onDismiss}
        className="-mr-2 flex h-11 shrink-0 items-center gap-1 rounded px-3 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <X className="h-4 w-4" aria-hidden />
        Remove prompt
      </button>
    </div>
  )
}
