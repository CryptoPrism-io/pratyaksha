import { type Page } from "@playwright/test"
import { test, expect } from "../support/quiet"
import { record, daysAgo, UID } from "../thumb/helpers"

/** Signed out, every page reads the app's demo journal: 45 entries, the newest today. */
const periodButton = (page: Page) => page.getByRole("button", { name: /^Period:/ })
const named = (page: Page, title: string) => page.getByRole("button", { name: `Period: ${title}. Change` })
const popover = (page: Page) => page.getByTestId("period-popover")

async function go(page: Page, path: string) {
  await page.goto(path.includes("?") ? `${path}&desktop=new` : `${path}?desktop=new`)
  await expect(periodButton(page)).toBeVisible()
}

async function pickUnit(page: Page, unit: "Day" | "Week" | "Month" | "All time") {
  await periodButton(page).click()
  await popover(page).getByRole("radio", { name: unit }).click()
  await page.keyboard.press("Escape")
  await expect(popover(page)).toHaveCount(0)
}

async function score(page: Page): Promise<string> {
  const text = await page.getByText("out of 100").first().locator("..").innerText()
  return /(\d+)\s*out of 100/.exec(text)![1]
}

test("the desktop opens on this week, and the button names the period", async ({ page }) => {
  await go(page, "/today")
  await expect(named(page, "This week")).toBeVisible()
  await expect(page.locator("section[aria-label='This period'] [data-testid=period-sentence]")).toContainText("this week")
})

test("the picker is a popover beside the button, with steppers; Next is off at the current period", async ({ page }) => {
  await go(page, "/today")
  await periodButton(page).click()
  const button = (await periodButton(page).boundingBox())!
  const box = (await popover(page).boundingBox())!
  expect(box.y).toBeGreaterThanOrEqual(button.y + button.height)
  expect(box.y - (button.y + button.height)).toBeLessThanOrEqual(16)
  expect(Math.abs(box.x + box.width - (button.x + button.width))).toBeLessThanOrEqual(2)
  await expect(page.locator(".fixed.inset-0")).toHaveCount(0)

  const next = popover(page).getByRole("button", { name: "Next week" })
  await expect(next).toBeDisabled()
  await popover(page).getByRole("button", { name: "Previous week" }).click()
  await expect(named(page, "Last week")).toBeVisible()
  await expect(next).toBeEnabled()
  await popover(page).getByRole("button", { name: "Previous week" }).click()
  await expect(periodButton(page)).toHaveAccessibleName(/^Period: Week of [A-Z][a-z]{2} \d{1,2}\. Change$/)

  await popover(page).getByRole("radio", { name: "Month" }).click()
  await expect(named(page, "This month")).toBeVisible()
  await expect(popover(page).getByRole("button", { name: "Next month" })).toBeDisabled()
  await popover(page).getByRole("radio", { name: "All time" }).click()
  await expect(named(page, "All time")).toBeVisible()
  await expect(popover(page).getByRole("button", { name: /^Next/ })).toHaveCount(0)
})

test("a period picked on Today is the period of Overview, Summaries and Compare, and the numbers follow", async ({ page }) => {
  await go(page, "/today")
  const weekScore = await score(page)
  await pickUnit(page, "Month")
  await expect(named(page, "This month")).toBeVisible()
  await expect(page.locator("section[aria-label='This period'] [data-testid=period-sentence]")).toContainText("this month")
  const monthScore = await score(page)

  await go(page, "/patterns?view=overview")
  await expect(named(page, "This month")).toBeVisible()
  await expect(page.getByTestId("period-sentence")).toContainText("this month")
  expect(await score(page)).toBe(monthScore)

  await go(page, "/patterns?view=summaries")
  await expect(named(page, "This month")).toBeVisible()
  await expect(page.getByRole("heading", { level: 2, name: "This month" })).toBeVisible()

  await go(page, "/patterns?view=compare")
  await expect(named(page, "This month")).toBeVisible()
  await expect(page.getByRole("heading", { level: 2, name: "This month so far vs last month" })).toBeVisible()

  await pickUnit(page, "Week")
  await go(page, "/today")
  expect(await score(page)).toBe(weekScore)
})

test("stepping back a week on Summaries moves Today and Overview to that week", async ({ page }) => {
  await go(page, "/patterns?view=summaries")
  await page.getByRole("button", { name: "Previous week" }).click()
  await expect(named(page, "Last week")).toBeVisible()
  await expect(page.getByRole("heading", { level: 2, name: "Last week" })).toBeVisible()

  await go(page, "/today")
  await expect(named(page, "Last week")).toBeVisible()
  await expect(page.locator("section[aria-label='This period'] [data-testid=period-sentence]")).toContainText(/^Last week you wrote/)

  await go(page, "/patterns?view=overview")
  await expect(named(page, "Last week")).toBeVisible()
  await expect(page.getByTestId("period-sentence")).toContainText(/^Last week you wrote/)
})

test("all time asks Compare and Summaries for a day, week or month", async ({ page }) => {
  await go(page, "/patterns?view=compare")
  await pickUnit(page, "All time")
  await expect(page.getByText("Pick a day, week or month to compare.")).toBeVisible()
  await page.getByRole("button", { name: "This week", exact: true }).click()
  await expect(named(page, "This week")).toBeVisible()
  await expect(page.getByTestId("compare-sentence")).toBeVisible()

  await pickUnit(page, "All time")
  await page.getByRole("radio", { name: "Summaries" }).click()
  await expect(page.getByText("Summaries cover one day, week or month. Pick one to read.")).toBeVisible()
})

test("the Compare sentence goes the same way as the score above it", async ({ page }) => {
  await go(page, "/patterns?view=compare")
  // The demo journal reaches back about three weeks: this week and last week each have a scored week before them.
  for (let step = 0; step < 2; step++) {
    const scoreRow = page.getByTestId("compare-row").filter({ has: page.getByRole("rowheader", { name: "Score" }) })
    const numbers = ((await scoreRow.locator("td").first().innerText()).match(/\d+/g) ?? []).map(Number)
    expect(numbers, `step ${step}`).toHaveLength(2)
    const [before, after] = numbers
    const sentence = await page.getByTestId("compare-sentence").innerText()
    const expected = after > before ? `Score up from ${before} to ${after}` : after < before ? `Score down from ${before} to ${after}` : "Score the same"
    expect(sentence, `step ${step}`).toContain(expected)
    if (after < before) expect(sentence).not.toMatch(/more positive|better/i)
    await page.getByRole("button", { name: "Previous week" }).click()
  }
})

test.describe("Compare chart axis", () => {
  // East of UTC the demo's UTC timestamps used to read as tomorrow, and ticks every few entries repeated days.
  test.use({ timezoneId: "Asia/Ho_Chi_Minh" })
  test("no date on the Compare charts is after today", async ({ page }) => {
    await go(page, "/patterns?view=compare")
    const ticks = page.locator("[data-testid=compare-column] .recharts-xAxis .recharts-cartesian-axis-tick-value")
    await expect(ticks.first()).toBeVisible()
    // Read "today" and each label in the browser's time zone, not the test runner's (UTC on CI)
    const { labels, late } = await page.evaluate(() => {
      const d = new Date()
      const today = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
      const found = [...document.querySelectorAll("[data-testid=compare-column] .recharts-xAxis .recharts-cartesian-axis-tick-value")].map((t) => t.textContent ?? "")
      return { labels: found, late: found.filter((l) => new Date(`${l} ${d.getFullYear()}`).getTime() > today) }
    })
    expect(labels.length).toBeGreaterThan(3)
    expect(late).toEqual([])
  })
})

test("the Journal shows every entry whatever the period", async ({ page }) => {
  const list = [
    record({ id: "a1", date: daysAgo(0), snapshot: "Written today" }),
    record({ id: "c1", date: daysAgo(40), snapshot: "Written weeks ago" }),
  ]
  await page.route("**/api/**", (route) =>
    new URL(route.request().url()).pathname === "/api/entries"
      ? route.fulfill({ json: { success: true, entries: list } })
      : route.fulfill({ json: { success: true } }),
  )
  await page.addInitScript((uid) => {
    localStorage.setItem("pratyaksha-first-time-onboarding-completed", "true")
    localStorage.setItem(
      "pratyaksha-test-user",
      JSON.stringify({ uid, email: "e2e@example.com", displayName: "Eli Tester", photoURL: null, emailVerified: true }),
    )
  }, UID)
  await go(page, "/today")
  await expect(named(page, "This week")).toBeVisible()
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Journal" }).click()
  await expect(page.getByRole("button", { name: "All", exact: true })).toHaveAttribute("aria-pressed", "true")
  await expect(page.locator("[data-entry-id]")).toHaveCount(2)
  await expect(page.getByText("Written weeks ago").first()).toBeVisible()
})
