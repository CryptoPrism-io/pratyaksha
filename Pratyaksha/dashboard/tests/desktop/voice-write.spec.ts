import { type Page } from "@playwright/test"
import { test, expect } from "../support/quiet"
import { record, daysAgo, weekEntries, UID } from "../thumb/helpers"

/** The empty desktop Write page as a welcome inside the writing box. */

async function openWrite(page: Page, entries: Record<string, unknown>[] | null, query = "") {
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url())
    if (route.request().method() === "GET" && url.pathname === "/api/entries") return route.fulfill({ json: { success: true, entries: entries ?? [] } })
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
    { uid: UID, signedIn: entries !== null },
  )
  await page.goto(`/write?desktop=new${query}`)
  await expect(page.getByRole("heading", { level: 1, name: "Write" })).toBeVisible()
}

const invitation = (page: Page) => page.getByTestId("write-invitation")
const box = (page: Page) => page.getByLabel("Your entry")
const side = (page: Page) => page.getByRole("complementary", { name: "Ideas to start" })
const saveButton = (page: Page) => page.getByRole("button", { name: "Save", exact: true })
const HELLO = /^Good (morning|afternoon|evening), Eli$/

test("the empty box reads as one welcome: hello, question, quiet lines, then the place to write", async ({ page }) => {
  await openWrite(page, weekEntries())
  const welcome = invitation(page)
  await expect(welcome.getByText(HELLO)).toBeVisible()
  await expect(welcome.locator("#write-invitation")).toHaveText("Anything else still with you?")
  await expect(welcome).toContainText("There is no right way to do this.")
  await expect(welcome).toContainText("Start anywhere.")
  await expect(welcome).toContainText("A few words are enough.")
  await expect(page.getByTestId("write-privacy")).toHaveText("Your journal is private to your account. An AI reads each entry to reflect it back to you.")
  await expect(page.getByTestId("write-privacy").locator("svg.lucide-lock")).toHaveCount(1)
  await expect(box(page)).toHaveAttribute("placeholder", "Start writing, or hold the mic to talk.")
  await expect(box(page)).toHaveAttribute("aria-describedby", "write-invitation")
  // The hello is said once: in the box, not again in the side column.
  await expect(side(page).getByText(HELLO)).toHaveCount(0)
  await expect(side(page).getByRole("heading", { name: "Something to write about" })).toBeVisible()
  await expect(side(page).getByRole("heading", { name: "Go deeper" })).toBeVisible()

  const tops = await page.evaluate(() => {
    const top = (sel: string) => document.querySelector(sel)!.getBoundingClientRect().top
    return [top("#write-invitation"), top("[data-testid=write-privacy]"), top("#write-text")]
  })
  expect(tops).toEqual([...tops].sort((a, b) => a - b))
})

test("this week's flower sits beside the words with a dashed outline for the next petal", async ({ page }) => {
  await openWrite(page, weekEntries())
  const flower = page.getByTestId("next-petal-bloom")
  await expect(flower.locator("svg[data-soul=bloom]")).toHaveAttribute("data-petals", "3")
  await expect(flower.locator("svg[data-soul=next-petal] path")).toHaveAttribute("stroke-dasharray", "3 5")
  await expect(invitation(page)).toContainText("This week's flower: 3 petals, one for each entry. The dashed outline is where the next one opens.")
  await expect(page.locator("main [data-soul=wash]")).toHaveCount(1)
  const words = (await page.locator("#write-invitation").boundingBox())!
  const drawing = (await flower.boundingBox())!
  expect(drawing.x).toBeGreaterThanOrEqual(words.x + words.width)
})

test("with no entries it is a closed bud and welcomes a first entry", async ({ page }) => {
  await openWrite(page, [])
  await expect(page.locator("#write-invitation")).toHaveText("Where would you like to begin?")
  await expect(invitation(page)).toContainText("This is your first page.")
  await expect(page.getByTestId("next-petal-bloom").locator("svg[data-soul=bloom]")).toHaveAttribute("data-petals", "0")
  await expect(invitation(page)).toContainText("A closed bud. It opens with your first entry.")
})

test("in the evening, before writing today, it asks what stayed with you", async ({ page }) => {
  const evening = new Date()
  evening.setHours(20, 0, 0, 0)
  await page.clock.setFixedTime(evening)
  await openWrite(page, [record({ id: "y1", date: daysAgo(1) })])
  await expect(invitation(page).getByText("Good evening, Eli")).toBeVisible()
  await expect(page.locator("#write-invitation")).toHaveText("What stayed with you today?")
})

test("a click on the welcome starts the writing; it leaves with the first words and returns when they go", async ({ page }) => {
  await openWrite(page, weekEntries())
  await expect(invitation(page)).toHaveCSS("pointer-events", "none")
  await page.locator("#write-invitation").click({ force: true })
  await expect(box(page)).toBeFocused()
  await page.keyboard.type("A few words.")
  await expect(invitation(page)).toBeHidden()
  await expect(page.locator("main [data-soul=wash]")).toHaveCSS("opacity", "0")
  // The hello moves to the side column while the person writes.
  await expect(side(page).getByText(HELLO)).toBeVisible()
  await expect(saveButton(page)).toBeEnabled()
  await box(page).fill("")
  await expect(invitation(page)).toBeVisible()
  await expect(side(page).getByText(HELLO)).toHaveCount(0)
})

test("a chosen prompt is the question; ours steps back", async ({ page }) => {
  await openWrite(page, weekEntries(), `&prompt=${encodeURIComponent("What went well today, and why?")}`)
  await expect(page.locator("#write-prompt")).toHaveText("What went well today, and why?")
  await expect(page.locator("#write-invitation")).toHaveCount(0)
  await expect(page.getByTestId("write-privacy")).toBeVisible()
  await expect(box(page)).toHaveAttribute("aria-describedby", "write-prompt")
  await expect(side(page).getByText(HELLO)).toBeVisible()
})

test("signed out, the privacy line says it is a demo journal and that saving asks to sign in", async ({ page }) => {
  await openWrite(page, null)
  await expect(page.getByTestId("write-privacy")).toHaveText("This is a demo journal. Saving asks you to sign in.")
})

test("with reduced motion nothing in the welcome moves", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await openWrite(page, weekEntries())
  // The app-wide reduced-motion rule leaves a hundredth of a millisecond.
  expect(await invitation(page).evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration))).toBeLessThan(0.001)
  expect(await invitation(page).evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0)
})

for (const size of [
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
  { width: 1100, height: 800 },
]) {
  test(`Save stays on screen and nothing scrolls sideways at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size)
    await openWrite(page, weekEntries())
    await expect(page.locator("#write-invitation")).toBeVisible()
    const save = (await saveButton(page).boundingBox())!
    expect(save.y + save.height).toBeLessThanOrEqual(size.height)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1)
  })
}
