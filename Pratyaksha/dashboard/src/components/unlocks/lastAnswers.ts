/**
 * The words of the last answer to each Soul Mapping topic, kept on this device so a topic that comes
 * back can show what was written last time. The journey record only keeps the dates.
 */
import type { SoulMappingTopicId } from "../../lib/gamificationStorage"

export interface KeptAnswer {
  text: string
  at: string
}

type Kept = Partial<Record<SoulMappingTopicId, KeptAnswer>>

const key = (owner: string) => `becoming.journey.answers.v1:${owner}`

function load(owner: string): Kept {
  try {
    return JSON.parse(localStorage.getItem(key(owner)) ?? "{}") as Kept
  } catch {
    return {}
  }
}

export function lastAnswer(owner: string, topic: SoulMappingTopicId): KeptAnswer | null {
  return load(owner)[topic] ?? null
}

export function keepAnswer(owner: string, topic: SoulMappingTopicId, answer: KeptAnswer) {
  try {
    localStorage.setItem(key(owner), JSON.stringify({ ...load(owner), [topic]: answer }))
  } catch {
    // Storage blocked: the answer is still in the journal.
  }
}
