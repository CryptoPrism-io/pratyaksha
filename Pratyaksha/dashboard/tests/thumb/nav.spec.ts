import { test, expect, tabBar, settle, expectLayout } from "./helpers"

test.describe("signed out: tab bar and routing", () => {
  test("tab bar moves between all five places and marks the current one", async ({ page, open }) => {
    await open("/today")
    await settle(page)
    const bar = tabBar(page)
    await expect(bar).toBeVisible()
    const steps: [string, RegExp][] = [
      ["Journal", /\/journal$/],
      ["Patterns", /\/patterns$/],
      ["Chat", /\/chat$/],
      ["Today", /\/today$/],
    ]
    for (const [label, url] of steps) {
      await bar.getByRole("link", { name: label }).click()
      await expect(page).toHaveURL(url)
      await expect(bar.getByRole("link", { name: label })).toHaveAttribute("aria-current", "page")
      await expect(bar.locator("[aria-current=page]")).toHaveCount(1)
    }
    await bar.getByRole("link", { name: "Write" }).click()
    await expect(page).toHaveURL(/\/write$/)
  })

  test("Write keeps the tab bar and offers a way to start on an empty page", async ({ page, open }) => {
    await open("/write")
    await settle(page)
    await expect(page.getByLabel("Your entry")).toBeVisible()
    await expect(tabBar(page)).toBeVisible()
    const ideas = page.getByRole("region", { name: "Ideas to start" })
    await expect(ideas.getByRole("heading", { level: 1 })).toContainText(/Good (morning|afternoon|evening)/)
    await ideas.getByRole("button").first().click()
    await expect(page.locator("#write-prompt")).toBeVisible()
    await expect(ideas).toHaveCount(0)
    await page.getByRole("button", { name: "Remove prompt" }).click()
    await tabBar(page).getByRole("link", { name: "Journal" }).click()
    await expect(page).toHaveURL(/\/journal$/)
    await page.goBack()
    await expectLayout(page, "signedout-write")
  })

  test("welcome karma toast does not cover the Write header", async ({ page, open }) => {
    await open("/write")
    const toast = page.locator("[data-sonner-toast]").filter({ hasText: "Karma Gift" })
    await expect(toast).toBeVisible({ timeout: 5000 })
    await page.waitForTimeout(500)
    const header = (await page.locator("header").filter({ has: page.getByRole("status") }).last().boundingBox())!
    const box = (await toast.boundingBox())!
    if (box.y < header.y + header.height) await page.screenshot({ path: "tests/thumb/shots/write-toast-covers-close.png" })
    expect(box.y, "the toast starts below the date / draft row").toBeGreaterThanOrEqual(header.y + header.height - 1)
  })

  test("the three Patterns views switch from the bottom control", async ({ page, open }) => {
    await open("/patterns")
    await settle(page)
    const views = page.getByRole("radiogroup", { name: "Patterns view" })
    await expect(views.getByRole("radio", { name: "Overview" })).toHaveAttribute("aria-checked", "true")
    await views.getByRole("radio", { name: "Summaries" }).click()
    await expect(page).toHaveURL(/view=summaries/)
    await expect(views.getByRole("radio", { name: "Summaries" })).toHaveAttribute("aria-checked", "true")
    await expectLayout(page, "signedout-patterns-summaries")
    await views.getByRole("radio", { name: "Compare" }).click()
    await expect(page).toHaveURL(/view=compare/)
    await expect(page.locator("#compare-title")).toBeVisible()
    await expectLayout(page, "signedout-patterns-compare")
    await views.getByRole("radio", { name: "Overview" }).click()
    await expect(tabBar(page).getByRole("link", { name: "Patterns" })).toHaveAttribute("aria-current", "page")
  })

  const redirects: [string, RegExp][] = [
    ["/dashboard", /\/today$/],
    ["/logs", /\/write$/],
    ["/logs?view=entries", /\/journal/],
    ["/insights", /\/patterns\?view=summaries/],
    ["/compare", /\/patterns\?view=compare/],
  ]
  for (const [from, to] of redirects) {
    test(`classic ${from} redirects to its thumb home`, async ({ page, open }) => {
      await open(from)
      await expect(page).toHaveURL(to)
      await settle(page)
      await expect(page.locator("body")).not.toContainText(/NaN|undefined/)
    })
  }

  test("tab bar is present on every thumb screen", async ({ page, open }) => {
    for (const p of ["/today", "/journal", "/write", "/patterns", "/patterns?view=compare", "/chat"]) {
      await open(p)
      await settle(page)
      await expect(tabBar(page), p).toBeVisible()
    }
  })
})

test.describe("classic mode", () => {
  test("?desktop=classic at 1280px renders classic pages and new routes bounce back", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false })
    await context.addInitScript(() => localStorage.setItem("pratyaksha-first-time-onboarding-completed", "true"))
    const page = await context.newPage()
    await page.route("**/api/**", (r) => r.fulfill({ json: { success: true, entries: [] } }))
    const base = "http://localhost:4191"
    for (const p of ["/dashboard", "/logs", "/insights", "/compare"]) {
      // Computers default to the new desktop; ?desktop=classic opts a device back into the classic pages
      await page.goto(`${base}${p}?desktop=classic`)
      await settle(page)
      await expect(page).toHaveURL(new RegExp(`${p}`))
      await expect(tabBar(page)).toHaveCount(0)
    }
    const bounces: [string, RegExp][] = [
      ["/today", /\/dashboard$/],
      ["/write", /\/logs$/],
      ["/journal", /\/logs/],
      ["/patterns?view=compare", /\/compare$/],
      ["/patterns?view=summaries", /\/insights$/],
      ["/patterns", /\/dashboard$/],
    ]
    for (const [from, to] of bounces) {
      await page.goto(`${base}${from}`)
      await expect(page, from).toHaveURL(to)
    }
    await context.close()
  })

  test("?ui=classic on a phone also renders classic pages", async ({ page, open }) => {
    await open("/dashboard?ui=classic")
    await settle(page)
    await expect(page).toHaveURL(/\/dashboard/)
    await expect(tabBar(page)).toHaveCount(0)
  })
})
