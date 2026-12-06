import { test, expect } from "@playwright/test"
import { welcomeContent, type WelcomeFacts } from "../../src/components/write/welcomeContent"
import { flowerCaption, openingLine, privacyLine, safetyLines, streakStatus } from "../../src/components/write/welcomeWords"
import type { Entry } from "../../src/lib/airtable"

const at = (hour: number) => new Date(2026, 11, 5, hour, 30)
const entry = (id: string, sentiment: string) =>
  ({ id, date: "2026-12-03", timestamp: "2026-12-03T10:00:00Z", sentimentAI: sentiment, inferredEnergy: "Moderate" }) as unknown as Entry

test.describe("the opening question", () => {
  test("follows the time of day for someone who has not written today", () => {
    const line = (hour: number) => openingLine({ now: at(hour), wroteToday: false, hasEntries: true })
    expect(line(2)).toBe("What is still with you tonight?")
    expect(line(5)).toBe("What are you carrying into today?")
    expect(line(11)).toBe("What are you carrying into today?")
    expect(line(12)).toBe("How is today sitting with you?")
    expect(line(17)).toBe("How is today sitting with you?")
    expect(line(18)).toBe("What stayed with you today?")
    expect(line(23)).toBe("What stayed with you today?")
  })

  test("asks for anything else once they have written today, whatever the hour", () => {
    for (const hour of [2, 8, 14, 21]) {
      expect(openingLine({ now: at(hour), wroteToday: true, hasEntries: true })).toBe("Anything else still with you?")
    }
  })

  test("welcomes a first entry when the journal is empty", () => {
    expect(openingLine({ now: at(8), wroteToday: false, hasEntries: false })).toBe("Where would you like to begin?")
  })
})

test.describe("the quiet lines under it", () => {
  test("every line is short, plain and without an exclamation mark", () => {
    const all = [
      ...safetyLines(true),
      ...safetyLines(false),
      privacyLine(true),
      privacyLine(false),
      flowerCaption(0, false),
      flowerCaption(0, true),
      flowerCaption(1, true),
      flowerCaption(7, true),
      ...[2, 8, 14, 21].map((h) => openingLine({ now: at(h), wroteToday: false, hasEntries: true })),
    ]
    for (const line of all) {
      expect(line).not.toContain("!")
      for (const sentence of line.split(/(?<=[.?])\s/)) expect(sentence.length, sentence).toBeLessThanOrEqual(68)
    }
    expect(safetyLines(true)).toEqual(["There is no right way to do this.", "Start anywhere.", "A few words are enough."])
    expect(safetyLines(false)[0]).toBe("This is your first page.")
  })

  test("the privacy line says only what is true", () => {
    expect(privacyLine(true)).toBe("Your journal is private to your account. An AI reads each entry to reflect it back to you.")
    expect(privacyLine(false)).toBe("This is a demo journal. Saving asks you to sign in.")
    for (const line of [privacyLine(true), privacyLine(false)]) {
      expect(line).not.toMatch(/encrypt|nobody|no one|never|only you/i)
    }
  })

  test("the flower's caption counts the week's petals and explains the dashed outline", () => {
    expect(flowerCaption(0, false)).toBe("A closed bud. It opens with your first entry.")
    expect(flowerCaption(0, true)).toBe("This week's flower is still a bud. The dashed outline is where your next entry opens.")
    expect(flowerCaption(1, true)).toBe("This week's flower: 1 petal, for the entry you wrote. The dashed outline is where the next one opens.")
    expect(flowerCaption(3, true)).toBe("This week's flower: 3 petals, one for each entry. The dashed outline is where the next one opens.")
  })

  test("the streak line keeps its wording", () => {
    expect(streakStatus(0, false, false)).toBe("Your first entry starts here.")
    expect(streakStatus(15, true, true)).toBe("Day 15 of your streak. You've written today.")
    expect(streakStatus(1, true, true)).toBe("You've written today.")
    expect(streakStatus(4, false, true)).toBe("4 day streak. Write today to make it 5.")
    expect(streakStatus(0, false, true)).toBe("Write today to start a streak.")
  })
})

test.describe("what the empty page says, put together", () => {
  const facts: WelcomeFacts = {
    now: at(8),
    signedIn: true,
    name: "Eli",
    loading: false,
    hasEntries: true,
    streak: 3,
    loggedToday: false,
    week: [entry("a", "Positive"), entry("b", "Negative")],
    prompt: null,
  }

  test("a hello, the question, and a flower with one petal per entry this week", () => {
    const content = welcomeContent(facts)
    expect(content.hello).toBe("Good morning, Eli")
    expect(content.question).toBe("What are you carrying into today?")
    expect(content.streak).toBe("3 day streak. Write today to make it 4.")
    expect(content.flower?.petals.map((p) => p.tone)).toEqual(["positive", "negative"])
    expect(content.flower?.label).toBe(
      "A flower with 2 petals, one for each entry: 1 felt positive, 0 neutral, 1 hard. A dashed outline shows where the next petal will open.",
    )
  })

  test("a chosen prompt leads the page: no hello and no question of ours", () => {
    const content = welcomeContent({ ...facts, prompt: "What went well today?" })
    expect(content.hello).toBeNull()
    expect(content.question).toBeNull()
    expect(content.safety).toHaveLength(3)
  })

  test("while the journal is loading nothing is claimed about it and no flower is drawn", () => {
    const content = welcomeContent({ ...facts, loading: true, hasEntries: false, week: [] })
    expect(content.flower).toBeNull()
    expect(content.streak).toBe("")
    expect(content.question).toBe("What are you carrying into today?")
    expect(content.safety[0]).toBe("There is no right way to do this.")
  })

  test("with no entries at all it is a closed bud and a first-entry welcome", () => {
    const content = welcomeContent({ ...facts, hasEntries: false, streak: 0, week: [], name: undefined })
    expect(content.hello).toBe("Good morning")
    expect(content.question).toBe("Where would you like to begin?")
    expect(content.flower?.petals).toEqual([])
    expect(content.flower?.caption).toBe("A closed bud. It opens with your first entry.")
  })
})
