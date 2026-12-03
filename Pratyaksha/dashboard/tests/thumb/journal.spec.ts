import { test, expect, settle, expectLayout, record, daysAgo, tabBar } from "./helpers"

test.use({ signedIn: true })

function mixed() {
  return [
    record({ id: "d1", date: daysAgo(0), mode: "Calm", snapshot: "Done one", starred: false }),
    record({ id: "d2", date: daysAgo(1), mode: "Anxious", sentiment: "Negative", snapshot: "Done two" }),
    record({ id: "p1", date: daysAgo(1), status: "pending", text: "pending words" }),
    record({ id: "f1", date: daysAgo(2), status: "failed", text: "failed words" }),
  ]
}

test.describe("signed in: Journal", () => {
  test("pending and failed cards name their state and show the person's words; banner counts them", async ({ page, open, api }) => {
    api.entries = mixed()
    await open("/journal")
    await settle(page)
    await expect(page.getByText("Waiting for analysis", { exact: true })).toHaveCount(1)
    await expect(page.getByText("Analysis did not finish", { exact: true })).toHaveCount(1)
    await expect(page.getByText("pending words", { exact: true })).toBeVisible()
    await expect(page.getByText("failed words", { exact: true })).toBeVisible()
    await expect(page.getByText("Done one")).toBeVisible()
    await expect(page.getByRole("region", { name: "Entries waiting for analysis" })).toContainText("2 entries waiting for analysis")
    await expectLayout(page, "journal-mixed")
  })

  test("Retry calls reprocess for each waiting entry and the banner clears", async ({ page, open, api }) => {
    api.entries = mixed()
    api.handler = async (c, route) => {
      if (c.method === "POST" && /\/api\/entry\/.+\/reprocess/.test(c.path)) {
        const id = c.path.split("/")[3]
        api.entries = api.entries.map((e) => ((e as { id: string }).id === id ? record({ id, date: daysAgo(1), snapshot: `Fixed ${id}` }) : e))
        await route.fulfill({ json: { success: true, entry: { id, fields: {} }, processing: undefined } })
        return true
      }
    }
    await open("/journal")
    await settle(page)
    await page.getByRole("button", { name: "Retry" }).click()
    await expect(page.getByRole("region", { name: "Entries waiting for analysis" })).toHaveCount(0)
    const reprocess = api.calls.filter((c) => c.path.endsWith("/reprocess"))
    expect(reprocess.map((c) => c.path).sort()).toEqual(["/api/entry/f1/reprocess", "/api/entry/p1/reprocess"])
    await expect(page.getByText(/^(Waiting for analysis|Analysis did not finish)$/)).toHaveCount(0)
  })

  test("a failing Retry keeps the banner and says why", async ({ page, open, api }) => {
    api.entries = mixed()
    api.handler = async (c, route) => {
      if (c.path.endsWith("/reprocess")) {
        await route.fulfill({ status: 500, json: { success: false } })
        return true
      }
    }
    await open("/journal")
    await settle(page)
    await page.getByRole("button", { name: "Retry" }).click()
    await expect(page.getByRole("status").filter({ hasText: /server|try/i })).toBeVisible()
    await expect(page.getByRole("region", { name: "Entries waiting for analysis" })).toBeVisible()
    await expectLayout(page, "journal-retry-failed")
  })

  test("opening a card then starring calls the bookmark endpoint", async ({ page, open, api }) => {
    api.entries = mixed()
    await open("/journal")
    await settle(page)
    await page.getByText("Done one").click()
    const sheet = page.getByRole("dialog")
    await expect(sheet).toBeVisible()
    await page.waitForTimeout(800)
    await expectLayout(page, "journal-entry-sheet")
    await sheet.getByRole("button", { name: /^star/i }).click()
    await expect.poll(() => api.calls.find((c) => c.path === "/api/entry/d1/bookmark")?.body).toEqual({ bookmarked: true })
  })

  test("swipe actions Star calls the bookmark endpoint", async ({ page, open, api }) => {
    api.entries = mixed()
    await open("/journal")
    await settle(page)
    // The backlog banner arrives after the list and pushes the cards down; measure once it is in place.
    await expect(page.getByRole("region", { name: "Entries waiting for analysis" })).toBeVisible()
    const card = page.getByText("Done one").locator("xpath=ancestor::*[@role='button'][1]")
    const b = (await card.boundingBox())!
    // Switch the page into touch mode on a spot that does nothing (a corner tap can hit the logo link).
    await page.getByRole("heading", { name: "Journal", level: 1 }).tap()
    const cdp = await page.context().newCDPSession(page)
    const y = b.y + b.height / 2
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: b.x + b.width - 20, y }] })
    for (let i = 1; i <= 8; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: b.x + b.width - 20 - i * 25, y }] })
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
    const star = page.getByRole("button", { name: /^Star$/ })
    await expect(star).toBeVisible()
    await star.click()
    await expect.poll(() => api.calls.some((c) => c.path === "/api/entry/d1/bookmark")).toBe(true)
  })

  test("delete sits behind More, asks first, and only calls the API after confirming", async ({ page, open, api }) => {
    api.entries = mixed()
    await open("/journal")
    await settle(page)
    await page.getByText("Done two").click()
    await page.getByRole("dialog").getByRole("button", { name: "More" }).click()
    await page.getByRole("dialog", { name: "More" }).getByRole("button", { name: "Delete entry" }).click()
    const confirm = page.getByRole("dialog", { name: "Delete this entry?" })
    await expect(confirm).toBeVisible()
    expect(api.calls.some((c) => c.method === "DELETE")).toBe(false)
    await page.waitForTimeout(800)
    await expectLayout(page, "journal-delete-confirm")
    await confirm.getByRole("button", { name: "Keep it" }).click()
    await expect(confirm).toHaveCount(0)
    expect(api.calls.some((c) => c.method === "DELETE")).toBe(false)
    await page.getByRole("dialog").getByRole("button", { name: "More" }).click()
    await page.getByRole("dialog", { name: "More" }).getByRole("button", { name: "Delete entry" }).click()
    await page.getByRole("dialog", { name: "Delete this entry?" }).getByRole("button", { name: "Yes, delete this entry" }).click()
    await expect.poll(() => api.calls.find((c) => c.method === "DELETE")?.path).toBe("/api/entry/d2")
    await expect(page.getByRole("dialog")).toHaveCount(0)
  })

  test("Back closes the More sheet, then the entry sheet, and stays on Journal", async ({ page, open, api }) => {
    api.entries = mixed()
    await open("/journal")
    await settle(page)
    await page.getByText("Done two").click()
    const entry = page.getByRole("dialog", { name: "Done two" })
    await expect(entry).toBeVisible()
    await entry.getByRole("button", { name: "More" }).click()
    const more = page.getByRole("dialog", { name: "More" })
    await expect(more).toBeVisible()
    await page.goBack()
    await expect(more).toHaveCount(0)
    await expect(entry).toBeVisible()
    await page.goBack()
    await expect(page.getByRole("dialog")).toHaveCount(0)
    await expect(page).toHaveURL(/\/journal/)
    await expect(page.getByText("Done one")).toBeVisible()
  })

  test("deep link /journal?mode=Anxious filters, shows a clearable chip", async ({ page, open, api }) => {
    api.entries = mixed()
    await open("/journal?mode=Anxious")
    await settle(page)
    await expect(page.getByText("Done two")).toBeVisible()
    await expect(page.getByText("Done one")).toHaveCount(0)
    const chip = page.getByRole("button", { name: "Clear filter Mood: Anxious" })
    await expect(chip).toBeVisible()
    await expectLayout(page, "journal-mode-filter")
    await chip.click()
    await expect(page.getByText("Done one")).toBeVisible()
    await expect(chip).toHaveCount(0)
  })

  test("deep link that matches nothing offers Clear filters", async ({ page, open, api }) => {
    api.entries = mixed()
    await open("/journal?mode=Nonexistent")
    await settle(page)
    await expect(page.getByText("No entries match")).toBeVisible()
    await page.getByRole("button", { name: "Clear filters" }).click()
    await expect(page.getByText("Done one")).toBeVisible()
  })

  test("empty journal offers Write", async ({ page, open, api }) => {
    api.entries = []
    await open("/journal")
    await settle(page)
    await expect(page.getByRole("link", { name: /Write your first entry/ })).toBeVisible()
    await expect(page.locator("body")).not.toContainText(/NaN|undefined/)
    await expectLayout(page, "journal-empty")
  })

  test("entries API failure shows a retryable error, not a raw error", async ({ page, open, api }) => {
    api.handler = async (c, route) => {
      if (c.path === "/api/entries") {
        await route.fulfill({ status: 500, json: { success: false } })
        return true
      }
    }
    await open("/journal")
    await expect(page.getByText("Could not load your journal")).toBeVisible({ timeout: 20_000 })
    await expect(page.locator("body")).not.toContainText(/Error:|undefined|\[object/)
    await expectLayout(page, "journal-error")
  })
})
