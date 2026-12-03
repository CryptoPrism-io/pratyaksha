import { useMemo } from "react"
import { QuickPrompts } from "./QuickPrompts"
import { useStats } from "../../hooks/useEntries"
import { loadOnboardingProfile } from "../../lib/onboardingStorage"
import { loadGamificationState } from "../../lib/gamificationStorage"

interface ChatEmptyStateProps {
  onSelect: (prompt: string) => void
  disabled?: boolean
  /** Persona-specific opening prompts for the active mode. */
  starters?: string[]
  /** Phone layout: a short heading and one line; suggestions live in the dock. */
  compact?: boolean
}

export function ChatEmptyState({ onSelect, disabled, starters, compact }: ChatEmptyStateProps) {
  const { data: stats } = useStats()

  // Personalized greeting from local profile/streak (no AI call).
  const { firstName, greeting } = useMemo(() => {
    let firstName = ""
    let greeting =
      "Your personal journal companion. I can help you discover patterns, understand emotions, and uncover insights from your reflections."
    try {
      const profile = loadOnboardingProfile()
      const gam = loadGamificationState()
      firstName = (profile.displayName || "").trim().split(/\s+/)[0] || ""
      const streak = gam.streakDays || 0
      const entries = gam.totalEntriesLogged || 0
      if (streak >= 3) {
        greeting = `You're on a ${streak}-day streak — want to look at what's been shifting for you?`
      } else if (entries >= 5) {
        greeting = `You've logged ${entries} reflections. Ask me what patterns are emerging, or where you're stuck.`
      }
    } catch {
      /* fall back to the default greeting */
    }
    return { firstName, greeting }
  }, [])

  if (compact) {
    return (
      <div className="px-1 pt-2">
        <h2 className="font-serif text-2xl font-medium text-foreground">
          {firstName ? `Hi ${firstName}, ask me anything` : "Ask me anything"}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          I read your journal to find patterns and what shifts your mood.
        </p>
      </div>
    )
  }

  const positive =
    stats && stats.totalEntries > 0 ? `${Math.round((stats.sentimentBreakdown.positive / stats.totalEntries) * 100)}%` : "—"

  return (
    <div className="mx-auto w-full max-w-lg py-8 px-4">
      <h2 className="font-serif text-3xl font-medium text-foreground">
        {firstName ? `Hi ${firstName}, I'm Becoming AI` : "Hi, I'm Becoming AI"}
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">{greeting}</p>

      {/* What the AI reads from */}
      {stats && (
        <dl className="mt-6 grid grid-cols-3 border-y py-3">
          {[
            { label: "Entries", value: String(stats.totalEntries) },
            { label: "Moods", value: String(stats.uniqueModes) },
            { label: "Positive", value: positive },
          ].map((s) => (
            <div key={s.label}>
              <dt className="text-xs text-muted-foreground">{s.label}</dt>
              <dd className="font-mono text-lg tabular-nums">{s.value}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="mt-6">
        {starters && starters.length > 0 ? (
          <>
            <p className="text-xs text-muted-foreground">Something to ask</p>
            <ul className="mt-1.5 divide-y border-y">
              {starters.map((prompt) => (
                <li key={prompt}>
                  <button
                    type="button"
                    onClick={() => onSelect(prompt)}
                    disabled={disabled}
                    className="w-full py-2.5 text-left text-sm transition-colors hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <QuickPrompts onSelect={onSelect} disabled={disabled} />
        )}
      </div>
    </div>
  )
}
