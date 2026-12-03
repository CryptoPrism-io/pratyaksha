import { cn } from "../../lib/utils"
import { useThumbUi } from "../../lib/thumbUi"

interface FollowUpSuggestionsProps {
  onSelect: (prompt: string) => void
  disabled?: boolean
  context?: "patterns" | "emotions" | "insights" | "general"
  /** AI-generated suggestions tailored to the last reply; overrides the static set. */
  suggestions?: string[]
}

// Context-aware follow-up suggestions
const FOLLOW_UPS: Record<string, Array<{ label: string; prompt: string }>> = {
  patterns: [
    { label: "What triggers these patterns?", prompt: "What situations or triggers seem to activate these patterns?" },
    { label: "How can I break this cycle?", prompt: "What specific steps can I take to break or improve these patterns?" },
    { label: "Show me the data", prompt: "Can you show me specific entries that demonstrate these patterns?" },
  ],
  emotions: [
    { label: "Why do I feel this way?", prompt: "What might be the root causes of these emotional patterns?" },
    { label: "Coping strategies?", prompt: "What coping strategies would work best for these emotional patterns?" },
    { label: "Positive moments", prompt: "When have I felt most positive and content? What was different?" },
  ],
  insights: [
    { label: "Dig deeper", prompt: "Can you dig deeper into the most significant insight you shared?" },
    { label: "What should I do?", prompt: "Based on these insights, what's one thing I should start doing this week?" },
    { label: "Track progress", prompt: "How can I track progress on improving these areas?" },
  ],
  general: [
    { label: "Tell me more", prompt: "Can you elaborate on that with more specific examples from my entries?" },
    { label: "What else?", prompt: "What else have you noticed that might be relevant?" },
    { label: "Action plan", prompt: "Can you create a simple action plan based on this discussion?" },
  ],
}

/** Next questions as ruled rows under the reply. */
export function FollowUpSuggestions({ onSelect, disabled, context = "general", suggestions }: FollowUpSuggestionsProps) {
  const thumb = useThumbUi()
  // Prefer AI-tailored suggestions; fall back to the static context set.
  const aiItems = (suggestions ?? []).filter((s) => s && s.trim().length > 0)
  const useAi = aiItems.length > 0

  const items = useAi ? aiItems.map((label) => ({ label, prompt: label })) : FOLLOW_UPS[context] || FOLLOW_UPS.general

  return (
    <div className="px-3">
      <p className="text-xs text-muted-foreground">{useAi ? "Suggested next" : "Continue the conversation"}</p>
      <ul className="mt-1.5 divide-y border-y">
        {items.map((item, i) => (
          <li key={`${item.label}-${i}`}>
            <button
              type="button"
              onClick={() => onSelect(item.prompt)}
              disabled={disabled}
              className={cn(
                "w-full py-2 text-left text-sm transition-colors hover:text-primary disabled:cursor-not-allowed disabled:opacity-50",
                thumb && "min-h-[44px]",
              )}
            >
              {item.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
