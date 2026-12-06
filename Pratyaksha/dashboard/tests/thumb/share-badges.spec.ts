import type { Page } from "@playwright/test"
import { test, expect, record, daysAgo, expectLayout, UID } from "./helpers"

const SEEN_KEY = `becoming.badges.seen.v1:${UID}`
/** One entry a day for the last `n` days, ending today. */
const streak = (n: number) => Array.from({ length: n }, (_, i) => record({ id: `s${i}`, date: daysAgo(i) }))

const shelf = (page: Page) => page.getByTestId("badge-shelf")
const earnedList = (page: Page) => page.getByRole("list", { name: "Badges you have earned" })
const news = (page: Page) => page.getByTestId("badge-news")

/** The shelf only exists once the journal has loaded, so every read waits for it. */
async function shelfReady(page: Page) {
  await expect(page.getByRole("heading", { level: 2, name: "Badges" })).toBeVisible()
  await expect(shelf(page)).toBeVisible()
  await page.addStyleTag({ content: "[data-sonner-toaster]{display:none !important}" })
}

/** Today has loaded its journal once the streak line under the greeting is there. */
async function todayReady(page: Page) {
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await expect(page.locator("[data-soul='bloom']").first()).toBeVisible()
}

/** What this device has already announced, set once so a reload keeps what the app wrote. */
async function alreadySeen(page: Page, seen: string[]) {
  await page.addInitScript(
    ({ key, seen }) => {
      try {
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ seen }))
      } catch {
        /* storage blocked */
      }
    },
    { key: SEEN_KEY, seen },
  )
}

test.describe("Badges, phone, signed out", () => {
  test("the demo journal shows earned badges, the next one and the rest, and fits the screen", async ({ page, open }) => {
    await open("/profile")
    await shelfReady(page)
    const first = earnedList(page).getByRole("listitem").filter({ hasText: "First page" })
    await expect(first).toContainText("You wrote your first entry.")
    await expect(first.getByRole("button", { name: "Share First page" })).toBeVisible()
    await expect(page.locator("#badges")).toContainText(/You have \d+ of 12\./)
    await expect(page.locator("#badges")).toContainText(/demo journal, not yours\./)
    await expect(page.getByRole("list", { name: "Still to come" }).getByRole("listitem").first()).toBeVisible()
    expect(await page.locator("#badges").innerText()).not.toContain("!")
    await page.locator("#badges").scrollIntoViewIfNeeded()
    await expectLayout(page, "badges-demo")
  })

  test("the section still shows with the unlock journey switched off", async ({ page, open }) => {
    await open("/profile?gamify=off")
    await shelfReady(page)
    await expect(earnedList(page).getByRole("listitem").first()).toBeVisible()
  })
})

test.describe("Badges, phone, signed in", () => {
  test.use({ signedIn: true })

  test("no entries: a welcome, the first badge as next, and one thing to do", async ({ page, open, api }) => {
    api.entries = []
    await open("/profile")
    await shelfReady(page)
    await expect(page.locator("#badges")).toContainText("Your badges will gather here as you write. The first is one entry away.")
    const next = page.getByTestId("badge-next")
    await expect(next).toContainText("First page")
    await expect(next).toContainText("One entry away.")
    await expect(next.getByRole("link", { name: "Write an entry" })).toHaveAttribute("href", "/write")
    await expect(earnedList(page)).toHaveCount(0)
    await expect(page.getByRole("button", { name: /^Share / })).toHaveCount(0)
    await expect(page.locator("#badges svg[data-earned='true']")).toHaveCount(0)
    await expectLayout(page, "badges-empty")
  })

  test("nine days in a row: two earned with their sentences, and the next says how far", async ({ page, open, api }) => {
    api.entries = streak(9)
    await open("/profile")
    await shelfReady(page)
    const rows = earnedList(page).getByRole("listitem")
    await expect(rows).toHaveCount(2)
    await expect(rows.nth(0)).toContainText("First page")
    await expect(rows.nth(1)).toContainText("Seven days")
    await expect(rows.nth(1)).toContainText("You wrote seven days in a row.")
    await expect(rows.nth(1).locator("svg[data-badge='streak-7']")).toHaveAttribute("data-earned", "true")
    await expect(rows.nth(1).getByRole("button", { name: "Share Seven days" })).toBeEnabled()
    const next = page.getByTestId("badge-next")
    await expect(next).toContainText("Two weeks")
    await expect(next).toContainText("5 more days in a row.")
    await expect(next.locator("svg")).toHaveAttribute("data-earned", "false")
    await expect(page.locator("#badges")).toContainText("You have 2 of 12.")
  })

  test("sharing a win elsewhere adds the badge without a reload", async ({ page, open, api }) => {
    api.entries = streak(2)
    await open("/profile")
    await shelfReady(page)
    await expect(earnedList(page).getByRole("listitem")).toHaveCount(1)
    await page.evaluate((uid) => {
      localStorage.setItem(`becoming.share.v1:${uid}`, JSON.stringify({ sharedOn: "2026-12-06" }))
      window.dispatchEvent(new Event("becoming:shared"))
    }, UID)
    await expect(earnedList(page).getByRole("listitem").filter({ hasText: "Shared a win" })).toBeVisible()
  })

  test("the journal failing to load says so and offers to try again", async ({ page, open, api }) => {
    api.handler = (call, route) => {
      if (call.method === "GET" && call.path.startsWith("/api/entries")) {
        void route.fulfill({ status: 500, json: { success: false } })
        return true
      }
    }
    await open("/profile")
    await expect(page.locator("#badges")).toContainText("Your badges could not be loaded.", { timeout: 30_000 })
    await expect(page.locator("#badges").getByRole("button", { name: "Try again" })).toBeVisible()
    await expect(shelf(page)).toHaveCount(0)
  })
})

test.describe("A newly earned badge on Today, phone", () => {
  test.use({ signedIn: true })

  test("an existing writer is not shown their history the first time", async ({ page, open, api }) => {
    api.entries = streak(9)
    await open("/today")
    await todayReady(page)
    await expect.poll(() => page.evaluate((k) => localStorage.getItem(k), SEEN_KEY)).toContain("streak-7")
    await expect(news(page)).toHaveCount(0)
  })

  test("a badge earned since the last visit is said once, and leads to the badges", async ({ page, open, api }) => {
    api.entries = streak(9)
    await alreadySeen(page, ["first-entry"])
    await open("/today")
    await todayReady(page)
    await expect(news(page)).toHaveText(/New badge: Seven days\. You wrote seven days in a row\./)
    await expect(news(page)).toHaveAttribute("href", "/profile#badges")
    await expectLayout(page, "badge-news")

    await page.reload()
    await todayReady(page)
    await expect.poll(() => page.evaluate((k) => localStorage.getItem(k), SEEN_KEY)).toContain("streak-7")
    await expect(news(page)).toHaveCount(0)
  })

  test("following the line lands on the Badges section", async ({ page, open, api }) => {
    api.entries = streak(9)
    await alreadySeen(page, ["first-entry"])
    await open("/today")
    await todayReady(page)
    await news(page).click()
    await shelfReady(page)
    await expect(page.getByRole("heading", { level: 2, name: "Badges" })).toBeInViewport()
  })

  test("a first entry written today is news even on a first visit", async ({ page, open, api }) => {
    api.entries = streak(1)
    await open("/today")
    await todayReady(page)
    await expect(news(page)).toHaveText(/New badge: First page\. You wrote your first entry\./)
  })
})
