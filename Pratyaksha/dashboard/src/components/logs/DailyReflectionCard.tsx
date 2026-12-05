import { useState, useMemo } from "react"
import { useKarma } from "../../contexts/KarmaContext"
import { loadLifeBlueprint } from "../../lib/lifeBlueprintStorage"
import { SOUL_MAPPING_TOPICS, type UnlockTier } from "../../lib/gamificationStorage"
import { TOPICS } from "../gamification/SoulMappingProgress"

interface DiveItem {
  id: string
  type: "soul-mapping" | "goal"
  label: string
  /** What kind of question this is, said as a small label ("Soul Mapping · surface"). */
  kind: string
  prompt: string
}

const TIERS: UnlockTier[] = ["surface", "deep", "core"]

const SKIP_KEY = "pratyaksha-daily-dive-skip"

function getTodaySkippedId(): string | null {
  try {
    const raw = localStorage.getItem(SKIP_KEY)
    if (!raw) return null
    const { date, id } = JSON.parse(raw)
    return date === new Date().toDateString() ? (id as string) : null
  } catch {
    return null
  }
}

interface DailyReflectionCardProps {
  onSelectItem: (prompt: string, soulMappingTopicId?: string) => void
}

export function DailyReflectionCard({ onSelectItem }: DailyReflectionCardProps) {
  const { isTierUnlocked, isTopicCompleted } = useKarma()
  const [skippedId, setSkippedId] = useState<string | null>(getTodaySkippedId)
  const blueprint = useMemo(() => loadLifeBlueprint(), [])

  const { todayItem, upcomingItems } = useMemo(() => {
    const items: DiveItem[] = []

    // 1. Uncompleted soul mapping topics (tier order: surface → deep → core)
    for (const tier of TIERS) {
      if (!isTierUnlocked(tier)) continue
      for (const id of SOUL_MAPPING_TOPICS[tier]) {
        if (isTopicCompleted(id)) continue
        items.push({ id, type: "soul-mapping", label: TOPICS[id].name, kind: `Soul Mapping · ${tier}`, prompt: TOPICS[id].prompt })
      }
    }

    // 2. Active short-term goals
    const activeGoals = blueprint?.shortTermGoals?.filter(g => !g.completed) ?? []
    for (const goal of activeGoals.slice(0, 3)) {
      const label = goal.text.length > 45 ? goal.text.slice(0, 45) + "…" : goal.text
      items.push({
        id: `goal-${goal.id}`,
        type: "goal",
        label,
        kind: "Goal check",
        prompt: `Reflect on your goal: "${goal.text}"\n\nWhat's your current progress? What obstacles are you facing? What's your next step?`,
      })
    }

    // 3. Near-term time horizon goals (6 months, 1 year)
    const nearGoals = blueprint?.timeHorizonGoals?.filter(
      g => !g.completed && (g.horizon === "6months" || g.horizon === "1year")
    ) ?? []
    for (const goal of nearGoals.slice(0, 2)) {
      const horizonLabel = goal.horizon === "6months" ? "6-month vision" : "1-year vision"
      const label = goal.text.length > 45 ? goal.text.slice(0, 45) + "…" : goal.text
      items.push({
        id: `vision-${goal.id}`,
        type: "goal",
        label,
        kind: horizonLabel,
        prompt: `Reflect on your ${horizonLabel}: "${goal.text}"\n\nHow close are you to making this a reality? What's holding you back?`,
      })
    }

    if (items.length === 0) return { todayItem: null, upcomingItems: [] }

    // Today = first non-skipped item; skipped = shown next
    const nonSkipped = items.filter(i => i.id !== skippedId)
    const skipped = items.filter(i => i.id === skippedId)
    const ordered = [...nonSkipped, ...skipped]

    return {
      todayItem: ordered[0] ?? null,
      upcomingItems: ordered.slice(1, 4),
    }
  }, [isTierUnlocked, isTopicCompleted, blueprint, skippedId])

  if (!todayItem) return null

  const handleSkip = () => {
    localStorage.setItem(SKIP_KEY, JSON.stringify({ date: new Date().toDateString(), id: todayItem.id }))
    setSkippedId(todayItem.id)
  }

  const handleWrite = () => {
    onSelectItem(
      todayItem.prompt,
      todayItem.type === "soul-mapping" ? todayItem.id : undefined
    )
  }

  const question = todayItem.type === "soul-mapping" ? todayItem.prompt : todayItem.prompt.split("\n")[0]

  return (
    <section aria-labelledby="deep-dive-title" className="border-t border-border pt-4">
      <h2 id="deep-dive-title" className="font-serif text-lg font-medium">Today's Deep Dive</h2>
      <p className="mt-3 text-xs text-muted-foreground">
        {todayItem.kind} · {todayItem.label}
      </p>
      <p className="mt-1 font-serif text-lg leading-snug">{question}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleWrite}
          className="inline-flex min-h-10 items-center rounded bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          Write this
        </button>
        <button
          type="button"
          onClick={handleSkip}
          title="Skip for today"
          className="inline-flex min-h-10 items-center rounded border border-border px-4 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          Skip
        </button>
      </div>

      {upcomingItems.length > 0 && (
        <p className="mt-3 border-t border-border pt-2 text-xs text-muted-foreground">
          Coming up: {upcomingItems.map((item) => item.label).join(", ")}
        </p>
      )}
    </section>
  )
}
