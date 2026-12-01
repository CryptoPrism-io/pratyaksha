import { test, expect, settle, expectLayout, weekEntries } from "./helpers"

test.use({ signedIn: true })

const BAD = /NaN|undefined|\b0%/

test.describe("signed in: Today and Patterns with data", () => {
  test("Today shows real counts, streak and a week strip with filled days", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await open("/today")
    await settle(page)
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Eli")
    await expect(page.getByText(/Across all 5 entries/)).toBeVisible()
    await page.getByRole("radiogroup", { name: "Period" }).getByRole("radio", { name: "Week" }).click()
    await expect(page.getByText(/you wrote 3 entries/)).toBeVisible()
    await expect(page.getByText(/67% were positive, up from 50%/)).toBeVisible()
    const filled = page.getByRole("button", { name: /: [1-9]\d* entr/ })
    expect(await filled.count()).toBeGreaterThanOrEqual(1)
    await expect(page.locator("body")).not.toContainText(/NaN|undefined/)
    await expectLayout(page, "today-data")
  })

  test("Patterns Overview and Compare rows carry real values", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await open("/patterns")
    await settle(page)
    await expect(page.locator("body")).not.toContainText(/NaN|undefined/)
    await expectLayout(page, "patterns-overview-data")
    await page.getByRole("radio", { name: "Compare" }).click()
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
    await page.getByRole("radiogroup", { name: "Period" }).getByRole("radio", { name: "Month" }).click()
    await expect(page.getByText(/This month you wrote|^This month/i).first()).toBeVisible()
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Patterns" }).click()
    await expect(page.getByRole("radiogroup", { name: "Period" }).getByRole("radio", { name: "Month" })).toHaveAttribute("aria-checked", "true")
  })

  test("Day/Week/Month on Summaries carries to Compare", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await open("/patterns?view=summaries")
    await settle(page)
    const length = page.getByRole("radiogroup", { name: "Period length" })
    await length.getByRole("radio", { name: "Month" }).click()
    await page.getByRole("radio", { name: "Compare" }).click()
    await expect(page.getByRole("radiogroup", { name: "Period length" }).getByRole("radio", { name: "Month" })).toHaveAttribute("aria-checked", "true")
    await page.getByRole("radiogroup", { name: "Period length" }).getByRole("radio", { name: "Day" }).click()
    await page.getByRole("radio", { name: "Summaries" }).click()
    await expect(page.getByRole("radiogroup", { name: "Period length" }).getByRole("radio", { name: "Day" })).toHaveAttribute("aria-checked", "true")
  })

  test("Previous and Next step through time; Next is disabled at the present", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await open("/patterns?view=compare")
    await settle(page)
    const next = page.getByRole("button", { name: "Next" })
    await expect(next).toBeDisabled()
    await page.getByRole("button", { name: "Previous" }).click()
    await expect(next).toBeEnabled()
    await expect(page.locator("body")).not.toContainText(/NaN|undefined/)
  })
})
