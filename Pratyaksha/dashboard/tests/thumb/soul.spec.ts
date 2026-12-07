import type { Locator, Page } from "@playwright/test"
import { test, expect, settle, expectLayout, addressesOf, weekEntries, record, daysAgo, mondayOfThisWeek } from "./helpers"

test.use({ signedIn: true })

const bloom = (scope: Page | Locator) => scope.locator("svg[data-soul=bloom]")
const hero = (page: Page) => bloom(page.locator("main header"))

async function chooseWeek(page: Page) {
  await page.getByRole("button", { name: /^Period:/ }).click()
  const sheet = page.getByRole("dialog", { name: "Period" })
  await sheet.getByRole("radiogroup", { name: "Show by" }).getByRole("radio", { name: "Week" }).click()
  await sheet.getByRole("button", { name: "Done" }).click()
  await expect(sheet).toHaveCount(0)
}

/**
 * The lowest contrast between each text colour under `scope` and the pixels actually painted behind
 * it, measured from a screenshot taken with the words and drawings hidden so only the wash is left.
 */
async function worstContrastOnWash(page: Page, scope: Locator): Promise<number> {
  const colours = await scope.evaluate((root) => {
    const seen = new Set<string>()
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      if (t.textContent?.trim() && t.parentElement) seen.add(getComputedStyle(t.parentElement).color)
    }
    return [...seen]
  })
  const hide = await page.addStyleTag({ content: "main header *{color:transparent !important} main header svg{visibility:hidden !important}" })
  const png = (await scope.screenshot()).toString("base64")
  await hide.evaluate((el) => el.remove())
  return page.evaluate(
    async ({ png, colours }) => {
      const img = new Image()
      img.src = `data:image/png;base64,${png}`
      await img.decode()
      const canvas = document.createElement("canvas")
      canvas.width = img.width
      canvas.height = img.height
      const ctx = canvas.getContext("2d")!
      ctx.drawImage(img, 0, 0)
      const data = ctx.getImageData(0, 0, img.width, img.height).data
      const lum = (r: number, g: number, b: number) => {
        const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
      }
      let darkest = 1
      let lightest = 0
      for (let i = 0; i < data.length; i += 4) {
        const l = lum(data[i], data[i + 1], data[i + 2])
        darkest = Math.min(darkest, l)
        lightest = Math.max(lightest, l)
      }
      let worst = Infinity
      for (const c of colours) {
        const [r, g, b] = (c.match(/[\d.]+/g) ?? []).map(Number)
        const text = lum(r, g, b)
        for (const bg of [darkest, lightest]) worst = Math.min(worst, (Math.max(text, bg) + 0.05) / (Math.min(text, bg) + 0.05))
      }
      return worst
    },
    { png, colours },
  )
}

test.describe("Today: the period's flower", () => {
  test("one petal per entry, in a week and across a young journal, with a caption in words", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await open("/today")
    await settle(page)
    // Five entries fit one flower, so all time is drawn by entry too; days and weeks take over as it grows.
    await expect(hero(page)).toHaveAttribute("data-petals", "5")
    await expect(page.getByText("All time, drawn from your 5 entries.")).toBeVisible()
    await chooseWeek(page)
    await expect(hero(page)).toHaveAttribute("data-petals", "3")
    await expect(hero(page)).toHaveAttribute("aria-label", "A flower with 3 petals, one for each entry: 2 felt positive, 0 neutral, 1 hard.")
    await expect(page.getByText("This week, drawn from your 3 entries.")).toBeVisible()
    await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("font-style", "italic")
    await expect(page.getByText(/^You came back( today| \d+ days in a row)\.$/)).toBeVisible()
    await expectLayout(page, "soul-today")
  })

  test("a period with no entries is a closed bud beside the usual empty message", async ({ page, open, api }) => {
    const mon = mondayOfThisWeek()
    api.entries = [record({ id: "old", date: new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() - 3) })]
    await open("/today")
    await settle(page)
    await chooseWeek(page)
    await expect(hero(page)).toHaveAttribute("data-petals", "0")
    await expect(hero(page)).toHaveAttribute("aria-label", "A closed bud. It opens when you write.")
    await expect(page.getByText("This week: a closed bud. It opens when you write.")).toBeVisible()
    await expect(page.getByRole("link", { name: "Write an entry" })).toBeVisible()
    await expect(page.getByRole("button", { name: "Show all time" })).toBeVisible()
  })

  test("no flower while the journal fails to load", async ({ page, open, api }) => {
    api.handler = async (c, route) => {
      if (c.path.startsWith("/api/entries")) {
        await route.fulfill({ status: 500, json: { success: false } })
        return true
      }
    }
    await open("/today")
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    await expect(hero(page)).toHaveCount(0)
  })

  for (const theme of ["light", "dark"] as const) {
    test.describe(`${theme} theme`, () => {
      test.use({ theme })
      test("one wash behind the greeting, and every word on it stays readable", async ({ page, open, api }) => {
        api.entries = weekEntries()
        await open("/today")
        await settle(page)
        await expect(page.locator("[data-soul=wash]")).toHaveCount(1)
        const header = page.locator("main header")
        await expect(header.locator("[data-soul=wash]")).toHaveCount(1)
        expect(await worstContrastOnWash(page, header)).toBeGreaterThanOrEqual(4.5)
      })
    })
  }

  test("the flower opens once; with reduced motion nothing moves", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await open("/today")
    await settle(page)
    const petal = hero(page).locator("path.soul-petal").first()
    await expect(petal).toHaveCSS("animation-name", "soul-open")
    await page.emulateMedia({ reducedMotion: "reduce" })
    await expect(petal).toHaveCSS("animation-name", "none")
    await expect(page.locator("[data-soul=wash] i").first()).toHaveCSS("animation-name", "none")
  })
})

test.describe("moons are days", () => {
  test("the week strip draws seven moons and keeps each day's name and tap", async ({ page, open, api }) => {
    // One entry today whatever the weekday: weekEntries() puts three on a Monday.
    api.entries = [record({ id: "t1", date: new Date() }), record({ id: "old", date: daysAgo(20) })]
    await open("/today")
    await settle(page)
    const strip = page.getByRole("region", { name: "This week at a glance" })
    await expect(strip.locator("ol svg[data-soul=moon]")).toHaveCount(7)
    const today = strip.getByRole("button", { name: /^Today, .*: 1 entry$/ })
    await expect(today).toBeVisible()
    // One entry lights part of the moon; a day with none is a dotted ring with no lit face.
    await expect(today.locator("svg[data-soul=moon] path")).toHaveCount(1)
    const empty = strip.getByRole("button", { name: /: no entry$/ })
    if ((await empty.count()) > 0) await expect(empty.first().locator("svg[data-soul=moon] path")).toHaveCount(0)
    await expect(strip.getByText("No entry")).toBeVisible()
    const visited = addressesOf(page)
    await today.click()
    await expect.poll(() => visited).toContainEqual(expect.stringMatching(/\/journal\?.*date=/))
  })

  test("each Journal day carries its moon and each entry its petal beside the mood word", async ({ page, open, api }) => {
    api.entries = [
      record({ id: "a", date: daysAgo(0), mode: "Calm", snapshot: "Calm one" }),
      record({ id: "b", date: daysAgo(1), mode: "Anxious", sentiment: "Negative", snapshot: "Hard one" }),
      record({ id: "p", date: daysAgo(1), status: "pending", text: "pending words" }),
    ]
    await open("/journal")
    await settle(page)
    await expect(page.locator("h2 svg[data-soul=moon]")).toHaveCount(2)
    await expect(page.getByRole("heading", { level: 2 }).first()).toContainText("Today")
    const hard = page.getByRole("button").filter({ hasText: "Hard one" })
    await expect(hard.getByRole("img", { name: "Negative tone" }).locator("svg[data-soul=petal]")).toHaveCount(1)
    await expect(hard).toContainText("Anxious")
    // An entry still waiting for analysis has no tone yet, so no petal.
    await expect(page.locator("[role=button] svg[data-soul=petal]")).toHaveCount(2)
    await expectLayout(page, "soul-journal")
  })

  test("an open entry has a wash at its top; one still waiting for analysis has none", async ({ page, open, api }) => {
    api.entries = [
      record({ id: "b", date: daysAgo(0), mode: "Anxious", sentiment: "Negative", snapshot: "Hard one" }),
      record({ id: "p", date: daysAgo(1), status: "pending", text: "pending words" }),
    ]
    await open("/journal")
    await settle(page)
    await page.getByRole("button").filter({ hasText: "Hard one" }).click()
    const sheet = page.getByRole("dialog")
    await expect(sheet.locator("[data-soul=wash]")).toHaveCount(1)
    await expect(sheet.getByRole("heading", { name: "Hard one" })).toBeVisible()
    await expect(sheet).toContainText("Negative tone")
    await sheet.getByRole("button", { name: "Close" }).click()
    await expect(sheet).toHaveCount(0)
    await page.getByRole("button").filter({ hasText: "pending words" }).click()
    await expect(page.getByRole("dialog")).toBeVisible()
    await expect(page.getByRole("dialog").locator("[data-soul=wash]")).toHaveCount(0)
  })
})

test.describe("Write", () => {
  const processed = {
    success: true,
    entry: { id: "new1", fields: { Type: "Reflection" } },
    processing: {
      intent: { type: "Reflection", name: "A quiet morning", snapshot: "Quiet start", format: "Quick Log", isConsolidated: false },
      emotion: { inferredMode: "Hopeful", inferredEnergy: "High", energyShape: "Rising", sentimentAI: "Positive" },
      themes: { themeTagsAI: ["rest"], contradiction: null, loops: null },
      insights: { summaryAI: "You felt rested.", actionableInsightsAI: "Keep it up", nextAction: "Plan one small thing" },
    },
  }

  test("an empty page has a wash that leaves once there are words", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await open("/write")
    await settle(page)
    await expect(page.locator("[data-soul=wash]")).toHaveCount(1)
    await page.getByLabel("Your entry").fill("A few words.")
    await expect(page.locator("[data-soul=wash]")).toHaveCount(0)
  })

  test("after a save the week's flower shows with one new petal opening", async ({ page, open, api }) => {
    api.entries = weekEntries()
    api.handler = async (c, route) => {
      if (c.path === "/api/process-entry") {
        await route.fulfill({ json: processed })
        return true
      }
    }
    await open("/write")
    await settle(page)
    await page.getByLabel("Your entry").fill("I slept well and feel ready.")
    await page.getByRole("button", { name: "Save", exact: true }).click()
    const sheet = page.getByRole("dialog")
    await expect(sheet).toContainText("What I heard")
    // Three entries this week, plus the one just saved.
    await expect(bloom(sheet)).toHaveAttribute("data-petals", "4")
    await expect(bloom(sheet)).toHaveAttribute("aria-label", /^This week's flower with a new petal\. A flower with 4 petals/)
    await expect(bloom(sheet).locator("path.soul-petal")).toHaveCount(1)
    await expect(sheet.getByText("A new petal opened in this week's flower.")).toBeVisible()
    await expectLayout(page, "soul-write-saved")
  })
})

test.describe("Patterns: the garden of weeks", () => {
  test("six weeks at most, buds for empty weeks, and tapping a flower shows that week", async ({ page, open, api }) => {
    api.entries = weekEntries()
    await open("/patterns")
    await settle(page)
    const garden = page.getByRole("region", { name: "Your last 6 weeks" })
    await expect(bloom(garden)).toHaveCount(6)
    await expect(garden.getByRole("button", { name: /^This week/ }).locator("svg")).toHaveAttribute("data-petals", "3")
    await expect(garden.getByRole("button", { name: /^Last week/ }).locator("svg")).toHaveAttribute("data-petals", "2")
    await expect(garden.getByRole("button", { name: /^3 weeks ago/ }).locator("svg")).toHaveAttribute("data-petals", "0")
    await expect(garden.locator(".soul-petal")).toHaveCount(0)
    await expectLayout(page, "soul-patterns")
    // The phone opens on all time, so this also switches the unit to weeks.
    await garden.getByRole("button", { name: /^Last week/ }).click()
    await expect(page.getByRole("button", { name: "Period: Last week. Change" })).toBeVisible()
    await expect(page.getByTestId("period-sentence")).toContainText(/^Last week you wrote 2 entries/)
    await garden.getByRole("button", { name: /^This week/ }).click()
    await expect(page.getByRole("button", { name: "Period: This week. Change" })).toBeVisible()
  })

  test("no garden before there is anything to draw", async ({ page, open, api }) => {
    api.entries = []
    await open("/patterns")
    await settle(page)
    await expect(page.locator("[data-soul=garden]")).toHaveCount(0)
  })
})
