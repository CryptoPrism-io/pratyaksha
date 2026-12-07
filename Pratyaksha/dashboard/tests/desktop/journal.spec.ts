import { type Page } from "@playwright/test"
import { test, expect } from "../support/quiet"
import { record, daysAgo, UID } from "../thumb/helpers"

interface Call {
  method: string
  path: string
}

function entries() {
  return [
    record({ id: "a1", date: daysAgo(0), mode: "Calm", snapshot: "Calm morning walk", type: "Reflection", nextAction: "Walk again" }),
    record({ id: "a2", date: daysAgo(0), mode: "Hopeful", snapshot: "Hopeful about the launch", type: "Work" }),
    record({ id: "b1", date: daysAgo(1), mode: "Anxious", sentiment: "Negative", snapshot: "Anxious before the call", type: "Work" }),
    record({ id: "c1", date: daysAgo(20), mode: "Calm", snapshot: "Quiet old evening", type: "Reflection", starred: true }),
    record({ id: "p1", date: daysAgo(1), status: "pending", text: "words still waiting" }),
  ]
}

async function setup(page: Page, opts: { list?: Record<string, unknown>[]; signedIn?: boolean } = {}) {
  const calls: Call[] = []
  const list = opts.list ?? entries()
  await page.route("**/api/**", async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    calls.push({ method: req.method(), path: url.pathname })
    if (req.method() === "GET" && url.pathname === "/api/entries") {
      return route.fulfill({ json: { success: true, entries: list } })
    }
    return route.fulfill({ json: { success: true } })
  })
  await page.addInitScript(
    ({ signedIn, uid }) => {
      try {
        localStorage.setItem("pratyaksha-first-time-onboarding-completed", "true")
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
    { signedIn: opts.signedIn ?? true, uid: UID },
  )
  return calls
}

const open = async (page: Page, url = "/journal?desktop=new") => {
  await page.goto(url)
  await expect(page.getByRole("heading", { level: 1, name: "Journal" })).toBeVisible()
}
const list = (page: Page) => page.getByRole("navigation", { name: "Entries" })
const reading = (page: Page) => page.getByRole("article", { name: "Selected entry" })

test("the list is grouped by day with mood, type and the one-line summary", async ({ page }) => {
  await setup(page)
  await open(page)
  await expect(list(page).getByRole("region", { name: "Today" })).toContainText("Calm morning walk")
  await expect(list(page).getByRole("region", { name: "Yesterday" })).toContainText("Anxious before the call")
  await expect(list(page).getByRole("region", { name: "Yesterday" })).toContainText("Waiting for analysis")
  await expect(list(page).getByRole("button", { name: /Calm.*Reflection.*Calm morning walk/ })).toBeVisible()
})

test("selecting an entry shows it on the right and puts it in the URL; Back returns", async ({ page }) => {
  await setup(page)
  await open(page)
  await list(page).getByRole("button", { name: /Anxious before the call/ }).click()
  await expect(page).toHaveURL(/entry=b1/)
  await expect(reading(page)).toContainText("Anxious before the call")
  await expect(reading(page)).toContainText("Negative tone")
  await list(page).getByRole("button", { name: /Quiet old evening/ }).click()
  await expect(page).toHaveURL(/entry=c1/)
  await page.goBack()
  await expect(page).toHaveURL(/entry=b1/)
  await expect(reading(page)).toContainText("Anxious before the call")
})

test("a link with ?entry opens that entry", async ({ page }) => {
  await setup(page)
  await open(page, "/journal?desktop=new&entry=c1")
  await expect(reading(page)).toContainText("Quiet old evening")
})

test("pending entries say so plainly", async ({ page }) => {
  await setup(page)
  await open(page, "/journal?desktop=new&entry=p1")
  await expect(reading(page)).toContainText("Waiting for analysis")
  await expect(reading(page)).toContainText("words still waiting")
})

test("J and K move between entries and update the URL", async ({ page }) => {
  await setup(page)
  await open(page)
  await expect(list(page).locator("[data-entry-id]")).toHaveCount(5)
  const ids = await list(page).locator("[data-entry-id]").evaluateAll((els) => els.map((el) => el.getAttribute("data-entry-id")))
  await list(page).locator("[data-entry-id]").first().click()
  await expect(page).toHaveURL(new RegExp(`entry=${ids[0]}$`))
  await page.keyboard.press("j")
  await expect(page).toHaveURL(new RegExp(`entry=${ids[1]}$`))
  await page.keyboard.press("j")
  await expect(page).toHaveURL(new RegExp(`entry=${ids[2]}$`))
  await page.keyboard.press("k")
  await expect(page).toHaveURL(new RegExp(`entry=${ids[1]}$`))
})

test("S stars through PATCH /api/entry/:id/bookmark; typing in the search box does not", async ({ page }) => {
  const calls = await setup(page)
  await open(page, "/journal?desktop=new&entry=a1")
  await page.getByRole("searchbox", { name: "Search" }).fill("s")
  expect(calls.filter((c) => c.path.endsWith("/bookmark"))).toHaveLength(0)
  await page.getByRole("searchbox", { name: "Search" }).fill("")
  await page.getByRole("button", { name: "Star", exact: true }).click()
  await expect.poll(() => calls.filter((c) => c.method === "PATCH" && c.path === "/api/entry/a1/bookmark").length).toBe(1)
  await page.locator("body").click({ position: { x: 5, y: 5 } })
  await page.keyboard.press("s")
  await expect.poll(() => calls.filter((c) => c.path.endsWith("/bookmark")).length).toBe(2)
})

test("E opens the edit form and Save calls PATCH /api/entry/:id", { tag: "@quick" }, async ({ page }) => {
  const calls = await setup(page)
  await open(page, "/journal?desktop=new&entry=a1")
  // The shortcut only works once the entry is open in the reading pane.
  await expect(reading(page).getByRole("button", { name: "Delete" })).toBeVisible()
  await page.keyboard.press("e")
  const box = page.getByRole("textbox", { name: "Your words" })
  await box.fill("Edited words")
  await page.getByRole("button", { name: "Save" }).click()
  await expect.poll(() => calls.filter((c) => c.method === "PATCH" && c.path === "/api/entry/a1").length).toBe(1)
})

test("Delete asks first and only then calls DELETE", async ({ page }) => {
  const calls = await setup(page)
  await open(page, "/journal?desktop=new&entry=a1")
  await reading(page).getByRole("button", { name: "Delete" }).click()
  await expect(page.getByRole("alertdialog", { name: "Delete this entry?" })).toBeVisible()
  expect(calls.filter((c) => c.method === "DELETE")).toHaveLength(0)
  await page.getByRole("button", { name: "Keep it" }).click()
  expect(calls.filter((c) => c.method === "DELETE")).toHaveLength(0)
  await reading(page).getByRole("button", { name: "Delete" }).click()
  await page.getByRole("button", { name: "Yes, delete this entry" }).click()
  await expect.poll(() => calls.filter((c) => c.method === "DELETE" && c.path === "/api/entry/a1").length).toBe(1)
})

test("filters narrow the list and Clear filters brings it back", async ({ page }) => {
  await setup(page)
  await open(page)
  const rows = list(page).locator("[data-entry-id]")
  await expect(rows).toHaveCount(5)
  await page.getByRole("button", { name: "Starred", exact: true }).click()
  await expect(rows).toHaveCount(1)
  await page.getByRole("button", { name: "All", exact: true }).click()
  await page.getByLabel("Type").selectOption("Work")
  await expect(rows).toHaveCount(2)
  await page.getByRole("searchbox", { name: "Search" }).fill("nothing like this")
  await expect(page.getByText("No entries match")).toBeVisible()
  await page.getByRole("button", { name: "Clear filters" }).click()
  await expect(rows).toHaveCount(5)
  await page.getByRole("button", { name: "This week" }).click()
  // Today's two entries, and yesterday's two unless today is Monday and yesterday was last week.
  await expect(rows).toHaveCount(new Date().getDay() === 1 ? 2 : 4)
})

test("classic query keys filter the list", async ({ page }) => {
  await setup(page)
  await open(page, "/journal?desktop=new&mode=Anxious")
  await expect(list(page).locator("[data-entry-id]")).toHaveCount(1)
  await expect(page.getByRole("button", { name: /Mood: Anxious/ })).toBeVisible()
})

test("an empty journal links to Write", async ({ page }) => {
  await setup(page, { list: [] })
  await open(page)
  await expect(page.getByText("Your journal begins with one entry")).toBeVisible()
  await expect(page.getByRole("link", { name: "Write your first entry" })).toHaveAttribute("href", "/write")
})

test("the list keeps its scroll position when an entry is selected", async ({ page }) => {
  const many = Array.from({ length: 30 }, (_, i) => record({ id: `m${i}`, date: daysAgo(i), snapshot: `Entry number ${i}` }))
  await setup(page, { list: many })
  await open(page)
  const nav = list(page)
  await nav.evaluate((el) => (el.scrollTop = 600))
  await nav.getByRole("button", { name: /Entry number 12/ }).click()
  await expect(page).toHaveURL(/entry=m12/)
  expect(await nav.evaluate((el) => el.scrollTop)).toBeGreaterThan(400)
})

test("signed out, the demo journal shows entries", async ({ page }) => {
  await setup(page, { signedIn: false })
  await page.route("**/api/entries*", (route) => route.abort())
  await open(page)
  await expect(page.getByRole("heading", { level: 1, name: "Journal" })).toBeVisible()
})

for (const width of [1100, 1280, 1440]) {
  test(`no horizontal scroll at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await setup(page)
    await open(page, "/journal?desktop=new&entry=a1")
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(over).toBeLessThanOrEqual(1)
  })
}
