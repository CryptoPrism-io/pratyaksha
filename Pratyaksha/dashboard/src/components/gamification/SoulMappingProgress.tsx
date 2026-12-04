// Soul Mapping: the 17 topics as a ruled list grouped by level, each opening Write with its question.
import { useNavigate } from "react-router-dom"
import { useKarma } from "../../contexts/KarmaContext"
import { useLayout } from "../../lib/layoutMode"
import type { UnlockTier } from "../../lib/gamificationStorage"
import { SOUL_MAPPING_TOPICS, UNLOCK_THRESHOLDS } from "../../lib/gamificationStorage"
import { cn } from "../../lib/utils"

interface TopicMeta {
  name: string
  /** The question Write opens with. */
  prompt: string
}

export const TOPICS: Record<string, TopicMeta> = {
  childhood: { name: "Childhood memories", prompt: "What's your earliest happy memory?" },
  joys: { name: "Peak joys", prompt: "The happiest day of your life..." },
  friendships: { name: "Friendships", prompt: "Who was your first best friend?" },
  interests: { name: "Passions and hobbies", prompt: "What activity makes you lose track of time?" },
  parents: { name: "Parental bond", prompt: "How would you describe your mother?" },
  siblings: { name: "Siblings and family", prompt: "Describe your sibling relationships..." },
  love: { name: "Love and romance", prompt: "Your first love — what was it like?" },
  career: { name: "Work and purpose", prompt: "What work makes you feel meaningful?" },
  "turning-points": { name: "Turning points", prompt: "A decision that altered your life path..." },
  body: { name: "Body and health", prompt: "How do you feel about your body?" },
  wounds: { name: "Emotional wounds", prompt: "A pain you've carried for years..." },
  fears: { name: "Deepest fears", prompt: "What fear controls your decisions?" },
  regrets: { name: "Regrets and what-ifs", prompt: "Your biggest regret in life..." },
  shadow: { name: "Shadow self", prompt: "A part of yourself you're ashamed of..." },
  identity: { name: "Core identity", prompt: "What values define you at your core?" },
  beliefs: { name: "Beliefs and spirituality", prompt: "How has your spirituality evolved?" },
  mortality: { name: "Death and legacy", prompt: "What do you want your legacy to be?" },
}

const LEVELS: { tier: UnlockTier; label: string; description: string; threshold: number }[] = [
  { tier: "surface", label: "Surface", description: "Easy starting points", threshold: UNLOCK_THRESHOLDS.SURFACE },
  { tier: "deep", label: "Deep", description: "Needs some reflection", threshold: UNLOCK_THRESHOLDS.DEEP },
  { tier: "core", label: "Core", description: "The most personal", threshold: UNLOCK_THRESHOLDS.CORE },
]

interface SoulMappingProgressProps {
  className?: string
}

export function SoulMappingProgress({ className }: SoulMappingProgressProps) {
  const { soulMappingProgress, isTierUnlocked, isTopicCompleted } = useKarma()
  const navigate = useNavigate()
  const layout = useLayout()

  // The classic Logs page records a finished topic; the new Write page takes the question as a prompt.
  const open = (topicId: string) =>
    navigate(layout === "classic" ? `/logs?topic=${topicId}` : `/write?prompt=${encodeURIComponent(TOPICS[topicId].prompt)}`)

  return (
    <div className={cn("space-y-6", className)}>
      {LEVELS.map(({ tier, label, description, threshold }) => {
        const isOpen = isTierUnlocked(tier)
        const progress = soulMappingProgress.byTier[tier]
        return (
          <div key={tier}>
            <div className="flex items-baseline justify-between gap-4 pb-1">
              <h3 className="font-serif text-base font-medium">
                {label}
                <span className="ml-2 font-sans text-xs font-normal text-muted-foreground">
                  {isOpen ? description : <>Opens at <span className="font-mono tabular-nums">{threshold}</span> entries</>}
                </span>
              </h3>
              <span className="font-mono text-sm tabular-nums text-muted-foreground" aria-label={`${progress.completed} of ${progress.total} done`}>
                {progress.completed}/{progress.total}
              </span>
            </div>
            <ul className="border-b border-border">
              {SOUL_MAPPING_TOPICS[tier].map((topicId) => {
                const meta = TOPICS[topicId]
                const done = isTopicCompleted(topicId)
                const status = done ? "Done" : isOpen ? "Write" : "Not open yet"
                return (
                  <li key={topicId} className="border-t border-border">
                    {isOpen ? (
                      <button
                        type="button"
                        onClick={() => open(topicId)}
                        className="flex min-h-11 w-full items-center justify-between gap-4 py-2 text-left text-sm transition-colors hover:text-primary"
                      >
                        <span>{meta.name}</span>
                        <span className={cn("text-xs", done ? "text-primary" : "text-muted-foreground")}>{status}</span>
                      </button>
                    ) : (
                      <div className="flex min-h-11 items-center justify-between gap-4 py-2 text-sm text-muted-foreground">
                        <span>{meta.name}</span>
                        <span className="text-xs">{status}</span>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </div>
  )
}
