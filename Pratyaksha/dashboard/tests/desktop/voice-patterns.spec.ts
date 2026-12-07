import { type Page } from "@playwright/test"
import { test, expect } from "../support/quiet"
import { addressesOf } from "../support/ready"
import { record, daysAgo, weekEntries, UID } from "../thumb/helpers"

/** Patterns Overview on a computer: the flower beside a reading, the period day by day, a meaning beside each number. */

async function start(page: Page, opts: { entries?: Record<string, unknown>[]; unit?: "week" | "month" | "all"; theme?: "light" | "dark" } = {}) {
  const { entries, unit = "week", theme = "light" } = opts
  if (entries) {
    await page.route("**/api/**", async (route) => {
      const url = new URL(route.request().url())
      if (route.request().method() === "GET" && url.pathname === "/api/entries") return route.fulfill({ json: { success: true, entries } })
      return route.fulfill({ json: { success: true } })
    })
  }
  await page.addInitScript(
    ({ uid, unit, theme, signedIn }) => {
      try {
        localStorage.setItem("pratyaksha-first-time-onboarding-completed", "true")
        localStorage.setItem("becoming.period-unit", unit)
        localStorage.setItem("theme", theme)
        if (signedIn) {
          localStorage.setItem(
            "pratyaksha-test-user",
            JSON.stringify({ uid, email: "e2e@example.com", displayName: "Eli Tester", photoURL: null, emailVerified: true }),
          )
        }
      } catch {
        /* storage blocked */
      }
    },
    { uid: UID, unit, theme, signedIn: !!entries },
  )
  await page.goto("/patterns?desktop=new")
  await expect(page.getByTestId("period-reading")).toBeVisible()
}

const reading = (page: Page) => page.getByTestId("period-reading")
const picture = (page: Page) => page.getByTestId("day-picture")
const sideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)

test("the flower sits beside a reading of three to five sentences, the first thing on the page", async ({ page }) => {
  await start(page, { entries: weekEntries() })
  const flower = reading(page).locator("svg[data-soul=bloom]")
  await expect(flower).toHaveAttribute("data-petals", "3")
  await expect(reading(page).locator("figcaption")).toHaveText("This week, drawn from your 3 entries.")
  const lead = page.getByTestId("period-sentence")
  const more = page.getByTestId("period-more")
  await expect(lead).toContainText(/^So far this week you wrote 3 entries and felt mostly Calm\./)
  await expect(more).toContainText("Anxious was there too, and 1 entry felt hard.")

  const flowerBox = (await flower.boundingBox())!
  const leadBox = (await lead.boundingBox())!
  expect(flowerBox.x + flowerBox.width).toBeLessThanOrEqual(leadBox.x)
  expect(leadBox.width).toBeLessThanOrEqual(560)
  for (const part of [lead, more]) expect(await part.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/Newsreader/)
  const firstTop = await page.locator("main [data-testid], main section").evaluateAll((els) => {
    const top = els.filter((el) => el.getBoundingClientRect().height > 0).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0]
    return top.getAttribute("data-testid")
  })
  expect(firstTop).toBe("period-reading")

  const sentences = `${await lead.innerText()} ${await more.innerText()}`.split(/(?<=[.])\s+/).filter(Boolean)
  expect(sentences.length).toBeGreaterThanOrEqual(3)
  expect(sentences.length).toBeLessThanOrEqual(5)
})

test("the demo journal reads well in every period, with no hard word for hard feelings", async ({ page }) => {
  for (const unit of ["week", "month", "all"] as const) {
    await start(page, { unit })
    await expect(reading(page)).toHaveAttribute("data-reading", "full")
    await expect(page.getByTestId("period-more")).toContainText(/felt hard|were there too|energy/)
    await expect(picture(page)).toBeVisible()
    // The words this page writes; the charts' own axis labels are not part of the reading.
    const text = (
      await page.locator("[data-testid=period-reading], [data-testid=day-picture] figcaption, [aria-labelledby=score-title], [data-testid=reading]").allInnerTexts()
    ).join(" ")
    expect(text, unit).not.toMatch(/felt negative|NaN|undefined|!/)
    expect(await sideScroll(page), unit).toBeLessThanOrEqual(0)
  }
})

test("the week day by day: seven columns, the entries counted, and a day opens in the Journal", async ({ page }) => {
  await start(page, { entries: weekEntries() })
  await expect(picture(page)).toHaveAttribute("data-columns", "7")
  const counts = await picture(page).locator("li[data-day]").evaluateAll((days) => days.map((d) => Number(d.getAttribute("data-count"))))
  expect(counts.reduce((a, b) => a + b, 0)).toBe(3)
  await expect(picture(page).locator("figcaption")).toContainText("Each column is a day.")
  const link = picture(page).getByRole("link").last()
  const box = (await link.boundingBox())!
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(32)
  // The Journal takes the day from its address and then tidies the address, so look at where the click led.
  const visited = addressesOf(page)
  await link.click()
  await expect.poll(() => visited).toContainEqual(expect.stringMatching(/\/journal\?.*date=\d{4}-\d{2}-\d{2}/))
})

test("each score part says what its number means, and the numbers stay", async ({ page }) => {
  await start(page, { entries: weekEntries() })
  const score = page.getByRole("region", { name: "Score" })
  await expect(score.getByTestId("score-finding-mood")).toHaveText("2 of 3 entries felt positive.")
  await expect(score.getByTestId("score-finding-consistency")).toContainText(/^You wrote/)
  await expect(score).toContainText("out of 100")
  await expect(score.locator("div", { hasText: /^Mood/ }).first()).toContainText("67")
  await expect(page.locator("[data-chart-card=mood]").getByTestId("reading")).toHaveText("2 of 3 entries felt positive and 1 felt hard.")
})

test("the garden marks the week on show", async ({ page }) => {
  await start(page, { unit: "all" })
  const garden = page.getByTestId("week-garden")
  await expect(garden.locator("[aria-pressed=true]")).toHaveCount(0)
  await garden.getByRole("button", { name: /Last week/ }).click()
  await expect(garden.getByRole("button", { name: /Last week/ })).toHaveAttribute("aria-pressed", "true")
  await expect(garden.locator("[aria-pressed=true]")).toHaveCount(1)
})

test("one or two entries get a short reading; an empty week gets the bud and what will appear", async ({ page }) => {
  await start(page, { entries: [record({ id: "s1", date: new Date() }), record({ id: "s2", date: new Date(), sentiment: "Negative", mode: "Anxious" })] })
  await expect(reading(page)).toHaveAttribute("data-reading", "sparse")
  await expect(page.getByTestId("period-more")).toHaveText("Two entries are too few to call anything a pattern. A few more and this page will have more to say.")
})

test("an empty week shows the bud, what will appear, and the ways on", async ({ page }) => {
  await start(page, { entries: [record({ id: "o1", date: daysAgo(20) }), record({ id: "o2", date: daysAgo(21) })] })
  await expect(reading(page)).toHaveAttribute("data-reading", "empty")
  await expect(reading(page).locator("svg[data-soul=bloom]")).toHaveAttribute("data-petals", "0")
  await expect(reading(page)).toContainText("No entries this week yet.")
  await expect(reading(page)).toContainText("When you write, a flower opens here, one petal for each entry, with a few lines on how the week felt.")
  await expect(reading(page).getByRole("link", { name: "Write an entry" })).toBeVisible()
  await expect(picture(page)).toHaveCount(0)
  await expect(page.getByTestId("week-garden")).toBeVisible()
  await reading(page).getByRole("button", { name: "Show all time" }).click()
  await expect(page.getByTestId("period-sentence")).toContainText("All time: 2 entries")
})

for (const width of [1100, 1440]) {
  test(`reading, picture and score fit at ${width}px in both themes`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    for (const theme of ["light", "dark"] as const) {
      await start(page, { theme })
      expect(await sideScroll(page), theme).toBeLessThanOrEqual(0)
      const clipped = await page.locator("[data-testid=period-reading] p, [data-testid=day-picture] *, [aria-labelledby=score-title] p").evaluateAll((els) =>
        els.filter((el) => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== "visible").length,
      )
      expect(clipped, theme).toBe(0)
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
      expect(contrast, theme).toBeGreaterThanOrEqual(4.5)
    }
  })
}
