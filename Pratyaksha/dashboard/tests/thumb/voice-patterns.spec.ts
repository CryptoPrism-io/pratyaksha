import type { Page } from "@playwright/test"
import { test, expect, settle, expectLayout, addressesOf, weekEntries, record, daysAgo, iso } from "./helpers"

/** Patterns Overview speaks to the person: a flower, a reading, the period day by day, a meaning beside each number. */

test.use({ signedIn: true })

/** The phone opens on all time; these start on the unit under test, as a returning person would. */
async function startOn(page: Page, unit: "week" | "month" | "all") {
  await page.addInitScript((unit) => {
    try {
      localStorage.setItem("becoming.period-unit", unit)
    } catch {
      /* storage blocked */
    }
  }, unit)
}

const reading = (page: Page) => page.getByTestId("period-reading")
const picture = (page: Page) => page.getByTestId("day-picture")

test.describe("the reading of the period", () => {
  test("a week: the flower, then a reading built on the summary, in the serif", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await startOn(page, "week")
    await open("/patterns")
    await settle(page)

    await expect(reading(page)).toHaveAttribute("data-reading", "full")
    const flower = reading(page).locator("svg[data-soul=bloom]")
    await expect(flower).toHaveAttribute("data-petals", "3")
    await expect(flower).toHaveAttribute("aria-label", /A flower with 3 petals, one for each entry: 2 felt positive, 0 neutral, 1 hard\./)
    await expect(reading(page).locator("figcaption")).toHaveText("This week, drawn from your 3 entries.")

    const lead = page.getByTestId("period-sentence")
    await expect(lead).toContainText(/^So far this week you wrote 3 entries and felt mostly Calm\. 67% were positive, up from 50% last week\./)
    const more = page.getByTestId("period-more")
    await expect(more).toContainText("Anxious was there too, and 1 entry felt hard.")
    for (const part of [lead, more]) expect(await part.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/Newsreader/)

    // The flower is above the words, and the reading is the first thing after the title.
    const flowerBox = (await flower.boundingBox())!
    const leadBox = (await lead.boundingBox())!
    expect(flowerBox.y + flowerBox.height).toBeLessThanOrEqual(leadBox.y)
    expect(await page.locator("main").evaluate((main) => main.querySelector("h1 ~ *")?.getAttribute("data-testid"))).toBe("period-reading")

    const sentences = `${await lead.innerText()} ${await more.innerText()}`.split(/(?<=[.])\s+/).filter(Boolean)
    expect(sentences.length).toBeGreaterThanOrEqual(3)
    expect(sentences.length).toBeLessThanOrEqual(5)
    await expect(page.locator("main")).not.toContainText(/negative|NaN|undefined|!/)
    await expectLayout(page, "voice-patterns-week")
  })

  test("one or two entries: a short reading that claims no pattern", async ({ page, open, api }) => {
    api.entries = [record({ id: "s1", date: new Date() }), record({ id: "s2", date: new Date(), mode: "Anxious", sentiment: "Negative" })]
    await startOn(page, "week")
    await open("/patterns")
    await settle(page)
    await expect(reading(page)).toHaveAttribute("data-reading", "sparse")
    await expect(reading(page).locator("svg[data-soul=bloom]")).toHaveAttribute("data-petals", "2")
    await expect(page.getByTestId("period-sentence")).toContainText("you wrote 2 entries")
    await expect(page.getByTestId("period-more")).toHaveText("Two entries are too few to call anything a pattern. A few more and this page will have more to say.")
    await expectLayout(page, "voice-patterns-sparse")
  })

  test("nothing this week: the bud, what will appear, and a way to write", async ({ page, open, api }) => {
    api.entries = [record({ id: "o1", date: daysAgo(20) }), record({ id: "o2", date: daysAgo(21) })]
    await startOn(page, "week")
    await open("/patterns")
    await settle(page)
    await expect(reading(page)).toHaveAttribute("data-reading", "empty")
    await expect(reading(page).locator("svg[data-soul=bloom]")).toHaveAttribute("data-petals", "0")
    await expect(reading(page)).toContainText("No entries this week yet.")
    await expect(reading(page)).toContainText("When you write, a flower opens here, one petal for each entry, with a few lines on how the week felt.")
    await expect(reading(page).getByRole("link", { name: "Write an entry" })).toHaveAttribute("href", "/write")
    await expect(picture(page)).toHaveCount(0)
    await expect(page.getByRole("region", { name: "Score" })).toHaveCount(0)
    // The garden stays, so another week is one tap away.
    await expect(page.getByRole("region", { name: "Your last 6 weeks" })).toBeVisible()
    await reading(page).getByRole("button", { name: "Show all time" }).click()
    await expect(page.getByTestId("period-sentence")).toContainText("All time: 2 entries")
    await expectLayout(page, "voice-patterns-empty")
  })
})

test.describe("the period day by day", () => {
  test("a week is seven days; each shows its entries, and a day with entries opens in the Journal", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await startOn(page, "week")
    await open("/patterns")
    await settle(page)
    await expect(picture(page)).toHaveAttribute("data-columns", "7")
    const counts = await picture(page).locator("li[data-day]").evaluateAll((days) => days.map((d) => Number(d.getAttribute("data-count"))))
    expect(counts.reduce((a, b) => a + b, 0)).toBe(3)
    await expect(picture(page).locator(".patterns-mark-hard")).toHaveCount(2) // one entry and the key
    await expect(picture(page).locator("figcaption")).toContainText("Each column is a day. Taller means more entries, and the colour is how they felt.")

    const today = picture(page).locator(`li[data-day="${iso(new Date())}"]`).getByRole("link")
    await expect(today).toHaveAttribute("aria-label", /: [1-3] entr(y|ies)\. Open in Journal$/)
    const visited = addressesOf(page)
    await today.click()
    await expect.poll(() => visited).toContainEqual(expect.stringMatching(new RegExp(`/journal\\?.*date=${iso(new Date())}`)))
    await expect(page.getByText("Summary w1")).toBeVisible()
  })

  test("a month has a column per day and all time fits the width, both said in words", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await startOn(page, "month")
    await open("/patterns")
    await settle(page)
    const now = new Date()
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
    await expect(picture(page)).toHaveAttribute("data-columns", String(daysInMonth))
    await expect(picture(page).getByRole("img")).toHaveAttribute("aria-label", new RegExp(`^${now.getDate()} days, \\d+ with entries\\. The most was`))
    await expect(picture(page).getByRole("link")).toHaveCount(0)
    await expectLayout(page, "voice-patterns-month")

    await page.getByRole("button", { name: /^Period:/ }).click()
    const sheet = page.getByRole("dialog", { name: "Period" })
    await sheet.getByRole("radiogroup", { name: "Show by" }).getByRole("radio", { name: "All time" }).click()
    await sheet.getByRole("button", { name: "Done" }).click()
    await expect(page.getByTestId("period-sentence")).toContainText("All time: 5 entries")
    await expect(picture(page).getByRole("img")).toHaveAttribute("aria-label", /with entries\. The most was/)
    await expectLayout(page, "voice-patterns-all")
  })
})

test.describe("numbers with their meaning", () => {
  test("each score part and each chart row says what its number means", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await startOn(page, "week")
    await open("/patterns")
    await settle(page)
    const score = page.getByRole("region", { name: "Score" })
    await expect(score.getByTestId("score-finding-mood")).toHaveText("2 of 3 entries felt positive.")
    await expect(score.getByTestId("score-finding-consistency")).toHaveText(/^You wrote on (each of the \d|\d of \d) days so far\.$|^You wrote 3 entries this week\.$/)
    // The numbers are still there beside the words.
    await expect(score).toContainText("out of 100")
    await expect(score.locator("div", { hasText: /^Mood/ }).first()).toContainText("67")

    const rows = page.getByRole("region", { name: "Charts" }).getByRole("listitem")
    await expect(rows).toHaveCount(10)
    await expect(page.getByTestId("chart-finding")).toHaveCount(10)
    await expect(rows.filter({ hasText: "Mood over time" })).toContainText("2 of 3 entries felt positive and 1 felt hard.")
    await expect(rows.filter({ hasText: "Mood over time" })).toContainText("67%")
  })

  test("the garden marks the week on show and keeps each label on one line", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await open("/patterns")
    await settle(page)
    const garden = page.getByRole("region", { name: "Your last 6 weeks" })
    await expect(garden.locator("[aria-pressed=true]")).toHaveCount(0)
    await garden.getByRole("button", { name: /^Last week/ }).click()
    await expect(garden.getByRole("button", { name: /^Last week/ })).toHaveAttribute("aria-pressed", "true")
    await expect(garden.locator("[aria-pressed=true]")).toHaveCount(1)
    const heights = await garden.locator("button > span").evaluateAll((labels) => labels.map((l) => l.getBoundingClientRect().height))
    for (const h of heights) expect(h).toBeLessThan(24)
    const overlaps = await garden.locator("button > span").evaluateAll((labels) => {
      const boxes = labels.map((l) => l.getBoundingClientRect())
      return boxes.filter((b, i) => i > 0 && b.left < boxes[i - 1].right).length
    })
    expect(overlaps).toBe(0)
  })
})

test.describe("dark theme", () => {
  test.use({ theme: "dark" })
  test("the reading keeps its contrast and the layout holds", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await startOn(page, "week")
    await open("/patterns")
    await settle(page)
    const contrast = await page.getByTestId("period-more").evaluate((el) => {
      const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
      const lum = (c: number[]) => {
        const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
      }
      const a = lum(rgb(getComputedStyle(el).color))
      const b = lum(rgb(getComputedStyle(document.body).backgroundColor))
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    })
    expect(contrast).toBeGreaterThanOrEqual(4.5)
    await expectLayout(page, "voice-patterns-dark")
  })
})

test("reduced motion: the flower does not animate", async ({ page, open, api }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  api.entries = weekEntries()
  await startOn(page, "week")
  await open("/patterns")
  await settle(page)
  const names = await reading(page).locator("svg[data-soul=bloom] path").evaluateAll((paths) => [...new Set(paths.map((p) => getComputedStyle(p).animationName))])
  expect(names).toEqual(["none"])
})
