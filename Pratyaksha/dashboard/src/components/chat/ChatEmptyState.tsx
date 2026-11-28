import { useMemo } from "react"
import { MessageSquare, BookOpen, Brain, Sparkles, TrendingUp, Heart } from "lucide-react"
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
        <h2 className="text-xl font-semibold text-foreground">
          {firstName ? `Hi ${firstName}, ask me anything` : "Ask me anything"}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          I read your journal to find patterns and what shifts your mood.
        </p>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col items-center justify-center py-8 px-4">
      {/* Logo Section */}
      <div className="relative mb-6">
        {/* Static tint rings */}
        <div className="absolute inset-0 rounded-full bg-violet-500/10" />
        <div className="absolute inset-2 rounded-full bg-violet-500/5" />

        {/* Main icon container */}
        <div className="relative h-20 w-20 rounded-3xl bg-violet-600 flex items-center justify-center">
          <MessageSquare className="h-10 w-10 text-white" />
        </div>
      </div>

      {/* Welcome Text */}
      <h2 className="text-2xl font-bold text-foreground mb-2">
        {firstName ? `Hi ${firstName}, I'm Becoming AI` : "Hi! I'm Becoming AI"}
      </h2>
      <p className="text-sm text-muted-foreground text-center max-w-md mb-6">
        {greeting}
      </p>

      {/* Context Cards - What AI knows */}
      {stats && (
        <div className="grid grid-cols-3 gap-3 mb-8 w-full max-w-md">
          <div className="flex flex-col items-center p-3 rounded-xl bg-violet-500/10 border border-violet-500/20">
            <BookOpen className="h-5 w-5 text-violet-500 mb-1" />
            <span className="text-lg font-bold text-violet-700 dark:text-violet-300 signal-data">{stats.totalEntries}</span>
            <span className="text-[10px] text-muted-foreground">Entries</span>
          </div>
          <div className="flex flex-col items-center p-3 rounded-xl bg-teal-500/10 border border-teal-500/20">
            <Brain className="h-5 w-5 text-teal-500 mb-1" />
            <span className="text-lg font-bold text-teal-700 dark:text-teal-300 signal-data">{stats.uniqueModes}</span>
            <span className="text-[10px] text-muted-foreground">Moods</span>
          </div>
          <div className="flex flex-col items-center p-3 rounded-xl bg-teal-500/10 border border-teal-500/20">
            <Heart className="h-5 w-5 text-teal-500 mb-1" />
            <span className="text-lg font-bold text-teal-700 dark:text-teal-300 signal-data">
              {Math.round((stats.sentimentBreakdown.positive / Math.max(stats.totalEntries, 1)) * 100)}%
            </span>
            <span className="text-[10px] text-muted-foreground">Positive</span>
          </div>
        </div>
      )}

      {/* Capabilities Section */}
      <div className="flex flex-wrap justify-center gap-2 mb-6 max-w-md">
        {[
          { icon: TrendingUp, label: "Find patterns" },
          { icon: Brain, label: "Analyze emotions" },
          { icon: Sparkles, label: "Discover insights" },
        ].map((cap) => (
          <div
            key={cap.label}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-muted/50 text-xs text-muted-foreground"
          >
            <cap.icon className="h-3 w-3" />
            {cap.label}
          </div>
        ))}
      </div>

      {/* Quick Prompts — persona starters when a mode is active */}
      {starters && starters.length > 0 ? (
        <div className="w-full max-w-md space-y-2">
          {starters.map((prompt) => (
            <button
              key={prompt}
              onClick={() => onSelect(prompt)}
              disabled={disabled}
              className="w-full text-left px-4 py-2.5 rounded-xl border border-violet-200 dark:border-violet-800 bg-violet-50/50 dark:bg-violet-900/10 text-sm hover:bg-violet-100/70 dark:hover:bg-violet-900/20 hover:border-violet-300 dark:hover:border-violet-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {prompt}
            </button>
          ))}
        </div>
      ) : (
        <QuickPrompts onSelect={onSelect} disabled={disabled} />
      )}
    </div>
  )
}
