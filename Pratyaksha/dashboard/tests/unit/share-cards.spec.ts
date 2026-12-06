import { test, expect } from "@playwright/test"
import { buildCard, cardAddress, cardSvg, cardTitle, cleanLine, fixColours, flowerArt, wrapText, CARD_COLOURS } from "../../src/lib/share/cardSvg"
import { consistentMonthWin, weekStart, weekWin, winAfterSave } from "../../src/lib/share/cardWins"
import { CARD_LINE_MAX, type BadgeId, type ShareCard } from "../../src/lib/share/types"
import { BADGES } from "../../src/lib/share/badges"

/** Sunday 6 December 2026: the week began on Monday 30 November. */
const NOW = new Date(2026, 11, 6, 12)

const SECRET = "I cried in the car and told nobody"
const MOODS = ["Anxious", "Overthinking", "Hopeless"]

/** Entries as the journal holds them, with everything a card must never show. */
const entry = (id: string, date: string, i = 0) => ({
  id,
  date,
  timestamp: `${date}T09:00:00Z`,
  text: `${SECRET} ${id}`,
  name: `Secret title ${id}`,
  snapshot: `Secret summary ${id}`,
  inferredMode: MOODS[i % MOODS.length],
  sentimentAI: "Negative",
  inferredEnergy: "Drained",
})

const days = (month: string, count: number) => Array.from({ length: count }, (_, i) => entry(`${month}-${i}`, `${month}-${String(i + 1).padStart(2, "0")}`, i))

const svgOf = (card: ShareCard, options = {}) => cardSvg(buildCard(card, options))
const petalsIn = (svg: string) => svg.match(/data-petal="[a-z]+"/g) ?? []

test.describe("wins built from the journal", () => {
  test("a finished week is titled by its entry count", () => {
    const entries = [entry("a", "2026-11-23"), entry("b", "2026-11-25"), entry("c", "2026-11-29"), entry("d", "2026-11-30")]
    expect(weekStart(NOW, -1)).toBe("2026-11-23")
    expect(weekWin(entries, NOW, -1)).toEqual({ kind: "week", week: { start: "2026-11-23", petals: 3 }, title: "A week of 3 entries" })
    expect(weekWin([entry("a", "2026-11-24")], NOW, -1)?.kind === "week" && weekWin([entry("a", "2026-11-24")], NOW, -1)).toMatchObject({ title: "A week with one entry" })
  })

  test("this week says so far, and a week with nothing written is not a win", () => {
    expect(weekWin([entry("a", "2026-11-30"), entry("b", "2026-12-06")], NOW, 0)).toMatchObject({ title: "Two entries so far this week", week: { petals: 2 } })
    expect(weekWin([entry("a", "2026-11-30")], NOW, -1)).toBeNull()
  })

  test("a week card carries no tones, so every petal is the one calm green", () => {
    const card = weekWin(days("2026-12", 5), NOW, 0)!
    expect(card.kind === "week" && card.week.tones).toBeUndefined()
    const petals = petalsIn(svgOf(card))
    expect(petals).toHaveLength(5)
    expect(new Set(petals)).toEqual(new Set(['data-petal="positive"']))
    expect(svgOf(card)).not.toContain(CARD_COLOURS.clay)
  })

  test("the most consistent month needs an earlier month, and more writing days than any of them", () => {
    expect(consistentMonthWin(days("2026-12", 5), NOW)).toBeNull()
    expect(consistentMonthWin([...days("2026-10", 4), ...days("2026-11", 6), ...days("2026-12", 6)], NOW)).toBeNull()
    expect(consistentMonthWin([...days("2026-10", 4), ...days("2026-11", 5), ...days("2026-12", 6)], NOW)).toEqual({ kind: "high", title: "My most consistent month yet" })
  })

  test("it counts days written, not entries", () => {
    const manyInOneDay = Array.from({ length: 9 }, (_, i) => entry(`x${i}`, "2026-12-01"))
    expect(consistentMonthWin([...days("2026-11", 3), ...manyInOneDay], NOW)).toBeNull()
  })

  test("after a save: the first page, the seventh petal of the week, or the month's record, else nothing", () => {
    expect(winAfterSave([], NOW)).toEqual({ kind: "badge", badge: "first-entry" })
    const six = Array.from({ length: 6 }, (_, i) => entry(`w${i}`, "2026-12-01"))
    expect(winAfterSave(six, NOW)).toMatchObject({ kind: "week", title: "Seven entries so far this week", week: { petals: 7 } })
    expect(winAfterSave([...six, entry("w7", "2026-12-02")], NOW)).toBeNull()
    // Two days in November, two in December before today: today's entry makes December the record.
    const before = [entry("n1", "2026-11-03"), entry("n2", "2026-11-04"), entry("d1", "2026-12-01"), entry("d2", "2026-12-02")]
    expect(winAfterSave(before, NOW)).toEqual({ kind: "high", title: "My most consistent month yet" })
    expect(winAfterSave([...before, entry("d3", "2026-12-06")], NOW)).toBeNull()
  })
})

test.describe("what a card may carry", () => {
  const entries = [...days("2026-10", 4), ...days("2026-11", 4), entry("lw", "2026-11-25"), ...days("2026-12", 6)]

  test("no entry text, title, summary or mood word reaches the card", () => {
    const cards = [weekWin(entries, NOW, 0)!, weekWin(entries, NOW, -1)!, consistentMonthWin(entries, NOW)!, winAfterSave([], NOW)!]
    expect(cards.every(Boolean)).toBe(true)
    for (const card of cards) {
      for (const format of ["feed", "story"] as const) {
        const svg = svgOf(card, { format, handle: "eli" })
        for (const word of [SECRET, "Secret", "cried", ...MOODS, "Negative", "Drained", "negative"]) expect(svg).not.toContain(word)
      }
    }
  })

  test("a card shows the win, the wordmark and the app's address", () => {
    const svg = svgOf({ kind: "high", title: "My most consistent month yet" })
    expect(svg).toContain(">Becoming<")
    expect(svg).toContain(">ai-becoming.web.app<")
    expect(svg).toContain("My most consistent")
    expect(svg).toContain('viewBox="0 0 1080 1350"')
    expect(svgOf({ kind: "high", title: "x" }, { format: "story" })).toContain('viewBox="0 0 1080 1920"')
  })

  test("with a handle the address is the person's public page; a bad handle is ignored", () => {
    expect(cardAddress("eli-writes")).toBe("ai-becoming.web.app/u/eli-writes")
    expect(cardAddress("Eli <b>")).toBe("ai-becoming.web.app")
    expect(svgOf({ kind: "badge", badge: "streak-7" }, { handle: "eli-writes" })).toContain(">ai-becoming.web.app/u/eli-writes<")
  })

  test("every badge has its own words and a complete drawing without the badge art", () => {
    for (const id of Object.keys(BADGES) as BadgeId[]) {
      const svg = svgOf({ kind: "badge", badge: id })
      expect(cardTitle({ kind: "badge", badge: id }).length).toBeGreaterThan(5)
      expect(svg).not.toContain("undefined")
      expect(svg).not.toContain("NaN")
      expect((svg.match(/<path|<circle/g) ?? []).length).toBeGreaterThanOrEqual(3)
    }
    expect(cardTitle({ kind: "badge", badge: "streak-7" })).toBe("Seven days in a row")
    expect(petalsIn(svgOf({ kind: "badge", badge: "streak-7" }))).toHaveLength(7)
  })

  test("the badge's drawing is added as a seal when there is one, with the theme's colours written out", () => {
    const empty = svgOf({ kind: "badge", badge: "streak-7" }, { badgeArt: { viewBox: "0 0 40 40", body: "" } })
    expect(empty).toBe(svgOf({ kind: "badge", badge: "streak-7" }))
    const drawn = svgOf({ kind: "badge", badge: "streak-7" }, { badgeArt: { viewBox: "0 0 40 40", body: '<path d="M1 1" stroke="hsl(var(--foreground))" fill="hsl(var(--positive) / 0.2)"/><circle r="2" stroke="currentColor"/>' } })
    expect(drawn).toContain('viewBox="0 0 40 40"')
    expect(drawn).not.toContain("var(--")
    expect(drawn).not.toContain("currentColor")
    expect(fixColours("hsl(var(--positive) / 0.2)")).toBe("hsla(159, 71%, 24%, 0.2)")
  })

  test("tones colour the petals only when the caller passes them", () => {
    expect(flowerArt(3)).not.toContain('data-petal="negative"')
    expect(flowerArt(3, ["positive", "negative", "neutral"])).toContain('data-petal="negative"')
    expect(petalsIn(flowerArt(60))).toHaveLength(34)
    expect(petalsIn(flowerArt(0))).toHaveLength(0)
  })

  test("the person's line is escaped, kept to one plain line and cut at the limit", () => {
    const svg = svgOf({ kind: "high", title: "A high", line: `<script>alert("x")</script> & 'more'` })
    expect(svg).not.toContain("<script>")
    expect(svg).toContain("&lt;script&gt;")
    expect(svg).toContain("&amp;")
    expect(cleanLine("  two\nlines\there  ")).toBe("two lines here")
    expect([...cleanLine("x".repeat(200))]).toHaveLength(CARD_LINE_MAX)
  })

  test("long words wrap inside the card, and a full line still clears the footer", () => {
    expect(wrapText("My most consistent month yet", 19)).toEqual(["My most consistent", "month yet"])
    expect(wrapText("W".repeat(30), 10).every((l) => l.length <= 6)).toBe(true)
    for (const format of ["feed", "story"] as const) {
      const model = buildCard({ kind: "badge", badge: "entries-25", line: "W".repeat(CARD_LINE_MAX) }, { format })
      const address = model.texts.find((t) => t.font === "mono")!
      const words = model.texts.filter((t) => t.font === "serif" && t.text !== "Becoming")
      expect(Math.max(...words.map((t) => t.y))).toBeLessThan(address.y - 100)
      expect(Math.min(...words.map((t) => t.y - t.size))).toBeGreaterThan(300)
    }
  })
})
