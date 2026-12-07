import { type Page } from "@playwright/test"
import { test, expect } from "../support/quiet"
import { record, daysAgo, UID } from "../thumb/helpers"
import { demoPage, demoWeeks, fakePublicApi, publicSection, type FakePublicApi } from "../helpers/sharePublic"

// Public pages are parked behind a per-device switch; these tests turn it on.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("becoming.publicPages", "on"))
})

const MINE = [
  record({ id: "MARKER_ID_1", date: new Date(), text: "MARKER_TEXT private words", mode: "Anxious", sentiment: "Negative" }),
  record({ id: "MARKER_ID_2", date: daysAgo(1), text: "MARKER_TEXT", mode: "Calm" }),
  record({ id: "MARKER_ID_3", date: daysAgo(8), text: "MARKER_TEXT", mode: "Hopeful" }),
]

let pub: FakePublicApi
let calls: string[]

async function setUp(page: Page, signedIn: boolean) {
  pub = fakePublicApi()
  calls = []
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url())
    calls.push(url.pathname)
    if (await pub.handle(route)) return
    if (route.request().method() === "GET" && url.pathname === "/api/entries") return route.fulfill({ json: { success: true, entries: MINE } })
    return route.fulfill({ json: { success: true } })
  })
  await page.addInitScript(
    ({ uid, signedIn }) => {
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
    { uid: UID, signedIn },
  )
}

const noSideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)

test.describe("Public page settings, desktop", () => {
  test("signed out: needs your own journal, offers Sign in", async ({ page }) => {
    await setUp(page, false)
    await page.goto("/profile?desktop=new")
    const section = await publicSection(page)
    await expect(section).toContainText("it needs your own journal. The demo journal cannot be published.")
    await expect(section.getByRole("link", { name: "Sign in" })).toBeVisible()
    await expect(section.getByRole("switch")).toHaveCount(0)
  })

  test("signed in: off by default, then a handle, switches and a published page of counts", async ({ page }) => {
    await setUp(page, true)
    await page.goto("/profile?desktop=new")
    const section = await publicSection(page)
    await expect(section).toContainText("Off. If you turn it on, anyone with the link can see a page made of counts")
    await section.getByRole("button", { name: "Set up a public page" }).click()
    await section.getByLabel("Your handle").fill("taken-name")
    await expect(section).toContainText("That handle is not available. Try another.")
    await expect(section.getByRole("button", { name: "Publish my page" })).toBeDisabled()
    await section.getByLabel("Your handle").fill("quiet-river")
    await expect(section).toContainText("That handle is free.")
    await section.getByRole("switch", { name: "Badges" }).click()
    expect(pub.puts).toEqual([])
    await section.getByRole("button", { name: "Publish my page" }).click()

    await expect(section.getByTestId("public-address")).toHaveText("/u/quiet-river")
    await expect(section).toContainText("On. Anyone with the link can see what is switched on below, and nothing else from your journal.")
    await expect(section.getByTestId("public-updated")).toHaveText(/^Last updated /)
    expect(pub.puts).toHaveLength(1)
    expect("badges" in pub.puts[0]).toBe(false)
    expect(pub.puts[0].onWall).toBe(false)
    expect(JSON.stringify(pub.puts[0])).not.toMatch(/MARKER|anxious|calm|hopeful/i)
    await expect(section.getByRole("link", { name: "View your page" })).toHaveAttribute("href", "/u/quiet-river")
    expect(await noSideways(page)).toBe(true)
  })

  test("signed in with a page on: switches republish, a new handle renames, Turn off deletes after one confirmation", async ({ page }) => {
    await setUp(page, true)
    pub.mine = demoPage("quiet-river")
    await page.goto("/profile?desktop=new")
    const section = await publicSection(page)
    await expect(section.getByTestId("public-updated")).toHaveText(/^Last updated /)

    await section.getByRole("switch", { name: "Moth stage" }).click()
    await expect(section.getByRole("switch", { name: "Moth stage" })).toHaveAttribute("aria-checked", "false")
    expect("stage" in pub.puts[0]).toBe(false)

    await section.getByRole("button", { name: "Change handle" }).click()
    await section.getByLabel("Your handle").fill("slow-stream")
    await expect(section).toContainText("That handle is free.")
    await section.getByRole("button", { name: "Save handle" }).click()
    await expect(section.getByTestId("public-address")).toHaveText("/u/slow-stream")
    expect(pub.puts.at(-1)!.handle).toBe("slow-stream")
    expect((pub.puts.at(-1)!.show as { stage: boolean }).stage).toBe(false)

    await section.getByRole("button", { name: "Turn off" }).click()
    expect(pub.deletes).toBe(0)
    await section.getByRole("button", { name: "Turn off and delete" }).click()
    await expect(section).toContainText("Off. If you turn it on")
    expect(pub.deletes).toBe(1)
  })
})

test.describe("Public journey page, desktop", () => {
  test("draws the snapshot outside the app: no sidebar, no journal calls, its own title", async ({ page }) => {
    await setUp(page, false)
    pub.pages["quiet-river"] = demoPage("quiet-river")
    await page.goto("/u/quiet-river?desktop=new")
    await expect(page.getByRole("heading", { level: 1, name: "quiet-river" })).toBeVisible()
    await expect(page).toHaveTitle("quiet-river on Becoming")
    await expect(page.getByText("Writing since August 2026")).toBeVisible()
    await expect(page.getByTestId("public-garden").locator("[data-soul=bloom]")).toHaveCount(12)
    await expect(page.locator("[data-soul=stages]")).toHaveAttribute("data-stage", "caterpillar")
    await expect(page.locator("#badges li")).toHaveCount(5)
    await expect(page.locator("#streak")).toContainText("14 days")
    await expect(page.getByRole("link", { name: "Start your own" })).toHaveAttribute("href", "/")
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0)
    await expect(page.getByText(/demo journal/i)).toHaveCount(0)
    expect(calls.filter((p) => p !== "/api/public/quiet-river")).toEqual([])
    expect(await noSideways(page)).toBe(true)
    // The twelve weeks sit in two rows of six on a wide screen.
    const tops = await page.getByTestId("public-garden").locator("li").evaluateAll((items) => new Set(items.map((li) => Math.round(li.getBoundingClientRect().top))).size)
    expect(tops).toBe(2)
  })

  test("signed in, it is still the plain public page", async ({ page }) => {
    await setUp(page, true)
    pub.pages["in-colour"] = demoPage("in-colour", { show: { garden: true, colours: true, stage: true, badges: true, streak: true }, weeks: demoWeeks(true) })
    await page.goto("/u/in-colour?desktop=new")
    await expect(page.getByRole("heading", { level: 1, name: "in-colour" })).toBeVisible()
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0)
    await expect(page.getByText("e2e@example.com")).toHaveCount(0)
  })

  test("is kind when there is no page, or it was turned off or hidden", async ({ page }) => {
    await setUp(page, false)
    await page.goto("/u/nobody-here?desktop=new")
    await expect(page.getByRole("heading", { level: 1, name: "There is no public page here." })).toBeVisible()
    await expect(page).toHaveTitle("No public page here · Becoming")
    await expect(page.getByRole("link", { name: "Start your own" })).toBeVisible()
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0)
  })

  test("a report is sent once and thanked", async ({ page }) => {
    await setUp(page, false)
    pub.pages["quiet-river"] = demoPage("quiet-river")
    await page.goto("/u/quiet-river?desktop=new")
    await page.getByRole("button", { name: "Report this page" }).click()
    await expect(page.getByText("Thank you. We will take a look.")).toBeVisible()
    expect(pub.reports).toEqual(["quiet-river"])
  })
})
