import { TOPICS } from "../gamification/SoulMappingProgress"
import { ALL_SOUL_MAPPING_TOPICS, type SoulMappingTopicId } from "../../lib/gamificationStorage"
import type { StepState } from "../../lib/unlocks/engine"

export const BLUEPRINT_LINK = "/profile#life-blueprint"

export function isTopic(id: string | null): id is SoulMappingTopicId {
  return !!id && (ALL_SOUL_MAPPING_TOPICS as readonly string[]).includes(id)
}

export function topicQuestion(topic: SoulMappingTopicId): string {
  return TOPICS[topic].prompt
}

/** Write, opened on a Soul Mapping topic with its question as the prompt. */
export function topicLink(topic: SoulMappingTopicId): string {
  return `/write?topic=${topic}&prompt=${encodeURIComponent(topicQuestion(topic))}`
}

export function stepLink(step: StepState): string {
  return step.kind === "soul" ? topicLink(step.topic) : BLUEPRINT_LINK
}

/** "3 Dec", for lists. */
export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" })
}

/** "3 September", or "3 September 2025" when it was another year. */
export function longDate(iso: string, now: Date): string {
  const d = new Date(iso)
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: d.getFullYear() === now.getFullYear() ? undefined : "numeric",
  })
}
