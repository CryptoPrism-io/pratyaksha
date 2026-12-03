import path from "node:path"
import type { Page } from "@playwright/test"
import { test, expect, settle, record, daysAgo, SHOTS } from "./helpers"

test.use({ signedIn: true })

/** The list row for one chart; matched on the exact name so "Energy" does not also match "Energy and mode". */
const chartRow = (page: Page, name: string) =>
  page.getByRole("button").filter({ has: page.getByText(name, { exact: true }) })

const CHART_NAMES = [
  "Mood over time",
  "Conflicts",
  "Writing days",
  "Modes",
  "Energy",
  "Energy and mode",
  "Conflict flow",
  "Themes",
  "Vision alignment",
  "Streak",
]

const MODES = ["Calm", "Anxious", "Hopeful", "Reflective", "Overthinking"]
const ENERGY = ["Low", "Moderate", "Elevated", "High"]
const SHAPES = ["Rising", "Chaotic", "Centered", "Flat", "Expanding"]
const TENSIONS = ["Action vs. Fear", "Growth vs. Comfort", "Duty vs. Self-Care", "Confidence vs. Doubt"]
const TYPES = ["Reflection", "Work", "Emotional", "Health"]
const TAGS = ["work, focus", "family, rest", "health, sleep", "money, plans", "focus, sleep"]
const SENTIMENT = ["Positive", "Negative", "Neutral"] as const

/** Thirty analysed entries over thirty days, with every field the charts read. */
function richEntries() {
  return Array.from({ length: 30 }, (_, i) => {
    const r = record({
      id: `c${i}`,
      date: daysAgo(i),
      mode: MODES[i % MODES.length],
      sentiment: SENTIMENT[i % SENTIMENT.length],
      type: TYPES[i % TYPES.length],
    })
    Object.assign(r.fields, {
      "Inferred Energy": ENERGY[i % ENERGY.length],
      "Energy Shape": SHAPES[i % SHAPES.length],
      Contradiction: TENSIONS[i % TENSIONS.length],
      "Entry Theme Tags (AI)": TAGS[i % TAGS.length],
      "Entry Length (Words)": 40 + i * 7,
    })
    return r
  })
}

test.describe("Patterns shows every chart on a phone", () => {
  test("the list names all ten charts", async ({ page, open, api }) => {
    api.entries = richEntries()
    await open("/patterns")
    await settle(page)
    for (const name of CHART_NAMES) {
      await expect(chartRow(page, name)).toBeVisible()
    }
  })

  for (const name of CHART_NAMES) {
    test(`${name} opens full-screen and fits the width`, async ({ page, open, api }) => {
      api.entries = richEntries()
      await open("/patterns")
      await settle(page)
      await chartRow(page, name).click()
      const sheet = page.getByRole("dialog")
      await expect(sheet.getByRole("heading", { name })).toBeVisible()
      await page.waitForTimeout(1500)
      await expect(sheet).not.toContainText(/NaN|undefined/)
      const overflow = await page.evaluate(() => {
        const vw = window.innerWidth
        const dialog = document.querySelector('[role="dialog"]')
        if (!dialog) return ["no dialog"]
        return [...dialog.querySelectorAll("*")]
          .filter((el) => {
            const r = el.getBoundingClientRect()
            return r.width > 0 && r.height > 0 && (r.right > vw + 1 || r.left < -1)
          })
          .slice(0, 5)
          .map((el) => `${el.tagName.toLowerCase()}.${String(el.getAttribute("class") ?? "").slice(0, 60)}`)
      })
      await page.screenshot({ path: path.join(SHOTS, `chart-${name.toLowerCase().replace(/\s+/g, "-")}.png`) })
      expect(overflow, `${name}: parts drawn outside the screen`).toEqual([])
      await sheet.getByRole("button", { name: "Close" }).click()
      await expect(sheet).toHaveCount(0)
    })
  }
})

test.describe("Patterns leads with numbers", () => {
  test("the score card shows one score and its three parts", async ({ page, open, api }) => {
    api.entries = richEntries()
    await open("/patterns")
    await settle(page)
    const card = page.getByRole("region", { name: "Score" })
    // 30 entries, 10 each positive, negative and neutral: mood (10 + 5) / 30 = 50.
    // Shapes cycle through 5, one of them a challenge shape: energy 24 / 30 = 80.
    // An entry on each of the 30 days covered: consistency 100. Average 77.
    await expect(card).toContainText("77")
    await expect(card.locator("div", { hasText: /^Mood/ }).first()).toContainText("50")
    await expect(card.locator("div", { hasText: /^Energy/ }).first()).toContainText("80")
    await expect(card.locator("div", { hasText: /^Consistency/ }).first()).toContainText("100")
    await page.screenshot({ path: path.join(SHOTS, "patterns-score.png"), fullPage: true })
  })

  test("a chart row and its sheet carry the chart's headline number", async ({ page, open, api }) => {
    api.entries = richEntries()
    await open("/patterns")
    await settle(page)
    await expect(chartRow(page, "Mood over time")).toContainText("33%")
    await expect(chartRow(page, "Streak")).toContainText("30")
    await chartRow(page, "Mood over time").click()
    await expect(page.getByTestId("north-star")).toHaveText(/33%\s*positive/)
  })

  test("Compare puts the score and its parts side by side", async ({ page, open, api }) => {
    api.entries = richEntries()
    await open("/patterns?view=compare")
    await settle(page)
    // The phone opens on all time, which Compare cannot split; it offers a unit instead.
    await page.getByRole("button", { name: "This month", exact: true }).click()
    const dl = page.locator("dl").first()
    for (const label of ["Score", "Mood", "Energy", "Consistency"]) {
      await expect(dl.locator("dt", { hasText: new RegExp(`^${label}$`) })).toBeVisible()
    }
    await expect(page.locator("body")).not.toContainText(/NaN|undefined/)
    await page.screenshot({ path: path.join(SHOTS, "patterns-compare-score.png"), fullPage: true })
  })
})
