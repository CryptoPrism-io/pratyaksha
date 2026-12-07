import { type Page } from "@playwright/test"
import { test, expect } from "../support/quiet"
import { still } from "../support/ready"

/** Signed out, Patterns reads the app's demo journal: 45 entries, the newest today. */
async function open(page: Page, view?: string) {
  await page.goto("/patterns?desktop=new")
  if (view) await page.goto(`/patterns?view=${view}`)
  await expect(page.getByRole("heading", { level: 1, name: "Patterns" })).toBeVisible()
}

const periodControls = (page: Page) => page.getByRole("button", { name: /^Period:/ })

async function chooseUnit(page: Page, unit: string) {
  await periodControls(page).first().click()
  await page.getByTestId("period-popover").getByRole("radio", { name: unit }).click()
  await page.keyboard.press("Escape")
  await expect(page.getByTestId("period-popover")).toHaveCount(0)
}

test("the three views switch and the choice stays in the address", async ({ page }) => {
  await open(page)
  const views = page.getByRole("radiogroup", { name: "Patterns view" })
  await expect(views.getByRole("radio", { name: "Overview" })).toHaveAttribute("aria-checked", "true")

  await views.getByRole("radio", { name: "Summaries" }).click()
  await expect(page).toHaveURL(/view=summaries/)
  await views.getByRole("radio", { name: "Compare" }).click()
  await expect(page).toHaveURL(/view=compare/)
  await expect(page.getByTestId("compare-sentence")).toBeVisible()

  await page.reload()
  await expect(views.getByRole("radio", { name: "Compare" })).toHaveAttribute("aria-checked", "true")
})

test("each view has exactly one period control, in the header", async ({ page }) => {
  for (const view of ["overview", "summaries", "compare"]) {
    await open(page, view)
    await expect(periodControls(page)).toHaveCount(1)
    await expect(page.locator("header").getByRole("button", { name: /^Period:/ })).toBeVisible()
  }
})

test("changing the period changes the sentence and the numbers", async ({ page }) => {
  await open(page)
  const sentence = page.getByTestId("period-sentence")
  await expect(sentence).toContainText("this week")
  const moodHeadline = page.locator("[data-chart-card=mood]").getByTestId("headline")
  const before = { sentence: await sentence.innerText(), mood: await moodHeadline.innerText() }

  await chooseUnit(page, "All time")
  await expect(sentence).toContainText("All time")
  await expect(sentence).not.toHaveText(before.sentence)
  await expect(moodHeadline).not.toHaveText(before.mood)
})

test("all ten charts show a headline number and a plain reading", async ({ page }) => {
  await open(page)
  const cards = page.locator("[data-chart-card]")
  await expect(cards).toHaveCount(10)
  for (const card of await cards.all()) {
    await expect(card.getByRole("heading", { level: 3 })).not.toBeEmpty()
    const headline = await card.getByTestId("headline").innerText()
    const reading = await card.getByTestId("reading").innerText()
    expect(headline.trim()).not.toBe("")
    expect(reading.trim().length).toBeGreaterThan(10)
    expect(`${headline} ${reading}`).not.toMatch(/NaN|undefined|null/)
  }
})

test("a chart opens large with the period control and closes again", async ({ page }) => {
  await open(page)
  await page.locator("[data-chart-card=rhythm]").getByRole("button", { name: "Open Writing days" }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByRole("heading", { name: "Writing days" })).toBeVisible()
  await expect(dialog.getByTestId("dialog-headline")).toBeVisible()
  await expect(dialog.getByRole("button", { name: /^Period:/ })).toBeVisible()
  await dialog.getByRole("button", { name: "Close" }).click()
  await expect(dialog).toHaveCount(0)

  await page.locator("[data-chart-card=themes]").getByRole("heading", { name: "Themes" }).click()
  await expect(page.getByRole("dialog").getByRole("heading", { name: "Themes" })).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog")).toHaveCount(0)
})

test("signed out, Summaries asks to sign in instead of showing an empty box", async ({ page }) => {
  await open(page, "summaries")
  await expect(page.getByText("Sign in to see your summaries")).toBeVisible()
  await expect(page.getByTestId("summaries-sign-in").getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login")
})

test("Compare shows what changed, before and after rows, and one stepper moves both periods", async ({ page }) => {
  await open(page, "compare")
  await expect(page.getByTestId("compare-sentence")).not.toBeEmpty()
  const rows = page.getByTestId("compare-row")
  await expect(rows.first()).toContainText("Score")
  expect(await rows.count()).toBeGreaterThanOrEqual(5)
  await expect(rows.filter({ hasText: "→" }).first()).toBeVisible()

  const columns = page.getByTestId("compare-column")
  await expect(columns).toHaveCount(2)
  const captions = await columns.locator("h3").allInnerTexts()
  await page.getByRole("button", { name: "Previous week" }).click()
  await expect(columns.nth(0).locator("h3")).not.toHaveText(captions[0])
  await expect(columns.nth(1).locator("h3")).toHaveText(captions[0])
})

test("no legend lists more than eight items", async ({ page }) => {
  const legendSizes = () =>
    page.evaluate(() =>
      [...document.querySelectorAll(".recharts-legend-wrapper, [data-legend]")]
        .filter((el) => (el as HTMLElement).offsetParent !== null)
        .map((el) => el.querySelectorAll("li").length),
    )
  await open(page)
  await expect(page.locator("[data-legend]").first()).toBeAttached()
  for (const size of await legendSizes()) expect(size).toBeLessThanOrEqual(8)

  await page.getByRole("button", { name: "Open Modes" }).click()
  await expect(page.getByRole("dialog").locator("[data-legend]")).toBeVisible()
  for (const size of await legendSizes()) expect(size).toBeLessThanOrEqual(8)
  await page.keyboard.press("Escape")

  await open(page, "compare")
  await expect(page.locator("[data-legend]").first()).toBeVisible()
  for (const size of await legendSizes()) expect(size).toBeLessThanOrEqual(8)
})

for (const width of [1100, 1280, 1440]) {
  test(`no horizontal scroll at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    for (const view of ["overview", "summaries", "compare"]) {
      await open(page, view)
      await still(page)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, view).toBeLessThanOrEqual(0)
    }
  })
}
