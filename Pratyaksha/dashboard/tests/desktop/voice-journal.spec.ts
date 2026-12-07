import { type Page } from "@playwright/test"
import { test, expect } from "../support/quiet"
import { record, daysAgo, UID } from "../thumb/helpers"

const LONG =
  "I woke before the alarm and lay there listening to the rain. For once I did not reach for the phone. I thought about my sister and what I should have said. " +
  "Then the evening went sideways again. ".repeat(40)

function diary() {
  return [
    record({ id: "a", date: daysAgo(0), mode: "Calm", snapshot: "Calm one", text: "Walked to the lake with Asha. We did not talk much." }),
    record({ id: "b", date: daysAgo(0), mode: "Anxious", sentiment: "Negative", snapshot: "Hard one", text: LONG, nextAction: "Call her" }),
    record({ id: "c", date: daysAgo(0), mode: "Anxious", sentiment: "Negative", snapshot: "Hard two", text: "Tired.", starred: true }),
    record({ id: "p", date: daysAgo(1), status: "pending", text: "pending words" }),
    record({ id: "n", date: daysAgo(3), mode: "Calm", snapshot: "Only a title", text: " " }),
  ]
}

async function setup(page: Page, list: Record<string, unknown>[] | null, theme: "light" | "dark" = "light") {
  await page.route("**/api/**", async (route) => {
    const req = route.request()
    if (!list) return route.abort()
    if (req.method() === "GET" && new URL(req.url()).pathname === "/api/entries") return route.fulfill({ json: { success: true, entries: list } })
    return route.fulfill({ json: { success: true } })
  })
  await page.addInitScript(
    ({ signedIn, uid, theme }) => {
      try {
        localStorage.setItem("pratyaksha-first-time-onboarding-completed", "true")
        localStorage.setItem("theme", theme)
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
    { signedIn: !!list, uid: UID, theme },
  )
}

const open = async (page: Page, url = "/journal?desktop=new") => {
  await page.goto(url)
  await expect(page.getByRole("heading", { level: 1, name: "Journal" })).toBeVisible()
}
const list = (page: Page) => page.getByRole("navigation", { name: "Entries" })
const reading = (page: Page) => page.getByRole("article", { name: "Selected entry" })
const fontOf = (el: Element) => getComputedStyle(el).fontFamily
const sizeOf = (el: Element) => parseFloat(getComputedStyle(el).fontSize)

test("each row leads with the person's own words in the serif, two lines at most; mood, type and title follow", async ({ page }) => {
  await setup(page, diary())
  await open(page)
  const row = list(page).locator("[data-entry-id=a]")
  const words = row.getByText("Walked to the lake with Asha. We did not talk much.")
  await expect(words).toBeVisible()
  expect(await words.evaluate(fontOf)).toContain("Newsreader")
  expect((await words.boundingBox())!.y).toBeLessThan((await row.getByText("Calm one").boundingBox())!.y)
  await expect(list(page).getByRole("button", { name: /Walked to the lake.*Calm.*Reflection.*Calm one/ })).toBeVisible()
  const long = list(page).locator("[data-entry-id=b] span").first()
  await expect(long).toHaveText("I woke before the alarm and lay there listening to the rain. For once I did not reach for the phone.")
  const lines = await long.evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)))
  expect(lines).toBeLessThanOrEqual(2)
})

test("waiting, starred and wordless rows keep their labels", async ({ page }) => {
  await setup(page, diary())
  await open(page)
  await expect(list(page).locator("[data-entry-id=p]")).toContainText("Waiting for analysis")
  await expect(list(page).getByText("pending words", { exact: true })).toHaveCount(1)
  await expect(list(page).locator("[data-entry-id=c]")).toContainText("Starred")
  await expect(list(page).locator("[data-entry-id=n]")).toContainText("Only a title")
})

test("the opening says how long and how it felt, beside a ribbon of thirty days", async ({ page }) => {
  await setup(page, diary())
  await open(page)
  const opening = page.getByRole("region", { name: "About this journal" })
  await expect(opening).toContainText("You started this journal 3 days ago: 5 entries on 3 days. Of those days, 1 felt light, 1 hard.")
  const ribbon = opening.getByRole("img")
  await expect(ribbon).toHaveAttribute("aria-label", "The last 30 days, oldest first: you wrote on 3. 1 felt light, 0 steady, 1 hard. 1 day not read yet. 27 days empty.")
  await expect(ribbon.locator("[data-day]")).toHaveCount(30)
  await expect(ribbon.locator("svg[data-soul=petal]")).toHaveCount(2)
  await expect(opening.getByText("Last 30 days. Each petal is a day, tinted by how it felt.")).toBeVisible()
  const sentence = opening.locator("p").first()
  expect(await sentence.evaluate(fontOf)).toContain("Newsreader")
  expect((await sentence.boundingBox())!.width).toBeLessThanOrEqual(34 * 16 + 1)
})

test("day headings say a few true words, also when a filter hides entries", async ({ page }) => {
  await setup(page, diary())
  await open(page)
  const today = list(page).getByRole("region", { name: "Today" }).getByRole("heading", { level: 2 })
  await expect(today).toContainText("3 entries, mostly hard")
  await expect(list(page).getByRole("region", { name: "Yesterday" }).getByRole("heading", { level: 2 })).not.toContainText("entr")
  await page.getByRole("button", { name: "Starred", exact: true }).click()
  await expect(list(page).locator("[data-entry-id]")).toHaveCount(1)
  await expect(today).toContainText("3 entries, mostly hard")
})

test("the reading pane is a diary page: day, the person's words largest, then the app's reading marked as the app's", async ({ page }) => {
  await setup(page, diary())
  await open(page, "/journal?desktop=new&entry=b")
  const pane = reading(page)
  await expect(pane).toContainText("Today,")
  await expect(pane.getByRole("heading", { level: 2 })).toHaveText("Hard one")
  const words = pane.getByTestId("entry-words")
  await expect(words).toContainText("Then the evening went sideways again.")
  expect(await words.evaluate(fontOf)).toContain("Newsreader")
  expect((await words.boundingBox())!.width).toBeLessThanOrEqual(34 * 16 + 1)
  const heard = pane.getByRole("region", { name: "What Becoming heard" })
  await expect(heard).toContainText("The app's reading of this entry. The words above are yours.")
  await expect(heard).toContainText("Negative tone")
  await expect(heard).toContainText("Next step")
  await expect(heard).toContainText("Call her")
  const biggestInReading = await heard.evaluate((el) => Math.max(...[...el.querySelectorAll("*")].map((n) => parseFloat(getComputedStyle(n).fontSize))))
  expect(await words.evaluate(sizeOf)).toBeGreaterThan(biggestInReading)
  expect((await words.boundingBox())!.y).toBeLessThan((await heard.boundingBox())!.y)
  for (const name of ["Star", "Edit", "Delete"]) await expect(pane.getByRole("button", { name, exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1)
})

test("a wordless entry says so; a waiting one shows its words and state, with no app reading", async ({ page }) => {
  await setup(page, diary())
  await open(page, "/journal?desktop=new&entry=n")
  await expect(reading(page)).toContainText("No words were saved with this entry.")
  await list(page).locator("[data-entry-id=p]").click()
  await expect(reading(page).getByTestId("entry-words")).toHaveText("pending words")
  await expect(reading(page)).toContainText("Waiting for analysis")
  await expect(reading(page).getByRole("region", { name: "What Becoming heard" })).toHaveCount(0)
})

test("an empty journal welcomes with the bud, what will appear and one next step", async ({ page }) => {
  await setup(page, [])
  await open(page)
  await expect(page.getByRole("heading", { name: "Your journal begins with one entry" })).toBeVisible()
  await expect(page.getByText("They will wait here in your own words")).toBeVisible()
  await expect(page.getByRole("img", { name: "A closed bud. It opens when you write." })).toBeVisible()
  await expect(page.getByRole("link", { name: "Write your first entry" })).toHaveAttribute("href", "/write")
  await expect(page.getByRole("region", { name: "About this journal" })).toHaveCount(0)
})

test("a search with no hit names the words and keeps the opening", async ({ page }) => {
  await setup(page, diary())
  await open(page)
  await page.getByRole("searchbox", { name: "Search" }).fill("mountains")
  await expect(page.getByText("Nothing here mentions “mountains”. Your 5 entries are still here.")).toBeVisible()
  await expect(page.getByRole("region", { name: "About this journal" })).toBeVisible()
  await page.getByRole("button", { name: "Clear filters" }).click()
  await expect(list(page).locator("[data-entry-id]")).toHaveCount(5)
})

test("signed out, the opening speaks of the demo's owner by name and offers sign in", async ({ page }) => {
  await setup(page, null)
  await open(page)
  const opening = page.getByRole("region", { name: "About this journal" })
  await expect(opening).toContainText(/^Mario (has been writing here for|started this journal)/)
  await expect(opening).toContainText("A demo journal. Sign in to start your own.")
  await expect(page.getByRole("link", { name: "Sign in to start your own" })).toBeVisible()
})

for (const [width, height] of [
  [1100, 800],
  [1280, 800],
  [1440, 900],
]) {
  test(`the list and the page both keep room at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await setup(page, diary())
    await open(page, "/journal?desktop=new&entry=b")
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1)
    expect((await list(page).boundingBox())!.height).toBeGreaterThanOrEqual(420)
    const small = await page.evaluate(() =>
      [...document.querySelectorAll("main button, main a[href], main select, main input")]
        .filter((el) => {
          const r = el.getBoundingClientRect()
          return r.width > 0 && (r.height < 24 || r.width < 24)
        })
        .map((el) => (el as HTMLElement).innerText || el.getAttribute("aria-label")),
    )
    expect(small).toEqual([])
  })
}

for (const theme of ["light", "dark"] as const) {
  test(`${theme}: the words on the page are readable`, async ({ page }) => {
    await setup(page, diary(), theme)
    await open(page, "/journal?desktop=new&entry=b")
    const ratio = await page.evaluate(() => {
      const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
      const lum = ([r, g, b]: number[]) => {
        const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
      }
      const bg = lum(parse(getComputedStyle(document.body).backgroundColor))
      let worst = 21
      for (const scope of document.querySelectorAll("[aria-label='About this journal'], nav[aria-label=Entries], [data-testid=entry-words], [data-testid=app-reading]")) {
        const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT)
        for (let t = walker.nextNode(); t; t = walker.nextNode()) {
          if (!t.textContent?.trim() || !t.parentElement) continue
          const fg = lum(parse(getComputedStyle(t.parentElement).color))
          worst = Math.min(worst, (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05))
        }
      }
      return worst
    })
    expect(ratio).toBeGreaterThanOrEqual(4.5)
  })
}
