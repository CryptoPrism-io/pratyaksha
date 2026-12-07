import { type Page } from "@playwright/test"
import { test, expect } from "../support/quiet"
import { record, daysAgo, mondayOfThisWeek, weekEntries, UID } from "../thumb/helpers"

/** The art drawn from someone's entries on the desktop screens: flower, wash, petals, garden, moth. */

const SAVE_REPLY = {
  success: true,
  entry: { id: "new1", fields: { Type: "Reflection" } },
  processing: {
    intent: { type: "Reflection", name: "A quiet morning", snapshot: "Quiet start", format: "Quick Log", isConsolidated: false },
    emotion: { inferredMode: "Hopeful", inferredEnergy: "High", energyShape: "Rising", sentimentAI: "Positive" },
    themes: { themeTagsAI: ["rest"], contradiction: null, loops: null },
    insights: { summaryAI: "You felt rested.", actionableInsightsAI: "", nextAction: "" },
  },
}

function lastWeekOnly() {
  const d = mondayOfThisWeek()
  d.setDate(d.getDate() - 3)
  return [record({ id: "old1", date: d }), record({ id: "old2", date: d, sentiment: "Negative", mode: "Anxious" })]
}

async function signedIn(page: Page, entries: Record<string, unknown>[]) {
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === "/api/process-entry") return route.fulfill({ json: SAVE_REPLY })
    if (route.request().method() === "GET" && url.pathname === "/api/entries") return route.fulfill({ json: { success: true, entries } })
    return route.fulfill({ json: { success: true } })
  })
  await page.addInitScript((uid) => {
    try {
      localStorage.setItem("pratyaksha-first-time-onboarding-completed", "true")
      localStorage.setItem(
        "pratyaksha-test-user",
        JSON.stringify({ uid, email: "e2e@example.com", displayName: "Eli Tester", photoURL: null, emailVerified: true }),
      )
    } catch {
      /* storage blocked */
    }
  }, UID)
}

async function signedOut(page: Page) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("pratyaksha-first-time-onboarding-completed", "true")
    } catch {
      /* storage blocked */
    }
  })
}

const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)

test.describe("Today", () => {
  test("the flower has one petal per entry of the week and sits beside the sentence", async ({ page }) => {
    await signedIn(page, weekEntries())
    await page.goto("/today?desktop=new")
    const opening = page.getByTestId("today-opening")
    const flower = opening.locator("svg[data-soul=bloom]")
    await expect(flower).toHaveAttribute("data-petals", "3")
    await expect(flower).toHaveAttribute("aria-label", /A flower with 3 petals, one for each entry: 2 felt positive, 0 neutral, 1 hard\./)
    await expect(opening.getByText("This week, drawn from your 3 entries.")).toBeVisible()

    const greeting = page.getByTestId("greeting")
    await expect(greeting).toHaveText(/^Good (morning|afternoon|evening), Eli\.$/)
    expect(await greeting.evaluate((el) => getComputedStyle(el).fontStyle)).toBe("italic")
    await expect(opening.getByText(/^(You came back \d+ days in a row\.|You came back today\.)$/)).toBeVisible()
    await expect(opening).not.toContainText("!")

    const sentence = opening.getByText(/this week you wrote 3 entries/)
    const [s, f] = [await sentence.boundingBox(), await flower.boundingBox()]
    expect(f!.x).toBeGreaterThanOrEqual(s!.x + s!.width)
    expect(f!.y).toBeLessThan(s!.y + s!.height)
    expect(await noSideScroll(page)).toBe(true)
  })

  test("the wash stays under the words and is faint", async ({ page }) => {
    await signedIn(page, weekEntries())
    await page.goto("/today?desktop=new")
    const opening = page.getByTestId("today-opening")
    await expect(opening.locator("[data-soul=wash]")).toHaveCount(1)
    await expect(page.locator("main [data-soul=wash]")).toHaveCount(1)
    const report = await opening.evaluate((el) => {
      const wash = el.querySelector("[data-soul=wash]")!
      const greeting = el.querySelector("[data-testid=greeting]")!
      const r = greeting.getBoundingClientRect()
      const top = document.elementFromPoint(r.left + 20, r.top + r.height / 2)
      const strongest = Math.max(...[...wash.querySelectorAll("i")].map((i) => Number(getComputedStyle(i).opacity)))
      return { onTop: greeting.contains(top), strongest: strongest * Number(getComputedStyle(wash).opacity), events: getComputedStyle(wash).pointerEvents }
    })
    expect(report.onTop).toBe(true)
    expect(report.strongest).toBeLessThan(0.35)
    expect(report.events).toBe("none")
  })

  test("a week with no entries shows a closed bud and the usual empty message", async ({ page }) => {
    await signedIn(page, lastWeekOnly())
    await page.goto("/today?desktop=new")
    const opening = page.getByTestId("today-opening")
    await expect(opening.locator("svg[data-soul=bloom]")).toHaveAttribute("data-petals", "0")
    await expect(opening.getByText("A closed bud. It opens when you write.")).toBeVisible()
    await expect(opening.getByText("No entries this week yet.")).toBeVisible()
    await expect(opening.getByRole("link", { name: "Write an entry" })).toBeVisible()
  })

  test("with reduced motion nothing in the art animates", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await signedIn(page, weekEntries())
    await page.goto("/today?desktop=new")
    await expect(page.locator("svg[data-soul=bloom]").first()).toHaveAttribute("data-petals", "3")
    const moving = await page.evaluate(() =>
      [...document.querySelectorAll(".soul-petal, .soul-bloom, .soul-stem, .soul-wash i")].filter((el) => getComputedStyle(el).animationName !== "none").length,
    )
    expect(moving).toBe(0)
  })
})

test.describe("Write", () => {
  test("the wash is behind the empty page and leaves once there are words", async ({ page }) => {
    await signedIn(page, weekEntries())
    await page.goto("/write?desktop=new")
    const wash = page.locator("main [data-soul=wash]")
    await expect(wash).toHaveCount(1)
    await expect(wash).not.toHaveCSS("opacity", "0")
    await page.getByLabel("Your entry").fill("Some words of my own today.")
    await expect(wash).toHaveCSS("opacity", "0")
  })

  test("after saving, the week's flower shows with one new petal", async ({ page }) => {
    await signedIn(page, weekEntries())
    await page.goto("/write?desktop=new")
    await expect(page.getByTestId("saved-bloom")).toHaveCount(0)
    await page.getByLabel("Your entry").fill("I slept well and feel ready for the day.")
    await page.getByRole("button", { name: "Save", exact: true }).click()
    const result = page.getByRole("region", { name: "What I heard" })
    await expect(result).toContainText("You felt rested.")
    const flower = result.getByTestId("saved-bloom").locator("svg[data-soul=bloom]")
    await expect(flower).toHaveAttribute("data-petals", "4")
    await expect(flower.locator(".soul-petal")).toHaveCount(1)
    await expect(result.getByText("A new petal opened for today.")).toBeVisible()
    await page.getByRole("button", { name: "Write another" }).click()
    await expect(page.getByTestId("saved-bloom")).toHaveCount(0)
  })
})

test.describe("Journal", () => {
  const list = () => [
    record({ id: "a1", date: daysAgo(0), mode: "Calm", snapshot: "Calm morning walk" }),
    record({ id: "b1", date: daysAgo(1), mode: "Anxious", sentiment: "Negative", snapshot: "Anxious before the call" }),
    record({ id: "p1", date: daysAgo(1), status: "pending", text: "words still waiting" }),
  ]

  test("each analysed row has a petal beside its mood word", async ({ page }) => {
    await signedIn(page, list())
    await page.goto("/journal?desktop=new")
    const rows = page.getByRole("navigation", { name: "Entries" })
    const calm = rows.locator("[data-entry-id=a1]")
    await expect(calm.getByRole("img", { name: "Positive tone" }).locator("svg[data-soul=petal]")).toBeVisible()
    await expect(calm).toContainText("Calm")
    await expect(rows.locator("[data-entry-id=b1]").getByRole("img", { name: "Negative tone" })).toBeVisible()
    await expect(rows.locator("[data-entry-id=p1] svg[data-soul=petal]")).toHaveCount(0)
  })

  test("an open entry has a wash at its top, under the heading", async ({ page }) => {
    await signedIn(page, list())
    await page.goto("/journal?desktop=new")
    await page.locator("[data-entry-id=b1]").click()
    const pane = page.getByRole("article", { name: "Selected entry" })
    await expect(pane.getByRole("heading", { level: 2 })).toHaveText("Anxious before the call")
    await expect(pane.locator("[data-soul=wash]")).toHaveCount(1)
    const onTop = await pane.evaluate((el) => {
      const h = el.querySelector("h2")!
      const r = h.getBoundingClientRect()
      return h.contains(document.elementFromPoint(r.left + 10, r.top + r.height / 2))
    })
    expect(onTop).toBe(true)
    await expect(pane.getByRole("button", { name: "Edit" })).toBeEnabled()
    expect(await noSideScroll(page)).toBe(true)
  })
})

test.describe("Patterns overview", () => {
  const period = (page: Page) => page.getByRole("button", { name: /^Period:/ })

  test("the garden shows at most eight weeks and picking a flower shows that week", async ({ page }) => {
    await signedOut(page)
    await page.goto("/patterns?desktop=new")
    const garden = page.getByTestId("week-garden")
    const flowers = garden.getByRole("button")
    await expect(flowers.last()).toContainText("This week")
    const count = await flowers.count()
    expect(count).toBeGreaterThanOrEqual(4)
    expect(count).toBeLessThanOrEqual(8)
    await expect(period(page)).toHaveCount(1)

    await garden.getByRole("button", { name: /Last week/ }).click()
    await expect(period(page)).toHaveAttribute("aria-label", /^Period: Last week/)
    await expect(page.getByTestId("period-sentence")).toContainText(/last week/i)
    expect(await noSideScroll(page)).toBe(true)
  })

  test("from All time, a flower switches to its week", async ({ page }) => {
    await signedIn(page, [...weekEntries(), ...lastWeekOnly()])
    await page.goto("/patterns?desktop=new")
    await period(page).click()
    await page.getByTestId("period-popover").getByRole("radio", { name: "All time" }).click()
    await page.keyboard.press("Escape")
    await expect(page.getByTestId("period-sentence")).toContainText("All time")
    await page.getByTestId("week-garden").getByRole("button", { name: /Last week/ }).click()
    await expect(period(page)).toHaveAttribute("aria-label", /^Period: Last week/)
  })
})

test.describe("Profile: your journey", () => {
  for (const size of [
    { width: 1440, height: 900, url: "/profile?desktop=new" },
    { width: 390, height: 844, url: "/profile?ui=thumb" },
  ]) {
    test(`moth stages and a small garden fit at ${size.width}px`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height })
      await signedOut(page)
      await page.goto(size.url)
      const journey = page.getByRole("region", { name: "Your journey" })
      await expect(journey.getByRole("list", { name: "Your journey" }).getByRole("listitem")).toHaveCount(4)
      await expect(journey.locator("[data-soul=stages] [aria-current=step]")).toHaveCount(1)
      await expect(journey.locator("svg[data-soul=bloom]")).toHaveCount(4)
      await expect(journey.getByText("This week")).toBeVisible()
      expect(await noSideScroll(page)).toBe(true)
      const box = await journey.boundingBox()
      expect(box!.x).toBeGreaterThanOrEqual(0)
      expect(box!.x + box!.width).toBeLessThanOrEqual(size.width)
      await expect(page.locator("#soul-mapping")).toBeVisible()
    })
  }

  test("?gamify=off hides the moth stages and keeps the garden", async ({ page }) => {
    await signedOut(page)
    await page.goto("/profile?desktop=new&gamify=off")
    const journey = page.getByRole("region", { name: "Your journey" })
    await expect(journey.locator("svg[data-soul=bloom]")).toHaveCount(4)
    await expect(journey.locator("[data-soul=stages]")).toHaveCount(0)
    await expect(page.getByTestId("soul-summary")).toHaveCount(0)
  })
})
