import { test, expect, type Page } from "@playwright/test"

const UID = "desk-chat-user"
const THREADS_KEY = `becoming_chat_threads_v1::${UID}`
const NOW = Date.now()

const PAST = [
  {
    id: "t-sleep",
    title: "Why am I sleeping badly?",
    modeId: "rama",
    createdAt: NOW - 3_600_000,
    updatedAt: NOW - 3_600_000,
    messages: [
      { id: "m1", role: "user", content: "Why am I sleeping badly?", timestamp: NOW - 3_600_000 },
      { id: "m2", role: "assistant", content: "Your late entries mention screens before bed.", timestamp: NOW - 3_590_000 },
    ],
  },
  {
    id: "t-work",
    title: "Work stress this month",
    modeId: "krishna",
    createdAt: NOW - 172_800_000,
    updatedAt: NOW - 172_800_000,
    messages: [
      { id: "m3", role: "user", content: "Work stress this month", timestamp: NOW - 172_800_000 },
      { id: "m4", role: "assistant", content: "Deadlines come up in six entries.", timestamp: NOW - 172_700_000 },
    ],
  },
]

interface Setup {
  signedIn?: boolean
  threads?: unknown[]
  chat?: (route: import("@playwright/test").Route) => Promise<void>
}

async function setup(page: Page, { signedIn = true, threads = [], chat }: Setup = {}) {
  await page.addInitScript(
    ({ signedIn, uid, key, threads }) => {
      localStorage.setItem("pratyaksha-first-time-onboarding-completed", "true")
      localStorage.setItem("theme", "light")
      if (signedIn) {
        localStorage.setItem(
          "pratyaksha-test-user",
          JSON.stringify({ uid, email: "e2e@example.com", displayName: "Eli Tester", photoURL: null, emailVerified: true })
        )
        localStorage.setItem(key, JSON.stringify(threads))
      }
    },
    { signedIn, uid: UID, key: THREADS_KEY, threads }
  )
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === "/api/chat" && chat) return chat(route)
    if (path === "/api/chat/followups") return route.fulfill({ json: { suggestions: [] } })
    return route.fulfill({ json: { success: true, entries: [] } })
  })
  await page.goto("/chat?desktop=new")
  if (signedIn) await expect(page.getByText(/You have 100 XP/)).toBeVisible()
  await expect(page.getByRole("heading", { level: 1, name: "Chat" })).toBeVisible()
}

const reply = (text: string) => async (route: import("@playwright/test").Route) =>
  route.fulfill({
    status: 200,
    headers: { "Content-Type": "text/event-stream" },
    body: `event: delta\ndata: ${JSON.stringify({ text })}\n\nevent: done\ndata: ${JSON.stringify({ response: text })}\n\n`,
  })

test("the history list shows past conversations and opening one shows its messages", async ({ page }) => {
  await setup(page, { threads: PAST })
  const list = page.getByRole("complementary", { name: "Past conversations" })
  await expect(list.getByRole("button", { name: /Why am I sleeping badly/ })).toBeVisible()
  await expect(list.getByRole("button", { name: /Work stress this month/ })).toBeVisible()
  await expect(page.getByRole("button", { name: "New conversation" })).toBeVisible()

  await list.getByRole("button", { name: /Work stress this month/ }).click()
  const convo = page.getByRole("region", { name: "Conversation" })
  await expect(convo.getByText("Deadlines come up in six entries.")).toBeVisible()
  await expect(convo.getByText("Your late entries mention screens")).toHaveCount(0)
})

test("an empty conversation offers three full-sentence suggestions", async ({ page }) => {
  await setup(page)
  const convo = page.getByRole("region", { name: "Conversation" })
  await expect(convo.getByRole("heading", { name: "What is on your mind?" })).toBeVisible()
  await expect(convo.getByRole("list").first().getByRole("button")).toHaveCount(3)
})

test("sending shows the message and the streamed reply", async ({ page }) => {
  await setup(page, { chat: reply("You wrote about rest on three days.") })
  await page.getByLabel("Message").fill("How is my rest?")
  await page.getByRole("button", { name: "Send" }).click()
  const convo = page.getByRole("region", { name: "Conversation" })
  await expect(convo.getByText("How is my rest?")).toBeVisible()
  await expect(convo.getByText("You wrote about rest on three days.")).toBeVisible()
  await expect(page.getByRole("complementary", { name: "Past conversations" }).getByRole("button", { name: /How is my rest/ })).toBeVisible()
})

test("Enter sends and Shift+Enter makes a new line", async ({ page }) => {
  let sent = 0
  await setup(page, {
    chat: async (route) => {
      sent++
      await reply("Noted.")(route)
    },
  })
  const box = page.getByLabel("Message")
  await box.fill("first line")
  await box.press("Shift+Enter")
  await box.pressSequentially("second line")
  expect(sent).toBe(0)
  await expect(box).toHaveValue("first line\nsecond line")
  await box.press("Enter")
  await expect(page.getByRole("region", { name: "Conversation" }).getByText("Noted.")).toBeVisible()
  expect(sent).toBe(1)
  await expect(box).toHaveValue("")
})

test("a failed request shows a plain message and a way to try again", async ({ page }) => {
  await setup(page, { chat: (route) => route.fulfill({ status: 500, json: { error: "boom stack trace" } }) })
  await page.getByLabel("Message").fill("Hello")
  await page.getByRole("button", { name: "Send" }).click()
  const alert = page.getByRole("alert")
  await expect(alert).toContainText("could not be fetched")
  await expect(alert).not.toContainText("boom")
  await expect(alert.getByRole("button", { name: "Try again" })).toBeVisible()
})

test("signed out shows the intro and Sign in instead of the input", async ({ page }) => {
  await setup(page, { signedIn: false })
  await expect(page.getByText("Ask about what you have written")).toBeVisible()
  // The shell has its own Sign in links; this one belongs to the conversation column.
  await expect(page.getByLabel("Conversation", { exact: true }).getByRole("link", { name: "Sign in" })).toBeVisible()
  await expect(page.getByLabel("Message")).toHaveCount(0)
})

for (const [width, height] of [[1440, 900], [1280, 800], [1100, 800]]) {
  test(`no horizontal scroll at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await setup(page, { threads: PAST })
    await page.getByRole("button", { name: /Why am I sleeping badly/ }).click()
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(over).toBeLessThanOrEqual(0)
  })
}

test("nothing on the page is purple or violet, signed in or out", async ({ page }) => {
  const purple = () =>
    page.evaluate(() => {
      const hueOf = (css: string) => {
        const m = css.match(/rgba?\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+))?/)
        if (!m) return null
        const [r, g, b] = [+m[1] / 255, +m[2] / 255, +m[3] / 255]
        const a = m[4] === undefined ? 1 : +m[4]
        const max = Math.max(r, g, b)
        const min = Math.min(r, g, b)
        const d = max - min
        if (a === 0 || d < 0.08) return null
        const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
        return ((h * 60) + 360) % 360
      }
      const bad: string[] = []
      for (const el of document.querySelectorAll("*")) {
        const s = getComputedStyle(el)
        for (const prop of ["color", "backgroundColor", "borderTopColor", "outlineColor"] as const) {
          const h = hueOf(s[prop])
          if (h !== null && h >= 255 && h <= 315) bad.push(`${el.tagName}.${prop}=${s[prop]}`)
        }
      }
      return bad
    })

  await setup(page, { threads: PAST })
  await page.getByRole("button", { name: /Why am I sleeping badly/ }).click()
  await page.getByRole("radio", { name: /Krishna/ }).click()
  expect(await purple()).toEqual([])
})

test("nothing is purple when signed out", async ({ page }) => {
  await setup(page, { signedIn: false })
  const bad = await page.evaluate(() =>
    [...document.querySelectorAll("*")].filter((el) => /violet|purple/.test(el.className?.toString() ?? "")).length
  )
  expect(bad).toBe(0)
})
