import { test, expect, type Page, type Route } from "@playwright/test"
import { record, daysAgo, mondayOfThisWeek, UID } from "../thumb/helpers"

/**
 * Cross-page flows for the new desktop layout (?desktop=new). Every /api/** call is stubbed:
 * GET /api/entries answers from `api.entries`, which tests change to model what the server
 * would hold after a save, star or delete.
 */

interface Call {
  method: string
  path: string
  body: unknown
}

interface Api {
  calls: Call[]
  entries: Record<string, unknown>[]
  entriesStatus: number
  handler: ((call: Call, route: Route) => Promise<boolean> | boolean) | null
}

const ANALYSED = {
  success: true,
  entry: { id: "new1", fields: { Type: "Reflection" } },
  processing: {
    intent: { type: "Reflection", name: "A cross-page morning", snapshot: "Cross-page morning", format: "Quick Log", isConsolidated: false },
    emotion: { inferredMode: "Hopeful", inferredEnergy: "Medium", energyShape: "Rising", sentimentAI: "Positive" },
    themes: { themeTagsAI: ["rest"], contradiction: null, loops: null },
    insights: { summaryAI: "You felt ready for the day.", actionableInsightsAI: "", nextAction: "Plan one small thing" },
  },
}

/** Entries today, earlier this week (when there is such a day), earlier this month, and long ago. */
function baseEntries() {
  const mon = mondayOfThisWeek()
  const list = [
    record({ id: "t1", date: daysAgo(0), mode: "Calm", snapshot: "Calm morning walk", type: "Reflection" }),
    record({ id: "t2", date: daysAgo(0), mode: "Hopeful", snapshot: "Hopeful about the launch", type: "Work" }),
    record({ id: "m1", date: mon, mode: "Anxious", sentiment: "Negative", snapshot: "Monday nerves", type: "Work" }),
    record({ id: "o1", date: daysAgo(70), mode: "Calm", snapshot: "Quiet old evening", type: "Reflection" }),
    record({ id: "o2", date: daysAgo(100), mode: "Anxious", sentiment: "Negative", snapshot: "Old worry", type: "Health" }),
  ]
  return list
}

/**
 * `karma` seeds the local XP balance. It defaults to 500 so Chat never races the 1-second
 * welcome gift (a fresh account starts at 0 XP and a message sent in that second is refused).
 */
async function setup(
  page: Page,
  opts: { signedIn?: boolean; theme?: "light" | "dark"; entries?: Record<string, unknown>[]; karma?: number } = {},
) {
  const api: Api = { calls: [], entries: opts.entries ?? baseEntries(), entriesStatus: 200, handler: null }
  await page.route("**/api/**", async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    let body: unknown = null
    try {
      body = req.postDataJSON()
    } catch {
      body = req.postData()
    }
    const call = { method: req.method(), path: url.pathname, body }
    api.calls.push(call)
    if (api.handler && (await api.handler(call, route))) return
    if (req.method() === "GET" && url.pathname === "/api/entries") {
      if (api.entriesStatus !== 200) return route.fulfill({ status: api.entriesStatus, json: { success: false, error: "boom" } })
      return route.fulfill({ json: { success: true, entries: api.entries } })
    }
    if (url.pathname === "/api/process-entry") return route.fulfill({ json: ANALYSED })
    if (url.pathname === "/api/chat/followups") return route.fulfill({ json: { suggestions: [] } })
    return route.fulfill({ json: { success: true } })
  })
  await page.addInitScript(
    ({ signedIn, uid, theme, karma }) => {
      try {
        localStorage.setItem("pratyaksha-first-time-onboarding-completed", "true")
        if (!localStorage.getItem("pratyaksha-gamification")) localStorage.setItem("pratyaksha-gamification", JSON.stringify({ karma }))
        if (theme && !localStorage.getItem("theme")) localStorage.setItem("theme", theme)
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
    { signedIn: opts.signedIn ?? true, uid: UID, theme: opts.theme ?? "light", karma: opts.karma ?? 500 },
  )
  return api
}

const nav = (page: Page) => page.getByRole("navigation", { name: "Main" })
const go = async (page: Page, name: string) => {
  await nav(page).getByRole("link", { name }).click()
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible()
}
const periodButton = (page: Page) => page.locator("header").getByRole("button", { name: /^Period:/ })
async function choose(page: Page, label: string) {
  await periodButton(page).click()
  await page.getByRole("dialog").getByRole("radio", { name: label }).click()
  await expect(page.getByRole("dialog")).toHaveCount(0)
}
const entryRows = (page: Page) => page.getByRole("navigation", { name: "Entries" }).locator("[data-entry-id]")
const views = (page: Page) => page.getByRole("radiogroup", { name: "Patterns view" })

// 1. Period carries across ------------------------------------------------------------------

test("1a. a period picked on Today is shown and used by Overview, Summaries and Compare", async ({ page }) => {
  await setup(page)
  await page.goto("/today?desktop=new")
  await expect(page.getByRole("heading", { level: 1, name: "Today" })).toBeVisible()
  await choose(page, "This month")
  await expect(periodButton(page)).toHaveAccessibleName(/This month/)

  await go(page, "Patterns")
  await expect(periodButton(page)).toHaveAccessibleName(/This month/)
  await expect(page.getByTestId("period-sentence")).toContainText(/month/i)
  await expect(page.getByTestId("period-sentence")).not.toContainText("All time")

  await views(page).getByRole("radio", { name: "Summaries" }).click()
  await expect(periodButton(page)).toHaveAccessibleName(/By month/)
  await views(page).getByRole("radio", { name: "Compare" }).click()
  await expect(periodButton(page)).toHaveAccessibleName(/By month/)
  await expect(page.getByRole("button", { name: "Previous month" })).toBeVisible()
})

test("1b. a period picked in Patterns carries back to Today", async ({ page }) => {
  await setup(page)
  await page.goto("/patterns?desktop=new")
  await expect(page.getByRole("heading", { level: 1, name: "Patterns" })).toBeVisible()
  await choose(page, "All time")
  const allTime = await page.getByTestId("period-sentence").innerText()
  await choose(page, "This week")
  await expect(page.getByTestId("period-sentence")).not.toHaveText(allTime)
  await go(page, "Today")
  await expect(periodButton(page)).toHaveAccessibleName(/This week/)
  const sentence = page.locator("section[aria-label='This period'] p").first()
  await expect(sentence).toContainText(/week/i)
  await page.reload()
  await expect(periodButton(page)).toHaveAccessibleName(/This week/)
})

test("1c. Today's period does not silently hide entries in Journal when its own filter says All", async ({ page }) => {
  // BUG: DesktopJournal reads useEntries(), which applies the global date filter (the period picked
  // on Today / Patterns). With "This week" picked on Today, Journal shows only this week's entries
  // while its own filter bar says "All". src/pages/desktop/DesktopJournal.tsx -> src/hooks/useEntries.ts (useVisible).
  test.fail()
  await setup(page)
  await page.goto("/today?desktop=new")
  await choose(page, "This week")
  await go(page, "Journal")
  await expect(page.getByRole("button", { name: "All", exact: true })).toHaveAttribute("aria-pressed", "true")
  await expect(entryRows(page)).toHaveCount(5, { timeout: 4000 })
})

// 2. Prompt -> Write -> save -> Journal -----------------------------------------------------

test("2. Today's prompt opens Write with it; save shows What I heard; Journal lists the new entry", async ({ page }) => {
  const api = await setup(page)
  await page.goto("/today?desktop=new")
  const prompt = page.getByRole("region", { name: "Something to write about" }).getByRole("link").first()
  const text = (await prompt.innerText()).trim()
  await prompt.click()
  await expect(page.getByRole("heading", { level: 1, name: "Write" })).toBeVisible()
  await expect(page.locator("#write-prompt")).toHaveText(text)

  // The server will hold the new entry once it is saved.
  api.handler = (call) => {
    if (call.path === "/api/process-entry")
      api.entries = [
        record({ id: "new1", date: new Date(), mode: "Hopeful", snapshot: "Cross-page morning", type: "Reflection" }),
        ...baseEntries(),
      ]
    return false
  }
  await page.getByLabel("Your entry").fill("Ready for a cross-page morning.")
  await page.getByRole("button", { name: "Save", exact: true }).click()
  const heard = page.getByRole("region", { name: "What I heard" })
  await expect(heard).toContainText("Mood: Hopeful")
  expect((api.calls.find((c) => c.path === "/api/process-entry")?.body as { text?: string }).text).toBe("Ready for a cross-page morning.")

  await heard.getByRole("link", { name: "Open journal" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Journal" })).toBeVisible()
  await expect(page.getByRole("navigation", { name: "Entries" }).getByRole("button", { name: /Cross-page morning/ })).toBeVisible()
  await expect(entryRows(page)).toHaveCount(6)
})

// 3. Week strip -> Journal day --------------------------------------------------------------

test("3. a week-strip day opens Journal filtered to that day, and Back returns to Today", async ({ page }) => {
  await setup(page)
  await page.goto("/today?desktop=new")
  await expect(page.getByRole("heading", { level: 1, name: "Today" })).toBeVisible()
  await page.getByRole("button", { name: /^Today, .*: 2 entries$/ }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Journal" })).toBeVisible()
  await expect(entryRows(page)).toHaveCount(2)
  await expect(page.getByRole("navigation", { name: "Entries" })).toContainText("Calm morning walk")
  await expect(page.getByRole("navigation", { name: "Entries" })).not.toContainText("Quiet old evening")
  await page.goBack()
  await expect(page).toHaveURL(/\/today/)
  await expect(page.getByRole("heading", { level: 1, name: "Today" })).toBeVisible()
})

// 4. Star and delete in Journal --------------------------------------------------------------

test("4. starring shows in the list, and a confirmed delete removes the entry", async ({ page }) => {
  const api = await setup(page)
  const set = (id: string, patch: Record<string, unknown>) => {
    api.entries = api.entries.map((e) =>
      e.id === id ? { ...e, fields: { ...(e.fields as Record<string, unknown>), ...patch } } : e,
    )
  }
  api.handler = (call) => {
    if (call.method === "PATCH" && call.path === "/api/entry/o1/bookmark") set("o1", { "Is Bookmarked?": true })
    if (call.method === "DELETE" && call.path === "/api/entry/o1") api.entries = api.entries.filter((e) => e.id !== "o1")
    return false
  }
  await page.goto("/journal?desktop=new")
  const list = page.getByRole("navigation", { name: "Entries" })
  await list.getByRole("button", { name: /Quiet old evening/ }).click()
  await expect(page).toHaveURL(/entry=o1/)
  const row = list.locator("[data-entry-id=o1]")
  await expect(row).not.toContainText("Starred")
  await page.getByRole("article", { name: "Selected entry" }).getByRole("button", { name: "Star", exact: true }).click()
  await expect(row).toContainText("Starred")
  await expect(page.getByRole("article", { name: "Selected entry" }).getByRole("button", { name: "Unstar" })).toBeVisible()

  await page.getByRole("article", { name: "Selected entry" }).getByRole("button", { name: "Delete" }).click()
  await page.getByRole("button", { name: "Yes, delete this entry" }).click()
  await expect(row).toHaveCount(0)
  await expect(entryRows(page)).toHaveCount(4)
  await expect(page).not.toHaveURL(/entry=o1/)
  await expect(page.getByRole("article", { name: "Selected entry" })).not.toContainText("Quiet old evening")
})

// 5. Signed in vs signed out ------------------------------------------------------------------

test("5a. signed out: Sign in in the top bar, Summaries and Chat ask to sign in", async ({ page }) => {
  const api = await setup(page, { signedIn: false })
  await page.goto("/today?desktop=new")
  await expect(page.getByRole("link", { name: "Sign in", exact: true }).first()).toBeVisible()
  await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0)
  await expect(page.getByText("Demo journal of")).toBeVisible()
  await page.goto("/patterns?view=summaries")
  await expect(page.getByText("Sign in to see your summaries")).toBeVisible()
  await go(page, "Chat")
  await expect(page.getByLabel("Conversation", { exact: true }).getByRole("link", { name: "Sign in" })).toBeVisible()
  await expect(page.getByLabel("Message")).toHaveCount(0)
  expect(api.calls.filter((c) => /summary|\/api\/chat$/.test(c.path))).toEqual([])
})

test("5b. signed in: name and Sign out in the top bar, Summaries load, Chat answers", async ({ page }) => {
  const api = await setup(page, { signedIn: true })
  api.handler = async (call, route) => {
    if (call.path === "/api/weekly-summary")
      return (await route.fulfill({ json: { success: true, summary: { narrative: "A steady week of walks.", recommendations: [], nextWeekFocus: "Rest more" } } }), true)
    if (call.path === "/api/daily-summary")
      return (await route.fulfill({ json: { success: true, summary: { narrative: "A calm day.", keyTakeaway: null } } }), true)
    if (call.path === "/api/monthly-summary")
      return (await route.fulfill({ json: { success: true, summary: { narrative: "A month of change.", recommendations: [] } } }), true)
    if (call.path === "/api/chat")
      return (
        await route.fulfill({
          status: 200,
          headers: { "Content-Type": "text/event-stream" },
          body: `event: delta\ndata: ${JSON.stringify({ text: "You walked twice." })}\n\nevent: done\ndata: ${JSON.stringify({ response: "You walked twice." })}\n\n`,
        }),
        true
      )
    return false
  }
  await page.goto("/today?desktop=new")
  await expect(page.getByRole("link", { name: "Eli Tester" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible()
  await expect(page.getByRole("link", { name: "Sign in", exact: true })).toHaveCount(0)
  await expect(page.getByText("Demo journal of")).toHaveCount(0)

  await page.goto("/patterns?view=summaries")
  await choose(page, "By week")
  await expect(page.getByText("A steady week of walks.")).toBeVisible()
  await expect(page.getByText("Sign in to see your summaries")).toHaveCount(0)

  await go(page, "Chat")
  await page.getByLabel("Message").fill("Did I walk?")
  await page.getByLabel("Message").press("Enter")
  await expect(page.getByRole("region", { name: "Conversation" }).getByText("You walked twice.")).toBeVisible()
})

// 6. Keyboard only ----------------------------------------------------------------------------

/** Tabs through the page and returns each focused control with whether it shows a focus indicator. */
async function tabAround(page: Page, max = 80) {
  const seen: { label: string; ring: boolean }[] = []
  await page.locator("body").focus()
  for (let i = 0; i < max; i++) {
    await page.keyboard.press("Tab")
    const info = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null
      if (!el || el === document.body) return null
      const s = getComputedStyle(el)
      if (el.closest("[data-sonner-toaster]")) return { label: "toast", ring: true, repeat: false, skip: true }
      const opaque = (c: string) => !/rgba\([^)]*,\s*0\)|transparent/.test(c)
      const outline = s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0 && opaque(s.outlineColor)
      // A ring is a box-shadow with a spread and a visible colour (Tailwind ring-*); drop shadows do not count.
      const ringOf = (bs: string) =>
        bs !== "none" && (bs.match(/rgba?\([^)]*\)[^,]*/g) ?? []).some((part) => opaque(part) && /\s0px 0px 0px [1-9]/.test(part))
      // A text box may show focus on its frame instead (focus-within), as Write's editor does.
      const frame = [el.parentElement, el.parentElement?.parentElement].some((p) => p && ringOf(getComputedStyle(p).boxShadow))
      const shadow = ringOf(s.boxShadow) || frame
      const label = `${el.tagName.toLowerCase()}[${(el.getAttribute("aria-label") || el.innerText || el.getAttribute("placeholder") || el.id || "").trim().replace(/\s+/g, " ").slice(0, 40)}]`
      const key = el.getAttribute("data-tab-seen")
      el.setAttribute("data-tab-seen", "1")
      return { label, ring: !!(outline || shadow), repeat: key === "1" }
    })
    if (!info || ("skip" in info && info.skip)) continue
    if (info.repeat) break
    seen.push({ label: info.label, ring: info.ring })
  }
  return seen
}

test("6a. Tab reaches the shell and every page's controls, and focus is visible on Today", async ({ page }) => {
  await setup(page)
  await page.goto("/today?desktop=new")
  await expect(page.getByRole("heading", { level: 1, name: "Today" })).toBeVisible()
  const seen = await tabAround(page)
  const labels = seen.map((s) => s.label).join(" | ")
  for (const name of ["Becoming, go to Today", "Today", "Journal", "Write", "Patterns", "Chat", "Sign out", "mode", "Period:"]) {
    expect(labels, `${name} reachable`).toContain(name)
  }
  expect(seen.filter((s) => /Today, /.test(s.label)).length, "week-strip day reachable").toBe(1)
})

for (const path of ["/today", "/journal", "/write", "/patterns", "/chat"]) {
  test(`6b. every control on ${path} shows a visible focus ring`, async ({ page }) => {
    await setup(page)
    await page.goto(`${path}?desktop=new`)
    await expect(nav(page)).toBeVisible()
    await page.waitForTimeout(500)
    const seen = await tabAround(page)
    expect(seen.length).toBeGreaterThan(8)
    expect(seen.filter((s) => !s.ring).map((s) => s.label)).toEqual([])
  })
}

test("6c. keyboard: J/K in Journal, Ctrl+Enter in Write, Enter in Chat", async ({ page }) => {
  const api = await setup(page)
  api.handler = async (call, route) => {
    if (call.path !== "/api/chat") return false
    await route.fulfill({
      status: 200,
      headers: { "Content-Type": "text/event-stream" },
      body: `event: delta\ndata: ${JSON.stringify({ text: "Heard you." })}\n\nevent: done\ndata: ${JSON.stringify({ response: "Heard you." })}\n\n`,
    })
    return true
  }
  await page.goto("/journal?desktop=new")
  await expect(entryRows(page)).toHaveCount(5)
  const ids = await entryRows(page).evaluateAll((els) => els.map((el) => el.getAttribute("data-entry-id")))
  await page.locator("body").focus()
  await page.keyboard.press("j")
  await expect(page).toHaveURL(new RegExp(`entry=${ids[1]}`))
  await page.keyboard.press("j")
  await page.keyboard.press("k")
  await expect(page).toHaveURL(new RegExp(`entry=${ids[1]}`))

  await go(page, "Write")
  await page.getByLabel("Your entry").focus()
  await page.keyboard.type("Typed with keys only.")
  await page.keyboard.press("Control+Enter")
  await expect(page.getByRole("region", { name: "What I heard" })).toBeVisible()

  await go(page, "Chat")
  await page.getByLabel("Message").focus()
  await page.keyboard.type("Keys only?")
  await page.keyboard.press("Enter")
  await expect(page.getByRole("region", { name: "Conversation" }).getByText("Heard you.")).toBeVisible()
})

// 7. Switching layouts ------------------------------------------------------------------------

test("7a. ?desktop=classic shows the old pages and ?desktop=new brings the new layout back", async ({ page }) => {
  await setup(page)
  await page.goto("/today?desktop=new")
  await expect(nav(page)).toBeVisible()
  await page.goto("/today?desktop=classic")
  await expect(page).toHaveURL(/\/dashboard/)
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Patterns" })).toHaveCount(0)
  await page.goto("/patterns")
  await expect(page.getByRole("heading", { level: 1, name: "Patterns" })).toHaveCount(0)
  await page.goto("/today?desktop=new")
  await expect(page.getByRole("heading", { level: 1, name: "Today" })).toBeVisible()
  await page.goto("/journal")
  await expect(page.getByRole("heading", { level: 1, name: "Journal" })).toBeVisible()
  await expect(nav(page)).toBeVisible()
})

test("7b. at phone size, ?ui=thumb still shows the phone UI even after opting in to the new desktop", async ({ browser }) => {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  })
  const page = await ctx.newPage()
  await setup(page)
  await page.goto("/today?desktop=new")
  await page.goto("/today?ui=thumb")
  await expect(page.locator("aside")).toHaveCount(0)
  const tabs = page.getByRole("navigation", { name: "Main" })
  await expect(tabs).toBeVisible()
  const box = await tabs.boundingBox()
  expect(box!.y).toBeGreaterThan(600)
  await ctx.close()
})

// 8. Theme ------------------------------------------------------------------------------------

test("8. the top bar theme toggle switches dark/light and the choice persists across pages and reloads", async ({ page }) => {
  await setup(page, { theme: "light" })
  await page.goto("/today?desktop=new")
  const isDark = () => page.evaluate(() => document.documentElement.classList.contains("dark"))
  expect(await isDark()).toBe(false)
  await page.getByRole("button", { name: "Dark mode" }).click()
  await expect.poll(isDark).toBe(true)
  await expect(page.getByRole("button", { name: "Light mode" })).toBeVisible()
  for (const name of ["Journal", "Write", "Patterns", "Chat"]) {
    await go(page, name)
    expect(await isDark(), name).toBe(true)
  }
  await page.reload()
  await expect.poll(isDark).toBe(true)
  await page.getByRole("button", { name: "Light mode" }).click()
  await expect.poll(isDark).toBe(false)
  await go(page, "Today")
  expect(await isDark()).toBe(false)
})

// 9. Errors -----------------------------------------------------------------------------------

test("9a. entries API 500: Journal shows an error with Retry, and Retry recovers", async ({ page }) => {
  const api = await setup(page)
  api.entriesStatus = 500
  await page.goto("/journal?desktop=new")
  await expect(page.getByText("Could not load your journal")).toBeVisible({ timeout: 15_000 })
  api.entriesStatus = 200
  await page.getByRole("button", { name: "Retry" }).click()
  await expect(entryRows(page)).toHaveCount(5)
})

test("9b. entries API 500: Today shows an error with Try again, not a blank page", async ({ page }) => {
  const api = await setup(page)
  api.entriesStatus = 500
  await page.goto("/today?desktop=new")
  await expect(page.getByText("Your entries could not be loaded")).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole("heading", { level: 1, name: "Today" })).toBeVisible()
  api.entriesStatus = 200
  await page.getByRole("button", { name: "Try again" }).click()
  await expect(page.getByText("Your entries could not be loaded")).toHaveCount(0)
  await expect(page.locator("section[aria-label='This period'] p").first()).not.toBeEmpty()
})

test("9c. a failed chat reply shows a readable message without server internals", async ({ page }) => {
  const api = await setup(page)
  api.handler = async (call, route) => {
    if (call.path !== "/api/chat") return false
    await route.fulfill({ status: 500, json: { error: "TypeError: x is undefined at handler.ts:42" } })
    return true
  }
  await page.goto("/chat?desktop=new")
  await page.getByLabel("Message").fill("Hello?")
  await page.getByRole("button", { name: "Send" }).click()
  const alert = page.getByRole("alert").filter({ hasText: /./ }).first()
  await expect(alert).toBeVisible()
  await expect(alert).not.toContainText(/TypeError|handler\.ts|500/)
  await expect(alert.getByRole("button", { name: "Try again" })).toBeVisible()
})

test("9d. a dropped chat connection (network error) shows a readable message", async ({ page }) => {
  const api = await setup(page)
  api.handler = async (call, route) => {
    if (call.path !== "/api/chat") return false
    await route.abort("failed")
    return true
  }
  await page.goto("/chat?desktop=new")
  await page.getByLabel("Message").fill("Hello?")
  await page.getByLabel("Message").press("Enter")
  const alert = page.getByRole("alert").first()
  await expect(alert).toBeVisible()
  await expect(alert).not.toContainText(/Failed to fetch|TypeError|net::/)
})


test("9e. when Chat refuses a message for lack of XP, the typed words stay in the box", async ({ page }) => {
  const api = await setup(page, { karma: 10 })
  await page.goto("/chat?desktop=new")
  await expect(page.getByText(/You have 10 XP/)).toBeVisible()
  await page.getByLabel("Message").fill("Please keep these words")
  await page.getByLabel("Message").press("Enter")
  await expect(page.getByRole("alert")).toContainText("needs 15")
  expect(api.calls.some((c) => c.path === "/api/chat")).toBe(false)
  await expect(page.getByLabel("Message")).toHaveValue("Please keep these words", { timeout: 2000 })
})
