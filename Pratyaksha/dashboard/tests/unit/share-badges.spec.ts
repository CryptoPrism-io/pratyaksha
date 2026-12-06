import { test, expect } from "@playwright/test"
import { BADGES, bestStreak, earnedBadges, nextBadge, type BadgeInput } from "../../src/lib/share/badges"
import { freshBadges } from "../../src/lib/share/badgeNews"
import type { Entry } from "../../src/lib/airtable"

const day = (start: string, offset: number) => {
  const [y, m, d] = start.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10)
}
const entry = (date: string, i = 0) => ({ id: `${date}-${i}`, date }) as unknown as Entry
/** One entry a day for `length` days from `start`. */
const run = (start: string, length: number) => Array.from({ length }, (_, i) => entry(day(start, i)))
const input = (entries: Entry[], over: Partial<BadgeInput> = {}): BadgeInput => ({
  entries,
  bestStreak: bestStreak(entries),
  stage: "egg",
  shared: false,
  invited: false,
  ...over,
})
const ids = (i: BadgeInput) => earnedBadges(i).map((b) => b.id)
const on = (i: BadgeInput, id: string) => earnedBadges(i).find((b) => b.id === id)?.earnedOn

test.describe("badges earned", () => {
  test("nothing written earns nothing", () => {
    expect(earnedBadges(input([]))).toEqual([])
  })

  test("the first entry earns First page, dated the day it was written", () => {
    const i = input([entry("2026-03-09"), entry("2026-03-02")])
    expect(earnedBadges(i)).toEqual([{ id: "first-entry", earnedOn: "2026-03-02" }])
  })

  test("six days in a row is not seven; seven is, dated the seventh day", () => {
    expect(ids(input(run("2026-06-01", 6)))).not.toContain("streak-7")
    const seven = input(run("2026-06-01", 7))
    expect(ids(seven)).toContain("streak-7")
    expect(on(seven, "streak-7")).toBe("2026-06-07")
  })

  test("a streak counts the best run, not only the current one, and two entries on a day count once", () => {
    const entries = [...run("2026-01-01", 14), entry("2026-01-03", 1), entry("2026-05-01"), entry("2026-05-02")]
    const i = input(entries)
    expect(bestStreak(entries)).toBe(14)
    expect(ids(i)).toEqual(expect.arrayContaining(["streak-7", "streak-14"]))
    expect(ids(i)).not.toContain("streak-30")
    expect(on(i, "streak-14")).toBe("2026-01-14")
  })

  test("a run across a month and a year end is unbroken; thirty days earns all three streaks", () => {
    const i = input(run("2025-12-10", 30))
    expect(ids(i)).toEqual(expect.arrayContaining(["streak-7", "streak-14", "streak-30"]))
    expect(on(i, "streak-30")).toBe("2026-01-08")
  })

  test("a best streak known from elsewhere earns the badge without a date", () => {
    const i = input([entry("2026-06-01")], { bestStreak: 9 })
    expect(earnedBadges(i)).toContainEqual({ id: "streak-7" })
  })

  test("25 and 100 entries, dated by the entry that made the number", () => {
    const spaced = (n: number) => Array.from({ length: n }, (_, k) => entry(day("2026-01-01", k * 2)))
    expect(ids(input(spaced(24)))).not.toContain("entries-25")
    const hundred = input(spaced(100))
    expect(ids(hundred)).toEqual(expect.arrayContaining(["entries-25", "entries-100"]))
    expect(on(hundred, "entries-25")).toBe(day("2026-01-01", 48))
    expect(on(hundred, "entries-100")).toBe(day("2026-01-01", 198))
  })

  test("four weeks running needs an entry in each of four neighbouring Monday weeks", () => {
    // 2026-06-01 is a Monday.
    const three = [entry("2026-06-07"), entry("2026-06-08"), entry("2026-06-21")]
    expect(ids(input(three))).not.toContain("weeks-4")
    const gap = [entry("2026-06-01"), entry("2026-06-08"), entry("2026-06-22"), entry("2026-06-29")]
    expect(ids(input(gap))).not.toContain("weeks-4")
    const four = input([entry("2026-06-07"), entry("2026-06-08"), entry("2026-06-21"), entry("2026-06-24"), entry("2026-06-26")])
    expect(ids(four)).toContain("weeks-4")
    expect(on(four, "weeks-4")).toBe("2026-06-24")
  })

  test("moth stages: each stage keeps the ones before it", () => {
    const some = [entry("2026-06-01")]
    expect(ids(input(some, { stage: "egg" }))).toEqual(["first-entry"])
    expect(ids(input(some, { stage: "caterpillar" }))).toEqual(["first-entry", "stage-deep"])
    expect(ids(input(some, { stage: "cocoon" }))).toEqual(["first-entry", "stage-deep", "stage-core"])
    expect(ids(input(some, { stage: "moth" }))).toEqual(["first-entry", "stage-deep", "stage-core", "stage-whole"])
  })

  test("sharing and inviting earn their badges, and the list keeps the order of BADGES", () => {
    const i = input(run("2026-06-01", 7), { shared: true, invited: true, stage: "moth" })
    const order = Object.keys(BADGES)
    const got = ids(i)
    expect(got).toEqual(expect.arrayContaining(["first-share", "first-invite"]))
    expect(got).toEqual([...got].sort((a, b) => order.indexOf(a) - order.indexOf(b)))
    expect(ids(input([]))).not.toContain("first-share")
  })

  test("entries without a usable date are left out rather than breaking the rules", () => {
    const i = input([entry(""), { id: "x" } as unknown as Entry, entry("2026-06-01T08:00:00Z")])
    expect(earnedBadges(i)).toEqual([{ id: "first-entry", earnedOn: "2026-06-01" }])
  })
})

test.describe("the next badge", () => {
  test("with nothing written it is the first entry", () => {
    expect(nextBadge(input([]), "2026-06-10")).toEqual({ id: "first-entry", remaining: 1, away: "one entry away" })
  })

  test("four days into a run, seven days is three more days in a row", () => {
    expect(nextBadge(input(run("2026-06-07", 4)), "2026-06-10")).toEqual({ id: "streak-7", remaining: 3, away: "3 more days in a row" })
  })

  test("a run that reached yesterday is still alive; one that stopped earlier starts again", () => {
    const entries = run("2026-06-01", 6)
    expect(nextBadge(input(entries), "2026-06-07")?.away).toBe("1 more day in a row")
    const stale = nextBadge(input(entries), "2026-06-20")
    expect(stale).not.toBeNull()
    expect(stale?.id === "streak-7" ? stale.remaining : 7).toBe(7)
  })

  test("it names whichever is nearest: one more entry beats many more days", () => {
    const spaced = Array.from({ length: 24 }, (_, k) => entry(day("2026-01-05", k * 14)))
    const next = nextBadge(input(spaced), day("2026-01-05", 23 * 14))
    expect(next).toEqual({ id: "entries-25", remaining: 1, away: "1 more entry" })
  })

  test("weeks running: three weeks in and nothing yet this week, it is one more week", () => {
    // Mondays 2026-06-01, 08, 15; today is Monday the 22nd.
    const entries = [entry("2026-06-01"), entry("2026-06-08"), entry("2026-06-15")]
    expect(nextBadge(input(entries), "2026-06-22")).toEqual({ id: "weeks-4", remaining: 1, away: "1 more week with an entry" })
  })

  test("only writing badges are named, and none when all are earned", () => {
    const all = input(Array.from({ length: 100 }, (_, k) => entry(day("2026-01-01", k))))
    expect(nextBadge(all, day("2026-01-01", 99))).toBeNull()
    const kinds = new Set<string>()
    for (let n = 0; n < 100; n += 3) {
      const some = input(run("2026-01-01", n))
      const next = nextBadge(some, day("2026-01-01", Math.max(0, n - 1)))
      if (next) kinds.add(BADGES[next.id].kind)
    }
    expect([...kinds]).toEqual(["writing"])
  })
})

test.describe("announcing a new badge", () => {
  const earned = [{ id: "first-entry" as const, earnedOn: "2026-01-01" }, { id: "streak-7" as const, earnedOn: "2026-06-10" }, { id: "stage-deep" as const }]

  test("the first time, what is already held is not news; only a badge earned today is", () => {
    expect(freshBadges(null, earned, "2026-06-20")).toEqual([])
    expect(freshBadges(null, earned, "2026-06-10").map((b) => b.id)).toEqual(["streak-7"])
  })

  test("after that, anything not yet announced is news, once", () => {
    expect(freshBadges(["first-entry"], earned, "2026-06-20").map((b) => b.id)).toEqual(["streak-7", "stage-deep"])
    expect(freshBadges(["first-entry", "streak-7", "stage-deep"], earned, "2026-06-20")).toEqual([])
    expect(freshBadges([], [], "2026-06-20")).toEqual([])
  })
})
