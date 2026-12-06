import { test, expect, record, daysAgo, expectLayout, layoutReport, tabBar } from "./helpers"
import { demoPage, demoWeeks, fakePublicApi, publicSection, stringsIn, type FakePublicApi } from "../helpers/sharePublic"

// Public pages are parked behind a per-device switch; these tests turn it on.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("becoming.publicPages", "on"))
})

const MARKED = [
  record({ id: "MARKER_ID_1", date: new Date(), text: "MARKER_TEXT private words", mode: "Anxious", sentiment: "Negative", snapshot: "MARKER_TITLE" }),
  record({ id: "MARKER_ID_2", date: daysAgo(1), text: "MARKER_TEXT more words", mode: "Calm", sentiment: "Positive" }),
  record({ id: "MARKER_ID_3", date: daysAgo(2), text: "MARKER_TEXT", mode: "Numb", sentiment: "Neutral" }),
  record({ id: "MARKER_ID_4", date: daysAgo(9), text: "MARKER_TEXT", mode: "Hopeful", sentiment: "Positive" }),
]

let pub: FakePublicApi

test.describe("Public page settings, phone, signed out", () => {
  test("says it needs your own journal and offers Sign in, with no switches", async ({ page, open, api }) => {
    await open("/profile")
    const section = await publicSection(page)
    await expect(section.getByRole("heading", { name: "Public page" })).toBeVisible()
    await expect(section).toContainText("it needs your own journal. The demo journal cannot be published.")
    await expect(section.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login")
    await expect(section.getByRole("switch")).toHaveCount(0)
    expect(api.calls.filter((c) => c.path.includes("public"))).toEqual([])
  })
})

test.describe("Public page settings, phone, signed in", () => {
  test.use({ signedIn: true })
  test.beforeEach(({ api }) => {
    pub = fakePublicApi()
    api.entries = MARKED
    api.handler = (_call, route) => pub.handle(route)
  })

  test("is off by default and says what becomes public and what never does", async ({ page, open }) => {
    await open("/profile")
    const section = await publicSection(page)
    await expect(section).toContainText("Off. If you turn it on, anyone with the link can see a page made of counts")
    await expect(section).toContainText("Your words, your mood on any day, your Soul Mapping answers, your chats, your name and your email never leave your journal.")
    await expect(section.getByRole("switch")).toHaveCount(0)
    await expect(section.getByRole("button", { name: "Set up a public page" })).toBeVisible()
    expect(pub.puts).toEqual([])
  })

  test("asks for a handle, checks it live, and publishes only counts", async ({ page, open }) => {
    await open("/profile")
    const section = await publicSection(page)
    await section.getByRole("button", { name: "Set up a public page" }).click()
    const handle = section.getByLabel("Your handle")
    const publish = section.getByRole("button", { name: "Publish my page" })
    await expect(publish).toBeDisabled()

    await handle.fill("Ab")
    await expect(handle).toHaveValue("ab")
    await expect(section).toContainText("Use 3 to 24 lower-case letters")
    await handle.fill("taken-name")
    await expect(section).toContainText("That handle is not available. Try another.")
    await expect(publish).toBeDisabled()
    await handle.fill("Quiet River")
    await expect(handle).toHaveValue("quiet-river")
    await expect(section).toContainText("That handle is free.")

    // The choices are made before anything is public; colours and the wall start off.
    await expect(section.getByRole("switch", { name: "Garden" })).toHaveAttribute("aria-checked", "true")
    await expect(section.getByRole("switch", { name: "Flower colours" })).toHaveAttribute("aria-checked", "false")
    await expect(section.getByRole("switch", { name: "Show me on the wall of journeys" })).toHaveAttribute("aria-checked", "false")
    await expect(section).toContainText("The wall is coming. It will list handles with their garden, stage and badges, and nothing else.")
    expect(pub.puts).toEqual([])

    await publish.click()
    await expect(section.getByTestId("public-address")).toHaveText("/u/quiet-river")
    await expect(section.getByTestId("public-updated")).toHaveText(/^Last updated /)
    expect(pub.puts).toHaveLength(1)
    const sent = pub.puts[0]
    expect(Object.keys(sent).sort()).toEqual(["badges", "handle", "onWall", "show", "stage", "streak", "updatedAt", "v", "weeks"].concat(sent.since ? ["since"] : []).sort())
    expect(sent.onWall).toBe(false)
    expect(sent.streak).toBe(3)
    expect(sent.weeks).toHaveLength(12)
    expect((sent.weeks as { petals: number }[]).reduce((n, w) => n + w.petals, 0)).toBe(4)
    expect((sent.weeks as object[]).every((w) => !("tones" in w))).toBe(true)
    const text = JSON.stringify(sent)
    expect(text).not.toContain("MARKER")
    expect(text).not.toMatch(/anxious|numb|calm|hopeful|words/i)
    for (const s of stringsIn(sent.weeks)) expect(s).toMatch(/^(start|petals|\d{4}-\d{2}-\d{2})$/)
  })

  test("a handle taken at the last moment is refused, and nothing is shown as on", async ({ page, open }) => {
    await open("/profile")
    const section = await publicSection(page)
    await section.getByRole("button", { name: "Set up a public page" }).click()
    await section.getByLabel("Your handle").fill("quiet-river")
    await expect(section).toContainText("That handle is free.")
    pub.taken.push("quiet-river")
    await section.getByRole("button", { name: "Publish my page" }).click()
    await expect(section.getByRole("alert")).toHaveText("That handle is not available. Try another.")
    await expect(section.getByTestId("public-address")).toHaveCount(0)
  })

  test.describe("with a page already on", () => {
    test.beforeEach(() => {
      pub.mine = demoPage("quiet-river")
    })

    test("republishes when a switch changes, leaving that block out", async ({ page, open }) => {
      await open("/profile")
      const section = await publicSection(page)
      await expect(section.getByTestId("public-updated")).toHaveText(/^Last updated /)
      const streak = section.getByRole("switch", { name: "Streak" })
      await expect(streak).toHaveAttribute("aria-checked", "true")
      await streak.click()
      await expect(streak).toHaveAttribute("aria-checked", "false")
      expect(pub.puts).toHaveLength(1)
      expect("streak" in pub.puts[0]).toBe(false)
      expect((pub.puts[0].show as { streak: boolean }).streak).toBe(false)

      await section.getByRole("switch", { name: "Flower colours" }).click()
      await expect(section.getByRole("switch", { name: "Flower colours" })).toHaveAttribute("aria-checked", "true")
      const weeks = pub.puts[1].weeks as { petals: number; tones: string[] }[]
      for (const w of weeks) expect(w.tones).toHaveLength(w.petals)

      // Colours go off with the garden.
      await section.getByRole("switch", { name: "Garden" }).click()
      await expect(section.getByRole("switch", { name: "Flower colours" })).toBeDisabled()
      expect("weeks" in pub.puts[2]).toBe(false)
      expect(pub.puts[2].show).toMatchObject({ garden: false, colours: false })
    })

    test("the wall is a separate switch, off until chosen", async ({ page, open }) => {
      await open("/profile")
      const section = await publicSection(page)
      const wall = section.getByRole("switch", { name: "Show me on the wall of journeys" })
      await expect(wall).toHaveAttribute("aria-checked", "false")
      await wall.click()
      await expect(wall).toHaveAttribute("aria-checked", "true")
      expect(pub.puts.at(-1)!.onWall).toBe(true)
    })

    test("Update now publishes a fresh copy; a failure says nothing changed", async ({ page, open }) => {
      await open("/profile")
      const section = await publicSection(page)
      await expect(section.getByRole("button", { name: "Update now" })).toBeEnabled()
      await section.getByRole("button", { name: "Update now" }).click()
      await expect.poll(() => pub.puts.length).toBe(1)
      expect(pub.puts[0].handle).toBe("quiet-river")
      pub.failNext = true
      await section.getByRole("button", { name: "Update now" }).click()
      await expect(section.getByRole("alert")).toHaveText("That did not go through, so your public page has not changed. Try again.")
    })

    test("links to the page and copies its address", async ({ page, open, context }) => {
      await context.grantPermissions(["clipboard-read", "clipboard-write"])
      await open("/profile")
      const section = await publicSection(page)
      await expect(section.getByRole("link", { name: "View your page" })).toHaveAttribute("href", "/u/quiet-river")
      await section.getByRole("button", { name: "Copy link" }).click()
      await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/u\/quiet-river$/)
    })

    test("Turn off asks once, then deletes the public copy", async ({ page, open }) => {
      await open("/profile")
      const section = await publicSection(page)
      await section.getByRole("button", { name: "Turn off" }).click()
      await expect(section).toContainText("Turn off your public page? The public copy is deleted now and the link stops working. Your journal is not touched.")
      await section.getByRole("button", { name: "Keep it on" }).click()
      expect(pub.deletes).toBe(0)
      await section.getByRole("button", { name: "Turn off" }).click()
      await section.getByRole("button", { name: "Turn off and delete" }).click()
      await expect(section).toContainText("Off. If you turn it on")
      expect(pub.deletes).toBe(1)
      expect(pub.mine).toBeNull()
      await expect(section.getByRole("switch")).toHaveCount(0)
    })

    test("says so when the page has been hidden", async ({ page, open }) => {
      pub.hidden = true
      await open("/profile")
      const section = await publicSection(page)
      await expect(section).toContainText("Your page is hidden for now while we look at a report about it.")
    })

    for (const width of [375, 390]) {
      test(`fits at ${width}px with 44px controls`, async ({ page, open }) => {
        await page.setViewportSize({ width, height: 844 })
        await open("/profile")
        const section = await publicSection(page)
        await expect(section.getByTestId("public-updated")).toBeVisible()
        const r = await layoutReport(page)
        expect(r.horizontalScroll).toBeNull()
        expect(r.small).toEqual([])
      })
    }
  })
})

test.describe("Public journey page, phone", () => {
  test.beforeEach(({ api }) => {
    pub = fakePublicApi()
    pub.pages["quiet-river"] = demoPage("quiet-river")
    api.handler = (_call, route) => pub.handle(route)
  })

  test("draws the snapshot, signed out, outside the app's chrome", async ({ page, open, api }) => {
    await open("/u/quiet-river")
    await expect(page.getByRole("heading", { level: 1, name: "quiet-river" })).toBeVisible()
    await expect(page).toHaveTitle("quiet-river on Becoming")
    await expect(page.getByText("Writing since August 2026")).toBeVisible()
    await expect(page.getByTestId("public-garden").locator("[data-soul=bloom]")).toHaveCount(12)
    await expect(page.getByRole("img", { name: "Week of 30 November: 5 entries." })).toBeVisible()
    await expect(page.getByRole("img", { name: "Week of 14 September: no entries, a closed bud." })).toBeVisible()
    await expect(page.locator("[data-soul=stages]")).toHaveAttribute("data-stage", "caterpillar")
    await expect(page.getByText("Growing: the Deep questions have opened.", { exact: true })).toBeVisible()
    await expect(page.getByText("You are growing: the Deep questions have opened.")).toBeHidden()
    await expect(page.locator("#badges li")).toHaveCount(5)
    await expect(page.locator("#badges")).toContainText("Seven days")
    await expect(page.locator("#streak")).toContainText("14 days")
    await expect(page.getByRole("link", { name: "Start your own" })).toHaveAttribute("href", "/")

    await expect(tabBar(page)).toHaveCount(0)
    await expect(page.getByText(/demo journal/i)).toHaveCount(0)
    await expect(page.getByRole("link", { name: /profile|journal|today/i })).toHaveCount(0)
    // It reads the public snapshot and nothing else: no journal, no profile.
    expect(api.calls.map((c) => c.path).filter((p) => p !== "/api/public/quiet-river")).toEqual([])
    await expectLayout(page, "public-journey")
  })

  test("one calm green without tones; the three tones only when colours are on", async ({ page, open }) => {
    const fills = () =>
      page.getByTestId("public-garden").locator("[data-soul=bloom] g g path").evaluateAll((paths) => [...new Set(paths.map((p) => p.getAttribute("fill")))].sort())
    await open("/u/quiet-river")
    await expect(page.getByTestId("public-garden")).toBeVisible()
    expect(await fills()).toEqual(["hsl(var(--positive))"])
    pub.pages["in-colour"] = demoPage("in-colour", { show: { garden: true, colours: true, stage: true, badges: true, streak: true }, weeks: demoWeeks(true) })
    await open("/u/in-colour")
    await expect(page.getByText("The colour is how that week's entries felt.")).toBeVisible()
    expect(await fills()).toEqual(["hsl(var(--negative))", "hsl(var(--neutral))", "hsl(var(--positive))"])
  })

  test("shows only the blocks that are in the snapshot", async ({ page, open }) => {
    pub.pages["just-garden"] = { ...demoPage("just-garden"), show: { garden: true, colours: false, stage: false, badges: false, streak: false }, stage: undefined, badges: undefined, streak: undefined }
    await open("/u/just-garden")
    await expect(page.getByTestId("public-garden")).toBeVisible()
    await expect(page.locator("#stage, #badges, #streak")).toHaveCount(0)
  })

  test("never draws text the snapshot should not have", async ({ page, open }) => {
    pub.pages["quiet-river"] = { ...demoPage("quiet-river"), bio: "MARKER free text", stage: "MARKER stage", badges: ["first-entry", "MARKER badge"], since: "MARKER since" }
    await open("/u/quiet-river")
    await expect(page.getByRole("heading", { level: 1, name: "quiet-river" })).toBeVisible()
    expect(await page.locator("body").innerText()).not.toContain("MARKER")
    await expect(page.locator("#badges li")).toHaveCount(1)
  })

  test("is kind when there is no page, or it was turned off or hidden", async ({ page, open }) => {
    for (const address of ["/u/nobody-here", "/u/Not%20A%20Handle"]) {
      await open(address)
      await expect(page.getByRole("heading", { level: 1, name: "There is no public page here." })).toBeVisible()
      await expect(page.getByText("It may have been turned off, or the address may be a little different.")).toBeVisible()
      await expect(page.getByRole("link", { name: "Start your own" })).toHaveAttribute("href", "/")
      await expect(page).toHaveTitle("No public page here · Becoming")
      await expect(tabBar(page)).toHaveCount(0)
    }
  })

  test("says so when the page cannot be loaded, and can try again", async ({ page, open, api }) => {
    let fail = true
    api.handler = async (_call, route) => {
      if (fail) {
        await route.fulfill({ status: 500, json: { success: false } })
        return true
      }
      return pub.handle(route)
    }
    await open("/u/quiet-river")
    await expect(page.getByRole("heading", { level: 1, name: "This page could not be loaded." })).toBeVisible()
    fail = false
    await page.getByRole("button", { name: "Try again" }).click()
    await expect(page.getByRole("heading", { level: 1, name: "quiet-river" })).toBeVisible()
  })

  test("can be reported once", async ({ page, open }) => {
    await open("/u/quiet-river")
    await page.getByRole("button", { name: "Report this page" }).click()
    await expect(page.getByText("Thank you. We will take a look.")).toBeVisible()
    await expect(page.getByRole("button", { name: "Report this page" })).toHaveCount(0)
    expect(pub.reports).toEqual(["quiet-river"])
  })
})

for (const theme of ["light", "dark"] as const) {
  test.describe(`Public journey page, phone, ${theme}`, () => {
    test.use({ theme, colorScheme: theme })
    test("fits with no horizontal scroll", async ({ page, open, api }) => {
      pub = fakePublicApi()
      pub.pages["quiet-river"] = demoPage("quiet-river", { show: { garden: true, colours: true, stage: true, badges: true, streak: true }, weeks: demoWeeks(true) })
      api.handler = (_call, route) => pub.handle(route)
      await open("/u/quiet-river")
      await expect(page.getByTestId("public-garden")).toBeVisible()
      await expectLayout(page, `public-journey-${theme}`)
    })
  })
}
