import type { Entry } from "../../lib/airtable"
import { describeBloom, petalsFor, type Petal } from "../soul/bloomModel"
import { greeting } from "../today/greeting"
import { flowerCaption, openingLine, privacyLine, safetyLines, streakStatus } from "./welcomeWords"

/** What the page knows about the person when it is empty. */
export interface WelcomeFacts {
  now: Date
  signedIn: boolean
  name: string | undefined
  /** The journal has not arrived yet: nothing is claimed about it and no flower is drawn. */
  loading: boolean
  hasEntries: boolean
  streak: number
  loggedToday: boolean
  /** This week's entries, for the flower. */
  week: readonly Entry[]
  /** A prompt the person chose. It leads the page, so the hello and the opening question step back. */
  prompt: string | null
}

export interface WelcomeContent {
  hello: string | null
  /** Empty while the journal is loading. */
  streak: string
  question: string | null
  safety: string[]
  privacy: string
  flower: { petals: Petal[]; label: string; caption: string } | null
}

/** Everything the empty page says and draws, from what is known about the person right now. */
export function welcomeContent(facts: WelcomeFacts): WelcomeContent {
  const { now, loading, prompt } = facts
  // Until the journal arrives, speak as to someone who has written before: it claims the least.
  const hasEntries = loading || facts.hasEntries
  const petals = petalsFor(facts.week, "entry")
  const caption = flowerCaption(petals.length, hasEntries)
  return {
    hello: prompt ? null : `${greeting(now)}${facts.name ? `, ${facts.name}` : ""}`,
    streak: loading ? "" : streakStatus(facts.streak, facts.loggedToday, hasEntries),
    question: prompt ? null : openingLine({ now, wroteToday: !loading && facts.loggedToday, hasEntries }),
    safety: safetyLines(hasEntries),
    privacy: privacyLine(facts.signedIn),
    flower: loading ? null : { petals, caption, label: `${describeBloom(petals, "entry")} A dashed outline shows where the next petal will open.` },
  }
}
