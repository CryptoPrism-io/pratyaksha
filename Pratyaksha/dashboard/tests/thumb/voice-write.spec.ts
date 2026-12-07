import type { Page } from "@playwright/test"
import { test, expect, settle, expectLayout, weekEntries, record, daysAgo } from "./helpers"

/** The empty Write page as a welcome: a hello, one question, a few quiet lines and this week's flower. */

test.use({ signedIn: true, viewport: { width: 390, height: 844 } })

const invitation = (page: Page) => page.getByTestId("write-invitation")
const box = (page: Page) => page.getByLabel("Your entry")
const saveButton = (page: Page) => page.getByRole("button", { name: "Save", exact: true })

const LONG_PROMPT =
  "You wrote about feeling torn between staying somewhere comfortable and taking a risk that frightens you, three times this month. What would one small step towards the risk look like this week?"

test.describe("an empty page", () => {
  test("reads top to bottom as one welcome, above the text area", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await open("/write")
    await settle(page)
    const welcome = invitation(page)
    await expect(welcome.getByRole("heading", { level: 1 })).toHaveText(/^Good (morning|afternoon|evening), Eli$/)
    // weekEntries() has one entry dated today.
    await expect(welcome.locator("#write-invitation")).toHaveText("Anything else still with you?")
    await expect(welcome).toContainText("There is no right way to do this. Start anywhere. A few words are enough.")
    await expect(page.getByTestId("write-privacy")).toHaveText("Your journal is private to your account. An AI reads each entry to reflect it back to you.")
    await expect(page.getByTestId("write-privacy").locator("svg.lucide-lock")).toHaveCount(1)
    await expect(box(page)).toHaveAttribute("placeholder", "Start writing, or hold the mic to talk.")
    await expect(box(page)).toHaveAttribute("aria-describedby", "write-invitation")

    const order = await page.evaluate(() => {
      const top = (sel: string) => document.querySelector(sel)!.getBoundingClientRect().top
      return [top("h1"), top("#write-invitation"), top("[data-testid=write-privacy]"), top("#write-text"), top("[aria-label='Ideas to start']")]
    })
    expect(order).toEqual([...order].sort((a, b) => a - b))
    await expectLayout(page, "voice-write-empty")
  })

  test("draws this week's flower with a dashed outline for the next petal, and says so", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await open("/write")
    await settle(page)
    const flower = page.getByTestId("next-petal-bloom")
    await expect(flower.locator("svg[data-soul=bloom]")).toHaveAttribute("data-petals", "3")
    await expect(flower.locator("svg[data-soul=bloom]")).toHaveAttribute("aria-label", /^A flower with 3 petals.*A dashed outline shows where the next petal will open\.$/)
    await expect(flower.locator("svg[data-soul=next-petal] path")).toHaveAttribute("stroke-dasharray", "3 5")
    await expect(invitation(page)).toContainText("This week's flower: 3 petals, one for each entry. The dashed outline is where the next one opens.")
    await expect(page.locator("[data-soul=wash]")).toHaveCount(1)
  })

  test("with no entries at all it is a closed bud and welcomes a first entry", async ({ page, open }) => {
    await open("/write")
    await settle(page)
    await expect(page.locator("#write-invitation")).toHaveText("Where would you like to begin?")
    await expect(invitation(page)).toContainText("This is your first page. There is no right way to fill it. A few words are enough.")
    await expect(page.getByTestId("next-petal-bloom").locator("svg[data-soul=bloom]")).toHaveAttribute("data-petals", "0")
    await expect(invitation(page)).toContainText("A closed bud. It opens with your first entry.")
    await expect(invitation(page)).toContainText("Your first entry starts here.")
  })

  test("in the morning, before writing today, it asks what you are carrying into the day", async ({ page, open, api }) => {
    const morning = new Date()
    morning.setHours(8, 0, 0, 0)
    await page.clock.setFixedTime(morning)
    api.entries = [record({ id: "y1", date: daysAgo(1) })]
    await open("/write")
    await settle(page)
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Good morning, Eli")
    await expect(page.locator("#write-invitation")).toHaveText("What are you carrying into today?")
  })

  test("a tap on the welcome starts the writing; it leaves with the first words and returns when they go", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await open("/write")
    await settle(page)
    await expect(invitation(page)).toHaveCSS("pointer-events", "none")
    await page.locator("#write-invitation").click({ force: true })
    await expect(box(page)).toBeFocused()
    await box(page).fill("A few words.")
    await expect(invitation(page)).toBeHidden()
    await expect(invitation(page)).toHaveAttribute("aria-hidden", "true")
    await expect(page.locator("[data-soul=wash]")).toHaveCount(0)
    await expect(saveButton(page)).toBeEnabled()
    await box(page).fill("")
    await expect(invitation(page)).toBeVisible()
    await expect(page.locator("#write-invitation")).toBeVisible()
  })

  test("a chosen prompt is the question; ours steps back and the quiet lines stay", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await open(`/write?prompt=${encodeURIComponent(LONG_PROMPT)}`)
    await settle(page)
    await expect(page.locator("#write-prompt")).toHaveText(LONG_PROMPT)
    await expect(page.locator("#write-invitation")).toHaveCount(0)
    await expect(invitation(page).getByRole("heading", { level: 1 })).toHaveCount(0)
    await expect(page.getByTestId("write-privacy")).toBeVisible()
    await expect(box(page)).toHaveAttribute("aria-describedby", "write-prompt")
    const height = (await box(page).boundingBox())!.height
    expect(height).toBeGreaterThanOrEqual(96)
    await expectLayout(page, "voice-write-prompt")
  })

  test("with reduced motion nothing in the welcome moves", async ({ page, open, api }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    api.entries = weekEntries()
    await open("/write")
    await settle(page)
    // The app-wide reduced-motion rule leaves a hundredth of a millisecond.
  expect(await invitation(page).evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration))).toBeLessThan(0.001)
    const moving = await invitation(page).evaluate((el) => el.getAnimations({ subtree: true }).length)
    expect(moving).toBe(0)
  })
})

test.describe("signed out", () => {
  test.use({ signedIn: false })

  test("the privacy line says it is a demo journal and that saving asks to sign in", { tag: "@quick" }, async ({ page, open }) => {
    await open("/write")
    await settle(page)
    await expect(page.getByTestId("write-privacy")).toHaveText("This is a demo journal. Saving asks you to sign in.")
    await box(page).fill("Trying it out.")
    await saveButton(page).click()
    await expect(page.getByText("Sign in to save entries to your journal.")).toBeVisible()
  })
})

for (const theme of ["light", "dark"] as const) {
  test.describe(`${theme} theme`, () => {
    test.use({ theme })

    test("the welcome's words keep 4.5:1 against the page", async ({ page, open, api }) => {
      api.entries = weekEntries()
      await open("/write")
      await settle(page)
      const worst = await invitation(page).evaluate((root) => {
        const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
        const lum = (c: number[]) => {
          const [r, g, b] = c.map((v) => {
            const s = v / 255
            return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
          })
          return 0.2126 * r + 0.7152 * g + 0.0722 * b
        }
        const paper = lum(rgb(getComputedStyle(root.closest(".bg-background") ?? document.body).backgroundColor))
        let low = 21
        for (const el of root.querySelectorAll("h1, p")) {
          const ink = lum(rgb(getComputedStyle(el).color))
          low = Math.min(low, (Math.max(ink, paper) + 0.05) / (Math.min(ink, paper) + 0.05))
        }
        return low
      })
      expect(worst).toBeGreaterThanOrEqual(4.5)
    })
  })
}

test.describe("a short screen, as with the keyboard open (390x500)", () => {
  test.use({ viewport: { width: 390, height: 500 } })

  test("only the question stays; the text area and the buttons keep their place", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await open("/write")
    await settle(page)
    await expect(page.locator("#write-invitation")).toBeVisible()
    await expect(page.getByTestId("write-privacy")).toBeHidden()
    await expect(page.getByTestId("next-petal-bloom")).toBeHidden()
    const welcome = (await invitation(page).boundingBox())!
    expect(welcome.height).toBeLessThanOrEqual(60)
    const area = (await box(page).boundingBox())!
    expect(area.height).toBeGreaterThanOrEqual(60)
    const save = (await saveButton(page).boundingBox())!
    expect(save.y + save.height).toBeLessThanOrEqual(500)
    expect(area.y + area.height).toBeLessThanOrEqual(save.y)
    await expect(page.getByRole("button", { name: "Hold to talk" })).toBeVisible()
    await expectLayout(page, "voice-write-short")
  })

  test("with a long prompt the welcome leaves altogether", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await open(`/write?prompt=${encodeURIComponent(LONG_PROMPT)}`)
    await settle(page)
    await expect(page.locator("#write-prompt")).toBeVisible()
    expect((await invitation(page).boundingBox())?.height ?? 0).toBe(0)
    const save = (await saveButton(page).boundingBox())!
    expect(save.y + save.height).toBeLessThanOrEqual(500)
  })
})

test.describe("a phone in the browser (390x664)", () => {
  test.use({ viewport: { width: 390, height: 664 } })

  test("the question, the quiet lines and the ideas all fit; the flower gives way", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await open("/write")
    await settle(page)
    await expect(page.locator("#write-invitation")).toBeVisible()
    await expect(page.getByTestId("write-privacy")).toBeVisible()
    await expect(page.getByTestId("next-petal-bloom")).toBeHidden()
    const ideas = page.getByRole("region", { name: "Ideas to start" })
    await expect(ideas.getByRole("heading", { name: "Something to write about" })).toBeVisible()
    const clipped = await ideas.evaluate((el) => el.scrollHeight - el.clientHeight)
    expect(clipped).toBeLessThanOrEqual(1)
    await expectLayout(page, "voice-write-664")
  })
})
