interface QuickPromptsProps {
  onSelect: (prompt: string) => void
  disabled?: boolean
}

export const QUICK_PROMPTS = [
  {
    label: "Patterns",
    description: "Recurring themes and behaviours",
    prompt: "What patterns do you notice in my recent journal entries? Are there recurring themes or behaviors?",
  },
  {
    label: "Contradictions",
    description: "Inner tensions and conflicts",
    prompt: "What inner contradictions appear most often in my journaling? How might I work through them?",
  },
  {
    label: "Emotional trends",
    description: "How your mood moves, and what moves it",
    prompt: "How has my emotional state evolved over time? What triggers seem to affect my mood?",
  },
  {
    label: "Focus areas",
    description: "Where to grow next",
    prompt: "Based on my journal entries, what should I focus on for personal growth?",
  },
  {
    label: "Weekly summary",
    description: "Themes, highs and lows",
    prompt: "Give me a summary of my week - key themes, emotional highs and lows, and any insights.",
  },
  {
    label: "Hidden insights",
    description: "What you might have missed",
    prompt: "What insights can you share that I might not have noticed about myself from my journaling?",
  },
]

/** Starting questions as ruled rows: the topic, then what it covers. */
export function QuickPrompts({ onSelect, disabled }: QuickPromptsProps) {
  return (
    <div className="w-full max-w-lg">
      <p className="text-xs text-muted-foreground">Something to ask</p>
      <ul className="mt-1.5 divide-y border-y">
        {QUICK_PROMPTS.map((item) => (
          <li key={item.label}>
            <button
              type="button"
              onClick={() => onSelect(item.prompt)}
              disabled={disabled}
              className="flex w-full items-baseline gap-3 py-2.5 text-left transition-colors hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="text-sm font-medium">{item.label}</span>
              <span className="text-xs text-muted-foreground">{item.description}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
