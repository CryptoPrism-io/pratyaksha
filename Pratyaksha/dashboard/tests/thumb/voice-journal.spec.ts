import { test, expect, settle, expectLayout, record, daysAgo } from "./helpers"

const LONG =
  "I woke before the alarm and lay there listening to the rain. For once I did not reach for the phone. I thought about my sister and what I should have said. " +
  "Then the evening went sideways again. ".repeat(40)

/** Today's three entries a minute apart, newest first, so the list order does not hang on the clock. */
function earlierToday(minutes: number) {
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return new Date(Math.max(start.getTime(), now.getTime() - minutes * 60_000))
}

function diary() {
  return [
    record({ id: "a", date: earlierToday(0), mode: "Calm", snapshot: "Calm one", text: "Walked to the lake with Asha. We did not talk much." }),
    record({ id: "b", date: earlierToday(1), mode: "Anxious", sentiment: "Negative", snapshot: "Hard one", text: LONG, nextAction: "Call her" }),
    record({ id: "c", date: earlierToday(2), mode: "Anxious", sentiment: "Negative", snapshot: "Hard two", text: "Tired.", starred: true }),
    record({ id: "p", date: daysAgo(1), status: "pending", text: "pending words" }),
    record({ id: "n", date: daysAgo(3), mode: "Calm", snapshot: "Only a title", text: " " }),
  ]
}

const fontOf = (el: Element) => getComputedStyle(el).fontFamily
const sizeOf = (el: Element) => parseFloat(getComputedStyle(el).fontSize)

test.describe("signed in: the Journal speaks", () => {
  test.use({ signedIn: true })

  test("each row leads with the person's own words in the serif; the app's title is the quiet line", async ({ page, open, api }) => {
    api.entries = diary()
    await open("/journal")
    await settle(page)
    const row = page.getByRole("button").filter({ hasText: "Calm one" })
    const words = row.getByText("Walked to the lake with Asha. We did not talk much.")
    await expect(words).toBeVisible()
    expect(await words.evaluate(fontOf)).toContain("Newsreader")
    const title = row.getByText("Calm one")
    expect(await title.evaluate(fontOf)).not.toContain("Newsreader")
    expect(await words.evaluate(sizeOf)).toBeGreaterThan(await title.evaluate(sizeOf))
    const wordsBox = (await words.boundingBox())!
    const titleBox = (await title.boundingBox())!
    expect(wordsBox.y).toBeLessThan(titleBox.y)
    await expect(row).toContainText("Calm")
    await expect(row).toContainText("Reflection")
  })

  test("a very long entry is cut at a word and takes two lines at most", async ({ page, open, api }) => {
    api.entries = diary()
    await open("/journal")
    await settle(page)
    const words = page.getByRole("button").filter({ hasText: "Hard one" }).locator("p").first()
    const text = (await words.textContent())!
    expect(text.length).toBeLessThanOrEqual(120)
    expect(text).toBe("I woke before the alarm and lay there listening to the rain. For once I did not reach for the phone.")
    const lines = await words.evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)))
    expect(lines).toBeLessThanOrEqual(2)
  })

  test("waiting, starred and wordless entries keep their labels", async ({ page, open, api }) => {
    api.entries = diary()
    await open("/journal")
    await settle(page)
    const waiting = page.getByRole("button").filter({ hasText: "pending words" })
    await expect(waiting).toContainText("Waiting for analysis")
    await expect(page.getByText("pending words", { exact: true })).toHaveCount(1)
    await expect(page.getByRole("button").filter({ hasText: "Hard two" })).toContainText("Starred")
    await expect(page.getByRole("button").filter({ hasText: "Only a title" })).toContainText("Calm")
    await expect(page.locator("body")).not.toContainText(/NaN|undefined/)
    await expectLayout(page, "voice-journal-list")
  })

  test("the opening says how long and how it felt, with a ribbon of thirty days that says the same", async ({ page, open, api }) => {
    api.entries = diary()
    await open("/journal")
    await settle(page)
    const opening = page.getByRole("region", { name: "About this journal" })
    await expect(opening).toContainText("You started this journal 3 days ago: 5 entries on 3 days.")
    await expect(opening).toContainText("Of those days, 1 felt light, 1 hard.")
    const ribbon = opening.getByRole("img")
    await expect(ribbon).toHaveAttribute("aria-label", "The last 30 days, oldest first: you wrote on 3. 1 felt light, 0 steady, 1 hard. 1 day not read yet. 27 days empty.")
    await expect(ribbon.locator("[data-day]")).toHaveCount(30)
    await expect(ribbon.locator("[data-tone=empty]")).toHaveCount(27)
    await expect(ribbon.locator("[data-day]").last()).toHaveAttribute("data-tone", "negative")
    await expect(ribbon.locator("svg[data-soul=petal]")).toHaveCount(2)
    await expect(opening.getByText("Last 30 days. Each petal is a day, tinted by how it felt.")).toBeVisible()
    await expect(opening).not.toContainText("!")
  })

  test("the opening is compact: the first entry starts in the top half of the phone", async ({ page, open, api }) => {
    api.entries = diary().filter((e) => e.id !== "p")
    await open("/journal")
    await settle(page)
    const opening = (await page.getByRole("region", { name: "About this journal" }).boundingBox())!
    expect(opening.height).toBeLessThanOrEqual(150)
    const first = (await page.getByRole("button").filter({ hasText: "Calm one" }).boundingBox())!
    expect(first.y).toBeLessThan(844 / 2)
  })

  test("a day with several entries says a few true words; a day with one does not", async ({ page, open, api }) => {
    api.entries = diary()
    await open("/journal")
    await settle(page)
    await expect(page.getByRole("region", { name: "Today" }).getByRole("heading", { level: 2 })).toContainText("3 entries, mostly hard")
    await expect(page.getByRole("region", { name: "Yesterday" }).getByRole("heading", { level: 2 })).not.toContainText("entr")
  })

  test("the day's words stay true when a filter hides some of its entries", async ({ page, open, api }) => {
    api.entries = diary()
    await open("/journal")
    await settle(page)
    await page.getByRole("button", { name: "Starred", exact: true }).click()
    await expect(page.getByRole("button").filter({ hasText: "Calm one" })).toHaveCount(0)
    await expect(page.getByRole("region", { name: "Today" }).getByRole("heading", { level: 2 })).toContainText("3 entries, mostly hard")
  })

  test("an open entry is a diary page: the day, the person's words largest, then the app's reading, marked as the app's", async ({ page, open, api }) => {
    api.entries = diary()
    await open("/journal")
    await settle(page)
    await page.getByRole("button").filter({ hasText: "Hard one" }).click()
    const sheet = page.getByRole("dialog", { name: "Hard one" })
    await expect(sheet).toBeVisible()
    await expect(sheet).toContainText("Today,")
    const words = sheet.getByTestId("entry-words")
    await expect(words).toContainText("Then the evening went sideways again.")
    expect(await words.evaluate(fontOf)).toContain("Newsreader")
    const heard = sheet.getByRole("region", { name: "What Becoming heard" })
    await expect(heard).toContainText("The app's reading of this entry. The words above are yours.")
    await expect(heard).toContainText("Negative tone")
    await expect(heard).toContainText("Anxious")
    await expect(heard).toContainText("Next action")
    await expect(heard).toContainText("Call her")
    const biggestElsewhere = await heard.evaluate((el) => Math.max(...[...el.querySelectorAll("*")].map((n) => parseFloat(getComputedStyle(n).fontSize))))
    expect(await words.evaluate(sizeOf)).toBeGreaterThan(biggestElsewhere)
    const order = await sheet.evaluate((el) => {
      const w = el.querySelector("[data-testid=entry-words]")!
      const h = el.querySelector("[data-testid=app-reading]")!
      return !!(w.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING)
    })
    expect(order).toBe(true)
    for (const name of [/^Star$/, "Edit", "More", "Close"]) await expect(sheet.getByRole("button", { name })).toBeVisible()
    // The layout rules are measured on a short entry: the helper cannot see controls scrolled out of a long one.
    await sheet.getByRole("button", { name: "Close" }).click()
    await page.getByRole("button").filter({ hasText: "Calm one" }).click()
    await expect(page.getByRole("dialog", { name: "Calm one" }).getByTestId("entry-words")).toBeVisible()
    await expectLayout(page, "voice-journal-sheet")
  })

  test("an entry with no words says so; one still waiting shows its words and its state", async ({ page, open, api }) => {
    api.entries = diary()
    await open("/journal")
    await settle(page)
    await page.getByRole("button").filter({ hasText: "Only a title" }).click()
    await expect(page.getByRole("dialog")).toContainText("No words were saved with this entry.")
    await page.getByRole("dialog").getByRole("button", { name: "Close" }).click()
    await page.getByRole("button").filter({ hasText: "pending words" }).click()
    const sheet = page.getByRole("dialog")
    await expect(sheet.getByTestId("entry-words")).toHaveText("pending words")
    await expect(sheet).toContainText("Waiting for analysis")
    await expect(sheet.getByRole("region", { name: "What Becoming heard" })).toHaveCount(0)
  })

  test("a single entry: one sentence each about it, no day words", async ({ page, open, api }) => {
    api.entries = [record({ id: "one", date: daysAgo(0), sentiment: "Negative", mode: "Anxious", snapshot: "First", text: "Tired." })]
    await open("/journal")
    await settle(page)
    const opening = page.getByRole("region", { name: "About this journal" })
    await expect(opening).toContainText("You wrote your first entry today. It felt hard.")
    await expect(page.getByRole("heading", { level: 2 })).not.toContainText("entr")
    await expect(page.getByText("Tired.", { exact: true })).toBeVisible()
  })

  test("an empty journal welcomes: the bud, what will appear, one next step, and no opening", async ({ page, open, api }) => {
    api.entries = []
    await open("/journal")
    await settle(page)
    await expect(page.getByRole("heading", { name: "Your journal begins with one entry" })).toBeVisible()
    await expect(page.getByText("They will wait here in your own words")).toBeVisible()
    await expect(page.getByRole("img", { name: "A closed bud. It opens when you write." })).toBeVisible()
    await expect(page.getByRole("link", { name: "Write your first entry" })).toHaveAttribute("href", "/write")
    await expect(page.getByRole("region", { name: "About this journal" })).toHaveCount(0)
    await expect(page.locator("body")).not.toContainText(/NaN|undefined/)
    await expectLayout(page, "voice-journal-empty")
  })

  test("a search with no hit names the words and says the entries are still there", async ({ page, open, api }) => {
    api.entries = diary()
    await open("/journal")
    await settle(page)
    await page.getByRole("button", { name: "Search" }).click()
    await page.getByRole("searchbox").fill("mountains")
    await expect(page.getByRole("heading", { name: "No entries match" })).toBeVisible()
    await expect(page.getByText("Nothing here mentions “mountains”. Your 5 entries are still here.")).toBeVisible()
    await page.getByRole("button", { name: "Clear filters" }).click()
    await expect(page.getByRole("button").filter({ hasText: "Calm one" })).toBeVisible()
  })

  test("Starred with nothing starred says what will appear", async ({ page, open, api }) => {
    api.entries = [record({ id: "x", date: daysAgo(0), snapshot: "Plain", text: "Plain words here." })]
    await open("/journal")
    await settle(page)
    await page.getByRole("button", { name: "Starred", exact: true }).click()
    await expect(page.getByRole("heading", { name: "No starred entries yet" })).toBeVisible()
    await expect(page.getByText("Star an entry you want to come back to and it will wait here. Your 1 entry is still here.")).toBeVisible()
  })

  test("rows carry no blur, filter, shadow or animation, so the list scrolls light", async ({ page, open, api }) => {
    api.entries = Array.from({ length: 60 }, (_, i) => record({ id: `m${i}`, date: daysAgo(Math.floor(i / 2)), snapshot: `Title ${i}`, text: `${LONG} ${i}` }))
    await open("/journal")
    await settle(page)
    const heavy = await page.evaluate(() => {
      const bad: string[] = []
      for (const row of document.querySelectorAll("main section [role=button]")) {
        for (const el of [row, ...row.querySelectorAll("*")]) {
          const s = getComputedStyle(el)
          if (s.filter !== "none" || s.backdropFilter !== "none" || s.boxShadow !== "none" || s.animationName !== "none" || s.mixBlendMode !== "normal") bad.push(el.tagName)
        }
      }
      return { rows: document.querySelectorAll("main section [role=button]").length, bad }
    })
    expect(heavy.rows).toBe(60)
    expect(heavy.bad).toEqual([])
    await expect(page.locator("[data-soul=wash]")).toHaveCount(0)
  })

  for (const theme of ["light", "dark"] as const) {
    test.describe(`${theme} theme`, () => {
      test.use({ theme })
      test("the person's words and the quiet line are readable", async ({ page, open, api }) => {
        api.entries = diary()
        await open("/journal")
        await settle(page)
        const ratio = await page.evaluate(() => {
          const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
          const lum = ([r, g, b]: number[]) => {
            const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
            return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
          }
          const bg = lum(parse(getComputedStyle(document.body).backgroundColor))
          let worst = 21
          for (const scope of document.querySelectorAll("section[aria-label]")) {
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
    })
  }
})

test.describe("signed out: the demo journal", () => {
  test("the opening speaks of the demo's owner by name, never as you", async ({ page, open }) => {
    await open("/journal")
    await settle(page)
    const opening = page.getByRole("region", { name: "About this journal" })
    await expect(opening).toContainText(/^Mario (has been writing here for|started this journal)/)
    await expect(opening).not.toContainText(/\bYou\b|\byou\b/)
    await expect(opening.getByRole("img")).toHaveAttribute("aria-label", /Mario wrote on \d+/)
    await expect(page.getByRole("button", { name: "Sign in" }).first()).toBeVisible()
    await expectLayout(page, "voice-journal-demo")
  })
})
