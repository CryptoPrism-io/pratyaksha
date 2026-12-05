/**
 * The unlock journey: what opens at which amount of karma earned, as plain data. A daily writer has
 * everything open in about 30 days; answered pieces come back about every 30 days.
 * Plan: ~/becoming-gamification/index.html. Nothing is locked yet; the app only shows this in preview.
 */
import type { SoulMappingTopicId } from "../gamificationStorage"

export type SoulTier = "surface" | "deep" | "core"
export type BlueprintAreaId = "career" | "health" | "relationships" | "finance" | "growth" | "lifestyle"

export type LadderStep =
  | { id: string; kind: "soul"; topic: SoulMappingTopicId; tier: SoulTier; at: number; label: string }
  | { id: string; kind: "blueprint"; area: BlueprintAreaId | "horizons"; part: "vision" | "full"; at: number; label: string }

/** Karma earned (not held) at which each piece opens, in the order people meet them. */
export const LADDER: readonly LadderStep[] = [
  { id: "soul:interests", kind: "soul", topic: "interests", tier: "surface", at: 0, label: "Passions and hobbies" },
  { id: "bp:career:vision", kind: "blueprint", area: "career", part: "vision", at: 0, label: "Career and purpose: your vision" },
  { id: "soul:joys", kind: "soul", topic: "joys", tier: "surface", at: 60, label: "Peak joys" },
  { id: "soul:friendships", kind: "soul", topic: "friendships", tier: "surface", at: 100, label: "Friendships" },
  { id: "soul:childhood", kind: "soul", topic: "childhood", tier: "surface", at: 140, label: "Childhood memories" },
  { id: "bp:career:full", kind: "blueprint", area: "career", part: "full", at: 140, label: "Career and purpose: what to avoid and 6-month goals" },
  { id: "bp:health", kind: "blueprint", area: "health", part: "full", at: 190, label: "Health and energy" },
  { id: "soul:career", kind: "soul", topic: "career", tier: "deep", at: 250, label: "Work and purpose" },
  { id: "soul:body", kind: "soul", topic: "body", tier: "deep", at: 300, label: "Body and health" },
  { id: "soul:siblings", kind: "soul", topic: "siblings", tier: "deep", at: 360, label: "Siblings and family" },
  { id: "bp:relationships", kind: "blueprint", area: "relationships", part: "full", at: 410, label: "Relationships" },
  { id: "soul:love", kind: "soul", topic: "love", tier: "deep", at: 470, label: "Love and romance" },
  { id: "soul:turning-points", kind: "soul", topic: "turning-points", tier: "deep", at: 520, label: "Turning points" },
  { id: "soul:parents", kind: "soul", topic: "parents", tier: "deep", at: 580, label: "Parental bond" },
  { id: "bp:finance", kind: "blueprint", area: "finance", part: "full", at: 630, label: "Financial" },
  { id: "soul:beliefs", kind: "soul", topic: "beliefs", tier: "core", at: 720, label: "Beliefs and spirituality" },
  { id: "soul:identity", kind: "soul", topic: "identity", tier: "core", at: 800, label: "Core identity" },
  { id: "soul:regrets", kind: "soul", topic: "regrets", tier: "core", at: 880, label: "Regrets and what-ifs" },
  { id: "bp:growth", kind: "blueprint", area: "growth", part: "full", at: 940, label: "Personal growth" },
  { id: "soul:fears", kind: "soul", topic: "fears", tier: "core", at: 960, label: "Deepest fears" },
  { id: "soul:wounds", kind: "soul", topic: "wounds", tier: "core", at: 1040, label: "Emotional wounds" },
  { id: "bp:lifestyle", kind: "blueprint", area: "lifestyle", part: "full", at: 1100, label: "Lifestyle and freedom" },
  { id: "soul:shadow", kind: "soul", topic: "shadow", tier: "core", at: 1130, label: "Shadow self" },
  { id: "soul:mortality", kind: "soul", topic: "mortality", tier: "core", at: 1210, label: "Death and legacy" },
  { id: "bp:horizons", kind: "blueprint", area: "horizons", part: "full", at: 1260, label: "5- and 10-year horizons and open questions" },
]

export type ChatModeId = "rama" | "krishna" | "shiva"

/** Chat is always open; deeper voices need karma earned and Soul Mapping answers. */
export const MODE_RULES: Record<ChatModeId, { karma: number; answered?: { tier: SoulTier; count: number } }> = {
  rama: { karma: 0 },
  krishna: { karma: 280, answered: { tier: "surface", count: 4 } },
  shiva: { karma: 770, answered: { tier: "deep", count: 4 } },
}

/** Karma for things that count toward unlocks. Gifts and welcome bonuses never count. */
export const EARN = { entry: 10, writingDay: 10, soulAnswer: 25, blueprintArea: 25, onboarding: 50 } as const

export const RECUR = {
  /** A topic comes back this long after its last answer. */
  seasonalDays: 30,
  /** Never sooner than this, even when the journal touches the topic. */
  minDays: 14,
  /** A Blueprint area comes up for review this long after it was last reviewed. */
  blueprintReviewDays: 30,
} as const

/** Words that, in an entry, mean it touches a topic. Lower case; whole words or phrases. */
export const TOPIC_WORDS: Record<SoulMappingTopicId, readonly string[]> = {
  interests: ["hobby", "hobbies", "music", "painting", "paint", "guitar", "game", "games", "reading", "craft"],
  joys: ["joy", "joyful", "happiest", "delighted", "thrilled", "best day"],
  friendships: ["friend", "friends", "friendship", "buddy", "mate"],
  childhood: ["childhood", "as a kid", "when i was little", "grew up", "growing up"],
  career: ["work", "job", "career", "boss", "office", "promotion", "purpose", "colleague"],
  body: ["health", "body", "sleep", "gym", "exercise", "workout", "sick", "pain"],
  siblings: ["brother", "sister", "sibling", "siblings"],
  love: ["love", "partner", "girlfriend", "boyfriend", "wife", "husband", "romance", "date"],
  "turning-points": ["turning point", "decision", "quit", "moved", "new chapter", "changed everything"],
  parents: ["mom", "dad", "mother", "father", "parents", "parent"],
  beliefs: ["god", "faith", "believe", "belief", "spiritual", "meaning of"],
  identity: ["who i am", "identity", "true self", "myself"],
  regrets: ["regret", "should have", "wish i had", "what if"],
  fears: ["afraid", "fear", "scared", "terrified", "dread"],
  wounds: ["hurt", "betrayed", "trauma", "heartbroken", "wound"],
  shadow: ["jealous", "envy", "resent", "rage", "petty"],
  mortality: ["death", "die", "dying", "legacy", "funeral", "mortality"],
}
