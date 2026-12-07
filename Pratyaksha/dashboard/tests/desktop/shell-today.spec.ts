import { type Page } from "@playwright/test"
import { test, expect } from "../support/quiet"

const SECTIONS = ["Today", "Journal", "Write", "Patterns", "Chat"]

async function open(page: Page, width = 1440, height = 900) {
  await page.setViewportSize({ width, height })
  await page.goto("/today?desktop=new")
  await expect(page.getByRole("heading", { level: 1, name: "Today" })).toBeVisible()
}

const nav = (page: Page) => page.getByRole("navigation", { name: "Main" })

test("sidebar lists the five sections in order with visible labels and marks the current one", async ({ page }) => {
  await open(page)
  const links = nav(page).getByRole("link")
  await expect(links).toHaveText(SECTIONS)
  await expect(nav(page).getByRole("link", { name: "Today" })).toHaveAttribute("aria-current", "page")
  await expect(nav(page).getByRole("link", { name: "Journal" })).not.toHaveAttribute("aria-current", "page")
  await expect(page.getByRole("link", { name: "Becoming, go to Today" })).toBeVisible()
  const box = await page.locator("aside").boundingBox()
  expect(box?.width).toBe(232)
})

test("below 1100px the sidebar shows icons only, with accessible names and a tooltip on hover", async ({ page }) => {
  await open(page, 1000, 800)
  const box = await page.locator("aside").boundingBox()
  expect(box!.width).toBeLessThan(100)
  for (const name of SECTIONS) {
    const link = nav(page).getByRole("link", { name })
    await expect(link).toBeVisible()
    await expect(link).toHaveAttribute("aria-label", name)
  }
  const patterns = nav(page).getByRole("link", { name: "Patterns" })
  await patterns.hover()
  await expect
    .poll(() => patterns.evaluate((el) => ({ text: getComputedStyle(el, "::after").content, opacity: getComputedStyle(el, "::after").opacity })))
    .toEqual({ text: '"Patterns"', opacity: "1" })
})

test("the top bar has karma, sign in, theme, and a demo line when signed out", async ({ page }) => {
  await open(page)
  await expect(page.getByText("Demo journal of")).toBeVisible()
  await expect(page.getByRole("link", { name: "Sign in", exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: /karma/i })).toBeVisible()
  const theme = page.getByRole("button", { name: /(Dark|Light) mode/ })
  await expect(theme).toBeVisible()
  const before = await page.evaluate(() => document.documentElement.className)
  await theme.click()
  await expect.poll(() => page.evaluate(() => document.documentElement.className)).not.toBe(before)
})

test("Today shows the sentence, score, week and prompts above the fold at 1440x900", async ({ page }) => {
  // All time, so there is always enough written for "One thing to notice"; a week that has only just begun has none.
  await page.addInitScript(() => localStorage.setItem("becoming.period-unit", "all"))
  await open(page)
  const parts = [
    page.getByText("One thing to notice"),
    page.getByRole("heading", { name: "Score" }),
    page.getByRole("heading", { name: "This week at a glance" }),
    page.getByRole("heading", { name: "Something to write about" }),
    page.getByRole("link", { name: "All patterns" }),
  ]
  for (const part of parts) {
    await expect(part).toBeVisible()
    const box = await part.boundingBox()
    expect(box!.y + box!.height).toBeLessThanOrEqual(900)
  }
  const prompts = page.getByRole("link").filter({ hasText: "?" })
  expect(await prompts.count()).toBeGreaterThanOrEqual(2)
  await expect(prompts.first()).toHaveAttribute("href", /\/write\?prompt=/)
  await expect(page.getByTestId("north-star").first()).toBeVisible()
  // The chart previews start above the fold; they are drawn whole, so they may run a little below it.
  const previews = await page.locator("[data-preview]").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top))
  for (const top of previews) expect(top).toBeLessThan(900)
})

test("the mood preview shows all three bands, Negative included", async ({ page }) => {
  await open(page)
  const mood = page.locator("article").filter({ hasText: "Mood over time" })
  for (const band of ["Positive", "Neutral", "Negative"]) {
    const label = mood.locator(".recharts-cartesian-axis-tick-value", { hasText: band })
    await expect(label).toBeVisible()
    const l = (await label.boundingBox())!
    const card = (await mood.boundingBox())!
    expect(l.y + l.height).toBeLessThanOrEqual(card.y + card.height)
  }
})

test("there is a single period control and changing it updates the sentence", async ({ page }) => {
  await open(page)
  const period = page.getByRole("button", { name: /^Period:/ })
  await expect(period).toHaveCount(1)
  const sentence = page.locator("section[aria-label='This period'] [data-testid=period-sentence]")
  await expect(sentence).toBeVisible()
  const before = await sentence.innerText()
  await period.click()
  await page.getByTestId("period-popover").getByRole("radio", { name: "Month" }).click()
  await expect(period).toContainText("This month")
  await expect.poll(async () => (await sentence.innerText().catch(() => before)) !== before).toBe(true)
})

for (const width of [1100, 1280, 1440]) {
  test(`no horizontal scroll at ${width}px`, async ({ page }) => {
    await open(page, width, 800)
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(over).toBeLessThanOrEqual(0)
  })
}
