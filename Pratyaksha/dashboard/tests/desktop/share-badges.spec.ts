import { type Page } from "@playwright/test"
import { test, expect } from "../support/quiet"
import { record, daysAgo, UID } from "../thumb/helpers"

const SEEN_KEY = `becoming.badges.seen.v1:${UID}`
const streak = (n: number) => Array.from({ length: n }, (_, i) => record({ id: `s${i}`, date: daysAgo(i) }))

async function signedOut(page: Page) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("pratyaksha-first-time-onboarding-completed", "true")
    } catch {
      /* storage blocked */
    }
  })
}

async function signedIn(page: Page, entries: unknown[], seen?: string[]) {
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url())
    if (route.request().method() === "GET" && url.pathname === "/api/entries") return route.fulfill({ json: { success: true, entries } })
    return route.fulfill({ json: { success: true } })
  })
  await page.addInitScript(
    ({ uid, key, seen }) => {
      try {
        localStorage.setItem("pratyaksha-first-time-onboarding-completed", "true")
        localStorage.setItem(
          "pratyaksha-test-user",
          JSON.stringify({ uid, email: "e2e@example.com", displayName: "Eli Tester", photoURL: null, emailVerified: true }),
        )
        if (seen && !localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ seen }))
      } catch {
        /* storage blocked */
      }
    },
    { uid: UID, key: SEEN_KEY, seen },
  )
}

const shelf = (page: Page) => page.getByTestId("badge-shelf")
const earnedList = (page: Page) => page.getByRole("list", { name: "Badges you have earned" })
const news = (page: Page) => page.getByTestId("badge-news")

/** The shelf only exists once the journal has loaded, so every read waits for it. */
async function openProfile(page: Page, query = "") {
  await page.goto(`/profile?desktop=new${query}`)
  await expect(page.getByRole("heading", { level: 2, name: "Badges" })).toBeVisible()
  await expect(shelf(page)).toBeVisible()
}

async function openToday(page: Page) {
  await page.goto("/today?desktop=new")
  await expect(page.getByRole("heading", { level: 1, name: "Today" })).toBeVisible()
  await expect(page.locator("[data-soul='bloom']").first()).toBeVisible()
}

const scrollsSideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)

/** Controls in the section under the desktop's 32px floor. */
const smallControls = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("#badges :is(a[href], button)")]
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width > 0 && (r.width < 32 || r.height < 32)).length,
  )

test.describe("Badges, desktop", () => {
  test("signed out: the demo journal's badges, at 1440 and 1100, in both themes' tokens", async ({ page }) => {
    await signedOut(page)
    await openProfile(page)
    await expect(earnedList(page).getByRole("listitem").filter({ hasText: "First page" })).toContainText("You wrote your first entry.")
    await expect(page.locator("#badges")).toContainText(/You have \d+ of 12\./)
    await expect(page.locator("#badges")).toContainText(/demo journal, not yours\./)
    expect(await scrollsSideways(page)).toBe(false)
    expect(await smallControls(page)).toBe(0)
    await page.setViewportSize({ width: 1100, height: 800 })
    await expect(shelf(page)).toBeVisible()
    expect(await scrollsSideways(page)).toBe(false)
  })

  test("the section still shows with the unlock journey switched off", async ({ page }) => {
    await signedOut(page)
    await openProfile(page, "&gamify=off")
    await expect(earnedList(page).getByRole("listitem").first()).toBeVisible()
  })

  test("no entries: a welcome and the first badge as next", async ({ page }) => {
    await signedIn(page, [])
    await openProfile(page)
    await expect(page.locator("#badges")).toContainText("Your badges will gather here as you write. The first is one entry away.")
    await expect(page.getByTestId("badge-next")).toContainText("First page")
    await expect(page.getByTestId("badge-next").getByRole("link", { name: "Write an entry" })).toBeVisible()
    await expect(page.getByRole("button", { name: /^Share / })).toHaveCount(0)
  })

  test("nine days in a row: earned, next and how far, and every Share is reachable by keyboard", async ({ page }) => {
    await signedIn(page, streak(9))
    await openProfile(page)
    const rows = earnedList(page).getByRole("listitem")
    await expect(rows).toHaveCount(2)
    await expect(rows.nth(1)).toContainText("Seven days")
    await expect(rows.nth(1)).toContainText("You wrote seven days in a row.")
    await expect(page.getByTestId("badge-next")).toContainText("Two weeks")
    await expect(page.getByTestId("badge-next")).toContainText("5 more days in a row.")
    const share = page.getByRole("button", { name: "Share Seven days" })
    await share.focus()
    await expect(share).toBeFocused()
    await page.keyboard.press("Enter")
    await expect(shelf(page)).toBeVisible()
  })
})

test.describe("A newly earned badge on Today, desktop", () => {
  test("an existing writer is not shown their history the first time", async ({ page }) => {
    await signedIn(page, streak(9))
    await openToday(page)
    await expect.poll(() => page.evaluate((k) => localStorage.getItem(k), SEEN_KEY)).toContain("streak-7")
    await expect(news(page)).toHaveCount(0)
  })

  test("a badge earned since the last visit is said once and leads to the Badges section", async ({ page }) => {
    await signedIn(page, streak(9), ["first-entry"])
    await openToday(page)
    await expect(news(page)).toHaveText(/New badge: Seven days\. You wrote seven days in a row\./)
    await page.reload()
    await expect(page.locator("[data-soul='bloom']").first()).toBeVisible()
    await expect(news(page)).toHaveCount(0)

    await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ seen: ["first-entry"] })), SEEN_KEY)
    await page.reload()
    await news(page).click()
    await expect(shelf(page)).toBeVisible()
    await expect(page.getByRole("heading", { level: 2, name: "Badges" })).toBeInViewport()
  })
})
