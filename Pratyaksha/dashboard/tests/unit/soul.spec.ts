import { test, expect } from "@playwright/test"
import { describeBloom, gardenWeeks, MAX_PETALS, petalsFor, petalUnit, toneMix } from "../../src/components/soul/bloomModel"
import type { Entry } from "../../src/lib/airtable"

const entry = (id: string, date: string, sentiment: string, energy = "Moderate") =>
  ({ id, date, timestamp: `${date}T10:00:00Z`, sentimentAI: sentiment, inferredEnergy: energy }) as unknown as Entry

test.describe("the flower's petals", () => {
  test("a week has one petal per entry, oldest first, coloured by how it felt", () => {
    const petals = petalsFor([entry("b", "2026-12-02", "Negative", "Drained"), entry("a", "2026-12-01", "Positive", "Elevated")], petalUnit("week"))
    expect(petals).toEqual([
      { key: "a", tone: "positive", energy: 1 },
      { key: "b", tone: "negative", energy: 0.15 },
    ])
  })

  test("a month has one petal per day written, in the day's leading tone", () => {
    const petals = petalsFor(
      [entry("a", "2026-12-01", "Positive"), entry("b", "2026-12-01", "Positive"), entry("c", "2026-12-01", "Negative"), entry("d", "2026-12-03", "Negative")],
      petalUnit("month"),
    )
    expect(petals.map((p) => [p.key, p.tone])).toEqual([["2026-12-01", "positive"], ["2026-12-03", "negative"]])
  })

  test("all time has one petal per week, and never more than the cap", () => {
    const many = Array.from({ length: 60 }, (_, i) => entry(`e${i}`, new Date(Date.UTC(2026, 0, 1 + i * 7)).toISOString().slice(0, 10), "Neutral"))
    const petals = petalsFor(many, petalUnit("all"))
    expect(petals).toHaveLength(MAX_PETALS)
    expect(petals[petals.length - 1].key > petals[0].key).toBe(true)
  })

  test("given the entries, a petal stands for the finest unit that fits one flower", () => {
    const daily = (n: number, perDay: number) =>
      Array.from({ length: n * perDay }, (_, i) => entry(`e${i}`, new Date(Date.UTC(2026, 0, 1 + Math.floor(i / perDay))).toISOString().slice(0, 10), "Neutral"))
    expect(petalUnit("all", daily(10, 2))).toBe("entry")
    expect(petalUnit("all", daily(15, 3))).toBe("day")
    expect(petalUnit("all", daily(60, 1))).toBe("week")
    expect(petalUnit("month", daily(20, 3))).toBe("day")
    expect(petalUnit("week", daily(7, 6))).toBe("entry")
  })

  test("no entries is a bud, in words too", () => {
    expect(petalsFor([], "entry")).toEqual([])
    expect(describeBloom([], "entry")).toBe("A closed bud. It opens when you write.")
  })

  test("the description counts each kind of petal", () => {
    const petals = petalsFor([entry("a", "2026-12-01", "Positive"), entry("b", "2026-12-02", "Negative"), entry("c", "2026-12-03", "Positive")], "entry")
    expect(describeBloom(petals, "entry")).toBe("A flower with 3 petals, one for each entry: 2 felt positive, 0 neutral, 1 hard.")
  })
})

test("the wash follows the share of each tone", () => {
  expect(toneMix([entry("a", "2026-12-01", "Positive"), entry("b", "2026-12-02", "Negative"), entry("c", "2026-12-03", "Positive"), entry("d", "2026-12-03", "Neutral")])).toEqual({
    positive: 0.5,
    neutral: 0.25,
    negative: 0.25,
  })
})

test("the garden is the last weeks, oldest first, with buds for empty weeks", () => {
  const now = new Date(2026, 11, 4) // Friday 4 Dec 2026; its week starts Monday 30 Nov
  const weeks = gardenWeeks([entry("a", "2026-12-01", "Positive"), entry("b", "2026-11-17", "Negative")], now, 4)
  expect(weeks.map((w) => [w.offset, w.label, w.petals.length])).toEqual([
    [-3, "3 weeks ago", 0],
    [-2, "2 weeks ago", 1],
    [-1, "Last week", 0],
    [0, "This week", 1],
  ])
})
