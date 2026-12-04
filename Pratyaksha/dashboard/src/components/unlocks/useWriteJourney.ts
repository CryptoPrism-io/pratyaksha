import { useState } from "react"
import { useAuth } from "../../contexts/AuthContext"
import { useJourney } from "../../hooks/useJourney"
import type { SoulMappingTopicId } from "../../lib/gamificationStorage"
import type { Invitation, SavedEntry } from "../../lib/unlocks/engine"
import type { SaveOutcome } from "../write/saveOutcome"
import { keepAnswer, lastAnswer, type KeptAnswer } from "./lastAnswers"
import { isTopic, topicQuestion } from "./links"

export interface WriteJourney {
  /** The Soul Mapping topic this entry answers, when Write was opened on one. */
  topic: SoulMappingTopicId | null
  /** What was written for that topic last time (preview only). */
  previous: KeptAnswer | null
  /** Take the topic from a link; returns the prompt to show when the link carried none. */
  choose: (id: string | null) => string | null
  forget: () => void
  /** Record a saved entry: count the topic answered, and pick at most one invitation to show. */
  afterSave: (text: string, outcome: SaveOutcome) => Invitation | null
}

function toneOf(sentiment: string | undefined): SavedEntry["tone"] {
  const s = sentiment?.toLowerCase()
  return s === "positive" || s === "negative" || s === "neutral" ? s : undefined
}

export function useWriteJourney(): WriteJourney {
  const journey = useJourney()
  const { user } = useAuth()
  const owner = user?.uid ?? "demo"
  const [topic, setTopic] = useState<SoulMappingTopicId | null>(null)

  return {
    topic,
    previous: journey.preview && topic ? lastAnswer(owner, topic) : null,
    choose: (id) => {
      const next = isTopic(id) ? id : null
      setTopic(next)
      return next ? topicQuestion(next) : null
    },
    forget: () => setTopic(null),
    afterSave: (text, outcome) => {
      if (topic) {
        journey.answerSoul(topic)
        keepAnswer(owner, topic, { text, at: journey.now.toISOString() })
        setTopic(null)
      }
      const analysis = outcome.kind === "analysed" ? outcome.analysis : undefined
      const invite = journey.inviteFor({ text, tags: analysis?.themes, tone: toneOf(analysis?.sentiment) })
      // The state the invitation came from predates this answer; never invite to the topic just answered.
      if (invite?.kind === "soul" && invite.step.kind === "soul" && invite.step.topic === topic) return null
      return invite
    },
  }
}
