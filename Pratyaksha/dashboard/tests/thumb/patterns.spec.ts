import type { Page } from "@playwright/test"
import { test, expect, settle, expectLayout, addressesOf, weekEntries, iso } from "./helpers"

const UNIT_LANDS_ON = { Day: "Today", Week: "This week", Month: "This month", "All time": "All time" } as const

/** Opens the "Period:" button, picks a unit in its sheet, steps back `back` times, and closes the sheet. */
async function choosePeriod(page: Page, unit: keyof typeof UNIT_LANDS_ON, back = 0) {
  await page.getByRole("button", { name: /^Period:/ }).click()
  const sheet = page.getByRole("dialog", { name: "Period" })
  await sheet.getByRole("radiogroup", { name: "Show by" }).getByRole("radio", { name: unit }).click()
  for (let i = 0; i < back; i++) await sheet.getByRole("button", { name: /^Previous/ }).click()
  await sheet.getByRole("button", { name: "Done" }).click()
  await expect(sheet).toHaveCount(0)
  if (back === 0) await expect(page.getByRole("button", { name: `Period: ${UNIT_LANDS_ON[unit]}. Change` })).toBeVisible()
}

test.use({ signedIn: true })

const BAD = /NaN|undefined|\b0%/

test.describe("signed in: Today and Patterns with data", () => {
  test("Today shows real counts, streak and a week strip with filled days", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await open("/today")
    await settle(page)
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Eli")
    await expect(page.getByText(/^All time: 5 entries/)).toBeVisible()
    await choosePeriod(page, "Week")
    await expect(page.getByText(/you wrote 3 entries/)).toBeVisible()
    await expect(page.getByText(/67% were positive, up from 50%/)).toBeVisible()
    const filled = page.getByRole("button", { name: /: [1-9]\d* entr/ })
    expect(await filled.count()).toBeGreaterThanOrEqual(1)
    await expect(page.locator("body")).not.toContainText(/NaN|undefined/)
    await expectLayout(page, "today-data")
  })

  test("tapping a day in Today's week strip opens the Journal filtered to that day", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await open("/today")
    await settle(page)
    // The Journal takes the day from its address and then tidies the address, so look at where the tap led.
    const visited = addressesOf(page)
    await page.getByRole("button", { name: /^Today, .*: [1-9]\d* entr/ }).click()
    await expect.poll(() => visited).toContainEqual(expect.stringMatching(new RegExp(`/journal\\?.*date=${iso(new Date())}`)))
    await expect(page.getByRole("button", { name: /^Clear filter Day:/ })).toBeVisible()
    await expect(page.getByText("Summary w1")).toBeVisible()
    await expect(page.getByText("Summary l1")).toHaveCount(0)
  })

  test("Patterns Overview and Compare rows carry real values", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await open("/patterns")
    await settle(page)
    await expect(page.locator("body")).not.toContainText(/NaN|undefined/)
    await expectLayout(page, "patterns-overview-data")
    await page.getByRole("radio", { name: "Compare" }).click()
    await expect(page.getByText("Pick a day, week or month to compare.")).toBeVisible()
    await page.getByRole("button", { name: "This week", exact: true }).click()
    await expect(page.getByRole("button", { name: "Period: This week. Change" })).toBeVisible()
    const dl = page.locator("dl")
    await expect(dl).toBeVisible()
    const entriesRow = dl.locator("div", { hasText: "Entries" }).first()
    await expect(entriesRow).toContainText("2")
    await expect(entriesRow).toContainText("3")
    await expect(entriesRow).toContainText("up")
    await expect(dl).toContainText("Share positive")
    await expect(dl).toContainText("67%")
    await expect(dl).toContainText("50%")
    await expect(page.locator("body")).not.toContainText(/NaN|undefined/)
    await expectLayout(page, "patterns-compare-data")
  })

  test("Summaries renders without NaN", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await open("/patterns?view=summaries")
    await settle(page)
    await expect(page.locator("body")).not.toContainText(/NaN|undefined/)
    await expectLayout(page, "patterns-summaries-data")
  })
})

test.describe("signed in: empty states", () => {
  for (const [name, url] of [
    ["today", "/today"],
    ["overview", "/patterns"],
    ["summaries", "/patterns?view=summaries"],
    ["compare", "/patterns?view=compare"],
  ] as const) {
    test(`${name} with zero entries has a Write action and no NaN/undefined/0%`, async ({ page, open, api }) => {
      api.entries = []
      await open(url)
      await settle(page)
      await expect(page.getByRole("link", { name: /^Write/ }).first()).toBeVisible()
      const text = await page.locator("main").innerText()
      expect(text).not.toMatch(BAD)
      await expectLayout(page, `empty-${name}`)
    })
  }

  test("entries API failure on Today shows Try again", async ({ page, open, api }) => {
    api.handler = async (c, route) => {
      if (c.path === "/api/entries") {
        await route.fulfill({ status: 500, json: { success: false } })
        return true
      }
    }
    await open("/today")
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible({ timeout: 20_000 })
    await expect(page.locator("main")).not.toContainText(/NaN|undefined|Error:/)
    await expectLayout(page, "today-error")
  })
})

test.describe("period control", () => {
  test("Month on Today carries to Patterns Overview", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await open("/today")
    await settle(page)
    await choosePeriod(page, "Month")
    await expect(page.getByText(/this month you wrote/i).first()).toBeVisible()
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Patterns" }).click()
    await expect(page.getByRole("button", { name: "Period: This month. Change" })).toBeVisible()
  })

  test("stepping back a week on Summaries moves Today and Compare to that week too", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await open("/patterns?view=summaries")
    await settle(page)
    await choosePeriod(page, "Week", 1)
    await expect(page.getByRole("button", { name: "Period: Last week. Change" })).toBeVisible()
    await expect(page.getByRole("heading", { name: "Last week" })).toBeVisible()
    await page.getByRole("radio", { name: "Compare" }).click()
    await expect(page.getByRole("heading", { name: /^Last week vs / })).toBeVisible()
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Today" }).click()
    await expect(page.getByRole("button", { name: "Period: Last week. Change" })).toBeVisible()
    await expect(page.getByText(/^Last week you wrote 2 entries/)).toBeVisible()
  })

  test("Previous and Next step through time; Next is disabled at the present", { tag: "@quick" }, async ({ page, open, api }) => {
    api.entries = weekEntries()
    await open("/patterns?view=compare")
    await settle(page)
    await choosePeriod(page, "Week")
    const next = page.getByRole("button", { name: "Next week" })
    await expect(next).toBeDisabled()
    await page.getByRole("button", { name: "Previous week" }).click()
    await expect(next).toBeEnabled()
    await expect(page.getByRole("button", { name: "Period: Last week. Change" })).toBeVisible()
    await expect(page.locator("body")).not.toContainText(/NaN|undefined/)
  })

  test("the Journal lists every entry whatever the period", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await open("/today")
    await settle(page)
    await choosePeriod(page, "Week")
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Journal" }).click()
    await expect(page.getByText("Summary w1")).toBeVisible()
    await expect(page.getByText("Summary l1")).toBeVisible()
  })
})
