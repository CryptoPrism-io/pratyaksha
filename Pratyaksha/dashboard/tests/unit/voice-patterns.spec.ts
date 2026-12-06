import { test, expect } from "@playwright/test"
import { dayPicture, daysWrittenLine, periodReading, scoreFindings, type ReadingEntry } from "../../src/components/patterns/reading"
import { chartReading } from "../../src/components/desktop/patterns/readings"
import type { PeriodRef } from "../../src/components/today/periodSentences"

/** Thursday 3 December 2026; its week runs Monday 30 November to Sunday 6 December. */
const NOW = new Date(2026, 11, 3, 12)
const THIS_WEEK: PeriodRef = { kind: "week", offset: 0 }
const LAST_WEEK: PeriodRef = { kind: "week", offset: -1 }

interface Opts {
  mode?: string
  sentiment?: string
  energy?: string
  shape?: string
  tension?: string
  themes?: string[]
}

let n = 0
const entry = (date: string, o: Opts = {}): ReadingEntry => ({
  date,
  timestamp: `${date}T10:00:${String(n++ % 60).padStart(2, "0")}Z`,
  inferredMode: o.mode ?? "Calm",
  sentimentAI: o.sentiment ?? "Positive",
  inferredEnergy: o.energy ?? "",
  energyShape: o.shape ?? "",
  contradiction: o.tension ?? "",
  themeTagsAI: o.themes ?? [],
  nextAction: "",
})

/** Six entries on three of this week's four days so far, and four last week. */
const week = () => [
  entry("2026-11-30", { mode: "Calm", energy: "Low", shape: "Heavy", tension: "Growth vs. Comfort" }),
  entry("2026-11-30", { mode: "Anxious", sentiment: "Negative", energy: "Drained", shape: "Collapsing", tension: "Growth vs. Comfort" }),
  entry("2026-12-01", { mode: "Calm", energy: "High", shape: "Rising", themes: ["work"] }),
  entry("2026-12-01", { mode: "Hopeful", energy: "Elevated", shape: "Rising", themes: ["work"] }),
  entry("2026-12-03", { mode: "Calm", energy: "Moderate", shape: "Centered" }),
  entry("2026-12-03", { mode: "Hopeful", sentiment: "Neutral", energy: "Moderate", shape: "Centered" }),
  entry("2026-11-24", {}),
  entry("2026-11-25", { sentiment: "Negative", mode: "Anxious" }),
  entry("2026-11-26", {}),
  entry("2026-11-27", {}),
]

test.describe("the reading of a period", () => {
  test("leads with the one-line summary and adds what it does not say", () => {
    const reading = periodReading(week(), THIS_WEEK, NOW)
    expect(reading.state).toBe("full")
    expect(reading.lead).toMatch(/^So far this week you wrote 6 entries and felt mostly Calm\./)
    expect(reading.more).toEqual([
      "Hopeful and Anxious were there too, and 1 entry felt hard.",
      "Your energy was highest on Tuesday and lowest on Monday.",
      'The tension you named most was "Growth vs. Comfort", in 2 entries.',
    ])
  })

  test("is never longer than five sentences and never says bad or negative", () => {
    for (const ref of [THIS_WEEK, LAST_WEEK, { kind: "month", offset: 0 }, { kind: "all" }] as PeriodRef[]) {
      const reading = periodReading(week(), ref, NOW)
      const text = [reading.lead, ...reading.more].join(" ")
      expect(reading.more.length).toBeLessThanOrEqual(3)
      expect(text).not.toMatch(/negative|\bbad\b|!|should|try to|NaN|undefined/i)
    }
  })

  test("a part with nothing to count says nothing", () => {
    const plain = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03"].map((d) => entry(d))
    const reading = periodReading(plain, THIS_WEEK, NOW)
    // One mood, nothing hard, no energy, no tension or theme: only the days are left to say.
    expect(reading.more).toEqual(["You wrote on each of the 4 days so far."])
  })

  test("energy is counted when no single day leads", () => {
    const month = [
      entry("2026-12-01", { energy: "High" }),
      entry("2026-12-02", { energy: "Low" }),
      entry("2026-12-03", { energy: "High" }),
    ]
    expect(periodReading(month, { kind: "month", offset: 0 }, NOW).more).toContain("Your energy ran high in 2 entries and low in 1.")
    const middle = month.map((e) => ({ ...e, inferredEnergy: "Moderate" }))
    expect(periodReading(middle, { kind: "month", offset: 0 }, NOW).more).toContain("Your energy stayed in the middle, neither high nor low.")
  })

  test("a finished period is set against the one before; a running one only when it is ahead", () => {
    const all = [...week(), entry("2026-11-17"), entry("2026-11-18")]
    expect(periodReading(all.filter((e) => !e.inferredEnergy), LAST_WEEK, NOW).more).toContain("That is 2 more than in the week of Nov 16.")
    const behind = [entry("2026-11-30"), entry("2026-12-01"), entry("2026-12-02"), ...week().slice(6)]
    expect(periodReading(behind, THIS_WEEK, NOW).more.join(" ")).not.toMatch(/more than|fewer/)
  })

  test("one or two entries get a short reading that claims no pattern", () => {
    const one = periodReading([entry("2026-12-02")], THIS_WEEK, NOW)
    expect(one.state).toBe("sparse")
    expect(one.more).toEqual(["One entry is a beginning. A few more and this page can show how your days differ."])
    const two = periodReading([entry("2026-12-02"), entry("2026-12-03", { sentiment: "Negative" })], THIS_WEEK, NOW)
    expect(two.state).toBe("sparse")
    expect(two.more).toEqual(["Two entries are too few to call anything a pattern. A few more and this page will have more to say."])
  })

  test("an empty period says what will appear, and a past one that it stays a bud", () => {
    const now = periodReading([], THIS_WEEK, NOW)
    expect(now).toEqual({
      state: "empty",
      lead: "No entries this week yet.",
      more: ["When you write, a flower opens here, one petal for each entry, with a few lines on how the week felt."],
    })
    expect(periodReading([], LAST_WEEK, NOW).more).toEqual(["A week with nothing written stays a bud."])
    expect(periodReading([], { kind: "all" }, NOW).more[0]).toContain("how your days felt")
  })
})

test.describe("the meaning beside each score", () => {
  test("days written, counted up to today for a running period", () => {
    expect(daysWrittenLine(week().slice(0, 6), THIS_WEEK, NOW)).toBe("You wrote on 3 of 4 days so far.")
    expect(daysWrittenLine(week().slice(6), LAST_WEEK, NOW)).toBe("You wrote on 4 of 7 days.")
    expect(daysWrittenLine(week(), { kind: "all" }, NOW)).toBe("You wrote on 7 of the 10 days since your first entry.")
    expect(daysWrittenLine(week(), { kind: "day", offset: 0 }, NOW)).toBeNull()
  })

  test("mood says which way it moved only when the halves differ", () => {
    const rising = [
      entry("2026-11-30", { sentiment: "Negative" }),
      entry("2026-11-30", { sentiment: "Negative" }),
      entry("2026-12-02"),
      entry("2026-12-03"),
    ]
    expect(scoreFindings(rising, THIS_WEEK, NOW).mood).toBe("Your mood rose through the week so far.")
    expect(scoreFindings([...rising].reverse().map((e, i) => ({ ...e, timestamp: `2026-12-0${i + 1}` })), LAST_WEEK, NOW).mood).toBe("Your mood dipped through the week.")
    expect(scoreFindings(rising.slice(2).concat(rising.slice(2)), { kind: "all" }, NOW).mood).toBe("Your mood held steady over time.")
    expect(scoreFindings(rising.slice(1), THIS_WEEK, NOW).mood).toBe("2 of 3 entries felt positive.")
    expect(scoreFindings(rising.slice(0, 1), THIS_WEEK, NOW).mood).toBe("Your one entry felt hard.")
  })

  test("energy and consistency carry their counts, and nothing is said without data", () => {
    const found = scoreFindings(week().slice(0, 6), THIS_WEEK, NOW)
    expect(found.energy).toBe("4 of 6 entries had growing or steady energy.")
    expect(found.consistency).toBe("You wrote on 3 of 4 days so far.")
    expect(scoreFindings([entry("2026-12-03")], THIS_WEEK, NOW).energy).toBeNull()
    expect(scoreFindings([], THIS_WEEK, NOW)).toEqual({ mood: null, energy: null, consistency: null })
  })

  test("the mood chart names hard entries as hard", () => {
    const reading = chartReading("mood", { inPeriod: week().slice(0, 6) as never, all: [], vision: null, now: NOW })
    expect(reading).toBe("4 of 6 entries felt positive and 1 felt hard.")
  })
})

test.describe("the period day by day", () => {
  test("a week is seven days, each with its entries' tones in the order written", () => {
    const picture = dayPicture(week().slice(0, 6), THIS_WEEK, NOW)!
    expect(picture.unit).toBe("day")
    expect(picture.columns.map((c) => c.tick)).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"])
    expect(picture.columns.map((c) => c.tones.length)).toEqual([2, 2, 0, 2, 0, 0, 0])
    expect(picture.columns[0].tones).toEqual(["positive", "negative"])
    expect(picture.columns.map((c) => c.future)).toEqual([false, false, false, false, true, true, true])
    expect(picture.most).toBe(2)
    expect(picture.label).toBe("Monday: 2 entries. Tuesday: 2 entries. Wednesday: no entry. Thursday: 2 entries. Friday: still to come. Saturday: still to come. Sunday: still to come.")
    expect(picture.caption).toBe("Each column is a day. Taller means more entries, and the colour is how they felt.")
  })

  test("a month has a column for every day of it", () => {
    const picture = dayPicture(week(), { kind: "month", offset: -1 }, NOW)!
    expect(picture.columns).toHaveLength(30)
    expect(picture.columns.filter((c) => c.tick).map((c) => c.tick)).toEqual(["1", "8", "15", "22", "29"])
    expect(picture.label).toMatch(/^30 days, 5 with entries\. The most was 2 entries, on Monday, November 30\.$/)
  })

  test("all time is days while they fit, then weeks, capped at the latest 26", () => {
    expect(dayPicture(week(), { kind: "all" }, NOW)!.unit).toBe("day")
    expect(dayPicture(week(), { kind: "all" }, NOW)!.columns).toHaveLength(10)
    const long = Array.from({ length: 60 }, (_, i) => {
      const d = new Date(2026, 11, 3 - i * 7)
      return entry(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`)
    })
    const picture = dayPicture(long, { kind: "all" }, NOW)!
    expect(picture.unit).toBe("week")
    expect(picture.columns).toHaveLength(26)
    expect(picture.caption).toMatch(/^Each column is a week, the last 26 shown\./)
    expect(picture.columns[25].name).toBe("Week of Nov 30")
  })

  test("nothing to draw for a single day or an empty period", () => {
    expect(dayPicture(week(), { kind: "day", offset: 0 }, NOW)).toBeNull()
    expect(dayPicture([], THIS_WEEK, NOW)).toBeNull()
  })
})
