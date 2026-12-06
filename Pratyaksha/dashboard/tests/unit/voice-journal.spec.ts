import { test, expect } from "@playwright/test"
import {
  daySummary,
  describeRibbon,
  emptyMessage,
  excerptOf,
  openingSentences,
  ribbonCaption,
  ribbonDays,
  rowWords,
} from "../../src/components/journal/voice"
import { NO_FILTERS } from "../../src/components/journal/model"
import type { Entry } from "../../src/lib/airtable"

const NOW = new Date(2026, 11, 5, 12)
const day = (back: number) => {
  const d = new Date(2026, 11, 5 - back)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}
let n = 0
const entry = (back: number, sentiment: string, more: Partial<Entry> & { processingStatus?: string } = {}) =>
  ({ id: `e${n++}`, date: day(back), timestamp: `${day(back)}T10:00:00`, sentimentAI: sentiment, text: "Some words.", snapshot: "A title", ...more }) as unknown as Entry

test.describe("the excerpt that leads a row", () => {
  test("a short entry is shown whole", () => {
    expect(excerptOf("Tired.")).toBe("Tired.")
  })

  test("whole sentences are kept while they fit", () => {
    const text = "Bowser sent another threatening letter today. Says Peach will never be rescued. I know it is psychological warfare but some nights the doubt creeps in."
    expect(excerptOf(text)).toBe("Bowser sent another threatening letter today. Says Peach will never be rescued.")
  })

  test("one long sentence is cut at a word, with an ellipsis, inside the limit", () => {
    const text = "I woke before the alarm and lay there listening to the rain and thinking about every single thing I had said to her the night before and wishing"
    const out = excerptOf(text)
    expect(out.endsWith("…")).toBe(true)
    expect(out.length).toBeLessThanOrEqual(111)
    expect(text.startsWith(out.slice(0, -1))).toBe(true)
    expect(text[out.length - 1]).toBe(" ")
  })

  test("a word longer than the limit is still cut", () => {
    expect(excerptOf("x".repeat(300)).length).toBe(111)
  })

  test("line breaks become spaces; no words gives nothing", () => {
    expect(excerptOf("One.\n\nTwo.")).toBe("One. Two.")
    expect(excerptOf("   ")).toBe("")
    expect(excerptOf(undefined)).toBe("")
  })

  test("the app's title is dropped when it would repeat the person's words", () => {
    expect(rowWords(entry(0, "Positive", { text: "Ok day.", snapshot: "Ok day." }))).toEqual({ excerpt: "Ok day.", title: "" })
    expect(rowWords(entry(0, "", { text: "still waiting", snapshot: "", processingStatus: "pending" }))).toEqual({ excerpt: "still waiting", title: "" })
    expect(rowWords(entry(0, "Positive", { text: "", snapshot: "Only a title" }))).toEqual({ excerpt: "", title: "Only a title" })
  })
})

test.describe("a few words beside a day", () => {
  test("nothing for a single entry", () => {
    expect(daySummary([entry(0, "Positive")])).toBe("")
  })
  test("all, both, mostly and mixed", () => {
    expect(daySummary([entry(0, "Positive"), entry(0, "Positive")])).toBe("2 entries, both light")
    expect(daySummary([entry(0, "Negative"), entry(0, "Negative"), entry(0, "Negative")])).toBe("3 entries, all hard")
    expect(daySummary([entry(0, "Neutral"), entry(0, "Neutral"), entry(0, "Negative")])).toBe("3 entries, mostly steady")
    expect(daySummary([entry(0, "Positive"), entry(0, "Negative")])).toBe("2 entries, mixed")
  })
  test("entries still waiting are counted but say nothing about the feeling", () => {
    expect(daySummary([entry(0, "Positive"), entry(0, "", { processingStatus: "pending" })])).toBe("2 entries")
  })
})

test.describe("the ribbon of recent days", () => {
  const entries = [entry(0, "Negative"), entry(0, "Negative"), entry(0, "Positive"), entry(2, "Positive"), entry(3, "", { processingStatus: "failed" }), entry(45, "Positive")]
  const days = ribbonDays(entries, NOW)

  test("thirty days, oldest first, ending today", () => {
    expect(days).toHaveLength(30)
    expect(days[29]).toEqual({ key: day(0), count: 3, tone: "negative" })
    expect(days[27]).toEqual({ key: day(2), count: 1, tone: "positive" })
    expect(days[0].key).toBe(day(29))
  })
  test("a day with nothing is empty; a day only waiting for analysis has no tone", () => {
    expect(days[28]).toEqual({ key: day(1), count: 0, tone: null })
    expect(days[26]).toEqual({ key: day(3), count: 1, tone: null })
  })
  test("its label and caption say what it shows", () => {
    expect(describeRibbon(days)).toBe("The last 30 days, oldest first: you wrote on 3. 1 felt light, 0 steady, 1 hard. 1 day not read yet. 27 days empty.")
    expect(describeRibbon(ribbonDays([], NOW))).toBe("The last 30 days: nothing written.")
    expect(ribbonCaption(days)).toBe("Last 30 days. Each petal is a day, tinted by how it felt.")
  })
})

test.describe("the opening sentences", () => {
  test("an empty journal says nothing here", () => {
    expect(openingSentences([], NOW)).toEqual([])
  })
  test("one entry", () => {
    expect(openingSentences([entry(0, "Negative")], NOW)).toEqual(["You wrote your first entry today.", "It felt hard."])
    expect(openingSentences([entry(1, "", { processingStatus: "pending" })], NOW)).toEqual(["You wrote your first entry yesterday."])
  })
  test("a journal started today", () => {
    expect(openingSentences([entry(0, "Positive"), entry(0, "Positive")], NOW)).toEqual(["You started this journal today, with 2 entries.", "That day felt light."])
  })
  test("a young journal counts its days and says how they felt", () => {
    const entries = [entry(0, "Positive"), entry(1, "Positive"), entry(1, "Positive"), entry(3, "Negative")]
    expect(openingSentences(entries, NOW)).toEqual(["You started this journal 3 days ago: 4 entries on 3 days.", "Of those days, most felt light, 1 hard."])
  })
  test("an older journal speaks of the last thirty days only", () => {
    const entries = [entry(0, "Positive"), entry(2, "Neutral"), entry(4, "Negative"), entry(50, "Negative"), entry(51, "Negative")]
    expect(openingSentences(entries, NOW)).toEqual([
      "You have been writing here for 7 weeks: 5 entries on 5 days.",
      "You wrote on 3 of the last 30 days: 1 felt light, 1 steady, 1 hard.",
    ])
  })
  test("a journal gone quiet says so without judgement", () => {
    expect(openingSentences([entry(90, "Positive"), entry(91, "Positive")], NOW)).toEqual([
      "You have been writing here for 3 months: 2 entries on 2 days.",
      "Nothing in the last 30 days.",
    ])
  })
  test("a demo journal is spoken of by its owner's name, never as you", () => {
    const out = openingSentences([entry(0, "Positive"), entry(40, "Positive")], NOW, { demoName: "Mario" })
    expect(out).toEqual(["Mario has been writing here for 5 weeks: 2 entries on 2 days.", "Mario wrote on 1 of the last 30 days: it felt light."])
  })
  test("never an exclamation mark, and never the word bad or negative", () => {
    const all = [
      ...openingSentences([entry(0, "Negative"), entry(1, "Negative"), entry(60, "Negative")], NOW),
      daySummary([entry(0, "Negative"), entry(0, "Negative")]),
    ].join(" ")
    expect(all).not.toMatch(/!|bad|negative/i)
  })
})

test.describe("empty states", () => {
  test("an empty journal welcomes and offers the first entry", () => {
    const m = emptyMessage(0, NO_FILTERS)
    expect(m.title).toBe("Your journal begins with one entry")
    expect(m.action).toBe("write-first")
  })
  test("an empty demo journal offers sign in", () => {
    expect(emptyMessage(0, NO_FILTERS, { demoName: "Mario" }).action).toBe("sign-in")
  })
  test("a search with no hit names the words searched and says the entries are safe", () => {
    const m = emptyMessage(12, { ...NO_FILTERS, search: " mountains " })
    expect(m).toEqual({ title: "No entries match", body: "Nothing here mentions “mountains”. Your 12 entries are still here.", action: "clear" })
  })
  test("starred and this week have their own words; other filters the plain one", () => {
    expect(emptyMessage(1, { ...NO_FILTERS, preset: "starred" }).title).toBe("No starred entries yet")
    expect(emptyMessage(1, { ...NO_FILTERS, preset: "starred" }).body).toContain("Your 1 entry is still here.")
    expect(emptyMessage(3, { ...NO_FILTERS, preset: "week" }).title).toBe("Nothing written this week yet")
    expect(emptyMessage(3, { ...NO_FILTERS, preset: "week", type: "Work" }).title).toBe("No entries match")
    expect(emptyMessage(3, { ...NO_FILTERS, mode: "Anxious" }).title).toBe("No entries match")
  })
  test("a day with nothing offers to write", () => {
    const m = emptyMessage(3, { ...NO_FILTERS, day: day(0) }, {}, NOW)
    expect(m.title).toBe("Nothing written today")
    expect(m.action).toBe("write")
  })
})
